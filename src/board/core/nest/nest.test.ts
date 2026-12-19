import { describe, expect, it } from 'vitest';
import type { Item, NestSpec } from '../types';
import { cellsNest } from '../layout/cells';
import { flowNest } from '../layout/flow';
import { freeNest } from '../layout/free';
import { stackNest, stackSlot } from '../layout/stack';
import { frameDataFor, templateById } from '../layout/templates';
import { World, dense, mk } from '../layout/testWorld';
import {
  canNest,
  carryIds,
  cascadeIds,
  defaultRollup,
  densifyOps,
  foldedAway,
  geometricMembers,
  maxDepthFor,
  nestSpecOf,
  relayoutChildren,
  nestRemoveOps,
  reparentOps,
  rollupOf,
  specAccepts,
} from './nest';

const specs: Record<string, NestSpec> = {
  sticky: stackNest(),
  note: stackNest({ maxDepth: 3 }),
  linkset: flowNest,
  frame: cellsNest,
  area: freeNest,
};
const specOf = (it: Item) => specs[it.type] ?? null;

describe('specs and depth', () => {
  it('reads the spec from capabilities', () => {
    expect(nestSpecOf({ nest: flowNest })).toBe(flowNest);
    expect(nestSpecOf({})).toBeNull();
    expect(nestSpecOf(undefined)).toBeNull();
  });
  it('accepts by type list or predicate; depth capped by settings', () => {
    expect(specAccepts(cellsNest, mk('a', 'sticky', 0, 0, 1, 1))).toBe(true);
    expect(specAccepts(cellsNest, mk('a', 'area', 0, 0, 1, 1))).toBe(false);
    expect(specAccepts(flowNest, mk('a', 'sticky', 0, 0, 1, 1))).toBe(true);
    expect(maxDepthFor(stackNest({ maxDepth: 3 }), 2)).toBe(2);
    expect(maxDepthFor({ ...freeNest, maxDepth: undefined })).toBe(1);
  });
  it('refuses cycles and too deep trees', () => {
    const w = new World([
      mk('p', 'note', 0, 0, 100, 100),
      mk('c', 'note', 0, 0, 1, 1, { parent: { id: 'p', order: 0 } }),
      mk('g', 'note', 0, 0, 1, 1),
    ]);
    expect(canNest(w.get('g'), w.get('c'), specs.note!, w)).toBe(true);
    expect(canNest(w.get('g'), w.get('c'), specs.note!, w, 1)).toBe(false);
    expect(canNest(w.get('p'), w.get('c'), specs.note!, w)).toBe(false);
    expect(canNest(w.get('p'), w.get('p'), specs.note!, w)).toBe(false);
    expect(canNest(mk('z', 'area', 0, 0, 1, 1), w.get('p'), cellsNest, w)).toBe(false);
  });
});

describe('reparent and relayout', () => {
  it('writes or clears the ref', () => {
    const c = mk('c', 'sticky', 0, 0, 1, 1, { parent: { id: 'x', order: 2 } });
    expect(reparentOps(c, mk('p', 'frame', 0, 0, 1, 1), 1, 0)).toEqual([
      { op: 'patch', id: 'c', set: { parent: { id: 'p', slot: 1, order: 0 } } },
    ]);
    expect(reparentOps(c, null)).toEqual([{ op: 'patch', id: 'c', set: { parent: undefined } }]);
    expect(reparentOps(c, mk('x', 'note', 0, 0, 1, 1), undefined, 2)).toEqual([]);
  });
  it('dispatches to the layout', () => {
    const P = mk('p', 'sticky', 0, 0, 160, 112);
    const kid = mk('k', 'sticky', 999, 999, 1, 1, { parent: { id: 'p', order: 0 } });
    expect(relayoutChildren(P, [kid], specs.sticky!)).toEqual([
      { op: 'patch', id: 'k', set: { ...stackSlot(P, 0), rot: 0 } },
    ]);
    const S = mk('s', 'linkset', 0, 0, 988, 780);
    expect(relayoutChildren(S, [mk('l', 'link', 0, 0, 300, 330, { parent: { id: 's', order: 0 } })], flowNest)).toEqual(
      [
        { op: 'patch', id: 'l', set: { x: 24, y: 76, rot: 0 } },
        { op: 'patch', id: 's', set: { h: 76 + 330 + 24 } },
      ],
    );
    const F = mk('f', 'frame', 0, 0, 1242, 540, { data: frameDataFor(templateById('kanban')!)! });
    expect(
      relayoutChildren(F, [mk('c', 'sticky', 0, 0, 160, 112, { parent: { id: 'f', slot: 1, order: 0 } })], cellsNest),
    ).toEqual([{ op: 'patch', id: 'c', set: { x: 434, y: 152, rot: 0 } }]);
    expect(relayoutChildren(F, [], freeNest)).toEqual([]);
    expect(relayoutChildren(P, [kid], specs.sticky!, { box: { x: 10, y: 10, w: 160, h: 112 } })[0]).toMatchObject({
      set: { x: 28 },
    });
  });
  it('densifies orders per slot', () => {
    const kids = [
      mk('a', 's', 0, 0, 1, 1, { parent: { id: 'f', slot: 0, order: 4 } }),
      mk('b', 's', 0, 0, 1, 1, { parent: { id: 'f', slot: 0, order: 9 } }),
      mk('c', 's', 0, 0, 1, 1, { parent: { id: 'f', slot: 1, order: 3 } }),
    ];
    const w = new World(kids);
    w.apply(densifyOps('f', kids));
    expect(dense(w.all())).toBe(true);
  });
});

