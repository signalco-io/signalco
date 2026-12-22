import path from 'path'
import type { PlaywrightTestConfig } from '@playwright/test';
import { devices } from '@playwright/test';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const baseURL = 'http://localhost:30010';

const config: PlaywrightTestConfig = {
    retries: 2,
    timeout: 30 * 1000,
    testDir: path.join(dirname(fileURLToPath(import.meta.url)), 'e2e'),
    outputDir: 'test-results/',
    webServer: {
        command: 'pnpm exec next start -p 30010',
        url: baseURL,
        timeout: 120 * 1000
    },
    use: {
        headless: true,
        serviceWorkers: 'block',
        viewport: { width: 1280, height: 720 },
        baseURL,
        trace: 'retry-with-trace',
        video: 'off'
    },
    projects: [
        {
            name: 'Desktop Edge',
            use: {
                ...devices['Desktop Edge'],
            },
        },
        {
            name: 'Mobile Chrome',
            use: {
                ...devices['Pixel 5'],
            },
        }
    ],
};
export default config;
