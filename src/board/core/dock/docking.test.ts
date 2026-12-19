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
import { DOCK_W, asDockable, commitDock, dockItems, trackDock } from './dockOps';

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
    expect(columnHeights([{ dock: { h: 200 } }, { dock: { h: 150 } }], H)).toEqual([200, 150]);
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
    const t = dockTarget(ws, { x: L.a!.x + 290, y: 300 }, 1500, 900, 'm')!;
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

  it('asDockable and dockItems use the sidebar width', () => {
    expect(asDockable(links).w).toBe(DOCK_W.linkset);
    expect(asDockable({ ...links, type: 'conn' }).w).toBe(360);
    expect(asDockable(links, 500).w).toBe(500);
    expect(asDockable({ ...links, dock: { side: 'left', col: 0, row: 0, w: 300 } }).w).toBe(300);
    const d = dockItems(
      [links, { ...links, id: 'x', type: 'sticky' }],
      (o) => o.type === 'linkset',
      () => 410,
    );
    expect(Object.keys(d)).toEqual(['l']);
    expect(d.l!.w).toBe(410);
  });

  it('commitDock switches to the docked view and back (D-47)', () => {
    const ops = commitDock({ l: links }, { l: { side: 'left', col: 0, row: 0 } }, { view: () => 'compact' });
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
    expect(
      commitDock({ c: { ...links, id: 'c', type: 'conn' } }, { c: { side: 'left', col: 0, row: 0 } })[0],
    ).toMatchObject({ set: { dock: { w: 360 } } });
  });
});
