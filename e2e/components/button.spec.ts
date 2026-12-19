import { expect, test } from '@playwright/test';
import { openStory } from '../helpers';

test.describe('Button story', () => {
  test('renders every variant and responds to clicks', async ({ page }) => {
    await openStory(page, 'primitives-button--variants');
    const buttons = page.locator('[data-jk="button"]');
    await expect(buttons).toHaveCount(16);
    const primary = buttons.first();
    await expect(primary).toHaveAttribute('data-variant', 'primary');
    await primary.click();
  });

  test('dark theme applies through the toolbar global', async ({ page }) => {
    await openStory(page, 'primitives-button--primary', { theme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('variants look @visual', async ({ page }) => {
    await openStory(page, 'primitives-button--variants');
    await expect(page.locator('#storybook-root')).toHaveScreenshot('button-variants.png');
  });
});
