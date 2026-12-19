// Scenario pages (docs/06 section 5): each one opens by its URL, draws without console errors, does not scroll
// sideways, and survives one meaningful interaction. Runs on the three device projects (desktop mouse, tablet and
// phone touch). Run with `npm run test:scenarios`; needs the built playground (npm run build:play).
import { expect, test, type Page } from '@playwright/test';
import { PLAYGROUND } from '../../playwright.config';
import { ALL_SCENARIOS, type ScenarioId } from './ids';
import {
  centerOn,
  fitItem,
  expectNoHorizontalOverflow,
  idsOf,
  itemOf,
  mouseDrag,
  openScenario,
  screenOf,
  selectionOf,
  settle,
  touchOf,
  watchErrors,
  type Pt,
} from './helpers';

interface Ctx {
  page: Page;
  touch: boolean;
  width: number;
}
type Flow = (c: Ctx) => Promise<void>;

/** Errors the scenario is built to cause: the error board crashes one item on purpose. */
const EXPECTED: Partial<Record<ScenarioId, RegExp>> = { errors: /Synthetic crash/ };

async function tap(c: Ctx, p: Pt) {
  if (c.touch) await c.page.touchscreen.tap(p.x, p.y);
  else await c.page.mouse.click(p.x, p.y);
}

/** Drags an item from a point of its box by (dx, dy) screen pixels: long press on touch, mouse down elsewhere. */
async function dragBy(c: Ctx, from: Pt, dx: number, dy: number) {
  const to = { x: from.x + dx, y: from.y + dy };
  if (c.touch) await (await touchOf(c.page)).longPressDrag(from, to);
  else await mouseDrag(c.page, from, to);
  await settle(c.page, 100);
}

const pan = async (c: Ctx) => {
  const cam = async () =>
    JSON.stringify(
      await c.page.evaluate(() =>
        (window as unknown as { __pgScenario: { camera: { get(): object } } }).__pgScenario.camera.get(),
      ),
    );
  const before = await cam();
  const mid = { x: c.width / 2, y: 420 };
  if (c.touch) await (await touchOf(c.page)).pan(mid, { x: mid.x - 120, y: mid.y - 80 });
  else {
    await c.page.mouse.move(mid.x, mid.y);
    await c.page.mouse.wheel(120, 80);
  }
  await expect.poll(cam).not.toBe(before);
};

const select =
  (id: string, expectIds?: string[]): Flow =>
  async (c) => {
    await centerOn(c.page, id, 0.9);
    await tap(c, await screenOf(c.page, id, 0.5, 0.5));
    await expect.poll(() => selectionOf(c.page)).toEqual(expectIds ?? [id]);
  };

