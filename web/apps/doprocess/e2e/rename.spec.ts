import { expect, test, type Page, type Route } from '@playwright/test';

const processPath = '/processes/plan';
const runPath = processPath + '/runs/today';
const taskPath = processPath + '/task-definitions/pack';
const documentPath = '/documents/guide';
const taskPage = processPath + '?task=pack';

async function mockApp(page: Page) {
    const process = { id: 'plan', name: 'Weekly plan', sharedWithUsers: [] };
    const run = { id: 'today', processId: process.id, name: 'Morning run' };
    const task = { id: 'pack', processId: process.id, text: 'Pack bags', order: 'a', type: 'blank', typeData: 'blank' };
    const document = { id: 'guide', name: 'Travel notes', sharedWithUsers: [], dataJson: JSON.stringify([{ type: 'paragraph', content: 'Notes' }]) };
    const data: Record<string, object> = {
        '/users/current': { id: 'demo', displayName: 'Demo' },
        [documentPath]: document,
        [processPath]: process,
        [runPath]: run,
        [runPath + '/tasks']: [],
        [processPath + '/task-definitions']: [task],
        [taskPath]: task,
    };
    const writes: Route[] = [];
    const errors: string[] = [];
    // Hold the first task refetch so it cannot hide a missing optimistic rollback.
    let resumeReads!: () => void;
    const reads = new Promise<void>(resolve => { resumeReads = resolve; });
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/**', async route => {
        const request = route.request();
        const path = new URL(request.url()).pathname.slice('/api'.length);
        if (request.method() === 'PUT') {
            writes.push(route);
            return;
        }
        if (writes.length === 1 && path.startsWith(processPath + '/task-definitions')) await reads;
        return route.fulfill({ json: data[path] ?? [] });
    });
    return { writes, errors, data, resumeReads };
}

const cases = [
    { label: 'Document name', path: documentPath, url: documentPath, title: 'Travel notes' },
    { label: 'Process name', path: processPath, url: processPath, title: 'Weekly plan' },
    { label: 'Run name', path: runPath, url: runPath, title: 'Morning run' },
    { label: 'Task heading', path: taskPath, url: taskPage, title: 'Pack bags' },
    { label: 'Task name', path: taskPath, url: taskPage, title: 'Pack bags' },
];

for (const { label, path, url, title } of cases) {
    test(label + ' retains a rejected rename and retries once', async ({ page }) => {
        const { writes, errors, data, resumeReads } = await mockApp(page);
        await page.goto(url);
        const titles = page.getByText(title, { exact: true });
        if (path === taskPath) await expect(titles).toHaveCount(2);
        await (label === 'Task heading' ? titles.last() : titles.first()).click();
        const draft = 'Weekend trip';
        const field = page.getByRole('textbox', { name: label });
        await expect(field).toBeFocused();
        await field.fill(draft);
        await field.press('Enter');
        await expect.poll(() => writes.length).toBe(1);
        await expect(field).not.toBeEditable();
        if (path === taskPath) {
            // The other task editor sees the optimistic text but cannot start a second rename.
            const other = page.getByText(draft, { exact: true });
            if (label === 'Task name') await expect(other).toBeDisabled();
            else await other.click();
            await expect(page.getByRole('textbox')).toHaveCount(1);
        }
        await writes[0]!.fulfill({ status: 503 });
        const alert = page.getByRole('alert').filter({ hasText: 'Could not save' });
        await expect(alert).toBeVisible();
        await expect(field).toHaveValue(draft);
        await expect(field).toHaveAccessibleDescription('Could not save changes.');
        // The other task editor must show the rolled-back value.
        if (path === taskPath) await expect(titles).toHaveCount(1);
        resumeReads();

        if (label === 'Task name') await page.getByRole('button', { name: 'Try again' }).click();
        else await field.press('Enter');
        await expect.poll(() => writes.length).toBe(2);
        await expect(alert).toBeHidden();
        await expect(field).toHaveAccessibleDescription('');
        await expect(page.getByRole('status').filter({ hasText: 'Saving' })).toBeVisible();
        await expect(field).not.toBeEditable();
        await field.press('Enter');
        await field.press('Escape');
        await field.blur();
        await expect(field).toHaveValue(draft);

        const key = path === taskPath ? 'text' : 'name';
        Object.assign(data[path]!, { [key]: draft });
        await writes[1]!.fulfill({ status: 204 });
        await expect(field).toBeHidden();
        await expect(page.getByText(draft, { exact: true })).toHaveCount(path === taskPath ? 2 : 1);
        expect(writes.map(r => [new URL(r.request().url()).pathname, r.request().postDataJSON()[key]]))
            .toEqual([['/api' + path, draft], ['/api' + path, draft]]);
        expect(errors).toEqual([]);
    });
}

test('cancel, empty and unchanged process names do not save', async ({ page }) => {
    const { writes } = await mockApp(page);
    await page.goto(processPath);
    const title = page.getByRole('button', { name: 'Weekly plan' });
    const field = page.getByRole('textbox', { name: 'Process name' });
    await title.focus();
    await title.press('Enter');
    await field.fill('Temporary');
    await field.press('Escape');
    await title.click();
    await expect(field).toHaveValue('Weekly plan');
    await field.blur();
    await title.click();
    await field.fill('   ');
    await field.press('Enter');
    await expect(title).toBeVisible();
    expect(writes).toHaveLength(0);
});

test('a failed blur save can be discarded without another request', async ({ page }) => {
    const { writes, errors } = await mockApp(page);
    await page.goto(processPath);
    const title = page.getByRole('button', { name: 'Weekly plan' });
    await title.click();
    const field = page.getByRole('textbox', { name: 'Process name' });
    await field.fill('Temporary');
    await field.blur();
    await expect.poll(() => writes.length).toBe(1);
    await writes[0]!.abort();
    await expect(field).toHaveValue('Temporary');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(title).toBeVisible();
    expect(writes).toHaveLength(1);
    expect(errors).toEqual([]);
});

test('embedded process and task titles remain read-only', async ({ page }) => {
    const { writes } = await mockApp(page);
    await page.goto(processPath + '/embedded?task=pack');
    await page.getByText('Weekly plan', { exact: true }).click();
    const tasks = page.getByText('Pack bags', { exact: true });
    await expect(tasks).toHaveCount(2);
    await tasks.last().click();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    expect(writes).toHaveLength(0);
});
