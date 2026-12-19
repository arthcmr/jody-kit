// Port of jody-app lab/splits.test.js (sectionMin, D-92) plus tests for the seam, cross, frame and dock solvers, which
// had none, and delta sweeps asserting minimums and conserved extents.
import { describe, expect, it } from 'vitest';
import type { Item, Size } from '../types';
import { MIN_H, MIN_W } from '../glue/constants';
import { applyPatches } from '../glue/unlink';
import {
  boardModel,
  colFractions,
  crossSplit,
  dockSplit,
  findSplit,
  fractions,
  frameLines,
  frameSplit,
  groupPatches,
  groupSnapshot,
  hasLines,
  rowFractions,
  seamAt,
  seamOf,
  seamSplit,
  seamTolerance,
  sectionMin,
  type BoardModel,
} from './index';

const card = (id: string, x: number, y: number, w: number, h: number, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'note',
  x,
  y,
  w,
  h,
  data: {},
  ...extra,
});
const row = { g: 'g', ax: 'row' as const };
const col = { g: 'g', ax: 'col' as const };
const mins: Record<string, Size> = { a: { w: 160, h: 72 }, b: { w: 200, h: 100 }, c: { w: 160, h: 72 } };
const model = (items: Item[], extra: { autoHeight?: (o: Item) => boolean } = {}): BoardModel =>
  boardModel(items, { minOf: (o) => mins[o.id] ?? { w: MIN_W, h: MIN_H }, ...extra });
const byId = (items: Item[], upd: Record<string, object>) =>
  Object.fromEntries(applyPatches(items, upd).map((o) => [o.id, o]));

describe('sectionMin (D-92, ported)', () => {
  it('a Kanban column stops where a card no longer fits', () => {
    expect(sectionMin('x', 1200)).toBe((MIN_W + 12) / 1200);
    expect(sectionMin('y', 600)).toBe((MIN_H + 12) / 600);
    expect(sectionMin('x', 100000)).toBe(0.06);
    expect(sectionMin('x', 200)).toBe(0.45);
  });
});

