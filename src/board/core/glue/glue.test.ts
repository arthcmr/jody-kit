import { describe, expect, it } from 'vitest';
import type { Item, Op } from '../types';
import {
  JOIN_GAP,
  FOLD_H,
  FOLD_H_JODY,
  allMembers,
  applyPatches,
  canJoinBase,
  crossMembers,
  crossPatches,
  crossSide,
  detachOne,
  foldHOf,
  gapBetween,
  groupBox,
  groupIdsOf,
  groupMembers,
  groupsIn,
  groupsOf,
  joinOps,
  joinPlan,
  joinPreview,
  joinTarget,
  joinable,
  layoutPatches,
  mergePatches,
  neighbour,
  patchesToOps,
  relayoutGroup,
  seamLine,
  seamsOf,
  sideOf,
  slotRadii,
  splitAtSeamOps,
  tidyGroups,
  tidyPatches,
  uniqueGroupId,
  unionBox,
  unlinkOps,
  visH,
} from './index';
import { boxOf } from './box';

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
const row = (g = 'g1') => ({ g, ax: 'row' as const });
const col = (g = 'g1') => ({ g, ax: 'col' as const });
/** Apply ops and return the items by id. */
const run = (items: Item[], ops: Op[] | null) => {
  let out = items;
  for (const op of ops ?? [])
    if (op.op === 'patch') out = applyPatches(out, { [op.id]: op.data ? { ...op.set, data: op.data } : op.set });
  return Object.fromEntries(out.map((o) => [o.id, o]));
};

describe('box helpers', () => {
  it('visH and foldHOf: folded cards show their bar', () => {
    expect(visH(card('a', 0, 0, 100, 300, { fold: true }))).toBe(FOLD_H);
    expect(visH(card('a', 0, 0, 100, 300, { type: 'testcard', fold: true }))).toBe(FOLD_H_JODY);
    expect(foldHOf(card('a', 0, 0, 1, 1, { type: 'testcard', data: { variant: 'credit' } }))).toBe(FOLD_H);
    expect(visH(card('a', 0, 0, 100, 300, { fold: true }), { foldH: () => 10 })).toBe(10);
    expect(visH({ ...card('a', 0, 0, 100, 0) })).toBe(0);
    expect(boxOf(card('a', 1, 2, 3, 4))).toEqual({ x: 1, y: 2, w: 3, h: 4 });
  });
  it('unionBox, gapBetween, sideOf', () => {
    expect(unionBox([])).toEqual({ x: 0, y: 0, w: 0, h: 0 });
    expect(
      unionBox([
        { x: 0, y: 0, w: 10, h: 10 },
        { x: 20, y: -5, w: 5, h: 5 },
      ]),
    ).toEqual({ x: 0, y: -5, w: 25, h: 15 });
    expect(gapBetween({ x: 0, y: 0, w: 10, h: 10 }, { x: 30, y: 0, w: 10, h: 10 })).toBe(20);
    const o = { x: 100, y: 100, w: 100, h: 100 };
    expect(sideOf({ x: 0, y: 100, w: 50, h: 100 }, o)).toBe('w');
    expect(sideOf({ x: 250, y: 100, w: 50, h: 100 }, o)).toBe('e');
    expect(sideOf({ x: 100, y: 0, w: 100, h: 50 }, o)).toBe('n');
    expect(sideOf({ x: 100, y: 250, w: 100, h: 50 }, o)).toBe('s');
  });
  it('patchesToOps keeps data apart; mergePatches merges per field; applyPatches clears undefined', () => {
    expect(patchesToOps({ a: { x: 1, data: { k: 1 } }, b: { y: 2 } })).toEqual([
      { op: 'patch', id: 'a', set: { x: 1 }, data: { k: 1 } },
      { op: 'patch', id: 'b', set: { y: 2 } },
    ]);
    expect(mergePatches({ a: { x: 1 } }, { a: { y: 2 }, b: { w: 3 } })).toEqual({ a: { x: 1, y: 2 }, b: { w: 3 } });
    const [a] = applyPatches([card('a', 0, 0, 1, 1, { glue: row(), data: { k: 1 } })], {
      a: { glue: undefined, data: { j: 2 } },
    });
    expect('glue' in a).toBe(false);
    expect(a.data).toEqual({ k: 1, j: 2 });
  });
});