describe('rollup', () => {
  it('uses the spec rollup or counts done and faded', () => {
    const kids = [
      mk('a', 's', 0, 0, 1, 1, { data: { done: true } }),
      mk('b', 's', 0, 0, 1, 1, { data: { faded: true } }),
      mk('c', 's', 0, 0, 1, 1),
    ];
    expect(defaultRollup(kids)).toEqual({ done: 2, total: 3 });
    expect(rollupOf(kids, stackNest())).toEqual({ done: 1, total: 3 });
    expect(rollupOf(kids, null)).toEqual({ done: 2, total: 3 });
    expect(rollupOf([], stackNest())).toBeUndefined();
  });
});

describe('carry, cascade, remove, fold', () => {
  const build = () =>
    new World([
      mk('area', 'area', 0, 0, 2000, 2000),
      mk('s', 'linkset', 100, 100, 988, 780),
      mk('l1', 'link', 124, 176, 300, 330, { parent: { id: 's', order: 0 } }),
      mk('l2', 'link', 444, 176, 300, 330, { parent: { id: 's', order: 1 } }),
      mk('p', 'sticky', 1500, 100, 160, 112),
      mk('k1', 'sticky', 1518, 220, 142, 44, { parent: { id: 'p', order: 0 } }),
      mk('k2', 'sticky', 1518, 270, 142, 44, { parent: { id: 'p', order: 1 } }),
      mk('far', 'sticky', 5000, 5000, 10, 10),
    ]);
  it('carries stored children and geometric members', () => {
    const w = build();
    const geo = (a: Item) => geometricMembers(a, w.all(), ['area']);
    expect(carryIds(['s'], w, specOf).sort()).toEqual(['l1', 'l2', 's']);
    const all = carryIds(['area'], w, specOf, geo).sort();
    expect(all).toEqual(['area', 'k1', 'k2', 'l1', 'l2', 'p', 's']);
    expect(carryIds(['far'], w, specOf)).toEqual(['far']);
    expect(carryIds(['ghost'], w, specOf)).toEqual(['ghost']);
  });
  it('cascades only where the spec says so', () => {
    const w = build();
    expect(cascadeIds(['p'], w, specOf).sort()).toEqual(['k1', 'k2', 'p']);
    expect(cascadeIds(['s'], w, specOf)).toEqual(['s']);
  });
  it('removes with cascade, frees members of non-cascading parents, closes gaps', () => {
    const w = build();
    w.apply(nestRemoveOps(['s', 'k1'], w, specOf));
    expect(w.getItem('s')).toBeUndefined();
    expect(w.get('l1').parent).toBeUndefined();
    expect(w.get('k2')).toMatchObject({ parent: { id: 'p', order: 0 }, y: 100 + 112 + 8 });
    const v = build();
    v.apply(nestRemoveOps(['p'], v, specOf));
    expect(['p', 'k1', 'k2'].map((id) => v.getItem(id))).toEqual([undefined, undefined, undefined]);
    const u = build();
    u.apply(nestRemoveOps(['l1'], u, () => null));
    expect(u.get('l2').parent).toEqual({ id: 's', order: 1 });
  });
  it('knows what a fold hides', () => {
    const w = build();
    w.apply([{ op: 'patch', id: 'p', set: { fold: true } }]);
    expect(foldedAway(w.get('k1'), w.getItem, specOf)).toBe(true);
    expect(foldedAway(w.get('l1'), w.getItem, specOf)).toBe(false);
    expect(foldedAway(w.get('p'), w.getItem, specOf)).toBe(false);
  });
});