const FLOWS: Record<ScenarioId, Flow> = {
  'first-run': async ({ page }) => {
    await expect(page.locator('[data-pg="first-run"]')).toBeVisible();
    await page.getByRole('button', { name: 'Set up my board' }).click();
    await expect(page.locator('[data-pg="first-run"]')).toHaveCount(0);
  },
  working: select('wk-kpi'),
  planning: async (c) => {
    await centerOn(c.page, 'pl-progress', 0.9);
    const before = (await itemOf(c.page, 'pl-progress'))!;
    // the header is the handle of a data card
    const top = await screenOf(c.page, 'pl-progress', 0.35, 0);
    await dragBy(c, { x: top.x, y: top.y + 16 }, 90, 70);
    await expect.poll(async () => (await itemOf(c.page, 'pl-progress'))!.x).toBeGreaterThan(before.x + 40);
  },
  focus: async ({ page }) => {
    const opacity = (id: string) =>
      page
        .locator(`[data-jk="board-item"][data-id="${id}"]`)
        .first()
        .evaluate((e) => getComputedStyle(e).opacity);
    expect(await opacity('fc-note')).toBe('1');
    expect(Number(await opacity('fc-kpi'))).toBeLessThan(0.5);
    await page.getByRole('button', { name: 'Start the timer' }).click();
    await expect(page.getByRole('button', { name: 'Pause the timer' })).toBeVisible();
    await page.getByRole('button', { name: '1 min' }).click();
  },
  docking: async ({ page, width }) => {
    if (width < 900) {
      // docked windows live in a bottom sheet below 900 px
      await page.getByRole('button', { name: /^Left dock, \d+ docked/ }).click();
      const sheet = page.getByRole('dialog', { name: 'Left dock' });
      await expect(sheet).toBeVisible();
      await expect(sheet.locator('[data-jk="docked"]')).toHaveCount(2);
    } else {
      await expect(page.getByRole('region', { name: 'Left dock' })).toBeVisible();
      await expect(page.locator('[data-jk="docked"]')).toHaveCount(3);
      await page.locator('[data-jk="docked"][data-id="dk-links"]').getByRole('button', { name: 'Collapse' }).click();
      await expect.poll(async () => (await itemOf(page, 'dk-links'))?.fold).toBe(true);
    }
  },
  linking: select('row-0', ['row-0', 'row-1', 'row-2']),
  templates: async (c) => {
    const ids = (await idsOf(c.page)).filter((i) => i.startsWith('tpl-'));
    expect(ids.length).toBeGreaterThanOrEqual(8);
    expect(ids).toContain('tpl-kanban');
    // a frame's body belongs to its cells: its edge selects it
    await centerOn(c.page, 'tpl-kanban', 0.5);
    await tap(c, await screenOf(c.page, 'tpl-kanban', 0.5, 0.02));
    await expect.poll(() => selectionOf(c.page)).toEqual(['tpl-kanban']);
  },
  'tables-charts': async ({ page }) => {
    await fitItem(page, 'tc-viz-auto');
    const card = page.locator('[data-jk="board-item"][data-id="tc-viz-auto"]').first();
    await card.getByRole('radio', { name: 'Line' }).click();
    await expect(card.getByRole('radio', { name: 'Line' })).toBeChecked();
    await expect(card.getByRole('radio', { name: 'Auto' })).not.toBeChecked();
  },
  'media-web': async ({ page }) => {
    await fitItem(page, 'mw-web');
    const before = JSON.stringify((await itemOf(page, 'mw-web'))!.data);
    const card = page.locator('[data-jk="board-item"][data-id="mw-web"]').first();
    await card.getByRole('radio', { name: /^Mobile/ }).click();
    await expect.poll(async () => JSON.stringify((await itemOf(page, 'mw-web'))!.data)).not.toBe(before);
  },
  errors: async ({ page }) => {
    const crashed = page.locator('[data-jk="item-error"]');
    await expect(crashed).toHaveCount(1);
    await expect(crashed).toContainText('could not be shown');
    await crashed.getByRole('button', { name: 'Remove' }).click();
    await expect(crashed).toHaveCount(0);
    expect(await idsOf(page)).not.toContain('er-crash');
  },
  heavy: async (c) => {
    expect((await idsOf(c.page)).length).toBeGreaterThanOrEqual(500);
    await pan(c);
  },
  everything: async ({ page }) => {
    await expect(page.locator('[data-pg="master"] [data-jk="board"]')).toBeVisible();
    await page.waitForFunction(() => !!(window as unknown as { __pgMaster?: unknown }).__pgMaster);
    const n = await page.evaluate(
      () =>
        (window as unknown as { __pgMaster: { store: { getOrder(): string[] } } }).__pgMaster.store.getOrder().length,
    );
    expect(n).toBeGreaterThan(100);
  },
  notes: async (c) => {
    // a loose sticky dropped on a note becomes one of its sub-notes. Both must be on screen and clear of the edge-pan
    // band (holding a card near the window's edge pans the board, D-117), so centre between them, on the note's steps
    await centerOn(c.page, 's-n1-step2', 0.9);
    const from = await screenOf(c.page, 'loose-0', 0.5, 0.5);
    const target = await screenOf(c.page, 's-n1-task', 0.5, 0.5);
    await dragBy(c, from, target.x - from.x, target.y - from.y);
    await expect.poll(async () => (await itemOf(c.page, 'loose-0'))?.parent?.id).toBe('s-n1-task');
  },
  'drop-in': async (c) => {
    // a loose sticky dropped on the Kanban lands in a column; both must be on screen, so zoom out to fit them
    await c.page.evaluate(() => {
      const rt = (
        window as unknown as {
          __pgScenario: { camera: { viewport(): { w: number; h: number }; set(c: object): void } };
        }
      ).__pgScenario;
      const v = rt.camera.viewport();
      const z = Math.min(v.w / 2300, v.h / 1000);
      rt.camera.set({ x: 20, y: v.h / 2 - 450 * z, z });
    });
    await settle(c.page, 150);
    const a = await screenOf(c.page, 'drop-note-0', 0.5, 0.5);
    const b = await screenOf(c.page, 'kanban', 0.5, 0.6);
    await dragBy(c, a, b.x - a.x, b.y - a.y);
    await expect.poll(async () => (await itemOf(c.page, 'drop-note-0'))?.parent?.id).toBe('kanban');
  },
  dense: pan,
  legacy: select('lg-s1'),
  'app-shell': async ({ page, width }) => {
    if (width < 1024) {
      await page.getByRole('button', { name: 'Show the left sidebar' }).click();
      await expect(page.getByRole('dialog', { name: 'Left panels' })).toBeVisible();
      await page.keyboard.press('Escape');
    }
    await page.getByRole('button', { name: 'Add to board' }).click();
    await page
      .getByRole('dialog', { name: 'Add to the board' })
      .getByRole('button', { name: /Section/ })
      .click();
    await expect(page.locator('[data-pg="picked"]')).toHaveText('Picked Section');
    // on a phone the dock folds the tools into a menu
    if (width >= 640) {
      await page.getByRole('button', { name: 'Draw' }).click();
      await expect(page.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'true');
    }
  },
  dashboard: async ({ page, width }) => {
    const count = async () =>
      Number(((await page.locator('[data-pg="table-title"]').innerText()).match(/\d+/) ?? ['0'])[0]);
    const total = await count();
    expect(total).toBe(64);
    if (width < 640) {
      await page.getByRole('button', { name: /^Filters/ }).click();
      const sheet = page.getByRole('dialog', { name: 'Filters' });
      await sheet.getByRole('button', { name: /Pending/ }).click();
      await sheet.getByRole('button', { name: /^Show \d+ results$/ }).click();
    } else {
      await page
        .getByRole('group', { name: 'Status' })
        .getByRole('button', { name: /Pending/ })
        .click();
    }
    await expect.poll(count).toBeLessThan(total);
    expect(await count()).toBeGreaterThan(0);
    // the table rows follow the count, and the search narrows it again
    await page.getByRole('searchbox', { name: 'Search' }).fill('zzzz-no-match');
    await expect.poll(count).toBe(0);
  },
  forms: async ({ page }) => {
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Use at least 2 characters')).toBeVisible();
    await expect(page.getByText('Enter a valid email address')).toBeVisible();
    await page.getByLabel(/^Name/).fill('Maya Example');
    await page.getByLabel(/^Email/).fill('maya@example.com');
    await page.getByRole('combobox', { name: /^Team/ }).click();
    await page.getByRole('option', { name: 'Design' }).click();
    await page.getByText('I accept the terms').click();
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.locator('[data-pg="saved"]')).toHaveText('Saved Maya Example (maya@example.com)');
  },
  surfaces: async ({ page }) => {
    await page.getByRole('tab', { name: 'Onboarding' }).click();
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    await expect(page.getByRole('dialog', { name: 'Jody thinks with your own AI key' })).toBeVisible({ timeout: 4000 });
    await page.getByLabel('API key', { exact: true }).fill('sk-ant-api03-0123456789');
    await page.getByRole('button', { name: 'Add key' }).click();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await expect(page.getByRole('dialog', { name: "You're all set" })).toBeVisible({ timeout: 6000 });
    await page.getByRole('button', { name: 'Go to my board' }).click();
    await expect(page.locator('[data-pg="onboarding-done"]')).toHaveText('The board is open.');
    await page.getByRole('tab', { name: 'Organization' }).click();
    await page.getByRole('textbox', { name: 'Invite by email' }).fill('kim@example.com');
    await page.getByRole('button', { name: 'Invite' }).click();
    await expect(page.getByText('https://example.org/join/kim')).toBeVisible();
  },
  chat: async ({ page }) => {
    const log = page.getByRole('log');
    await expect(log).toContainText('Draft a short reply');
    await page.getByRole('textbox', { name: 'Message Jody' }).fill('Plan my week');
    await page.keyboard.press('Enter');
    await expect(log).toContainText('Plan my week');
    await expect(log).toContainText('First point', { timeout: 5000 });
  },
  overlays: async ({ page }) => {
    const status = page.locator('[data-pg="overlay-log"]');
    await page.getByRole('button', { name: 'Open dialog' }).click();
    const dialog = page.getByRole('dialog', { name: 'Invite people' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: 'Show a toast' }).click();
    await expect(page.getByText('Page deleted')).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(status).toHaveText('Ran: undo delete');
    await page.getByRole('button', { name: 'Open bottom sheet' }).click();
    await page.getByRole('button', { name: 'Archive' }).click();
    await expect(status).toHaveText('Ran: archive');
    await page.getByRole('button', { name: /^Command bar/ }).click();
    await page.getByRole('combobox').fill('tidy');
    await page.keyboard.press('Enter');
    await expect(status).toHaveText('Ran: tidy the board');
  },
};

