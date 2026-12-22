import { expect, test } from '@playwright/test';

test('session-dependent API responses opt out of caching', async ({ request }) => {
    const response = await request.get('/api/documents');
    expect(response.status()).toBe(401);
    expect(response.headers()['cache-control']).toBe('private, no-store');
});
