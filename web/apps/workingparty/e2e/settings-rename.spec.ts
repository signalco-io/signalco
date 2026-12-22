import { expect, test, type Route } from '@playwright/test';

const cases = [
    { label: 'Display name', field: 'displayName', pagePath: 'profile', apiPath: '/api/users/current' },
    { label: 'Account name', field: 'name', pagePath: 'account/general', apiPath: '/api/accounts/team' },
];

for (const { label, field, pagePath, apiPath } of cases) {
    test(`${label} keeps the draft after a failed save and retries once`, async ({ page }) => {
        const data: Record<string, object> = {
            '/api/users/current': { id: 'demo', displayName: 'Demo', accountIds: ['team'], createdAt: 1700000000 },
            '/api/accounts/team': { id: 'team', name: 'Team' },
            '/api/accounts/team/usage': { messages: { used: 0, total: 10 }, period: {} }
        };
        const writes: Route[] = [];
        await page.route('**/api/**', route => {
            const request = route.request();
            if (request.method() === 'PATCH') {
                writes.push(route);
                return;
            }
            return route.fulfill({ json: data[new URL(request.url()).pathname] ?? [] });
        });

        await page.goto('/app/settings/' + pagePath);
        const input = page.getByRole('textbox', { name: label });
        const save = page.getByRole('button', { name: 'Save', exact: true });
        const saving = page.getByRole('status').filter({ hasText: 'Saving' });
        const error = page.getByRole('alert').filter({ hasText: 'Failed to update' });
        const draft = 'New name';

        await input.fill('   ');
        await expect(save).toBeDisabled();
        await input.fill(draft);
        await input.press('Enter');
        await expect.poll(() => writes.length).toBe(1);
        await expect(input).not.toBeEditable();
        await expect(save).toBeDisabled();
        await expect(saving).toBeVisible();
        // Exercise the guard independently of the disabled submit button.
        await page.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit());
        await writes[0]!.fulfill({ status: 503 });
        await expect(error).toBeVisible();
        await expect(input).toHaveAccessibleDescription(`Failed to update ${label.toLowerCase()}.`);
        await expect(input).toHaveAttribute('aria-invalid', 'true');
        await expect(input).toHaveValue(draft);
        await expect(input).toBeEditable();

        await page.getByRole('button', { name: 'Try again' }).click();
        await expect.poll(() => writes.length).toBe(2);
        await expect(error).toBeHidden();
        await expect(input).toHaveAccessibleDescription('');
        await expect(input).not.toBeEditable();
        await expect(saving).toBeVisible();
        await input.press('Enter');
        Object.assign(data[apiPath]!, { [field]: draft });
        await writes[1]!.fulfill({ status: 204 });
        await expect(page.getByText(`${label} updated`, { exact: true })).toBeVisible();
        await expect(input).toHaveValue(draft);
        await expect(input).toBeEditable();
        await expect(save).toBeEnabled();
        expect(writes.map(route => [new URL(route.request().url()).pathname, route.request().postDataJSON()]))
            .toEqual([[apiPath, { [field]: draft }], [apiPath, { [field]: draft }]]);
    });
}
