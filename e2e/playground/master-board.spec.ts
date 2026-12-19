import { expect, test, type Page } from '@playwright/test';
import { PLAYGROUND } from '../../playwright.config';

// The master board exposes its runtime as window.__pgMaster (playground only) so specs can read the store.
type Pt = { x: number; y: number };

async function open(page: Page, errors: string[]) {
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${PLAYGROUND}/`);
  await expect(page.locator('[data-pg-page="master"] [data-jk="board"]')).toBeVisible();
  await page.waitForFunction(() => !!(window as unknown as { __pgMaster?: unknown }).__pgMaster);
}

/** The jump menu sits in the toolbar on wide screens and in the Settings sheet below 1280 px. */
async function jump(page: Page, region: string) {
  const select = page.getByLabel('Jump to');
  if (!(await select.isVisible())) await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await select.selectOption(region);
}

const camera = (page: Page) =>
  page.evaluate(() => {
    const rt = (window as unknown as { __pgMaster: { camera: { get(): { x: number; y: number; z: number } } } })
      .__pgMaster;
    return rt.camera.get();
  });

const screenOf = (page: Page, id: string) =>
  page.evaluate((id): Pt => {
    const rt = (
      window as unknown as {
        __pgMaster: {
          boxOf(id: string): { x: number; y: number; w: number; h: number };
          camera: { worldToScreen(p: Pt): Pt };
        };
      }
    ).__pgMaster;
    const b = rt.boxOf(id);
    return rt.camera.worldToScreen({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  }, id);

const itemAt = (page: Page, id: string) =>
  page.evaluate((id) => {
    const it = (
      window as unknown as { __pgMaster: { store: { getItem(id: string): { x: number; y: number } | undefined } } }
    ).__pgMaster.store.getItem(id);
    return it ? { x: it.x, y: it.y } : null;
  }, id);

test.describe('Playground master board', () => {
  test('loads without console errors and holds every registered type', async ({ page }) => {
    const errors: string[] = [];
    await open(page, errors);
    const { missing, count } = await page.evaluate(() => {
      const rt = (
        window as unknown as {
          __pgMaster: {
            widgets(): readonly { type: string }[];
            store: { getOrder(): readonly string[]; getItem(id: string): { type: string } | undefined };
          };
        }
      ).__pgMaster;
      const have = new Set(rt.store.getOrder().map((id) => rt.store.getItem(id)?.type));
      const types = rt.widgets().map((w) => w.type);
      return { missing: types.filter((t) => !have.has(t)), count: rt.store.getOrder().length };
    });
    expect(missing).toEqual([]);
    expect(count).toBeGreaterThan(100);
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });

  test('jumps to a region', async ({ page }) => {
    const errors: string[] = [];
    await open(page, errors);
    const before = await camera(page);
    await jump(page, 'region-cards');
    await expect
      .poll(async () => JSON.stringify(await camera(page)), { timeout: 3000 })
      .not.toBe(JSON.stringify(before));
    // the region's centre ends up on screen
    await page.waitForTimeout(800);
    const c = await screenOf(page, 'region-cards');
    const vp = page.viewportSize()!;
    expect(c.x).toBeGreaterThan(0);
    expect(c.x).toBeLessThan(vp.width);
    expect(c.y).toBeGreaterThan(0);
    expect(c.y).toBeLessThan(vp.height);
    expect(errors).toEqual([]);
  });

  test('drags a sticky', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse drag; touch is covered by the board specs');
    const errors: string[] = [];
    await open(page, errors);
    await jump(page, 'region-notes');
    await page.waitForTimeout(900);
    const before = await itemAt(page, 'notes-big');
    const p = await screenOf(page, 'notes-big');
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 6, p.y + 6, { steps: 3 });
    await page.mouse.move(p.x + 120, p.y + 90, { steps: 12 });
    await page.mouse.up();
    await expect.poll(() => itemAt(page, 'notes-big')).not.toEqual(before);
    const after = (await itemAt(page, 'notes-big'))!;
    expect(after.x).toBeGreaterThan(before!.x);
    expect(after.y).toBeGreaterThan(before!.y);
    expect(errors).toEqual([]);
  });

  test.describe('board pieces from jody-kit/board/full', () => {
    test.skip(({ isMobile }) => isMobile, 'mouse gestures; the sheets layout is covered by the board-full stories');

    const dockOf = (page: Page, id: string) =>
      page.evaluate(
        (id) =>
          (
            window as unknown as {
              __pgMaster: { store: { getItem(id: string): { dock?: { side: string } } | undefined } };
            }
          ).__pgMaster.store.getItem(id)?.dock?.side ?? null,
        id,
      );
    const count = (page: Page) =>
      page.evaluate(
        () =>
          (
            window as unknown as { __pgMaster: { store: { getOrder(): readonly string[] } } }
          ).__pgMaster.store.getOrder().length,
      );
    const centre = (page: Page, id: string) =>
      page.evaluate(
        (id) =>
          (
            window as unknown as { __pgMaster: { camera: { centerOn(id: string, o: object): void } } }
          ).__pgMaster.camera.centerOn(id, { zoom: 0.9, animate: false }),
        id,
      );
    async function drag(page: Page, a: Pt, b: Pt) {
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(a.x + 6, a.y + 6, { steps: 3 });
      await page.mouse.move(b.x, b.y, { steps: 16 });
      await page.waitForTimeout(150);
      await page.mouse.up();
    }

    test('docks a card at the left edge and floats it back', async ({ page }) => {
      const errors: string[] = [];
      await open(page, errors);
      await centre(page, 'w-note');
      await page.waitForTimeout(200);
      const vp = page.viewportSize()!;
      await drag(page, await screenOf(page, 'w-note'), { x: 14, y: vp.height / 2 });
      await expect.poll(() => dockOf(page, 'w-note')).toBe('left');
      const win = page.locator('[data-jk="docked"][data-id="w-note"]');
      await expect(win).toBeVisible();
      const hb = (await win.locator('[data-jk-part="header"]').first().boundingBox())!;
      await drag(page, { x: hb.x + 60, y: hb.y + hb.height / 2 }, { x: vp.width / 2, y: vp.height / 2 });
      await expect.poll(() => dockOf(page, 'w-note')).toBeNull();
      await expect(win).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test('runs a right-click menu action above the handles', async ({ page }) => {
      const errors: string[] = [];
      await open(page, errors);
      await centre(page, 'w-kpi');
      await page.waitForTimeout(200);
      const n = await count(page);
      const p = await screenOf(page, 'w-kpi');
      await page.mouse.click(p.x, p.y, { button: 'right' });
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await menu.getByRole('menuitem', { name: /Duplicate/ }).click();
      await expect.poll(() => count(page)).toBe(n + 1);
      expect(errors).toEqual([]);
    });

    test('pans from the mini map, and the wheel over it leaves the board alone', async ({ page }) => {
      const errors: string[] = [];
      await open(page, errors);
      const map = page.locator('[data-jk="minimap"]').first();
      await expect(map).toBeVisible();
      const mb = (await map.boundingBox())!;
      const before = await camera(page);
      await page.mouse.move(mb.x + mb.width / 2, mb.y + mb.height / 2);
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(250);
      expect(await camera(page)).toEqual(before);
      await page.mouse.click(mb.x + mb.width * 0.85, mb.y + mb.height * 0.85);
      await expect
        .poll(async () => JSON.stringify(await camera(page)), { timeout: 3000 })
        .not.toBe(JSON.stringify(before));
      expect(errors).toEqual([]);
    });
  });
});