describe('graph', () => {
  const items = [
    card('c', 416, 0, 200, 100, { glue: row() }),
    card('a', 0, 0, 200, 100, { glue: row() }),
    card('b', 208, 0, 200, 100, { glue: row() }),
    card('x', 0, 108, 616, 80, { glue: { ...row(), cross: true } }),
    card('lone', 900, 900, 100, 100),
  ];
  it('orders members along the axis and keeps cross cards apart', () => {
    expect(groupMembers(items, 'g1').map((o) => o.id)).toEqual(['a', 'b', 'c']);
    expect(crossMembers(items, 'g1').map((o) => o.id)).toEqual(['x']);
    expect(allMembers(items, 'g1').map((o) => o.id)).toEqual(['a', 'b', 'c', 'x']);
    expect(groupMembers(items, null)).toEqual([]);
    expect(crossMembers(items, undefined)).toEqual([]);
    expect(groupIdsOf(items, 'b')).toEqual(['a', 'b', 'c', 'x']);
    expect(groupIdsOf(items, 'lone')).toEqual(['lone']);
    expect(groupsIn(items)).toEqual(['g1']);
  });
  it('orders a column by y', () => {
    const c = [card('b', 0, 200, 10, 10, { glue: col() }), card('a', 0, 0, 10, 10, { glue: col() })];
    expect(groupMembers(c, 'g1').map((o) => o.id)).toEqual(['a', 'b']);
  });
  it('derives the side of a cross card', () => {
    const main = groupMembers(items, 'g1');
    expect(crossSide(items[3], main)).toBe('s');
    expect(crossSide(card('n', 0, -100, 616, 80, { glue: { ...row(), cross: true } }), main)).toBe('n');
    const cmain = [card('a', 0, 0, 200, 100, { glue: col() }), card('b', 0, 108, 200, 100, { glue: col() })];
    expect(crossSide(card('e', 208, 0, 100, 208, { glue: { ...col(), cross: true } }), cmain)).toBe('e');
    expect(crossSide(card('w', -108, 0, 100, 208, { glue: { ...col(), cross: true } }), cmain)).toBe('w');
  });
  it('neighbour', () => {
    expect(neighbour(items, 'a', 'e')?.id).toBe('b');
    expect(neighbour(items, 'a', 'w')).toBeNull();
    expect(neighbour(items, 'a', 's')).toBeNull();
    expect(neighbour(items, 'x', 'e')).toBeNull();
    expect(neighbour(items, 'lone', 'e')).toBeNull();
  });
  it('groupBox and groupsOf', () => {
    expect(groupBox(groupMembers(items, 'g1'))).toEqual({ x: 0, y: 0, w: 616, h: 100 });
    const [g] = groupsOf(items);
    expect(g.ax).toBe('row');
    expect(g.cross).toEqual([{ item: items[3], side: 's' }]);
    expect(g.box).toEqual({ x: 0, y: 0, w: 616, h: 188 });
  });
  it('layoutPatches around the first card, a middle anchor, a column and folded cards', () => {
    const l = [card('a', 10, 20, 100, 50), card('b', 500, 90, 80, 300), card('c', 900, 0, 60, 10)];
    expect(layoutPatches(l, 'row')).toEqual({
      a: { x: 10, y: 20, h: 50 },
      b: { x: 118, y: 20, h: 50 },
      c: { x: 206, y: 20, h: 50 },
    });
    expect(layoutPatches(l, 'row', 'b', 70)).toEqual({
      b: { x: 500, y: 90, h: 70 },
      c: { x: 588, y: 90, h: 70 },
      a: { x: 392, y: 90, h: 70 },
    });
    expect(layoutPatches(l, 'col', 'a')).toEqual({
      a: { x: 10, y: 20, w: 100 },
      b: { x: 10, y: 78, w: 100 },
      c: { x: 10, y: 386, w: 100 },
    });
    expect(layoutPatches(l, 'col', 'c').a).toEqual({ x: 900, y: -366, w: 60 });
    const f = [card('a', 0, 0, 100, 50), card('b', 0, 0, 100, 300, { fold: true })];
    expect(layoutPatches(f, 'row').b).toEqual({ x: 108, y: 0 });
    expect(layoutPatches(f, 'col').b).toEqual({ x: 0, y: 58, w: 100 });
    expect(layoutPatches([], 'row')).toEqual({});
  });
  it('crossPatches keep the card across as long as its row', () => {
    const p = crossPatches(items, 'g1', { c: { x: 416, w: 300 } });
    expect(p).toEqual({ x: { x: 0, y: 108, w: 716 } });
    expect(crossPatches(items, 'none')).toEqual({});
    const cmain = [
      card('a', 0, 0, 200, 100, { glue: col() }),
      card('b', 0, 108, 200, 100, { glue: col() }),
      card('e', 208, 0, 100, 208, { glue: { ...col(), cross: true } }),
      card('w', -108, 0, 100, 208, { glue: { ...col(), cross: true }, fold: true }),
    ];
    expect(crossPatches(cmain, 'g1', { b: { h: 200 } })).toEqual({ e: { x: 208, y: 0, h: 308 }, w: { x: -108, y: 0 } });
    expect(crossPatches([card('x', 0, 0, 1, 1, { glue: { ...row('q'), cross: true } })], 'q')).toEqual({});
  });
});

