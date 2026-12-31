import { expect, test, type Page } from '@playwright/test';

async function navigate(page: Page, name: string) {
    const menu = page.getByRole('button', { name: 'Open navigation' });
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('navigation').getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}

test('MCP filters distinguish a primary role from a secondary tag', async ({ page }) => {
    await page.goto('/');
    await page.locator('#topics [data-topic="MCP"]').click();
    const cards = page.locator('#cards article');
    await page.getByRole('tab', { name: /^Implementation/ }).click();
    await expect(cards).toHaveAttribute('data-id', 'mcp-server');
    await page.getByRole('tab', { name: /^Audit/ }).click();
    await expect(cards).toHaveAttribute('data-id', 'missing-actions');
    await expect(cards.locator('[data-tag="implementation"]')).toBeVisible();
    await page.getByRole('tab', { name: /^Diagnostic/ }).click();
    await expect(cards).toHaveAttribute('data-id', 'mcp-reconnect-loop');
    await page.getByRole('searchbox', { name: 'Search prompts' }).fill('#verification');
    await expect(cards).toHaveAttribute('data-id', 'mcp-reconnect-loop');
    await page.getByRole('tab', { name: /^All roles/ }).click();
    await expect(page.locator('[data-id="missing-actions"]')).toBeVisible();
});

test('bookmarks survive a reload and navigation resets filters', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox', { name: 'Search prompts' }).fill('#diagnostic #mcp');
    const bookmark = page.getByRole('button', { name: 'Save MCP reconnect loop' });
    await bookmark.click();
    await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await navigate(page, 'Saved');
    await expect(page.locator('#cards article')).toHaveAttribute('data-id', 'mcp-reconnect-loop');
    await bookmark.click();
    await expect(page.getByText('No saved prompts yet')).toBeVisible();
    await navigate(page, 'Combinations');
    await expect(page.getByRole('tablist')).toBeHidden();
    await navigate(page, 'Browse prompts');
    await expect(page.getByRole('tab', { name: /^All roles/ })).toHaveAttribute('aria-selected', 'true');
});

test('tag picker combines tags and opens a compatible base with its constraint', async ({ page }) => {
    await page.goto('/');
    await page.locator('#tagPicker').click();
    const dialog = page.getByRole('dialog');
    for (const tag of ['uploads', 'validation']) {
        await dialog.getByRole('searchbox').fill(tag);
        await dialog.locator(`[data-tag="${tag}"]`).click();
    }
    await dialog.locator('#showTags').click();
    await expect(page.locator('#applied [data-tag]')).toHaveCount(2);
    await page.getByLabel('Prompt type').selectOption('constraint');
    await page.locator('[data-option="file-size-limit"][data-base="uploads-in-text-inputs"]').click();
    await expect(dialog.locator('#builderTitle')).toHaveText('Uploads in text inputs');
    await expect(dialog.getByRole('checkbox', { name: 'File size limit' })).toBeChecked();
});

test('linked Markdown editor keeps upload options, limits and copy output together', async ({ page }) => {
    await page.addInitScript(() => {
        let copied = '';
        Object.defineProperty(navigator, 'clipboard', {
            value: {
                writeText: async (value: string) => { copied = value; },
                readText: async () => copied,
            },
        });
    });
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
    await page.goto('/#live-markdown-editor');
    const dialog = page.getByRole('dialog');
    const checkbox = (name: string) => dialog.getByRole('checkbox', { name, exact: true });
    await expect(dialog.locator('#builderTitle')).toHaveText('Live Markdown editor');
    await checkbox('Editor toolbar').click();
    await dialog.getByRole('button', { name: 'Add base prompt' }).click();
    await dialog.getByRole('button', { name: 'Add Uploads in text inputs' }).click();
    await checkbox('Paste from clipboard').click();
    await checkbox('Multiple files').click();
    await expect(checkbox('Multiple files')).toBeChecked();
    await dialog.locator('[data-part="constraint"]').click();
    await checkbox('One file per drop').click();
    await checkbox('File size limit').click();
    await checkbox('Allowed file types').click();
    await dialog.locator('[data-part="add-on"]').click();
    await expect(checkbox('Multiple files')).not.toBeChecked();
    await dialog.getByRole('button', { name: 'Back to Live Markdown editor' }).click();
    await expect(checkbox('Editor toolbar')).toBeChecked();
    if (await dialog.locator('#previewTab').isVisible()) await dialog.locator('#previewTab').click();
    await dialog.getByLabel('Maximum file size').fill('12 MB');
    await dialog.getByLabel('Allowed file types').fill('PNG and PDF files');

    const preview = await dialog.locator('#builderPreview').innerText();
    expect(preview).toContain('formatting toolbar');
    expect(preview).toContain('attach files directly in the Markdown editor');
    expect(preview).toContain('from the clipboard');
    expect(preview).toContain('only one file per drop');
    expect(preview).not.toContain('multiple files at once');
    expect(preview).toContain('12 MB');
    expect(preview).toContain('PNG and PDF files');
    await dialog.locator('#copyParts').click();
    await expect.poll(clipboard).toBe(preview);
    await dialog.locator('#sendParts').click();
    await expect(dialog.locator('#output')).toHaveText(preview);
    await dialog.getByLabel('Maximum file size').fill('8 MB');
    await dialog.locator('#finish').click();
    await expect.poll(clipboard).toBe(preview.replace('12 MB', '8 MB'));
});
