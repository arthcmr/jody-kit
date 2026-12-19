import { describe, expect, it } from 'vitest';
import type { DockRef, Item } from '../types';
import {
  DOCK,
  FLOAT,
  applyDock,
  byId,
  columnHeights,
  columnsToDock,
  dockColumnCount,
  dockLayout,
  dockWidthFor,
  dockTarget,
  isDocked,
  mergeDock,
  previewRect,
  sideColumns,
  undock,
  type DockWindows,
} from './docking';
import { asDockable, commitDock, dockItems, floatOps, trackDock } from './dockOps';

const W = (id: string, w = 320, dock?: Omit<DockRef, 'w'> & { w?: number }): Item => ({
  id,
  type: 'widget',
  x: 0,
  y: 0,
  w,
  h: 300,
  data: {},
  ...(dock ? { dock: { w, ...dock } } : {}),
});
const merge = (ws: DockWindows, upd: Parameters<typeof mergeDock>[1]) => mergeDock(ws, upd);

describe('docking (ported from lib/docking.test.js)', () => {
  it('dragging to an edge docks a full-height column that keeps its width', () => {
    const ws = { a: W('a', 360) };
    const t = dockTarget(ws, { x: 10, y: 400 }, 1500, 900, 'a')!;
    expect([t.side, t.newCol]).toEqual(['left', true]);
    const next = merge(ws, applyDock(ws, 'a', t));
    const r = dockLayout(next, 1500, 900).rects.a!;
    expect(r.w).toBe(360);
    expect(r.x).toBe(8);
    expect(r.h).toBe(900 - 64 - 8);
    expect(dockTarget(ws, { x: 1495, y: 300 }, 1500, 900, 'a')!.side).toBe('right');
    expect(dockTarget(ws, { x: 700, y: 300 }, 1500, 900, 'a')).toBeNull();
  });

  it('dropping on a docked widget stacks above, below or beside it', () => {
    let ws: DockWindows = { a: W('a', 360, { side: 'left', col: 0, row: 0 }), b: W('b', 300) };
    const below = dockTarget(ws, { x: 190, y: 700 }, 1500, 900, 'b')!;
    expect(below.where).toBe('below');
    ws = merge(ws, applyDock(ws, 'b', below));
    expect(sideColumns(ws, 'left')).toEqual([['a', 'b']]);
    const L = dockLayout(ws, 1500, 900).rects;
    expect(L.b!.y > L.a!.y && Math.abs(L.a!.h - L.b!.h) < 1).toBe(true);
    const c = { ...ws, c: W('c', 280) };
    const beside = dockTarget(c, { x: 360, y: 700 }, 1500, 900, 'c')!;
    expect(beside.newCol).toBe(true);
    const ws2 = merge(c, applyDock(c, 'c', beside));
    expect(sideColumns(ws2, 'left')).toEqual([['a', 'b'], ['c']]);
    expect(dockLayout(ws2, 1500, 900).cover.left).toBe(8 + 360 + 8 + 280 + 8);
    const f = dockLayout(ws2, 1500, 900, { left: true });
    expect(f.cover.left).toBe(0);
    expect(f.rects.a).toBeUndefined();
    expect(f.docked.left).toBe(true);
  });

  it('undocking closes the gap', () => {
    const ws = { a: W('a', 300, { side: 'right', col: 0, row: 0 }), b: W('b', 300, { side: 'right', col: 0, row: 1 }) };
    const u = undock(ws, 'a');
    expect(u.a).toBeNull();
    expect(u.b).toEqual({ side: 'right', col: 0, row: 0 });
    expect(undock(ws, 'zz')).toEqual({});
  });

  it('floating sidebars (D-36) sit between the top bar and the bottom row, and keep set heights', () => {
    const ws = { a: W('a', 320, { side: 'left', col: 0, row: 0 }), b: W('b', 320, { side: 'left', col: 0, row: 1 }) };
    const L = dockLayout(ws, 1500, 900, {}, { floating: true }).rects;
    expect(L.a!.x).toBe(FLOAT.pad);
    expect(L.a!.y).toBe(FLOAT.head);
    expect(Math.round(L.b!.y + L.b!.h)).toBe(900 - FLOAT.foot);
    const H = 900 - FLOAT.head - FLOAT.foot;
    expect(columnHeights([{ dock: { h: 200 } }, {}], H)).toEqual([200, H - DOCK.gap - 200]);
    // D-97: every window set: they keep their proportions and fill the column
    const both = columnHeights([{ dock: { h: 200 } }, { dock: { h: 150 } }], H);
    expect(Math.abs(both[0]! + both[1]! + DOCK.gap - H)).toBeLessThanOrEqual(1);
    expect(Math.abs(both[0]! / both[1]! - 200 / 150)).toBeLessThan(0.02);
    // one window with a set height fills the column too
    expect(columnHeights([{ dock: { h: 200 } }], H)[0]).toBe(H);
    // a folded window does not count as flexible: the set one still fills what is left
    const withFold = columnHeights([{ fold: true }, { dock: { h: 200 } }], H);
    expect(withFold[0]).toBe(DOCK.collapsedH);
    expect(Math.abs(withFold[1]! - (H - DOCK.gap - DOCK.collapsedH))).toBeLessThanOrEqual(1);
    const hs = columnHeights([{ dock: { h: 900 } }, { dock: { h: 900 } }], H);
    expect(hs[0]! + hs[1]! + DOCK.gap <= H + 1 && hs[0]! >= DOCK.minH).toBe(true);
    expect(columnHeights([{ fold: true, dock: { h: 300 } }, {}], H)[0]).toBe(DOCK.collapsedH);
  });
});