describe('seamSplit', () => {
  const rowItems = () => [
    card('a', 0, 0, 300, 200, { glue: row }),
    card('b', 308, 0, 300, 200, { glue: row }),
    card('c', 616, 0, 300, 200, { glue: row }),
    card('x', 0, 208, 916, 80, { glue: { ...row, cross: true } }),
  ];
  it('locates the seam in world units', () => {
    const m = model(rowItems());
    expect(seamSplit(m, 'a', 'b', 'x').locate()).toEqual({ at: 304, a: 0, b: 200 });
    expect(seamSplit(m, 'a', 'zz', 'x').locate()).toBeNull();
    expect(seamSplit(m, 'a', 'zz', 'x').begin()).toBeNull();
    const c = [card('a', 0, 0, 300, 200, { glue: col }), card('b', 0, 208, 250, 200, { glue: col })];
    expect(seamSplit(model(c), 'a', 'b', 'y').locate()).toEqual({ at: 204, a: 0, b: 250 });
  });
  it('trades width between neighbours, clamped by their minimums', () => {
    const items = rowItems();
    const s = seamSplit(model(items), 'a', 'b', 'x').begin()!;
    expect(s.apply(50, 0)).toMatchObject({ a: { w: 350 }, b: { x: 358, w: 250 }, c: { x: 616, y: 0 } });
    expect(s.apply(500, 0)).toMatchObject({ a: { w: 400 }, b: { x: 408, w: 200 } });
    expect(s.apply(-500, 0)).toMatchObject({ a: { w: 160 }, b: { x: 168, w: 440 } });
  });
  it('Cmd keeps B and pushes the cards past it; the cross card keeps the row length', () => {
    const items = rowItems();
    const upd = seamSplit(model(items), 'a', 'b', 'x').begin()!.apply(100, 0, true);
    expect(upd).toMatchObject({ a: { w: 400 }, b: { x: 408, w: 300 }, c: { x: 716, y: 0 }, x: { x: 0, w: 1016 } });
    expect(seamSplit(model(items), 'a', 'b', 'x').begin()!.apply(-500, 0, true)).toMatchObject({
      a: { w: 160 },
      b: { x: 168 },
    });
  });
  it('column seams share heights and mark sized.h for auto-height cards; folded cards do not split', () => {
    const items = [
      card('a', 0, 0, 300, 200, { glue: col }),
      card('b', 0, 208, 300, 200, { glue: col }),
      card('c', 0, 416, 300, 200, { glue: col }),
    ];
    const m = model(items, { autoHeight: (o) => o.id !== 'c' });
    const s = seamSplit(m, 'a', 'b', 'y').begin()!;
    expect(s.apply(0, 40)).toMatchObject({
      a: { h: 240, sized: { h: true } },
      b: { y: 248, h: 160, sized: { h: true } },
    });
    expect(s.apply(0, 40, true)).toMatchObject({ a: { h: 240 }, b: { y: 248, h: 200 }, c: { x: 0, y: 456 } });
    const f = [{ ...items[0], fold: true }, items[1]];
    expect(seamSplit(model(f), 'a', 'b', 'y').begin()!.apply(0, 40)).toEqual({});
    expect(seamSplit(model(f), 'a', 'b', 'y').begin()!.apply(0, 40, true)).toEqual({});
    const fb = [items[0], { ...items[1], fold: true }];
    expect(seamSplit(model(fb), 'a', 'b', 'y').begin()!.apply(0, 40)).toEqual({});
  });
  it('unlinked cards: no cards past, no cross patches', () => {
    const items = [card('a', 0, 0, 300, 200), card('b', 308, 0, 300, 200)];
    expect(seamSplit(model(items), 'a', 'b', 'x').begin()!.apply(10, 0)).toEqual({
      a: { w: 310 },
      b: { x: 318, w: 290 },
    });
  });
});

describe('seam sweeps (no card below its minimum, extent conserved)', () => {
  const deltas = Array.from({ length: 61 }, (_, i) => -300 + i * 10);
  for (const ax of ['x', 'y'] as const) {
    const items =
      ax === 'x'
        ? [
            card('a', 0, 0, 300, 200, { glue: row }),
            card('b', 308, 0, 320, 200, { glue: row }),
            card('c', 636, 0, 300, 200, { glue: row }),
          ]
        : [
            card('a', 0, 0, 300, 200, { glue: col }),
            card('b', 0, 208, 300, 220, { glue: col }),
            card('c', 0, 436, 300, 200, { glue: col }),
          ];
    const m = model(items);
    const along = ax === 'x' ? 'x' : 'y';
    const size = ax === 'x' ? 'w' : 'h';
    for (const lock of [false, true]) {
      it(`${ax === 'x' ? 'row' : 'col'} ${lock ? 'locked' : 'unlocked'}`, () => {
        const s = seamSplit(m, 'a', 'b', ax).begin()!;
        for (const d of deltas) {
          const out = byId(items, s.apply(ax === 'x' ? d : 0, ax === 'y' ? d : 0, lock));
          for (const id of ['a', 'b', 'c']) expect(out[id][size]).toBeGreaterThanOrEqual(mins[id][size]);
          // the seam keeps its gap
          expect(out.b[along] - (out.a[along] + out.a[size])).toBe(8);
          if (!lock) {
            // the pair's outer extent is conserved, the third card does not move
            expect(out.a[size] + out.b[size]).toBe(items[0][size] + items[1][size]);
            expect(out.c[along]).toBe(items[2][along]);
          } else {
            // B keeps its size and the cards past it keep their spacing
            expect(out.b[size]).toBe(items[1][size]);
            expect(out.c[along] - out.b[along]).toBe(items[2][along] - items[1][along]);
          }
        }
      });
    }
  }
});

