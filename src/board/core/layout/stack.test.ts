import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import {
  MAIN,
  SMALL,
  STEP,
  addStepOps,
  addStepsOps,
  breakOutOps,
  stackOutOps,
  canAdopt,
  canHold,
  nestDepth,
  foldOps,
  nestHeight,
  hiddenByFold,
  nextStepOps,
  removeWithStepsOps,
  rollupLabel,
  stackDropBox,
  stackDropTarget,
  stackHeight,
  stackIndexAt,
  stackNest,
  stackReflow,
  stackReorderOps,
  stackRollup,
  stackSlot,
  stackAdoptOps,
  stackTargetAt,
  stepsOf,
  stickyHolds,
  toggleDoneOps,
} from './stack';
import { World, dense, mk } from './testWorld';

const P: Item = mk('p', 'sticky', 0, 0, 160, 112);
const step = (id: string, order: number, extra: Partial<Item> = {}) =>
  mk(id, 'sticky', 0, 0, 0, 0, {
    ...stackSlot(P, order),
    parent: { id: 'p', order },
    data: { size: 'small' },
    ...extra,
  });
let n = 0;
const makeItem = (type: string, data: Record<string, unknown>): Item => mk(`n${++n}`, type, 0, 0, 160, 112, { data });

// Port of board/steps.test.js (the parts about steps).
describe('steps.test.js port', () => {
  it('steps come in order, with a done count', () => {
    const items = [P, step('b', 1, { data: { done: true } }), step('a', 0)];
    expect(stepsOf(items, 'p').map((s) => s.id)).toEqual(['a', 'b']);
    expect(stackRollup(stepsOf(items, 'p'))).toEqual({ done: 1, total: 2 });
    expect(stepsOf(items, 'a')).toEqual([]);
  });

  it('steps sit under the task, a little in from its left edge', () => {
    expect(stackSlot(P, 0)).toEqual({ x: STEP.indent, y: 112 + STEP.top, w: 160 - STEP.indent, h: STEP.h });
    expect(stackSlot(P, 2).y - stackSlot(P, 1).y).toBe(STEP.h + STEP.gap);
  });

  it('a sticky dragged over a task finds its slot; steps and Jody task cards cannot hold steps; Planning cards can', () => {
    const w = new World([P, step('a', 0), mk('n', 'sticky', 20, 112 + 60, 160, 112)]);
    const opts = { holds: stickyHolds };
    expect(stackTargetAt([w.get('p')], w.get('n'), w, opts)).toEqual({ parent: 'p', index: 1 });
    expect(stackTargetAt([w.get('p')], { ...w.get('n'), x: 900 }, w, opts)).toBeNull();
    expect(canHold(w.get('a'), w.getItem, opts)).toBe(false);
    expect(canHold({ ...P, data: { board: 'plan' } }, w.getItem, opts)).toBe(true);
    expect(canHold({ ...P, data: { planId: 'x' } }, w.getItem, opts)).toBe(true);
    expect(canHold({ ...P, data: { task: 's1' } }, w.getItem, opts)).toBe(false);
  });
});

describe('geometry', () => {
  it('has the sticky sizes and the stack height', () => {
    expect(MAIN).toEqual({ w: 160, h: 112 });
    expect(SMALL).toEqual({ w: 160, h: 44 });
    expect(stackHeight(0)).toBe(0);
    expect(stackHeight(3, true)).toBe(0);
    expect(stackHeight(2)).toBe(8 + 2 * 50 - 6);
    expect(stackSlot({ x: 0, y: 0, w: 50, h: 10 }, 0).w).toBe(80);
  });
  it('drop box is the parent plus 12 and a column with one more slot', () => {
    expect(stackDropBox(P, 1)).toEqual({ x: -12, y: -12, w: 184, h: 112 + 8 + 100 + 24 });
    expect(stackDropBox({ ...P, fold: true }, 3)).toEqual({ x: -12, y: -12, w: 184, h: 136 });
  });
  it('index: over the body goes first (last when folded), below goes by slot', () => {
    expect(stackIndexAt(P, 2, { x: 80, y: 50 })).toBe(0);
    expect(stackIndexAt({ ...P, fold: true }, 2, { x: 80, y: 50 })).toBe(2);
    expect(stackIndexAt(P, 2, { x: 80, y: 112 + 8 + 22 + 50 })).toBe(1);
    expect(stackIndexAt(P, 2, { x: 80, y: 1000 })).toBe(-1);
    expect(stackIndexAt(P, 2, { x: 80, y: 112 + 8 + 22 + 50 * 2 + 10 })).toBe(2);
  });
});