describe('docking extras', () => {
  it('right side, chat inset, the window toward the edge, moving sides', () => {
    const ws: DockWindows = {
      a: W('a', 300, { side: 'right', col: 0, row: 0 }),
      l: W('l', 300, { side: 'left', col: 0, row: 0 }),
      m: W('m', 300),
    };
    const L = dockLayout(ws, 1500, 900, {}, { leftInset: 100 }).rects;
    expect(L.a!.x).toBe(1500 - 8 - 300);
    expect(L.l!.x).toBe(108);
    // right side: the right quarter (toward the edge) inserts at the same column
    // (with one column only: two columns in total are the cap, D-94)
    const t = dockTarget({ a: ws.a!, m: ws.m! }, { x: L.a!.x + 290, y: 300 }, 1500, 900, 'm')!;
    expect(t).toMatchObject({ side: 'right', col: 0, newCol: true, where: 'right' });
    const above = dockTarget(ws, { x: L.a!.x + 150, y: 100 }, 1500, 900, 'm')!;
    expect(above).toMatchObject({ where: 'above', row: 0, newCol: false });
    // moving l from the left to the right closes the left side
    const moved = applyDock(ws, 'l', { side: 'right', col: 0, row: 1, newCol: false });
    expect(moved.l).toEqual({ side: 'right', col: 0, row: 1 });
    expect(Object.keys(moved).sort()).toEqual(['a', 'l']);
    // inserting into a column that does not exist yet
    expect(applyDock({ m: W('m') }, 'm', { side: 'left', col: 2, newCol: false }).m).toEqual({
      side: 'left',
      col: 0,
      row: 0,
    });
    expect(columnsToDock('left', [[], ['x']])).toEqual({ x: { side: 'left', col: 0, row: 0 } });
  });

  it('previewRect and trackDock', () => {
    const ws: DockWindows = { a: W('a', 360, { side: 'left', col: 0, row: 0 }), b: W('b', 300) };
    const t = dockTarget(ws, { x: 190, y: 700 }, 1500, 900, 'b')!;
    const r = previewRect(ws, 'b', t, 1500, 900, { left: true })!;
    expect(r.x).toBe(8);
    expect(r.y).toBeGreaterThan(64);
    const p = trackDock(ws, 'b', { x: 190, y: 700 }, 1500, 900)!;
    expect(p.target.where).toBe('below');
    expect(p.ref!.h).toBeLessThan(900 - 72);
    expect(Object.keys(p.layout)).toEqual(['a']);
    expect(trackDock(ws, 'b', { x: 700, y: 300 }, 1500, 900)).toBeNull();
    const edge = trackDock({ b: W('b') }, 'b', { x: 5, y: 300 }, 1500, 900)!;
    expect(edge.ref).toBeNull();
  });

  it('helpers: byId, isDocked, mergeDock keeps width', () => {
    const a = W('a', 333, { side: 'left', col: 0, row: 0 });
    expect(byId([a]).a).toBe(a);
    expect(isDocked(a)).toBe(true);
    expect(isDocked(undefined)).toBe(false);
    const m = mergeDock({ a }, { a: { side: 'right', col: 1, row: 2 } });
    expect(m.a!.dock).toEqual({ side: 'right', col: 1, row: 2, w: 333 });
    expect(mergeDock({ a }, { a: null }).a!.dock).toBeUndefined();
  });
});

