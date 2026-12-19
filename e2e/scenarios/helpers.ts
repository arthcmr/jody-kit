// Shared helpers for the scenario, touch and visual specs: opening a scenario by its URL, collecting console errors,
// the overflow check, board geometry through window.__pgScenario, and touch gestures through the DevTools protocol
// (Playwright has no touch drag or pinch of its own).
import { expect, type CDPSession, type Page } from '@playwright/test';
import { PLAYGROUND } from '../../playwright.config';

export interface Pt {
  x: number;
  y: number;
}

export interface Look {
  theme?: 'light' | 'dark';
  accent?: 'blue' | 'orange';
  canvas?: 'default' | 'warm';
  motion?: 'reduced';
}

/** Console errors and uncaught exceptions of a page, collected from the moment this is called. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

export const scenarioUrl = (id: string, look: Look = {}): string => {
  const q = new URLSearchParams();
  if (look.theme) q.set('theme', look.theme);
  if (look.accent) q.set('accent', look.accent);
  if (look.canvas) q.set('canvas', look.canvas);
  if (look.motion) q.set('motion', look.motion);
  const s = q.toString();
  return `${PLAYGROUND}/#/s/${id}${s ? `?${s}` : ''}`;
};

/** Opens a scenario and waits until it has drawn (boards flag `data-pg-ready`, screens render their host). */
export async function openScenario(page: Page, id: string, look: Look = {}): Promise<void> {
  await stubExternal(page);
  await page.goto('about:blank');
  await page.goto(scenarioUrl(id, look));
  const host = page.locator(`[data-pg="scenario-host"][data-pg-scenario-id="${id}"]`);
  await host.waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  if ((await host.getAttribute('data-pg-kind')) === 'board' || id === 'app-shell') {
    await page.locator('[data-pg-scenario-root][data-pg-ready="true"], [data-pg="master"]').first().waitFor();
    // everything on the board is mounted and the fit has settled
    await page.waitForFunction(
      () =>
        !!(window as unknown as { __pgScenario?: unknown }).__pgScenario ||
        !!document.querySelector('[data-pg="master"]'),
    );
  } else {
    await page.locator('main').first().waitFor();
  }
  await settle(page);
}

/**
 * The web window card loads its sample address (an example.org page) in an iframe. Serve a fixed stand-in so the run
 * needs no network and the pixels do not depend on one.
 */
export async function stubExternal(page: Page): Promise<void> {
  await page.route(/^https?:\/\/(?!localhost)[^/]*example\.(org|com|net)/, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><body style="margin:0;padding:16px;font:14px sans-serif;color:#333;background:#fafafa">Synthetic page</body>',
    }),
  );
}

/** Two animation frames plus a short pause: images, fit animations and pop-ins are done. */
export async function settle(page: Page, ms = 250): Promise<void> {
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  await page.waitForTimeout(ms);
}

/** The page must not scroll sideways: neither the document nor the body is wider than the viewport. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const o = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    view: document.documentElement.clientWidth,
  }));
  expect(o.doc, 'document wider than the viewport').toBeLessThanOrEqual(o.view);
  expect(o.body, 'body wider than the viewport').toBeLessThanOrEqual(o.view);
}

// ----------------------------------------------------------------------------------------------- board helpers

type Rt = {
  camera: {
    get(): { x: number; y: number; z: number };
    set(c: { x: number; y: number; z: number }): void;
    worldToScreen(p: Pt): Pt;
    centerOn(id: string, o: object): void;
    viewport(): { w: number; h: number };
  };
  boxOf(id: string): { x: number; y: number; w: number; h: number } | null;
  getState(): { selection: readonly string[] };
  store: { getItem(id: string): Record<string, unknown> | undefined; getOrder(): readonly string[] };
  root: HTMLElement | null;
  select(ids: string[]): void;
};
type W = { __pgScenario: Rt };

export const cameraOf = (page: Page) => page.evaluate(() => (window as unknown as W).__pgScenario.camera.get());

/** Centres an item in the view at a zoom, no animation. */
export async function centerOn(page: Page, id: string, zoom = 0.9): Promise<void> {
  await page.evaluate(
    ([id, zoom]) => (window as unknown as W).__pgScenario.camera.centerOn(id as string, { zoom, animate: false }),
    [id, zoom] as const,
  );
  await settle(page, 150);
}

/** Centres an item at the largest zoom (up to `maxZoom`) that keeps all of it on screen with a margin. */
export async function fitItem(page: Page, id: string, maxZoom = 0.9): Promise<void> {
  const z = await page.evaluate(
    ([id, maxZoom]) => {
      const rt = (window as unknown as W).__pgScenario;
      const b = rt.boxOf(id as string)!;
      const v = rt.camera.viewport();
      return Math.min(maxZoom as number, (v.w - 24) / b.w, (v.h - 200) / b.h);
    },
    [id, maxZoom] as const,
  );
  await centerOn(page, id, z);
}

