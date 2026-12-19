import { expect, test, type Page } from '@playwright/test';
import { PLAYGROUND } from '../../playwright.config';

// "The card doesn't move with the cursor while I'm moving it" and "I can't move a section": for one item of every type
// on the master board, press on its natural grab area (a section's title chip, a container's header, a card anywhere
// a person would take it), move by (48, 36) screen px in six steps, and check the item is under the pointer while the
// button is down and stays there after release; then undo. Containers also carry a member along.
//
// The direction is picked with the most room. The safe area stops a card 24 world units from a neighbour (as in the
// app, intended); where it does, the card must rest exactly at that gap and still have shown its place live. Alignment
// snapping is always on (as in the app) and may pull an edge up to 6 screen px, hence the tolerance.
//
// Built playground by default (6211). PG_URL=http://localhost:6210/ runs it against the dev server (StrictMode).
const BASE = process.env.PG_URL ?? `${PLAYGROUND}/`;
const NEAR = 7;
const STEP = { x: 8, y: 6 };
const STEPS = 6;

type Pt = { x: number; y: number };
interface Probe {
  x: number;
  y: number;
  dir: Pt;
  member: string | null;
  how: string;
}

/** One item per type: the first top-level, unglued item of each, in canvas order. Edges are not dragged by design. */
const pickTypes = (page: Page) =>
  page.evaluate(() => {
    const rt = (window as unknown as { __pgMaster: any }).__pgMaster;
    const seen: Record<string, string> = {};
    for (const id of rt.canvasOrder() as string[]) {
      const it = rt.store.getItem(id);
      if (!it || it.parent || it.glue || it.dock || it.locked || it.type === 'edge' || seen[it.type]) continue;
      if (rt.capsOf(it).move === false) continue;
      seen[it.type] = id;
    }
    return seen;
  });

/** Centre the item at a zoom where it fits well inside the board, clear of the playground's toolbar and panels. */
const frame = (page: Page, id: string) =>
  page.evaluate((id) => {
    const rt = (window as unknown as { __pgMaster: any }).__pgMaster;
    rt.clearSelection();
    const b = rt.boxOf(id);
    rt.camera.centerOn(id, { animate: false, zoom: Math.min(0.9, 420 / b.h, 700 / b.w) });
  }, id);

