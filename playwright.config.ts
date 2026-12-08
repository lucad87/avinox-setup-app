import { defineConfig, devices } from '@playwright/test';
import fs from 'fs';

/* The runtime ships a pinned Chromium that Playwright's own registry path
   cannot hold (PLAYWRIGHT_BROWSERS_PATH points at a read-only tree). When it
   exists we launch it directly; otherwise Playwright falls back to the
   browser installed by `npx playwright install chromium` (CI does this). */
const pinnedChromium =
    process.env.E2E_CHROMIUM_PATH || '/opt/hermes/tools/chromium-1254/chrome-linux64/chrome';
const launchOptions = fs.existsSync(pinnedChromium)
    ? { executablePath: pinnedChromium, args: ['--no-sandbox'] }
    : { args: ['--no-sandbox'] };

export default defineConfig({
    testDir: './e2e',
    testIgnore: /prod\.spec\.ts/,
    outputDir: 'test-results',
    timeout: 30_000,
    expect: { timeout: 5_000 },
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    workers: process.env.CI ? 2 : undefined,
    reporter: [['list']],
    use: {
        baseURL: 'http://127.0.0.1:3080',
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        launchOptions
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'], launchOptions }
        }
    ],
    webServer: {
        command: 'npm start',
        url: 'http://127.0.0.1:3080/',
        reuseExistingServer: true,
        timeout: 120_000
    }
});