describe('join', () => {
  const A = card('a', 0, 0, 200, 100);
  const B = card('b', 300, 10, 150, 250, { rot: 5 });
  it('canJoinBase excludes locked, docked, nested, tabbed, hidden and audio media', () => {
    expect(canJoinBase(A)).toBe(true);
    expect(canJoinBase(null)).toBe(false);
    expect(canJoinBase({ ...A, locked: true })).toBe(false);
    expect(canJoinBase({ ...A, dock: { side: 'left', col: 0, row: 0, w: 420 } })).toBe(false);
    expect(canJoinBase({ ...A, parent: { id: 'p' } })).toBe(false);
    expect(canJoinBase({ ...A, tab: { host: 'h', index: 0 } })).toBe(false);
    expect(canJoinBase({ ...A, hidden: true })).toBe(false);
    expect(canJoinBase({ ...A, type: 'media', data: { kind: 'audio' } })).toBe(false);
    expect(canJoinBase({ ...A, type: 'media', data: { kind: 'image' } })).toBe(true);
  });
  it('joinable checks the injected predicates', () => {
    const items = [A, B];
    expect(joinable(['b'], 'a', 'e', items)).toBe(true);
    expect(joinable(['a'], 'a', 'e', items)).toBe(false);
    expect(joinable(['b'], 'zz', 'e', items)).toBe(false);
    expect(joinable(['b'], 'a', 'e', items, { canLink: (o) => o.id !== 'b' })).toBe(false);
    expect(joinable(['b'], 'a', 'e', items, { canLink: (o) => o.id !== 'a' })).toBe(false);
    expect(joinable(['b'], 'a', 'e', items, { sameSpace: () => false })).toBe(false);
    expect(joinable([], 'a', 'e', items)).toBe(false);
  });
  it('joinable: one whole same-axis group, never into its own group', () => {
    const items = [
      card('a', 0, 0, 100, 100, { glue: row('g') }),
      card('b', 108, 0, 100, 100, { glue: row('g') }),
      card('c', 400, 0, 100, 100),
      card('d', 600, 0, 100, 100, { glue: row('h') }),
    ];
    expect(joinable(['a', 'b'], 'c', 'w', items)).toBe(true);
    expect(joinable(['a', 'b'], 'c', 's', items)).toBe(false); // group on the wrong axis
    expect(joinable(['a'], 'c', 'w', items)).toBe(false); // part of a group
    expect(joinable(['a', 'c'], 'd', 'e', items)).toBe(false); // mixed
    expect(joinable(['a', 'b'], 'd', 'w', items)).toBe(true);
    const same = [...items.slice(0, 2), card('e', 216, 0, 100, 100, { glue: row('g') })];
    expect(joinable(['a', 'b', 'e'], 'b', 'e', same)).toBe(false);
  });
  it('joinable across a group: one free card, one per side, never onto a cross card', () => {
    const items = [
      card('a', 0, 0, 200, 100, { glue: row() }),
      card('b', 208, 0, 200, 100, { glue: row() }),
      card('x', 0, 108, 408, 80, { glue: { ...row(), cross: true } }),
      card('c', 0, -300, 100, 100),
      card('d', 0, 500, 100, 100, { glue: row('h') }),
    ];
    expect(joinable(['c'], 'a', 'n', items)).toBe(true);
    expect(joinable(['c'], 'a', 's', items)).toBe(false); // x is already below
    expect(joinable(['c'], 'x', 'e', items)).toBe(false);
    expect(joinable(['d'], 'a', 'n', items)).toBe(false); // already linked
    expect(joinable(['c', 'd'], 'a', 'n', items)).toBe(false);
    expect(joinable(['c'], 'a', 'n', items, { sameSpace: () => false })).toBe(false);
    expect(joinable(['c'], 'a', 'n', items, { canLink: (o) => o.id !== 'c' })).toBe(false);
  });
  it('joinOps: the newcomer takes the target height beside it, JOIN_GAP apart, rotation reset', () => {
    const items = [A, B];
    const ops = joinOps(['b'], 'a', 'e', items)!;
    const out = run(items, ops);
    expect(out.a).toMatchObject({ x: 0, y: 0, h: 100, glue: { g: 'glu-a', ax: 'row' } });
    expect(out.b).toMatchObject({ x: 200 + JOIN_GAP, y: 0, w: 150, h: 100, rot: 0, glue: { g: 'glu-a', ax: 'row' } });
    expect(joinOps(['b'], 'a', 'e', [{ ...A, locked: true }, B])).toBeNull();
  });
  it('joinOps on the west: the target stays, the newcomer goes first', () => {
    const out = run([A, B], joinOps(['b'], 'a', 'w', [A, B]));
    expect(out.a).toMatchObject({ x: 0, y: 0 });
    expect(out.b).toMatchObject({ x: -158, y: 0, h: 100 });
  });
  it('joinOps stacked: the newcomer takes the width', () => {
    const out = run([A, B], joinOps(['b'], 'a', 's', [A, B], { newGroupId: () => 'G' }));
    expect(out.b).toMatchObject({ x: 0, y: 108, w: 200, h: 250, glue: { g: 'G', ax: 'col' } });
  });
  it('joinOps between two linked cards: the cards past the spot move on', () => {
    const items = [
      card('a', 0, 0, 200, 100, { glue: row() }),
      card('b', 208, 0, 200, 100, { glue: row() }),
      card('c', 50, 400, 120, 60),
    ];
    const out = run(items, joinOps(['c'], 'a', 'e', items));
    expect(out.c).toMatchObject({ x: 208, y: 0, w: 120, h: 100, glue: row() });
    expect(out.b).toMatchObject({ x: 336 });
    const pv = joinPreview(['c'], 'a', 'e', items);
    expect(pv.insert).toBe(true);
    expect(pv.others).toEqual({ b: { dx: 128, dy: 0 } });
    expect(pv.wash).toEqual(['a', 'b']);
  });
  it('joinOps across a column: the card spans the column on its side', () => {
    const items = [
      card('a', 0, 0, 200, 100, { glue: col() }),
      card('b', 0, 108, 200, 100, { glue: col() }),
      card('c', 500, 0, 120, 60),
    ];
    const plan = joinPlan(['c'], 'a', 'e', items);
    expect(plan.cross).toBe('e');
    const out = run(items, joinOps(['c'], 'a', 'e', items));
    expect(out.c).toMatchObject({ x: 208, y: 0, w: 120, h: 208, glue: { g: 'g1', ax: 'col', cross: true } });
    const pv = joinPreview(['c'], 'a', 'e', items);
    expect(pv.cross).toBe('e');
    expect(pv.tbox).toEqual({ x: 0, y: 0, w: 200, h: 208 });
    expect(pv.insert).toBe(false);
    const folded = [...items.slice(0, 2), { ...items[2], fold: true }];
    expect(joinPlan(['c'], 'a', 'e', folded).upd.c.h).toBeUndefined();
  });
  it('joining a group to a group keeps cards across following', () => {
    const items = [
      card('a', 0, 0, 200, 100, { glue: row() }),
      card('x', 0, 108, 200, 50, { glue: { ...row(), cross: true } }),
      card('b', 500, 0, 100, 100),
    ];
    const out = run(items, joinOps(['b'], 'a', 'e', items));
    expect(out.x).toMatchObject({ x: 0, y: 108, w: 308 });
  });
  it('joinPreview: slot, seam and radii', () => {
    const pv = joinPreview(['b'], 'a', 'e', [A, B]);
    expect(pv.slot).toEqual({ x: 208, y: 0, w: 150, h: 100 });
    expect(pv.dbox).toEqual(pv.slot);
    expect(pv.tbox).toEqual({ x: 0, y: 0, w: 200, h: 100 });
    expect(pv.seam).toEqual({ x: 204, y: 50, len: 100, vertical: true });
    expect(pv.radii).toEqual([12, 28, 28, 12]);
    expect(pv.insert).toBe(false);
    expect(joinPreview(['b'], 'a', 'n', [A, B]).seam.vertical).toBe(false);
  });
  it('slotRadii and seamLine on every side', () => {
    expect(slotRadii('w')).toEqual([28, 12, 12, 28]);
    expect(slotRadii('s')).toEqual([12, 12, 28, 28]);
    expect(slotRadii('n')).toEqual([28, 28, 12, 12]);
    const t = { x: 0, y: 0, w: 100, h: 100 };
    expect(seamLine(t, { x: -58, y: 0, w: 50, h: 100 }, 'w').x).toBe(-4);
    expect(seamLine(t, { x: 0, y: 108, w: 100, h: 5 }, 's')).toEqual({ x: 50, y: 104, len: 100, vertical: false });
    expect(seamLine(t, { x: 0, y: -58, w: 100, h: 50 }, 'n').y).toBe(-4);
    expect(seamLine(t, { x: 108, y: 90, w: 10, h: 5 }, 'e').len).toBe(20);
  });
  it('joinTarget: the closest joinable card within the safe gap', () => {
    const items = [A, card('c', 700, 0, 100, 100), B];
    expect(joinTarget({ ids: ['b'], box: { x: 210, y: 0, w: 150, h: 250 }, items, safeGap: 24 })?.targetId).toBe('a');
    expect(joinTarget({ ids: ['b'], box: { x: 210, y: 0, w: 150, h: 250 }, items, safeGap: 24 })?.side).toBe('e');
    expect(joinTarget({ ids: ['b'], box: { x: 260, y: 0, w: 150, h: 250 }, items, safeGap: 24 })).toBeNull();
    expect(
      joinTarget({ ids: ['b'], box: { x: 260, y: 0, w: 150, h: 250 }, items, safeGap: 24, reach: 40 })?.targetId,
    ).toBe('a');
    expect(
      joinTarget({
        ids: ['b'],
        box: { x: 560, y: 0, w: 150, h: 100 },
        items,
        safeGap: 24,
        candidates: [A, items[1], B],
      })?.targetId,
    ).toBe('c');
    expect(
      joinTarget({ ids: ['b'], box: { x: 210, y: 0, w: 150, h: 250 }, items, safeGap: 24, canLink: () => false }),
    ).toBeNull();
  });
  it('uniqueGroupId avoids ids in use', () => {
    expect(
      uniqueGroupId(
        [card('a', 0, 0, 1, 1, { glue: row('glu-a') }), card('b', 0, 0, 1, 1, { glue: row('glu-a-2') })],
        'a',
      ),
    ).toBe('glu-a-3');
  });
});