describe('crossSplit', () => {
  const below = () => [
    card('a', 0, 0, 300, 200, { glue: row }),
    card('b', 308, 0, 300, 200, { glue: row }),
    card('s', 0, 208, 608, 150, { glue: { ...row, cross: true } }),
    card('n', 0, -158, 608, 150, { glue: { ...row, cross: true } }),
  ];
  it('locates and sizes the row against the card below', () => {
    const m = model(below());
    const sp = crossSplit(m, 'g', 's');
    expect(sp.ax).toBe('y');
    expect(sp.locate()).toEqual({ at: 204, a: 0, b: 608 });
    const s = sp.begin()!;
    expect(s.apply(0, 30)).toMatchObject({ a: { h: 230 }, b: { h: 230 }, s: { y: 238, h: 120 } });
    expect(s.apply(0, 30, true)).toMatchObject({ a: { h: 230 }, s: { y: 238 } });
    expect(s.apply(0, 30, true).s.h).toBeUndefined();
    // the card above follows the row
    expect(s.apply(0, 30).n).toEqual({ x: 0, y: -158, w: 608 });
  });
  it('the card above', () => {
    const m = model(below());
    const sp = crossSplit(m, 'g', 'n');
    expect(sp.locate()).toEqual({ at: -4, a: 0, b: 608 });
    const s = sp.begin()!;
    expect(s.apply(0, 20)).toMatchObject({ a: { y: 20, h: 180 }, n: { h: 170 } });
    expect(s.apply(0, 20, true)).toMatchObject({ a: { y: 20, h: 180 }, n: { y: -138 } });
    expect(s.apply(0, 500)).toMatchObject({ a: { h: 100 } }); // b's minimum (100) is the row's
  });
  it('beside a column', () => {
    const items = [
      card('a', 0, 0, 300, 200, { glue: col }),
      card('b', 0, 208, 300, 200, { glue: col }),
      card('e', 308, 0, 200, 408, { glue: { ...col, cross: true } }),
      card('w', -208, 0, 200, 408, { glue: { ...col, cross: true } }),
    ];
    const m = model(items);
    const e = crossSplit(m, 'g', 'e');
    expect(e.ax).toBe('x');
    expect(e.locate()).toEqual({ at: 304, a: 0, b: 408 });
    expect(e.begin()!.apply(20, 0)).toMatchObject({ a: { w: 320 }, e: { x: 328, w: 180 } });
    expect(e.begin()!.apply(20, 0, true)).toMatchObject({ a: { w: 320 }, e: { x: 328 } });
    const w = crossSplit(m, 'g', 'w');
    expect(w.locate()).toEqual({ at: -4, a: 0, b: 408 });
    expect(w.begin()!.apply(20, 0)).toMatchObject({ a: { x: 20, w: 280 }, w: { w: 220 } });
    expect(w.begin()!.apply(20, 0, true)).toMatchObject({ a: { x: 20, w: 280 }, w: { x: -188 } });
  });
  it('folded cards do not split across; missing cards give null', () => {
    const items = below();
    items[2] = { ...items[2], fold: true };
    expect(crossSplit(model(items), 'g', 's').begin()!.apply(0, 10)).toEqual({});
    expect(crossSplit(model(items), 'g', 'zz').locate()).toBeNull();
    expect(crossSplit(model(items), 'g', 'zz').begin()).toBeNull();
    expect(crossSplit(model(items), 'g', 'zz').ax).toBe('x');
  });
  it('sweep: the row and the card across never go below their minimums and their total is conserved', () => {
    const items = below();
    const s = crossSplit(model(items), 'g', 's').begin()!;
    for (let d = -300; d <= 300; d += 10) {
      const out = byId(items, s.apply(0, d));
      expect(out.a.h).toBeGreaterThanOrEqual(100);
      expect(out.s.h).toBeGreaterThanOrEqual(72);
      expect(out.a.h + out.s.h).toBe(350);
      expect(out.b.h).toBe(out.a.h);
      const locked = byId(items, s.apply(0, d, true));
      expect(locked.a.h).toBeGreaterThanOrEqual(100);
      expect(locked.s.h).toBe(150);
      expect(locked.s.y - (locked.a.y + locked.a.h)).toBe(8);
    }
  });
});

