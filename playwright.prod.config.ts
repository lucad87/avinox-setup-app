import { defineConfig, devices } from '@playwright/test';
import fs from 'fs';

/* Read-only smoke tests against the deployed site. There is no webServer:
   this config never starts or writes anything. */
const pinnedChromium =
    process.env.E2E_CHROMIUM_PATH || '/opt/hermes/tools/chromium-1254/chrome-linux64/chrome';
const launchOptions = fs.existsSync(pinnedChromium)
    ? { executablePath: pinnedChromium, args: ['--no-sandbox'] }
    : { args: ['--no-sandbox'] };

export default defineConfig({
    testDir: './e2e',
    testMatch: /prod\.spec\.ts/,
    outputDir: 'test-results/prod',
    timeout: 30_000,
    expect: { timeout: 5_000 },
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: 1,
    workers: 2,
    reporter: [['list']],
    use: {
        baseURL: process.env.E2E_PROD_BASE_URL || 'https://avinox-calculator.lucad.cloud',
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        launchOptions
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'], launchOptions }
        }
    ]
});
