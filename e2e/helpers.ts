import type { Page } from '@playwright/test';

/** Story id format: "<title kebab>--<export kebab>", e.g. title "Primitives/Button", export Variants -> primitives-button--variants. */
export async function openStory(page: Page, id: string, globals: Record<string, string> = {}) {
  const g = Object.entries(globals)
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
  await page.goto(`/iframe.html?id=${id}&viewMode=story${g ? `&globals=${encodeURIComponent(g)}` : ''}`);
  await page.locator('#storybook-root > *').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}