describe('frameSplit', () => {
  const fr = card('f', 100, 100, 1000, 600, { type: 'frame', data: { cols: 3, rows: 2, colW: [1, 2, 1] } });
  it('frameLines and fractions', () => {
    expect(colFractions(fr)).toEqual([0.25, 0.5, 0.25]);
    expect(rowFractions(fr)).toEqual([0.5, 0.5]);
    expect(fractions([1, 2], 3)).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(fractions([0, 'x'], 2)).toEqual([0.5, 0.5]);
    const lines = frameLines(fr);
    expect(lines.map((l) => [l.ax, l.i])).toEqual([
      ['x', 0],
      ['x', 1],
      ['y', 0],
    ]);
    expect(lines[0]).toEqual({ ax: 'x', i: 0, at: 12 + 0.25 * 952 + 6, a: 76, b: 588, total: 952 });
    expect(hasLines(fr)).toBe(true);
    expect(hasLines(card('f', 0, 0, 100, 100, { type: 'frame' }))).toBe(false);
    expect(hasLines(null)).toBe(false);
  });
  it('moves a share of the frame between neighbours, clamped at sectionMin', () => {
    const m = model([fr]);
    const sp = frameSplit(m, 'f', 'x', 0);
    expect(sp.locate()).toEqual({ at: 100 + 12 + 238 + 6, a: 176, b: 688 });
    const s = sp.begin()!;
    const colW = (s.apply(95.2, 0).f.data as { colW: number[] }).colW;
    expect(colW).toEqual([0.35, 0.4, 0.25]);
    const lo = sectionMin('x', 952);
    const far = (s.apply(-5000, 0).f.data as { colW: number[] }).colW;
    expect(far[0]).toBeCloseTo(lo, 4);
    const rows = frameSplit(m, 'f', 'y', 0);
    expect(rows.locate()).toMatchObject({ a: 112, b: 1088 });
    expect((rows.begin()!.apply(0, 50).f.data as { rowH: number[] }).rowH[0]).toBeGreaterThan(0.5);
    expect(frameSplit(m, 'f', 'y', 5).locate()).toBeNull();
    expect(frameSplit(m, 'f', 'y', 5).begin()).toBeNull();
  });
  it('sweep: every section keeps at least its minimum share, fractions sum to 1', () => {
    const s = frameSplit(model([fr]), 'f', 'x', 1).begin()!;
    const lo = sectionMin('x', 952);
    for (let d = -300; d <= 300; d += 10) {
      const a = (s.apply(d, 0).f.data as { colW: number[] }).colW;
      expect(a[1]).toBeGreaterThanOrEqual(lo - 1e-4);
      expect(a[2]).toBeGreaterThanOrEqual(lo - 1e-4);
      expect(a.reduce((x, y) => x + y, 0)).toBeCloseTo(1, 3);
    }
  });
  it('findSplit hits a line within 8 screen px', () => {
    const m = model([fr, card('locked', 0, 0, 1000, 600, { type: 'frame', locked: true, data: { cols: 2 } })]);
    expect(findSplit(m, { x: 356, y: 400 }, 1, ['zz', 'locked', 'f'])).toMatchObject({ zone: 'e', ownerId: 'f' });
    expect(findSplit(m, { x: 366, y: 400 }, 1, ['f'])).toBeNull();
    expect(findSplit(m, { x: 362, y: 400 }, 0.5, ['f'])).not.toBeNull();
    expect(findSplit(m, { x: 600, y: 438 }, 1, ['f'])).toMatchObject({ zone: 's' });
  });
});