describe('unlink and relayout', () => {
  const three = () => [
    card('a', 0, 0, 200, 100, { glue: row() }),
    card('b', 208, 0, 200, 100, { glue: row() }),
    card('c', 416, 0, 200, 100, { glue: row() }),
  ];
  it('detachOne: the card steps down and the rest close up', () => {
    const items = three();
    const out = run(items, detachOne('b', items));
    expect(out.b.glue).toBeUndefined();
    expect(out.b).toMatchObject({ x: 208, y: 140 });
    expect(out.c).toMatchObject({ x: 208, y: 0 });
    expect(out.a.glue).toEqual(row());
    expect(detachOne('zz', items)).toEqual([]);
  });
  it('detachOne from a column steps right; nudge off keeps the place', () => {
    const items = [
      card('a', 0, 0, 200, 100, { glue: col() }),
      card('b', 0, 108, 200, 100, { glue: col() }),
      card('c', 0, 216, 200, 100, { glue: col() }),
    ];
    expect(run(items, detachOne('a', items)).a).toMatchObject({ x: 240, y: 0 });
    expect(run(items, detachOne('a', items)).b).toMatchObject({ x: 0, y: 108 });
    expect(run(items, detachOne('a', items, { nudge: false })).a).toMatchObject({ x: 0, y: 0 });
  });
  it('detachOne of a cross card nudges it 40 away on its side', () => {
    const items = [...three(), card('x', 0, 108, 616, 80, { glue: { ...row(), cross: true } })];
    expect(run(items, detachOne('x', items)).x).toMatchObject({ y: 148 });
    const n = [...three(), card('x', 0, -88, 616, 80, { glue: { ...row(), cross: true } })];
    expect(run(n, detachOne('x', n)).x).toMatchObject({ y: -128 });
    expect(run(n, detachOne('x', n, { nudge: false })).x).toMatchObject({ y: -88 });
    const c = [card('a', 0, 0, 100, 100, { glue: col() }), card('b', 0, 108, 100, 100, { glue: col() })];
    const e = [...c, card('e', 108, 0, 50, 208, { glue: { ...col(), cross: true } })];
    expect(run(e, detachOne('e', e)).e).toMatchObject({ x: 148 });
    const w = [...c, card('w', -58, 0, 50, 208, { glue: { ...col(), cross: true } })];
    expect(run(w, detachOne('w', w)).w).toMatchObject({ x: -98 });
  });
  it('detachOne leaving one card with a card across: they regroup on the other axis', () => {
    const items = [
      card('a', 0, 0, 200, 100, { glue: col() }),
      card('b', 0, 108, 200, 100, { glue: col() }),
      card('e', 208, 0, 100, 208, { glue: { ...col(), cross: true } }),
    ];
    const out = run(items, detachOne('b', items, { newGroupId: () => 'N' }));
    expect(out.a.glue).toEqual({ g: 'N', ax: 'row' });
    expect(out.e.glue).toEqual({ g: 'N', ax: 'row' });
    expect(out.e).toMatchObject({ x: 208, y: 0, h: 100 });
  });
  it('detachOne leaving one card alone: it stops being linked', () => {
    const items = [card('a', 0, 0, 200, 100, { glue: row() }), card('b', 208, 0, 200, 100, { glue: row() })];
    const out = run(items, detachOne('b', items));
    expect(out.a.glue).toBeUndefined();
  });
  it('unlinkOps: the whole group steps apart to the safe distance', () => {
    const items = three();
    const out = run(items, unlinkOps(['a', 'b', 'c'], items, 24));
    expect([out.a.x, out.b.x, out.c.x]).toEqual([0, 224, 448]);
    expect(Object.values(out).every((o) => !o.glue)).toBe(true);
    expect(unlinkOps(['zz'], items)).toEqual([]);
    const c = [card('a', 0, 0, 100, 100, { glue: col() }), card('b', 0, 108, 100, 100, { glue: col() })];
    expect(run(c, unlinkOps(['b'], c, 24)).b.y).toBe(124);
  });
  it('unlinkOps of one card: the rest of the group closes up again', () => {
    const items = three();
    const out = run(items, unlinkOps(['c'], items, 24));
    expect(out.c).toMatchObject({ x: 432 });
    expect(out.c.glue).toBeUndefined();
    expect(out.a.glue).toEqual(row());
  });
  it('unlinkOps skips cross cards in the step-apart pass', () => {
    const items = [...three(), card('x', 0, 108, 616, 80, { glue: { ...row(), cross: true } })];
    const out = run(items, unlinkOps(['x'], items, 24));
    expect(out.x.glue).toBeUndefined();
    expect(out.x.y).toBe(108);
  });
  it('relayoutGroup re-lays from an anchor; a folded anchor takes an open card height', () => {
    const items = [card('a', 0, 0, 200, 100, { glue: row() }), card('b', 250, 30, 100, 300, { glue: row() })];
    expect(run(items, relayoutGroup('g1', items)).b).toMatchObject({ x: 208, y: 0, h: 100 });
    expect(run(items, relayoutGroup('g1', items, 'b')).a).toMatchObject({ x: 42, y: 30, h: 300 });
    const f = [{ ...items[0], fold: true }, items[1]];
    expect(run(f, relayoutGroup('g1', f)).b.h).toBe(300);
    const one = [items[0]];
    expect(run(one, relayoutGroup('g1', one)).a.glue).toBeUndefined();
    const onlyCross = [card('x', 0, 0, 1, 1, { glue: { ...row(), cross: true } })];
    expect(run(onlyCross, relayoutGroup('g1', onlyCross)).x.glue).toBeUndefined();
    const c = [card('a', 0, 0, 200, 100, { glue: col() }), card('b', 0, 300, 100, 100, { glue: col() })];
    expect(run(c, relayoutGroup('g1', c)).b).toMatchObject({ x: 0, y: 108, w: 200 });
  });
  it('tidyGroups patches only cards more than 1 unit off', () => {
    const items = [
      card('a', 0, 0, 200, 100, { glue: row() }),
      card('b', 208.6, 0, 100, 100, { glue: row() }),
      card('c', 0, 500, 50, 50),
    ];
    expect(tidyPatches(items)).toEqual({});
    const grown = [items[0], { ...items[1], h: 180 }];
    expect(tidyGroups(grown)).toEqual([{ op: 'patch', id: 'b', set: { x: 208, y: 0, h: 100 } }]);
  });
  it('splitAtSeamOps breaks a group at a seam', () => {
    const items = [
      ...three(),
      card('d', 624, 0, 200, 100, { glue: row() }),
      card('x', 0, 108, 824, 80, { glue: { ...row(), cross: true } }),
    ];
    const out = run(items, splitAtSeamOps('b', 'c', items, 24, { newGroupId: () => 'R' }));
    expect(out.a.glue).toEqual(row());
    expect(out.b.glue).toEqual(row());
    expect(out.c).toMatchObject({ x: 432, glue: { g: 'R', ax: 'row' } });
    expect(out.d).toMatchObject({ x: 640 });
    expect(out.x.glue).toBeUndefined();
    const solo = run(items, splitAtSeamOps('a', 'b', items));
    expect(solo.a.glue).toBeUndefined();
    expect(solo.b.glue?.g).toBe('glu-b');
    expect(splitAtSeamOps('a', 'c', items)).toEqual([]);
    expect(splitAtSeamOps('x', 'a', items)).toEqual([]);
    const two = three().slice(0, 2);
    const t = run(two, splitAtSeamOps('a', 'b', two));
    expect(t.b.glue).toBeUndefined();
    const col2 = [card('a', 0, 0, 100, 100, { glue: col() }), card('b', 0, 108, 100, 100, { glue: col() })];
    expect(run(col2, splitAtSeamOps('a', 'b', col2)).b.y).toBe(124);
  });
});

