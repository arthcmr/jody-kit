// Screenshot baselines: every playground scenario, the master board regions, and one representative Storybook story per
// module, on the desktop, tablet and phone projects.
//
// Baselines are LOCAL, recorded on macOS (files end in -darwin.png) and are not portable to Linux or Windows runners;
// a Docker baseline runner is a later step (docs/06 section 4). Regenerate with:
//   npm run build:play && npm run build:storybook && npx playwright test e2e/visual --update-snapshots
//
// Determinism: the playground seeds its data and runs on a fixed clock (FIXED_NOW), the page clock is pinned as well,
// motion is reduced, animations are disabled by the screenshot assertion, the caret is hidden, fonts are awaited, and
// the web window's example.org page is served from a fixed stand-in (no network).
import { expect, test, type Page } from '@playwright/test';
import { PLAYGROUND } from '../../playwright.config';
import { openStory } from '../helpers';
import { ALL_SCENARIOS } from '../scenarios/ids';
import { openScenario, settle, type Look } from '../scenarios/helpers';

// Tighter than the project default (0.01): a mostly blank canvas hides a moved card under 1% of its pixels.
const TIGHT = { maxDiffPixelRatio: 0.002 };

const FIXED = new Date('2026-01-15T12:00:00-08:00');

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(FIXED);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

/** Hides carets and blur effects that a screenshot would catch mid-blink; the assertion also hides the caret. */
async function still(page: Page): Promise<void> {
  await page.addStyleTag({ content: '*{caret-color:transparent!important;scroll-behavior:auto!important}' });
  await page.evaluate(() => document.fonts.ready);
  await settle(page, 300);
}

// ----------------------------------------------------------------------------------------------- scenarios

/** Dark theme is covered on the scenarios where colour decisions matter most (board fills, charts, forms, overlays). */
const DARK = new Set(['working', 'tables-charts', 'templates', 'app-shell', 'dashboard', 'forms', 'chat', 'overlays']);

for (const id of ALL_SCENARIOS) {
  const looks: [string, Look][] = [['light', { motion: 'reduced' }]];
  if (DARK.has(id)) looks.push(['dark', { theme: 'dark', motion: 'reduced' }]);
  for (const [name, look] of looks) {
    test(`scenario ${id} ${name} @visual`, async ({ page }) => {
      await openScenario(page, id, look);
      await still(page);
      await expect(page).toHaveScreenshot(`scenario-${id}-${name}.png`, { fullPage: false, ...TIGHT });
    });
  }
}

// ----------------------------------------------------------------------------------------------- master board

const REGIONS = ['region-notes', 'region-containers', 'region-media', 'region-data', 'region-cards', 'region-states'];

for (const region of REGIONS) {
  test(`master board ${region} @visual`, async ({ page }) => {
    await stubAndOpenMaster(page);
    // the jump menu sits in the toolbar on wide screens and in the Settings sheet below 1280 px
    const select = page.getByLabel('Jump to');
    if (!(await select.isVisible())) await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await select.selectOption(region);
    // close the settings sheet again so only the board is in the picture
    if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
    await still(page);
    await expect(page).toHaveScreenshot(`master-${region}.png`, TIGHT);
  });
}

async function stubAndOpenMaster(page: Page): Promise<void> {
  await page.route(/^https?:\/\/(?!localhost)[^/]*example\.(org|com|net)/, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><body>Synthetic page</body>',
    }),
  );
  await page.goto(`${PLAYGROUND}/#/master?motion=reduced`);
  await page.waitForFunction(() => !!(window as unknown as { __pgMaster?: unknown }).__pgMaster);
}

// ----------------------------------------------------------------------------------------------- stories

/** One representative story per module (the module is the first part of the Storybook title). */
const STORIES: Record<string, string> = {
  foundations: 'foundations-colors--tokens',
  primitives: 'primitives-button--variants',
  forms: 'forms-field--states',
  filters: 'filters-controls--chips',
  overlays: 'overlays-modal--open',
  feedback: 'feedback-notice--tones',
  shortcuts: 'overlays-keys--table',
  navigation: 'navigation-topbar--desktop',
  charts: 'charts-barchart--vertical',
  table: 'table-simpletable--default',
  chat: 'chat-message--jody',
  board: 'board-board--basic',
  'board-chrome': 'board-chrome-all-chrome--default',
  items: 'items-notes-sticky--colors',
  widgets: 'widgets-data-kpi--filled',
  agent: 'agent-agentcursor--idle',
  icons: 'icons-gallery--all',
  surfaces: 'surfaces-settingspage--default',
  devtools: 'dev-tools-capabilitytable--default',
  'items-section-dark': 'items-containers-section--each-tint',
};

for (const [module, id] of Object.entries(STORIES)) {
  test(`story ${module} @visual`, async ({ page }) => {
    await openStory(page, id, module === 'items-section-dark' ? { theme: 'dark' } : {});
    await still(page);
    await expect(page).toHaveScreenshot(`story-${module}.png`, TIGHT);
  });
}
