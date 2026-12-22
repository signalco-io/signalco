import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export async function assertAccessibility(page: Page, url: string) {
    await page.goto(url);
    await page.waitForTimeout(1000);
    const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag21aaa'])
        .analyze();
    expect(accessibilityScanResults.violations).toEqual([]);
}

test('should be accessible', ({ page }) => assertAccessibility(page, '/'));

test('post navigation returns to the index and legal links go to the main site', async ({ page }) => {
    await page.goto('/');
    await page.getByText('Hello World', { exact: true }).click();
    await page.getByRole('link', { name: /Back to Blog/ }).click();
    await expect(page.getByText('All posts')).toBeVisible();
    for (const slug of ['privacy-policy', 'terms-of-service', 'cookie-policy', 'acceptable-use-policy', 'sla']) {
        await expect(page.locator(`a[href="https://www.signalco.io/legal/${slug}"]`)).toBeVisible();
    }
});