describe('dockSplit', () => {
  const dock = (row: number) => ({ side: 'left' as const, col: 0, row, w: 420 });
  const items = [card('a', 0, 0, 0, 0, { dock: dock(0) }), card('b', 0, 0, 0, 0, { dock: dock(1) })];
  const rects: Record<string, { x: number; y: number; w: number; h: number }> = {
    a: { x: 8, y: 64, w: 420, h: 300 },
    b: { x: 8, y: 372, w: 420, h: 300 },
  };
  it('locates and trades height in screen px, min 120', () => {
    const sp = dockSplit(model(items), 'a', 'b', (id) => rects[id] ?? null, 2);
    expect(sp.locate()).toEqual({ at: 368, a: 8, b: 428 });
    const s = sp.begin()!;
    expect(s.apply(0, 25)).toEqual({ a: { dock: { ...dock(0), h: 350 } }, b: { dock: { ...dock(1), h: 250 } } });
    expect(s.apply(0, 1000)).toMatchObject({ a: { dock: { h: 480 } }, b: { dock: { h: 120 } } });
    expect(dockSplit(model(items), 'a', 'zz', (id) => rects[id] ?? null, 1).locate()).toBeNull();
    expect(dockSplit(model(items), 'a', 'zz', (id) => rects[id] ?? null, 1).begin()).toBeNull();
    const folded = [{ ...items[0], fold: true }, items[1]];
    expect(
      dockSplit(model(folded), 'a', 'b', (id) => rects[id] ?? null, 1)
        .begin()!
        .apply(0, 10),
    ).toEqual({});
  });
});

describe('seamAt and seamOf', () => {
  const items = [
    card('a', 0, 0, 300, 200, { glue: row }),
    card('b', 308, 0, 300, 200, { glue: row }),
    card('s', 0, 208, 608, 150, { glue: { ...row, cross: true } }),
  ];
  const m = model(items);
  it('seamAt finds seams and cross seams with the zoom tolerance', () => {
    expect(seamTolerance(1)).toBe(7);
    expect(seamTolerance(2)).toBe(11);
    expect(seamAt(m, { x: 304, y: 100 }, 1, ['g'])).toMatchObject({ zone: 'e', ownerId: 'a' });
    expect(seamAt(m, { x: 300, y: 204 }, 1, ['g'])).toMatchObject({ zone: 's', ownerId: 's' });
    expect(seamAt(m, { x: 320, y: 100 }, 1, ['g'])).toBeNull();
    const c = [card('a', 0, 0, 300, 200, { glue: col }), card('b', 0, 208, 300, 200, { glue: col })];
    expect(seamAt(boardModel(c), { x: 150, y: 204 }, 1, ['g'])).toMatchObject({ zone: 's' });
    expect(seamAt(boardModel(c), { x: 150, y: 204 }, 0, [])).toBeNull();
  });
  it('seamOf turns a card edge into its seam and strips it from corners', () => {
    expect(seamOf(m, 'a', 'e')).toMatchObject({ zone: 'e', split: { kind: 'seam', id: 'a', other: 'b' } });
    expect(seamOf(m, 'b', 'w')).toMatchObject({ zone: 'e', split: { id: 'a', other: 'b' } });
    expect(seamOf(m, 'a', 'ne')).toEqual({ zone: 'n' });
    expect(seamOf(m, 'a', 'w')).toEqual({ zone: 'w' });
    expect(seamOf(m, 'a', 's')).toMatchObject({ zone: 's', split: { cross: true, id: 's' } });
    expect(seamOf(m, 'a', 'sw')).toEqual({ zone: 'w' });
    expect(seamOf(m, 's', 'n')).toMatchObject({ zone: 's', split: { cross: true } });
    expect(seamOf(m, 's', 's')).toEqual({ zone: 's' });
    expect(seamOf(m, 'a', 'body')).toEqual({ zone: 'body' });
    expect(seamOf(boardModel([card('z', 0, 0, 1, 1)]), 'z', 'e')).toEqual({ zone: 'e' });
    // a corner made only of seam parts leaves nothing
    const two = [
      card('a', 0, 0, 300, 200, { glue: row }),
      card('b', 308, 0, 300, 200, { glue: row }),
      card('n', 0, -158, 608, 150, { glue: { ...row, cross: true } }),
      card('s', 0, 208, 608, 150, { glue: { ...row, cross: true } }),
    ];
    expect(seamOf(boardModel(two), 'a', 'ne')).toEqual({ zone: 'e' });
    const c = [card('a', 0, 0, 300, 200, { glue: col }), card('b', 0, 208, 300, 200, { glue: col })];
    expect(seamOf(boardModel(c), 'b', 'n')).toMatchObject({ zone: 's', split: { ax: 'y', id: 'a' } });
    const mid = [
      card('a', 0, 0, 300, 200, { glue: row }),
      card('b', 308, 0, 300, 200, { glue: row }),
      card('c', 616, 0, 300, 200, { glue: row }),
    ];
    expect(seamOf(boardModel(mid), 'b', 'e')).toMatchObject({ split: { id: 'b', other: 'c' } });
  });
  it('seamOf: a corner whose both parts are seams is gone', () => {
    const items2 = [
      card('a', 0, 0, 300, 200, { glue: col }),
      card('b', 0, 208, 300, 200, { glue: col }),
      card('e', 308, 0, 200, 408, { glue: { ...col, cross: true } }),
    ];
    expect(seamOf(boardModel(items2), 'a', 'se')).toEqual({ zone: 's' });
    expect(seamOf(boardModel(items2.slice(0, 2)), 'a', 's')).toMatchObject({ zone: 's' });
  });
});

