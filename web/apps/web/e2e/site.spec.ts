import { test, expect } from '@playwright/test';
import { assertAccessibility } from './shared';

for (const path of ['/features', '/learn', '/docs', '/contact', '/security', '/store', '/channels/slack']) {
    test(`${path} is accessible`, ({ page }) => assertAccessibility(page, path));
}

test('switches routines and follows the main navigation', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Morning' }).click();
    await expect(page.getByText('Raise the blinds')).toBeVisible();
    const menu = page.getByRole('button', { name: 'Menu' });
    if (await menu.isVisible()) {
        await menu.click();
        await expect(menu).toHaveAttribute('aria-expanded', 'true');
        await page.keyboard.press('Escape');
        await expect(menu).toBeFocused();
        await menu.click();
    }
    await page.getByRole('navigation', { name: 'Main' }).getByText('Products').click();
    await expect(page.getByRole('heading', { name: 'Products', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'App', exact: true }).first()).toHaveAttribute('href', 'https://app.signalco.io');
});

test('filter state survives channel navigation', async ({ page }) => {
    await page.goto('/channels');
    await page.getByRole('button', { name: 'Communication' }).click();
    await expect(page).toHaveURL(/category=communication/);
    await page.getByRole('link', { name: /Slack/ }).click();
    await expect(page.getByRole('heading', { name: 'Slack' })).toBeVisible();
    await page.getByRole('link', { name: 'Communication' }).click();
    await expect(page.getByRole('button', { name: 'Communication' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(page).toHaveURL(/\/channels$/);
});

test('the example infrastructure graph responds to the resource filter', async ({ page }) => {
    await page.goto('/docs/infrastructure');
    const filter = page.getByRole('combobox', { name: 'Resource type' });
    await filter.selectOption('web:AppServicePlan');
    await expect(page.locator('.react-flow__node').filter({ hasText: 'web:AppServicePlan' }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('store filters change the items and can be cleared', async ({ page }) => {
    await page.goto('/store');
    const items = page.getByRole('article');
    const total = await items.count();
    await page.getByText('Brand', { exact: true }).click();
    await page.getByRole('checkbox', { name: 'Philips', exact: true }).check();
    await expect(items.first()).toContainText('Philips');
    expect(await items.count()).toBeLessThan(total);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(items).toHaveCount(total);
});