/** The item's grab spot (on screen, not under anything) and a direction with room to move. */
const probeOf = (page: Page, id: string, travel: Pt) =>
  page.evaluate(
    ([id, travel]): Probe | null => {
      const rt = (window as unknown as { __pgMaster: any }).__pgMaster;
      const b = rt.boxOf(id);
      const z = rt.camera.get().z;
      const el = rt.elementFor(id) as HTMLElement | null;
      if (!el) return null;
      const it = rt.store.getItem(id);
      const zone = !!rt.capsOf(it).zone;
      const r = el.getBoundingClientRect();
      const keeps =
        'input,textarea,select,iframe,video,audio,[data-port],[contenteditable="true"],[contenteditable=""],[contenteditable="plaintext-only"]';
      // a grab spot is the item's own body for the board too: not under anything, and not in a resize band (the v02
      // cursor preset's inner band is 14 screen px, owner decision C5, so "14 px in from the edge" is now a resize)
      const root = el.closest<HTMLElement>('[data-jk="board"]')?.getBoundingClientRect();
      const mine = (x: number, y: number) => {
        const t = document.elementFromPoint(x, y);
        if (!t || !el.contains(t) || t.closest(keeps) || !root) return false;
        const h = rt.hitTest({ x: x - root.left, y: y - root.top });
        // no hit: a part drawn outside the item's box (a section's title chip), which takes the press itself
        return !h || (h.kind === 'item' && h.id === id && h.zone === 'body');
      };
      // natural grab spots, best first
      const spots: [number, number, string][] = [];
      const parts = (sel: string) => [...el.querySelectorAll<HTMLElement>(sel)];
      for (const [sel, how] of [
        ['[data-jk-part="name"]', 'title chip'],
        ['.cursor-grab,[data-jk-grab],[data-jk-part="header"],[data-jk-part="chips"],[data-jk-part="tab"]', 'header'],
      ] as const) {
        for (const p of parts(sel)) {
          const pr = p.getBoundingClientRect();
          if (!pr.width || !pr.height) continue;
          spots.push([pr.left + Math.min(14, pr.width / 2), pr.top + pr.height / 2, how]);
          spots.push([pr.left + pr.width / 2, pr.top + pr.height / 2, how]);
        }
      }
      if (!zone) {
        spots.push([r.left + r.width / 2, r.top + 24, 'top']);
        spots.push([r.left + r.width / 2, r.top + r.height / 2, 'centre']);
        spots.push([r.left + 20, r.top + r.height / 2, 'left']);
      }
      const spot = spots.find(([x, y]) => mine(x, y));
      if (!spot) return null;
      // the carried set: a container's members (middle inside it)
      const inside = (o: string) => {
        const c = rt.boxOf(o);
        const mx = c.x + c.w / 2;
        const my = c.y + c.h / 2;
        return mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h;
      };
      const others = (rt.canvasOrder() as string[]).filter((o) => o !== id);
      const carried = new Set(zone ? others.filter(inside) : []);
      const member =
        [...carried].find((o) => {
          const x = rt.store.getItem(o);
          return x && !x.parent && !rt.capsOf(x).zone && rt.elementFor(o);
        }) ?? null;
      // a direction with room: the moved box plus the safe gap and friction must not reach a card
      const wx = travel.x / z;
      const wy = travel.y / z;
      const margin = 24 + 40 + 8;
      const blockers = others
        .filter((o) => !carried.has(o))
        .map((o) => ({ it: rt.store.getItem(o), c: rt.boxOf(o) }))
        .filter(({ it, c }) => it && c && !it.dock && !it.parent && !rt.capsOf(it).zone && it.type !== 'edge');
      const dirs = [
        { x: 1, y: 1 },
        { x: -1, y: 1 },
        { x: 1, y: -1 },
        { x: -1, y: -1 },
      ];
      const clearance = (d: Pt) => {
        const m = { x: Math.min(b.x, b.x + d.x * wx), y: Math.min(b.y, b.y + d.y * wy) };
        const sweep = { x: m.x - margin, y: m.y - margin, w: b.w + wx + 2 * margin, h: b.h + wy + 2 * margin };
        return blockers.filter(
          ({ c }) =>
            c.x < sweep.x + sweep.w &&
            c.x + c.w > sweep.x &&
            c.y < sweep.y + sweep.h &&
            c.y + c.h > sweep.y &&
            // already overlapping cards (a card on a section) do not stop each other
            !(c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y),
        ).length;
      };
      const dir = zone ? dirs[0]! : dirs.reduce((a, d) => (clearance(d) < clearance(a) ? d : a));
      return { x: spot[0], y: spot[1], dir, member, how: spot[2] };
    },
    [id, travel] as const,
  );

/**
 * World gap from the item (where it rests now) to the nearest card it does not overlap or carry, and the safe gap
 * setting: a drag that stops short of the pointer must have stopped there (the safe area), nowhere else.
 */
const restGap = (page: Page, id: string) =>
  page.evaluate((id) => {
    const rt = (window as unknown as { __pgMaster: any }).__pgMaster;
    const a = rt.boxOf(id);
    let gap = Infinity;
    for (const o of rt.canvasOrder() as string[]) {
      const it = rt.store.getItem(o);
      const c = rt.boxOf(o);
      if (o === id || !it || !c || it.parent || it.dock || it.type === 'edge' || rt.capsOf(it).zone) continue;
      const gx = Math.max(c.x - (a.x + a.w), a.x - (c.x + c.w));
      const gy = Math.max(c.y - (a.y + a.h), a.y - (c.y + c.h));
      if (gx < 0 && gy < 0) continue; // overlapping: not a neighbour
      gap = Math.min(gap, Math.max(gx, gy));
    }
    return { gap, safe: Number(rt.settings.safeGap ?? 24) };
  }, id);

