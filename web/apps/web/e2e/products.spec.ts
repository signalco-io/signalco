import { expect, test } from '@playwright/test';
import { assertAccessibility } from './shared';

test('Prompts links to the app from the platforms grid', async ({ page }) => {
    await page.goto('/products', { waitUntil: 'domcontentloaded' });
    const prompts = page.getByRole('link', { name: 'Prompts', exact: true });
    await expect(prompts).toBeVisible();
    await expect(prompts).toHaveAttribute('href', 'https://prompts.signalco.io');
    await expect(prompts.locator('img')).toHaveAttribute('src', '/assets/products/prompts.svg');
    await prompts.scrollIntoViewIfNeeded();
    await expect(prompts).toBeInViewport({ ratio: 1 });
});

test('products are accessible', ({ page }) => assertAccessibility(page, '/products'));

test('platforms have local branding and keep their links in both layouts', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/products');

    const platforms = page.getByRole('region', { name: /Platforms/ });
    const links = platforms.getByRole('link');
    const grid = platforms.getByRole('button', { name: 'Grid view' });
    const list = platforms.getByRole('button', { name: 'List view' });
    const destinations = () => links.evaluateAll(items => items.map(item => item.getAttribute('href')));

    await expect(grid).toHaveAttribute('aria-pressed', 'true');
    await expect(links).toHaveCount(8);
    const gridLinks = await destinations();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    const logos = links.locator('img');
    await expect(logos).toHaveCount(8);
    for (const logo of await logos.all()) {
        await logo.scrollIntoViewIfNeeded();
        await expect(logo).toHaveAttribute('src', /^\//);
        await logo.evaluate((img: HTMLImageElement) => img.decode());
    }

    await list.click();
    await expect(list).toHaveAttribute('aria-pressed', 'true');
    expect(await destinations()).toEqual(gridLinks);
    await grid.click();
    await expect(grid).toHaveAttribute('aria-pressed', 'true');
});