describe('adopt, move, leave', () => {
  it('makes a card a step at the index, dense orders, small slot, parent unfolds', () => {
    const w = new World([{ ...P, fold: true }, step('a', 0), step('b', 1), mk('n', 'sticky', 300, 300, 160, 112)]);
    w.apply(stackAdoptOps(w.get('p'), w.get('n'), 1, w, { adoptData: () => ({ size: 'small' }) }));
    expect(w.childrenOf('p').map((c) => c.id)).toEqual(['a', 'n', 'b']);
    expect(dense(w.childrenOf('p'))).toBe(true);
    expect(w.get('n')).toMatchObject({ ...stackSlot(P, 1), data: { size: 'small' } });
    expect(w.get('b')).toMatchObject(stackSlot(P, 2));
    expect(w.get('p').fold).toBe(false);
  });

  it('moves a step from another parent, and that column closes up', () => {
    const Q = mk('q', 'sticky', 400, 0, 160, 112);
    const w = new World([
      P,
      Q,
      step('a', 0),
      step('b', 1),
      mk('x', 'sticky', 0, 0, 0, 0, { ...stackSlot(Q, 0), parent: { id: 'q', order: 0 } }),
    ]);
    w.apply(stackAdoptOps(w.get('q'), w.get('a'), 0, w));
    expect(w.childrenOf('q').map((c) => c.id)).toEqual(['a', 'x']);
    expect(w.get('b')).toMatchObject({ ...stackSlot(P, 0), parent: { id: 'p', order: 0 } });
  });

  it('brings a card own steps along when it becomes a step (one level)', () => {
    const w = new World([
      P,
      mk('t', 'sticky', 400, 0, 160, 112, { fold: true }),
      mk('t1', 'sticky', 0, 0, 1, 1, { parent: { id: 't', order: 0 } }),
    ]);
    w.apply(stackAdoptOps(w.get('p'), w.get('t'), 0, w));
    expect(w.childrenOf('p').map((c) => c.id)).toEqual(['t', 't1']);
    expect(w.childrenOf('t')).toEqual([]);
    expect(w.get('t').fold).toBe(false);
  });

  it('breaks a step out, the column closes up; reorder moves within it', () => {
    const w = new World([P, step('a', 0), step('b', 1), step('c', 2)]);
    w.apply(stackReorderOps(w.get('p'), w.get('c'), 0, w));
    expect(w.childrenOf('p').map((c) => c.id)).toEqual(['c', 'a', 'b']);
    w.apply(breakOutOps(w.get('p'), w.get('a'), w));
    expect(w.get('a').parent).toBeUndefined();
    expect(w.childrenOf('p').map((c) => c.id)).toEqual(['c', 'b']);
    expect(w.get('b')).toMatchObject(stackSlot(P, 1));
  });

  it('a step taken out is a normal note again (D-94: main size, not small, not folded)', () => {
    const small = { ...step('a', 0), fold: true, data: { size: 'small', text: 'a' } };
    const w = new World([P, small, step('b', 1)]);
    w.apply(stackOutOps(w.get('p'), w.get('a'), w));
    expect(w.get('a')).toMatchObject({ w: MAIN.w, h: MAIN.h, fold: false });
    expect(w.get('a').parent).toBeUndefined();
    expect((w.get('a').data as { size?: string }).size).toBeUndefined();
  });

  it('carries steps with the parent (reflow at the new box)', () => {
    const w = new World([P, step('a', 0)]);
    w.apply(stackReflow(w.get('p'), { x: 100, y: 50, w: 200, h: 112 }, w));
    expect(w.get('a')).toMatchObject({ x: 118, y: 50 + 112 + 8, w: 182 });
  });
});

describe('depth, any parent', () => {
  it('checks depth and cycles', () => {
    const w = new World([
      P,
      step('a', 0),
      mk('x', 'note', 500, 0, 200, 100),
      mk('k', 'note', 0, 0, 1, 1, { parent: { id: 'x', order: 0 } }),
    ]);
    expect(nestDepth(w.get('a'), w.getItem)).toBe(1);
    expect(nestHeight(w.get('p'), w.childrenOf)).toBe(1);
    // depth 1: a step cannot hold steps; a card with steps cannot become one
    expect(canAdopt(w.get('a'), w.get('x'), w)).toBe(false);
    expect(canAdopt(w.get('p'), w.get('x'), w)).toBe(false);
    expect(canAdopt(w.get('p'), w.get('p'), w)).toBe(false);
    // depth 2 allows both
    expect(canAdopt(w.get('a'), w.get('k'), w, {}, 2)).toBe(true);
    expect(canAdopt(w.get('p'), w.get('x'), w, {}, 2)).toBe(true);
    // never a cycle
    expect(canAdopt(w.get('a'), w.get('p'), w, {}, 5)).toBe(false);
    expect(canAdopt(w.get('p'), w.get('a'), w, { accepts: (c) => c.type === 'note' }, 3)).toBe(false);
    expect(canHold(undefined, w.getItem)).toBe(false);
  });
  it('lets any card hold steps; maxDepth from settings', () => {
    const L = mk('l', 'link', 0, 0, 300, 330);
    const w = new World([L, mk('n', 'sticky', 10, 340, 160, 112), mk('m', 'sticky', 0, 0, 1, 1)], { maxNestDepth: 2 });
    const t = stackDropTarget();
    expect(t.accepts([w.get('n')], w.ctx('l'))).toBe(true);
    expect(t.accepts([w.get('n'), w.get('m')], w.ctx('l'))).toBe(false);
    expect(stackTargetAt([w.get('l')], w.get('n'), w)).toEqual({ parent: 'l', index: 0 });
    expect(stackTargetAt([w.get('l')], w.get('n'), w, {}, ['l'])).toBeNull();
  });
});