const centre = (page: Page, id: string) =>
  page.evaluate((id): Pt | null => {
    const el = (window as unknown as { __pgMaster: any }).__pgMaster.elementFor(id) as HTMLElement | null;
    const r = el?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }, id);

test.describe('Playground master board: drags follow the pointer', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse drags; touch is covered by the board specs');

  test('every type moves live from its grab area and lands under the pointer', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE);
    await expect(page.locator('[data-pg-page="master"] [data-jk="board"]')).toBeVisible();
    await page.waitForFunction(() => !!(window as unknown as { __pgMaster?: unknown }).__pgMaster);
    await page.waitForTimeout(500);
    const types = await pickTypes(page);
    expect(Object.keys(types)).toEqual(expect.arrayContaining(['sticky', 'area']));
    const travel = { x: STEP.x * STEPS, y: STEP.y * STEPS };
    const report: string[] = [];
    for (const [type, id] of Object.entries(types)) {
      await frame(page, id);
      await page.waitForTimeout(200);
      const probe = await probeOf(page, id, travel);
      expect.soft(probe, `${type} (${id}) has a grab spot on screen`).not.toBeNull();
      if (!probe) {
        report.push(`${type} ${id}: no grab spot`);
        continue;
      }
      const { x, y, dir, member, how } = probe;
      const want = { x: dir.x * travel.x, y: dir.y * travel.y };
      const c0 = (await centre(page, id))!;
      const m0 = member ? await centre(page, member) : null;
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let i = 1; i <= STEPS; i++) await page.mouse.move(x + dir.x * STEP.x * i, y + dir.y * STEP.y * i);
      await page.waitForTimeout(40);
      const mid = (await centre(page, id))!;
      const mm = member ? await centre(page, member) : null;
      await page.mouse.up();
      await page.waitForTimeout(350);
      const after = (await centre(page, id))!;
      const d = (p: Pt) => ({ x: Math.round(p.x - c0.x), y: Math.round(p.y - c0.y) });
      const label = `${type} (${id}, grabbed by its ${how})`;
      // live: what shows under the pointer while the button is down is where it lands
      expect.soft(Math.abs(after.x - mid.x), `${label} lands where it was shown (x)`).toBeLessThan(2);
      expect.soft(Math.abs(after.y - mid.y), `${label} lands where it was shown (y)`).toBeLessThan(2);
      const full = Math.abs(mid.x - c0.x - want.x) < NEAR && Math.abs(mid.y - c0.y - want.y) < NEAR;
      if (full) {
        report.push(`${type} ${id} by ${how}: follows ${JSON.stringify(d(mid))}`);
      } else {
        // short of the pointer: only the safe area may stop it, at the safe gap from a neighbour, still moving the
        // pointer's way (it never stands still or lags behind for any other reason)
        const { gap, safe } = await restGap(page, id);
        report.push(`${type} ${id} by ${how}: ${JSON.stringify(d(mid))}, stopped ${Math.round(gap)} from a neighbour`);
        expect
          .soft(Math.abs(gap - safe), `${label} stopped short of the pointer away from the safe gap`)
          .toBeLessThan(4);
        expect
          .soft(
            Math.sign(Math.round(mid.x - c0.x)) * dir.x + Math.sign(Math.round(mid.y - c0.y)) * dir.y,
            `${label} moves`,
          )
          .toBeGreaterThan(0);
      }
      if (member && m0 && mm) {
        expect.soft(Math.abs(mm.x - m0.x - (mid.x - c0.x)), `${label} carries ${member}`).toBeLessThan(2);
        expect.soft(Math.abs(mm.y - m0.y - (mid.y - c0.y)), `${label} carries ${member}`).toBeLessThan(2);
      }
      await page.evaluate(() => (window as unknown as { __pgMaster: any }).__pgMaster.undo());
      await page.keyboard.press('Escape');
    }
    test.info().annotations.push({ type: 'moves', description: report.join('\n') });
    if (process.env.DRAG_LIVE_LOG) console.log(report.join('\n'));
    expect(errors).toEqual([]);
  });
});