describe('dock width and column count (D-94, D-97)', () => {
  it('DOCK carries the column cap and the automatic width range', () => {
    expect(DOCK.maxCols).toBe(2);
    expect(DOCK.autoMinW).toBe(280);
    expect(DOCK.autoMaxW).toBe(480);
  });

  it('dockWidthFor: the user width, then the declared width, then the clamped own width', () => {
    expect(dockWidthFor({ w: 900, dock: { side: 'left', col: 0, row: 0, w: 333 } }, { width: 420 })).toBe(333);
    expect(dockWidthFor({ w: 900 }, { width: 420 })).toBe(420);
    expect(dockWidthFor({ w: 900 }, {})).toBe(480);
    expect(dockWidthFor({ w: 120 }, {})).toBe(280);
    expect(dockWidthFor({ w: 333.6 }, undefined)).toBe(334);
    expect(dockWidthFor({ w: 0 }, false)).toBe(360);
  });

  it('dockColumnCount counts columns on both sides', () => {
    expect(dockColumnCount({})).toBe(0);
    const ws = byId([
      W('a', 320, { side: 'left', col: 0, row: 0 }),
      W('b', 320, { side: 'left', col: 0, row: 1 }),
      W('c', 320, { side: 'right', col: 0, row: 0 }),
      W('d'),
    ]);
    expect(dockColumnCount(ws)).toBe(2);
    expect(dockColumnCount({ ...ws, e: W('e', 320, { side: 'right', col: 1, row: 0 }) })).toBe(3);
  });
});

describe('dockOps', () => {
  const links: Item = { id: 'l', type: 'linkset', x: 0, y: 0, w: 900, h: 600, data: { view: 'gallery' } };

  it('asDockable and dockItems use the sidebar width (dockWidthFor)', () => {
    expect(asDockable(links, { width: 420 }).w).toBe(420);
    expect(asDockable({ ...links, type: 'conn' }, { width: 360 }).w).toBe(360);
    // no declared width: its own width clamped to 280..480
    expect(asDockable(links).w).toBe(DOCK.autoMaxW);
    expect(asDockable({ ...links, w: 100 }, {}).w).toBe(DOCK.autoMinW);
    expect(asDockable({ ...links, dock: { side: 'left', col: 0, row: 0, w: 300 } }, { width: 420 }).w).toBe(300);
    const d = dockItems(
      [links, { ...links, id: 'x', type: 'sticky' }],
      (o) => o.type === 'linkset',
      () => ({ width: 410 }),
    );
    expect(Object.keys(d)).toEqual(['l']);
    expect(d.l!.w).toBe(410);
  });

  it('commitDock switches to the docked view and back (D-47)', () => {
    const ops = commitDock(
      { l: links },
      { l: { side: 'left', col: 0, row: 0 } },
      { view: () => 'compact', width: () => 420 },
    );
    expect(ops).toEqual([
      {
        op: 'patch',
        id: 'l',
        set: { dock: { side: 'left', col: 0, row: 0, w: 420, prevView: 'gallery' } },
        data: { view: 'compact' },
      },
    ]);
    const docked: Item = {
      ...links,
      dock: { side: 'left', col: 0, row: 0, w: 420, prevView: 'gallery' },
      data: { view: 'compact' },
    };
    // moving within the dock keeps the view
    expect(commitDock({ l: docked }, { l: { side: 'right', col: 0, row: 1 } }, { view: () => 'compact' })).toEqual([
      { op: 'patch', id: 'l', set: { dock: { side: 'right', col: 0, row: 1, w: 420, prevView: 'gallery' } } },
    ]);
    expect(commitDock({ l: docked }, { l: null })).toEqual([
      { op: 'patch', id: 'l', set: { dock: undefined }, data: { view: 'gallery' } },
    ]);
    const plain: Item = { ...links, dock: { side: 'left', col: 0, row: 0, w: 420 } };
    expect(commitDock({ l: plain }, { l: null })).toEqual([{ op: 'patch', id: 'l', set: { dock: undefined } }]);
    expect(commitDock({ l: links }, { l: null })).toEqual([]);
    expect(commitDock({}, { zz: null })).toEqual([]);
    const noView = commitDock(
      { l: { ...links, data: {} } },
      { l: { side: 'left', col: 0, row: 0 } },
      { view: () => 'compact', width: () => 380 },
    );
    expect(noView[0]).toEqual({
      op: 'patch',
      id: 'l',
      set: { dock: { side: 'left', col: 0, row: 0, w: 380 } },
      data: { view: 'compact' },
    });
    // `cap` gives width and view in one
    expect(
      commitDock(
        { c: { ...links, id: 'c', type: 'conn' } },
        { c: { side: 'left', col: 0, row: 0 } },
        {
          cap: () => ({ width: 360 }),
        },
      )[0],
    ).toMatchObject({ set: { dock: { w: 360 } } });
    // nothing declared: the card's own width, clamped
    expect(commitDock({ c: { ...links, id: 'c', w: 300 } }, { c: { side: 'left', col: 0, row: 0 } })[0]).toMatchObject({
      set: { dock: { w: 300 } },
    });
  });
});

