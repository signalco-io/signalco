import { test, expect } from '@playwright/test'
import { assertAccessibility } from './shared';

test('should contain header', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('h1')).toContainText('Automate your life');
});

test('should be accessible', ({ page }) => assertAccessibility(page, '/'));
test('pricing should be accessible', ({ page }) => assertAccessibility(page, '/pricing'));

test('newsletter keeps the address for retry and only reports success after a successful response', async ({ page }) => {
    await page.addInitScript(() => {
        let attempt = 0;
        Object.assign(window, { hcaptcha: {
            render(container: HTMLElement) {
                container.dataset.captcha = 'ready';
                return 'newsletter';
            },
            execute: async () => ({ response: `token-${++attempt}` }),
            reset() {},
            remove() {}
        } });
    });
    const submissions: { email: string; token?: string }[] = [];
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route('https://api.signalco.io/api/website/newsletter-subscribe', async route => {
        const request = route.request();
        submissions.push({ email: request.postDataJSON().email, token: request.headers()['hcaptcha-response'] });
        await held;
        await route.fulfill({ status: submissions.length === 1 ? 503 : 204 });
    });

    await page.goto('/');
    const email = page.getByRole('textbox', { name: 'Email address' });
    test.skip(await page.getByText("What's new?", { exact: true }).count() === 0, 'The newsletter is disabled when the build has no hCaptcha site key.');
    await expect(page.locator('[data-captcha="ready"]')).toBeAttached();
    await email.fill('reader@example.com');
    const subscribe = page.getByRole('button', { name: 'Subscribe', exact: true });
    await subscribe.click();
    await expect(subscribe).toBeDisabled();
    await expect(email).toBeDisabled();
    await expect(page.getByRole('status').filter({ hasText: 'Subscribing' })).toBeVisible();
    release();

    await expect(email).toHaveAccessibleDescription(/Could not subscribe/);
    await expect(email).toHaveValue('reader@example.com');
    const success = page.getByRole('status').filter({ hasText: 'favorite subscriber' });
    await expect(success).toHaveCount(0);
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(success).toBeVisible();
    await expect(email).toHaveCount(0);
    expect(submissions).toEqual([
        { email: 'reader@example.com', token: 'token-1' },
        { email: 'reader@example.com', token: 'token-2' },
    ]);
});
