// Touch flows on the board (tablet and phone projects): one-finger pan, pinch zoom, tap to select, long-press drag of a
// card, the selection bar, and the docked items sheet. Touch is sent through the DevTools protocol (helpers.touchOf), so
// the board sees real touch pointer events. Needs the built playground (npm run build:play).
import { expect, test } from '@playwright/test';
import {
  cameraOf,
  centerOn,
  emptySpot,
  fitItem,
  itemOf,
  openScenario,
  screenOf,
  selectionOf,
  settle,
  touchOf,
  watchErrors,
} from './helpers';

test.describe('touch @scenario', () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, 'touch flows run on the tablet and phone projects');
  });

  test('one finger on the canvas pans the board', async ({ page }) => {
    const errors = watchErrors(page);
    await openScenario(page, 'notes');
    const touch = await touchOf(page);
    const before = await cameraOf(page);
    const a = await emptySpot(page);
    await touch.pan(a, { x: a.x + 60, y: a.y + 90 });
    await expect.poll(async () => (await cameraOf(page)).x).toBeGreaterThan(before.x + 30);
    const after = await cameraOf(page);
    expect(after.y).toBeGreaterThan(before.y + 50);
    expect(after.z).toBeCloseTo(before.z, 5);
    expect(errors).toEqual([]);
  });

  test('two fingers pinch to zoom, and spread zooms in', async ({ page }) => {
    await openScenario(page, 'notes');
    const touch = await touchOf(page);
    const vp = page.viewportSize()!;
    const c = { x: vp.width / 2, y: vp.height / 2 };
    const z0 = (await cameraOf(page)).z;
    await touch.pinch(c, 60, 200);
    await expect.poll(async () => (await cameraOf(page)).z).toBeGreaterThan(z0 * 1.5);
    const z1 = (await cameraOf(page)).z;
    await touch.pinch(c, 220, 80);
    await expect.poll(async () => (await cameraOf(page)).z).toBeLessThan(z1 * 0.8);
  });

  test('a tap selects a card, a tap on the canvas clears, the selection bar shows', async ({ page }) => {
    await openScenario(page, 'working');
    const touch = await touchOf(page);
    await fitItem(page, 'wk-kpi', 0.9);
    await touch.tap(await screenOf(page, 'wk-kpi'));
    await expect.poll(() => selectionOf(page)).toEqual(['wk-kpi']);
    await expect(page.locator('[data-jk="selection-bar"]').first()).toBeVisible();
    await touch.tap(await emptySpot(page));
    await expect.poll(() => selectionOf(page)).toEqual([]);
  });

  test('a long press lifts a sticky and a drag moves it; a quick drag pans instead', async ({ page }) => {
    await openScenario(page, 'notes');
    const touch = await touchOf(page);
    await centerOn(page, 'loose-1', 0.9);
    const before = (await itemOf(page, 'loose-1'))!;
    const cam0 = await cameraOf(page);
    const from = await screenOf(page, 'loose-1');
    // before the hold time the finger pans the board and leaves the card where it is
    await touch.pan(from, { x: from.x + 40, y: from.y + 30 });
    await settle(page, 100);
    expect((await itemOf(page, 'loose-1'))!.x).toBe(before.x);
    expect((await cameraOf(page)).x).toBeGreaterThan(cam0.x + 20);
    // held 480 ms, the same finger carries the card
    const from2 = await screenOf(page, 'loose-1');
    const cam1 = await cameraOf(page);
    await touch.longPressDrag(from2, { x: from2.x + 70, y: from2.y + 50 });
    await expect.poll(async () => (await itemOf(page, 'loose-1'))!.x).toBeGreaterThan(before.x + 30);
    const moved = (await itemOf(page, 'loose-1'))!;
    expect(moved.y).toBeGreaterThan(before.y + 20);
    expect((await cameraOf(page)).x).toBeCloseTo(cam1.x, 3);
  });

  test('a long press drags a card into a Kanban column', async ({ page }) => {
    await openScenario(page, 'drop-in');
    const touch = await touchOf(page);
    await page.evaluate(() => {
      const rt = (
        window as unknown as {
          __pgScenario: { camera: { viewport(): { w: number; h: number }; set(c: object): void } };
        }
      ).__pgScenario;
      const v = rt.camera.viewport();
      const z = Math.min(v.w / 2300, v.h / 1000);
      rt.camera.set({ x: 20, y: v.h / 2 - 450 * z, z });
    });
    await settle(page, 150);
    const a = await screenOf(page, 'drop-note-1');
    const b = await screenOf(page, 'kanban', 0.5, 0.6);
    await touch.longPressDrag(a, b, 480, 20);
    await expect.poll(async () => (await itemOf(page, 'drop-note-1'))?.parent?.id).toBe('kanban');
  });

  test('the docked items open in a sheet and close again', async ({ page }) => {
    const width = page.viewportSize()!.width;
    test.skip(width >= 900, 'docked windows are sidebars at 900 px and up');
    await openScenario(page, 'docking');
    const touch = await touchOf(page);
    const open = page.getByRole('button', { name: /^Left dock, \d+ docked/ });
    const box = (await open.boundingBox())!;
    await touch.tap({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    const sheet = page.getByRole('dialog', { name: 'Left dock' });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('[data-jk="docked"]')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
  });

  test('the zoom buttons work with a finger', async ({ page }) => {
    await openScenario(page, 'working');
    const touch = await touchOf(page);
    const z0 = (await cameraOf(page)).z;
    const zin = page.getByRole('button', { name: /^Zoom in/ }).first();
    const b = (await zin.boundingBox())!;
    await touch.tap({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
    await expect.poll(async () => (await cameraOf(page)).z).toBeGreaterThan(z0);
  });
});
