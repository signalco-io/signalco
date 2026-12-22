import { expect, test } from '@playwright/test';

test('session-dependent API responses opt out of caching', async ({ request }) => {
    const response = await request.get('/api/users/current');
    expect(response.status()).toBe(401);
    expect(response.headers()['cache-control']).toBe('private, no-store');
});