/** Client coordinates of an item's centre, or of a point (fx, fy as fractions of its box). */
export function screenOf(page: Page, id: string, fx = 0.5, fy = 0.5): Promise<Pt> {
  return page.evaluate(
    ([id, fx, fy]) => {
      const rt = (window as unknown as W).__pgScenario;
      const b = rt.boxOf(id as string)!;
      const p = rt.camera.worldToScreen({ x: b.x + b.w * (fx as number), y: b.y + b.h * (fy as number) });
      const r = rt.root!.getBoundingClientRect();
      return { x: p.x + r.left, y: p.y + r.top };
    },
    [id, fx, fy] as const,
  );
}

export const itemOf = (page: Page, id: string) =>
  page.evaluate((id) => {
    const it = (window as unknown as W).__pgScenario.store.getItem(id);
    return it ? (JSON.parse(JSON.stringify(it)) as Record<string, any>) : null;
  }, id);

export const selectionOf = (page: Page) =>
  page.evaluate(() => [...(window as unknown as W).__pgScenario.getState().selection]);
export const idsOf = (page: Page) => page.evaluate(() => [...(window as unknown as W).__pgScenario.store.getOrder()]);

/** A mouse drag in steps, with a short hold at the end so drop previews settle. */
export async function mouseDrag(page: Page, a: Pt, b: Pt, steps = 16): Promise<void> {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 6, a.y + 6, { steps: 3 });
  await page.mouse.move(b.x, b.y, { steps });
  await page.waitForTimeout(150);
  await page.mouse.up();
}

// ----------------------------------------------------------------------------------------------- touch

export interface Touch {
  tap(p: Pt): Promise<void>;
  /** One finger pan (before the long-press time, so it pans the board). */
  pan(a: Pt, b: Pt, steps?: number): Promise<void>;
  /** Two fingers move from `gap0` apart to `gap1` apart around `c`, horizontally. */
  pinch(c: Pt, gap0: number, gap1: number, steps?: number): Promise<void>;
  /** Hold still `holdMs`, then drag: lifts a card. */
  longPressDrag(a: Pt, b: Pt, holdMs?: number, steps?: number): Promise<void>;
  /** Releases a held finger from a long press without moving. */
  longPress(a: Pt, holdMs?: number): Promise<void>;
}

/** Touch gestures through the DevTools protocol (Input.dispatchTouchEvent). Needs a project with `hasTouch`. */
export async function touchOf(page: Page): Promise<Touch> {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Pt[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1 })),
    });
  const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  return {
    async tap(p) {
      await send('touchStart', [p]);
      await page.waitForTimeout(40);
      await send('touchEnd', []);
    },
    async pan(a, b, steps = 12) {
      await send('touchStart', [a]);
      for (let i = 1; i <= steps; i++) await send('touchMove', [lerp(a, b, i / steps)]);
      await send('touchEnd', []);
    },
    async pinch(c, gap0, gap1, steps = 12) {
      const two = (g: number): Pt[] => [
        { x: c.x - g / 2, y: c.y },
        { x: c.x + g / 2, y: c.y },
      ];
      await send('touchStart', two(gap0));
      for (let i = 1; i <= steps; i++) await send('touchMove', two(gap0 + (gap1 - gap0) * (i / steps)));
      await send('touchEnd', []);
    },
    async longPressDrag(a, b, holdMs = 480, steps = 14) {
      await send('touchStart', [a]);
      await page.waitForTimeout(holdMs);
      for (let i = 1; i <= steps; i++) await send('touchMove', [lerp(a, b, i / steps)]);
      await page.waitForTimeout(120);
      await send('touchEnd', []);
    },
    async longPress(a, holdMs = 480) {
      await send('touchStart', [a]);
      await page.waitForTimeout(holdMs);
      await send('touchEnd', []);
    },
  };
}

/** A point on the bare canvas: the board itself is the top element there, no card, chrome or control. */
export function emptySpot(page: Page): Promise<Pt> {
  return page.evaluate(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let y = 90; y < h - 120; y += 40)
      for (let x = 30; x < w - 30; x += 40) {
        const top = document.elementFromPoint(x, y) as HTMLElement | null;
        if (!top) continue;
        const board = top.closest('[data-jk="board"]');
        if (
          board &&
          (top === board ||
            top.matches('[data-jk-part="world"], [data-jk-part="grid"], [data-jk-part="canvas"]') ||
            !top.closest('[data-jk="board-item"], [data-jk-interactive], button, [role="toolbar"], [role="group"]'))
        )
          return { x, y };
      }
    throw new Error('no empty canvas point on screen');
  });
}