test.describe('scenarios @scenario', () => {
  test('the playground index lists every scenario with its URL', async ({ page }) => {
    await page.goto(`${PLAYGROUND}/#/scenarios`);
    const links = page.locator('[data-pg="scenarios"] a[data-scenario]');
    await expect(links).toHaveCount(ALL_SCENARIOS.length);
    const ids = await links.evaluateAll((els) => els.map((e) => e.getAttribute('data-scenario')));
    expect(ids.sort()).toEqual([...ALL_SCENARIOS].sort());
    await links.first().click();
    await expect(page.locator('[data-pg="scenario-host"]')).toBeAttached();
  });

  test('an unknown scenario says so', async ({ page }) => {
    await page.goto(`${PLAYGROUND}/#/s/nope`);
    await expect(page.locator('[data-pg="unknown-scenario"]')).toBeVisible();
  });

  for (const id of ALL_SCENARIOS) {
    test(`${id}: loads clean, fits the width, one interaction`, async ({ page, isMobile }, info) => {
      const errors = watchErrors(page);
      const width = page.viewportSize()!.width;
      await openScenario(page, id);
      await expectNoHorizontalOverflow(page);
      await FLOWS[id]({ page, touch: isMobile, width });
      await settle(page, 300);
      await expectNoHorizontalOverflow(page);
      const allowed = EXPECTED[id];
      const real = errors.filter((e) => !(allowed && allowed.test(e)));
      expect(real, `console errors on ${info.project.name}`).toEqual([]);
    });
  }
});