describe('seamsOf', () => {
  it('lists seams between neighbours and with cross cards', () => {
    const items = [
      card('a', 0, 0, 200, 100, { glue: row() }),
      card('b', 208, 0, 200, 100, { glue: row() }),
      card('x', 0, 108, 408, 80, { glue: { ...row(), cross: true } }),
      card('n', 0, -88, 408, 80, { glue: { ...row(), cross: true } }),
    ];
    const s = seamsOf('g1', items);
    expect(s[0]).toEqual({
      a: 'a',
      b: 'b',
      ax: 'row',
      rect: { x: 200, y: 0, w: 8, h: 100 },
      at: 204,
      from: 0,
      to: 100,
    });
    expect(s[1]).toMatchObject({
      a: 'a',
      b: 'x',
      ax: 'col',
      cross: 's',
      rect: { x: 0, y: 100, w: 408, h: 8 },
      at: 104,
    });
    expect(s[2]).toMatchObject({ a: 'n', b: 'a', cross: 'n', rect: { x: 0, y: -8, w: 408, h: 8 } });
    expect(seamsOf('none', items)).toEqual([]);
  });
  it('column seams and cross cards beside a column', () => {
    const items = [
      card('a', 0, 0, 200, 100, { glue: col() }),
      card('b', 0, 108, 200, 100, { glue: col() }),
      card('e', 208, 0, 100, 208, { glue: { ...col(), cross: true } }),
      card('w', -108, 0, 100, 208, { glue: { ...col(), cross: true } }),
    ];
    const s = seamsOf('g1', items);
    expect(s[0]).toMatchObject({ ax: 'col', rect: { x: 0, y: 100, w: 200, h: 8 } });
    expect(s[1]).toMatchObject({ a: 'a', b: 'e', ax: 'row', cross: 'e', rect: { x: 200, y: 0, w: 8, h: 208 } });
    expect(s[2]).toMatchObject({ a: 'w', b: 'a', cross: 'w', rect: { x: -8, y: 0, w: 8, h: 208 } });
  });
});