describe('D-94, D-99: column cap and one drop place per gap (ported from lib/docking.test.js)', () => {
  it('D-94: two docked columns at most, both sides together', () => {
    const ws = byId([
      W('a', 360, { side: 'left', col: 0, row: 0 }),
      W('b', 300, { side: 'right', col: 0, row: 0 }),
      W('c', 280),
    ]);
    // both edges already hold a column: no third one, at an edge or beside a window
    expect(dockTarget(ws, { x: 10, y: 30 }, 1500, 900, 'c')).toBeNull();
    expect(dockTarget(ws, { x: 1495, y: 30 }, 1500, 900, 'c')).toBeNull();
    const t = dockTarget(ws, { x: 360, y: 700 }, 1500, 900, 'c')!; // the outer quarter of a
    expect(t.newCol).toBe(false);
    expect(t.where).toBe('below');
    // with one column, a second one is still fine
    const one = { a: ws.a!, c: ws.c! };
    expect(dockTarget(one, { x: 1495, y: 300 }, 1500, 900, 'c')!.newCol).toBe(true);
    // the dragged window itself does not count (moving one of the two columns)
    expect(dockTarget(ws, { x: 1495, y: 30 }, 1500, 900, 'b')!.newCol).toBe(true);
    // two columns on one side count too
    const two = byId([
      W('a', 300, { side: 'left', col: 0, row: 0 }),
      W('b', 300, { side: 'left', col: 1, row: 0 }),
      W('c'),
    ]);
    expect(dockTarget(two, { x: 1495, y: 300 }, 1500, 900, 'c')).toBeNull();
  });

  it('D-99: the gap between two docked windows is one drop place with one preview', () => {
    const ws = byId([
      W('a', 300, { side: 'left', col: 0, row: 0 }),
      W('b', 300, { side: 'left', col: 0, row: 1 }),
      W('c', 280),
    ]);
    const { rects } = dockLayout({ a: ws.a!, b: ws.b! }, 1500, 900);
    const A = rects.a!;
    const B = rects.b!;
    const low = dockTarget(ws, { x: A.x + A.w / 2, y: A.y + A.h * 0.8 }, 1500, 900, 'c')!; // lower half of the top one
    const high = dockTarget(ws, { x: B.x + B.w / 2, y: B.y + B.h * 0.2 }, 1500, 900, 'c')!; // upper half of the bottom one
    expect(low).toEqual(high);
    expect(low).toMatchObject({ ref: 'a', where: 'below', row: 1, newCol: false });
    // only the top window offers 'above'
    expect(dockTarget(ws, { x: A.x + A.w / 2, y: A.y + 10 }, 1500, 900, 'c')).toMatchObject({
      ref: 'a',
      where: 'above',
      row: 0,
    });
    // the lower half of the last window: below it
    expect(dockTarget(ws, { x: B.x + B.w / 2, y: B.y + B.h - 10 }, 1500, 900, 'c')).toMatchObject({
      ref: 'b',
      where: 'below',
      row: 2,
    });
  });

  it('dockWidthFor keeps a user width within DOCK.minW..DOCK.maxW', () => {
    expect(dockWidthFor({ w: 300, dock: { side: 'left', col: 0, row: 0, w: 900 } }, {})).toBe(DOCK.maxW);
    expect(dockWidthFor({ w: 300, dock: { side: 'left', col: 0, row: 0, w: 100 } }, {})).toBe(DOCK.minW);
  });
});

