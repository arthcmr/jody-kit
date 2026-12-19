import { expect, test } from '@playwright/test';
import { PLAYGROUND } from '../../playwright.config';

test.describe('Playground shell', () => {
  test('switches pages and theme', async ({ page }) => {
    await page.goto(`${PLAYGROUND}/`);
    await expect(page.locator('[data-pg="shell"]')).toBeVisible();
    // board items can render markdown headings, so find the page heading by name
    await expect(page.getByRole('heading', { level: 1, name: 'Master board' })).toBeAttached();
    // the master board's nav shows page buttons on wide screens and a Page select below 900 px
    const pageButton = page.getByRole('button', { name: 'Two boards' });
    if (await pageButton.isVisible()) await pageButton.click();
    else await page.locator('[data-pg-switch="page"]').selectOption('two-boards');
    await expect(page.locator('[data-pg-page="two-boards"]')).toBeVisible();
    await page.getByLabel('Theme').selectOption('dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByLabel('Device').selectOption('phone');
    await expect(page.locator('[data-pg="device-frame"]')).toHaveCSS('width', '390px');
  });
});
