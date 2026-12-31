import { defineConfig, devices } from '@playwright/test';

const external = process.env.PROMPTS_BASE_URL;
const baseURL = external || 'http://127.0.0.1:4018';

export default defineConfig({
    testDir: './tests',
    use: { baseURL, trace: 'retain-on-failure' },
    projects: [
        { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
        { name: 'phone', use: { ...devices['Pixel 5'] } },
    ],
    webServer: external ? undefined : {
        command: 'pnpm run start',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
    },
});
