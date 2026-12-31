import { expect, test } from '@playwright/test';

test('Prompts links to the app from the platforms grid', async ({ page }) => {
    await page.goto('/products', { waitUntil: 'domcontentloaded' });
    const prompts = page.getByRole('link', { name: 'Prompts', exact: true });
    await expect(prompts).toBeVisible();
    await expect(prompts).toHaveAttribute('href', 'https://prompts.signalco.io');
    await expect(prompts.locator('img')).toHaveAttribute('src', 'https://prompts.signalco.io/mark.svg');
    await prompts.scrollIntoViewIfNeeded();
    await expect(prompts).toBeInViewport({ ratio: 1 });
});