describe('D-97: docking leaves the link group, floating finds a free spot', () => {
  const card = (id: string, x: number, extra: Partial<Item> = {}): Item => ({
    id,
    type: 'doc',
    x,
    y: 0,
    w: 200,
    h: 100,
    data: {},
    ...extra,
  });

  it('commitDock takes a linked card out of its group without the nudge', () => {
    const a = card('a', 0, { glue: { g: 'g1', ax: 'row' } });
    const b = card('b', 208, { glue: { g: 'g1', ax: 'row' } });
    const c = card('c', 416, { glue: { g: 'g1', ax: 'row' } });
    const ops = commitDock({ a, b, c }, { b: { side: 'left', col: 0, row: 0 } });
    const pb = ops.find((o) => o.op === 'patch' && o.id === 'b') as Extract<(typeof ops)[number], { op: 'patch' }>;
    expect(pb.set.dock).toMatchObject({ side: 'left', w: 280 });
    expect('glue' in pb.set && pb.set.glue === undefined).toBe(true);
    expect(pb.set.x).toBeUndefined(); // no nudge
    // the rest closes up: c moves next to a
    const pc = ops.find((o) => o.op === 'patch' && o.id === 'c') as Extract<(typeof ops)[number], { op: 'patch' }>;
    expect(pc.set.x).toBe(208);
    // ops are merged: one patch per id
    expect(new Set(ops.map((o) => (o.op === 'patch' ? o.id : ''))).size).toBe(ops.length);
    // a card on its own: just the dock patch
    expect(commitDock({ a: card('a', 0) }, { a: { side: 'left', col: 0, row: 0 } })).toHaveLength(1);
  });

  it('floatOps undocks, restores the view and lands where it covers nothing', () => {
    const d = card('d', 0, {
      dock: { side: 'right', col: 0, row: 0, w: 360, prevView: 'gallery' },
      data: { view: 'compact' },
    });
    const e = card('e', 0, { dock: { side: 'right', col: 0, row: 1, w: 360 } });
    const windows = byId([d, e]);
    const others = [{ id: 'x', x: -150, y: -100, w: 300, h: 200 }];
    const ops = floatOps({ d, e }, windows, 'd', { others });
    const pd = ops.find((o) => o.op === 'patch' && o.id === 'd') as Extract<(typeof ops)[number], { op: 'patch' }>;
    expect(pd.set.dock).toBeUndefined();
    expect('dock' in pd.set).toBe(true);
    expect(pd.data).toEqual({ view: 'gallery' });
    // its spot keeps clear of x (PLACE_GAP 60)
    const r = { x: pd.set.x!, y: pd.set.y!, w: 200, h: 100 };
    const hit = r.x < 150 + 60 && r.x + r.w + 60 > -150 && r.y < 100 + 60 && r.y + r.h + 60 > -100;
    expect(hit).toBe(false);
    // the window below moves up
    expect(ops.find((o) => o.op === 'patch' && o.id === 'e')).toMatchObject({ set: { dock: { row: 0 } } });
    // a drop point: centred there when clear
    const at = floatOps({ d, e }, windows, 'd', { at: { x: 2000, y: 2000 }, others });
    expect(at.find((o) => o.op === 'patch' && o.id === 'd')).toMatchObject({ set: { x: 1900, y: 1950 } });
    // not docked: nothing
    expect(floatOps({ a: card('a', 0) }, {}, 'a')).toEqual([]);
  });
});