describe('stackDropTarget', () => {
  const t = stackDropTarget({ holds: stickyHolds });
  it('shows the dashed slot at the insertion index with its pill', () => {
    const w = new World([P, mk('n', 'sticky', 20, 300, 160, 112)]);
    const pv = t.over!([w.get('n')], { x: 0, y: 0 }, w.ctx('p'));
    expect(pv).toBeNull();
    const near = { ...w.get('n'), y: 112 };
    const pv2 = t.over!([near], { x: 0, y: 0 }, w.ctx('p'))!;
    expect(pv2).toMatchObject({ index: 0, label: 'Drop to make it a step', rect: stackSlot(P, 0), tone: 'accept' });
    const v = new World([P, step('a', 0), mk('n', 'sticky', 20, 172, 160, 112)]);
    const pv3 = t.over!([v.get('n')], { x: 0, y: 0 }, v.ctx('p'))!;
    expect(pv3).toMatchObject({ index: 1, label: 'Drop to add a step' });
    expect(pv3.line).toEqual({ x1: 18, y1: 120 + 44 + 3, x2: 160, y2: 120 + 44 + 3 });
  });
  it('drops and breaks out through the protocol shape', () => {
    const w = new World([P, step('a', 0), mk('n', 'sticky', 20, 172, 160, 112)]);
    w.apply(t.drop([w.get('n')], { x: 0, y: 0 }, w.ctx('p')));
    expect(w.childrenOf('p').map((c) => c.id)).toEqual(['a', 'n']);
    w.apply(t.out!(w.get('a'), w.ctx('p')));
    expect(w.childrenOf('p').map((c) => c.id)).toEqual(['n']);
    expect(t.drop([{ ...w.get('a'), x: 900 }], { x: 0, y: 0 }, w.ctx('p')).length).toBeGreaterThan(0);
  });
});

describe('add, fold, delete, rollup', () => {
  it('adds a step at an index (Enter adds the next) and several at once', () => {
    const w = new World([{ ...P, fold: true }, step('a', 0), step('b', 1)]);
    const ops = nextStepOps(w.get('a'), w, makeItem, { text: 'Next' });
    expect(ops[0]).toMatchObject({
      op: 'add',
      item: { type: 'sticky', parent: { id: 'p', order: 1 }, data: { text: 'Next' } },
    });
    w.apply(ops);
    expect(w.childrenOf('p').map((c) => c.data.text ?? c.id)).toEqual(['a', 'Next', 'b']);
    expect(w.get('b')).toMatchObject(stackSlot(P, 2));
    expect(w.get('p').fold).toBe(false);
    w.apply(addStepsOps(w.get('p'), w.childrenOf('p'), ['x', 'y'], makeItem));
    expect(w.childrenOf('p')).toHaveLength(5);
    expect(dense(w.childrenOf('p'))).toBe(true);
    expect(nextStepOps(mk('lone', 'sticky', 0, 0, 1, 1), w, makeItem)).toEqual([]);
    expect(addStepOps(w.get('p'), [], makeItem, { index: -3 })[0]).toMatchObject({ item: { parent: { order: 0 } } });
  });
  it('folds and unfolds; hidden steps', () => {
    const w = new World([P, step('a', 0)]);
    w.apply(foldOps(w.get('p'), true, w.childrenOf('p')));
    expect(hiddenByFold(w.get('a'), w.getItem)).toBe(true);
    expect(foldOps(w.get('p'), false, w.childrenOf('p'))[0]).toEqual({ op: 'patch', id: 'p', set: { fold: false } });
    expect(hiddenByFold(w.get('p'), w.getItem)).toBe(false);
  });
  it('deletes a parent with its steps; a deleted step closes its column', () => {
    const w = new World([P, step('a', 0), step('b', 1), step('c', 2)]);
    const ops = removeWithStepsOps(['b'], w);
    w.apply(ops);
    expect(w.childrenOf('p').map((c) => c.id)).toEqual(['a', 'c']);
    expect(w.get('c')).toMatchObject({ ...stackSlot(P, 1), parent: { order: 1 } });
    w.apply(removeWithStepsOps(['p'], w));
    expect(w.all()).toEqual([]);
  });
  it('rollup labels and done toggle', () => {
    expect(rollupLabel({ done: 1, total: 3 })).toBe('1 of 3 done');
    expect(rollupLabel({ done: 1, total: 3 }, true)).toBe('3 steps · 1 done');
    expect(rollupLabel({ done: 0, total: 1 }, true)).toBe('1 step · 0 done');
    expect(toggleDoneOps(step('a', 0))).toEqual([{ op: 'patch', id: 'a', set: {}, data: { done: true } }]);
    const s = stackNest({ maxDepth: 2 });
    expect(s).toMatchObject({ layout: 'stack', carry: true, cascadeDelete: true, fold: true, maxDepth: 2 });
    expect((s.accepts as (c: Item) => boolean)(P)).toBe(true);
  });
});
