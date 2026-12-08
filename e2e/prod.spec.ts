import { test, expect } from '@playwright/test';
import { watchConsole, expectNoHorizontalOverflow } from './support';

/* Production smoke tests: read-only. No analysis, no import, no OSM calls.
   Each page is checked for status, title, main navigation and layout at both
   desktop and mobile widths. Screenshots land in test-results/. */

const pages = [
    { path: '/', title: /Avinox Calc/, heading: /Rider Variables/ },
    { path: '/welcome', title: /Avinox Calc/, heading: /Tune the motor/ }
] as const;

for (const target of pages) {
    test.describe(`prod ${target.path}`, () => {
        test(`smoke: status, title and heading`, async ({ page }) => {
            const errors = watchConsole(page);
            const response = await page.goto(target.path);

            expect(response?.status(), `${target.path} must answer 200`).toBe(200);
            await expect(page).toHaveTitle(target.title);
            await expect(page.getByRole('heading', { name: target.heading }).first()).toBeVisible();
            await expect(page.locator('header').first()).toBeVisible();

            const links = page.locator('a[href]');
            expect(await links.count()).toBeGreaterThan(0);

            const label = target.path === '/' ? 'home' : 'welcome';
            await page.screenshot({
                path: `test-results/prod/prod-${label}-1440x900.png`
            });
            expect(errors, errors.join('\n')).toEqual([]);
        });
    });
}

test.describe('prod primary links', () => {
    test('home tabs and welcome CTA point at the app', async ({ page }) => {
        const errors = watchConsole(page);

        await page.goto('/');
        await expect(page.getByRole('tab', { name: 'Tuner' })).toBeVisible();
        await expect(page.getByRole('tab', { name: 'Routes & Calibration' })).toBeVisible();

        await page.goto('/welcome');
        const cta = page.getByRole('link', { name: /Open the app/ }).first();
        await expect(cta).toBeVisible();
        const href = await cta.getAttribute('href');
        expect(href === '/' || href === '/index.html').toBeTruthy();
        await expect(page.getByRole('link', { name: /Source on GitHub/ })).toHaveAttribute(
            'href',
            /github\.com\/lucad87\/avinox-setup-app/
        );

        expect(errors, errors.join('\n')).toEqual([]);
    });
});

test.describe('prod responsive', () => {
    for (const viewport of [
        { width: 1440, height: 900, label: 'desktop' },
        { width: 390, height: 844, label: 'mobile' }
    ]) {
        test(`both pages fit ${viewport.width}x${viewport.height}`, async ({ page }) => {
            await page.setViewportSize({ width: viewport.width, height: viewport.height });
            const errors = watchConsole(page);

            for (const target of pages) {
                const response = await page.goto(target.path);
                expect(response?.status(), `${target.path} must answer 200`).toBe(200);
                await expect(page.locator('header').first()).toBeVisible();
                await expectNoHorizontalOverflow(page);
            }

            await page.goto('/');
            await page.screenshot({
                path: `test-results/prod/prod-home-${viewport.width}x${viewport.height}.png`
            });
            await page.goto('/welcome');
            await page.screenshot({
                path: `test-results/prod/prod-welcome-${viewport.width}x${viewport.height}.png`
            });
            expect(errors, errors.join('\n')).toEqual([]);
        });
    }
});
