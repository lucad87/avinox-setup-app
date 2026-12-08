import { test, expect } from '@playwright/test';
import { watchConsole, expectNoHorizontalOverflow } from './support';

/* Local end-to-end coverage: read-only navigation, tabs and theme.
   Nothing here submits an analysis, imports a file or calls OSM. */

test.use({ viewport: { width: 1440, height: 900 } });

test.describe('Tuner page', () => {
    test('loads with title, nav and tuner heading', async ({ page }) => {
        const errors = watchConsole(page);
        const response = await page.goto('/');

        expect(response?.status()).toBe(200);
        await expect(page).toHaveTitle('Avinox Calc');
        await expect(page.getByRole('tablist', { name: 'Avinox Calc workspaces' })).toBeVisible();
        await expect(page.getByRole('tab', { name: 'Tuner' })).toBeVisible();
        await expect(page.getByRole('tab', { name: 'Routes & Calibration' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Rider Variables' })).toBeVisible();

        await page.screenshot({ path: 'test-results/screenshots/local-home-1440x900.png' });
        expect(errors, errors.join('\n')).toEqual([]);
    });

    test('switches between Tuner and Routes & Calibration', async ({ page }) => {
        const errors = watchConsole(page);
        await page.goto('/');

        const tunerTab = page.getByRole('tab', { name: 'Tuner' });
        const routeTab = page.getByRole('tab', { name: 'Routes & Calibration' });

        await expect(tunerTab).toHaveAttribute('aria-selected', 'true');
        await routeTab.click();

        await expect(routeTab).toHaveAttribute('aria-selected', 'true');
        await expect(tunerTab).toHaveAttribute('aria-selected', 'false');
        await expect(page.locator('#tabRoute')).toBeVisible();
        await expect(page.locator('#tabCalc')).toBeHidden();
        await expect(page.getByRole('tab', { name: 'Plan a route' })).toBeVisible();

        await tunerTab.click();
        await expect(page.locator('#tabCalc')).toBeVisible();
        await expect(page.locator('#tabRoute')).toBeHidden();

        expect(errors, errors.join('\n')).toEqual([]);
    });

    test('toggles the theme and remembers the choice', async ({ page }) => {
        const errors = watchConsole(page);
        await page.goto('/');

        const html = page.locator('html');
        const toggle = page.locator('#themeToggle');
        await expect(html).toHaveAttribute('data-theme', 'light');

        await toggle.click();
        await expect(html).toHaveAttribute('data-theme', 'dark');
        await expect(toggle).toHaveAttribute('aria-label', 'Switch to light mode');
        await expect(toggle.locator('.tt-label')).toHaveText('Light');
        expect(await page.evaluate(() => localStorage.getItem('avinox-theme'))).toBe('dark');
        await page.screenshot({ path: 'test-results/screenshots/local-home-dark-1440x900.png' });

        await toggle.click();
        await expect(html).toHaveAttribute('data-theme', 'light');
        expect(await page.evaluate(() => localStorage.getItem('avinox-theme'))).toBe('light');

        expect(errors, errors.join('\n')).toEqual([]);
    });
});

test.describe('Welcome page', () => {
    test('loads with title, hero heading and primary link', async ({ page }) => {
        const errors = watchConsole(page);
        const response = await page.goto('/welcome');

        expect(response?.status()).toBe(200);
        await expect(page).toHaveTitle(/Avinox Calc/);
        await expect(
            page.getByRole('heading', { name: /Tune the motor\. Plan the ride\./ })
        ).toBeVisible();
        await expect(page.getByRole('link', { name: /Open the app/ }).first()).toBeVisible();
        await expect(page.getByRole('link', { name: /Source on GitHub/ })).toBeVisible();

        await page.screenshot({
            path: 'test-results/screenshots/local-welcome-1440x900.png',
            fullPage: true
        });
        expect(errors, errors.join('\n')).toEqual([]);
    });
});

test.describe('Responsive layout', () => {
    for (const viewport of [
        { width: 1440, height: 900, label: 'desktop' },
        { width: 390, height: 844, label: 'mobile' }
    ]) {
        test(`Tuner fits ${viewport.width}x${viewport.height}`, async ({ page }) => {
            await page.setViewportSize({ width: viewport.width, height: viewport.height });
            const errors = watchConsole(page);
            const response = await page.goto('/');

            expect(response?.status()).toBe(200);
            await expect(page.getByRole('tablist', { name: 'Avinox Calc workspaces' })).toBeVisible();
            await expect(page.locator('#themeToggle')).toBeVisible();
            await expectNoHorizontalOverflow(page);

            await page.screenshot({
                path: `test-results/screenshots/local-home-${viewport.width}x${viewport.height}.png`
            });
            expect(errors, errors.join('\n')).toEqual([]);
        });

        test(`Welcome fits ${viewport.width}x${viewport.height}`, async ({ page }) => {
            await page.setViewportSize({ width: viewport.width, height: viewport.height });
            const errors = watchConsole(page);
            const response = await page.goto('/welcome');

            expect(response?.status()).toBe(200);
            await expect(page.getByRole('heading', { name: /Tune the motor/ })).toBeVisible();
            await expectNoHorizontalOverflow(page);

            await page.screenshot({
                path: `test-results/screenshots/local-welcome-${viewport.width}x${viewport.height}.png`
            });
            expect(errors, errors.join('\n')).toEqual([]);
        });
    }
});