describe('groupPatches', () => {
  it('a row shares its new height and top; a column its width and left', () => {
    const items = [card('a', 0, 0, 300, 200, { glue: row }), card('b', 308, 10, 300, 200, { glue: row, type: 'conn' })];
    const m = model(items, { autoHeight: (o) => o.type === 'conn' });
    const ks = groupSnapshot(m, 'a')!;
    expect(groupPatches(m, 'a', { x: 0, y: -20, w: 300, h: 240 }, { x: 0, y: 0 }, ks)).toEqual({
      b: { y: -10, h: 240, sized: { h: true } },
    });
    expect(groupPatches(m, 'a', { x: 0, y: -20, w: 300 }, { x: 0, y: 0 }, ks)).toEqual({});
    const c = [card('a', 0, 0, 300, 200, { glue: col }), card('b', 0, 208, 300, 200, { glue: col })];
    const mc = model(c);
    expect(groupPatches(mc, 'a', { x: -30, y: 0, w: 330, h: 200 }, { x: 0, y: 0 }, groupSnapshot(mc, 'a')!)).toEqual({
      b: { x: -30, w: 330 },
    });
    expect(groupPatches(mc, 'zz', { x: 0, y: 0, w: 1 }, { x: 0, y: 0 }, {})).toBeNull();
    const x = [...c, card('e', 308, 0, 100, 408, { glue: { ...col, cross: true } })];
    expect(groupSnapshot(model(x), 'e')).toBeNull();
    expect(groupPatches(model(x), 'e', { x: 0, y: 0, w: 1 }, { x: 0, y: 0 }, {})).toBeNull();
  });
  it('boardModel defaults', () => {
    const m = boardModel([card('a', 0, 0, 1, 1)], { foldH: () => 3 });
    expect(m.minOf(card('a', 0, 0, 1, 1))).toEqual({ w: 160, h: 72 });
    expect(m.foldH!(card('a', 0, 0, 1, 1))).toBe(3);
    expect(m.autoHeight).toBeUndefined();
  });
});
