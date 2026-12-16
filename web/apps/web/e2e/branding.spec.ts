import { expect, test } from '@playwright/test';

for (const route of ['logo', 'logotype']) {
    test(`branding ${route} renders a PNG with the requested dimensions`, async ({ request }) => {
        const response = await request.get(`/api/branding/${route}`, {
            params: { width: 512, height: 128, textHeight: 64, prefix: 'A', theme: 'dark' },
        });
        expect(response.ok()).toBe(true);
        expect(response.headers()['content-type']).toContain('image/png');
        const png = await response.body();
        expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
        expect(png.readUInt32BE(16)).toBe(512);
        expect(png.readUInt32BE(20)).toBe(128);
    });
}
