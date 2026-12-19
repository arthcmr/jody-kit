import { describe, expect, it, vi } from 'vitest';
import type { Item, Op, Txn } from '../types';
import { applyOps, applyOpsWithInverse, createBoardStore, diffFields, invertTxn } from './store';
import {
  ancestors,
  childrenInSlot,
  childrenOf,
  depthOf,
  descendants,
  groupIds,
  groupOf,
  itemsOf,
  removeOps,
  topLevelOrder,
} from './selectors';

const sticky = (id: string, over: Partial<Item> = {}): Item => ({
  id,
  type: 'sticky',
  x: 0,
  y: 0,
  w: 112,
  h: 112,
  by: 'you',
  data: { text: id, color: 'butter' },
  ...over,
});
const txn = (ops: Op[], undo: Txn['undo'] = 'step', label = 'Edit'): Txn => ({ ops, label, undo, source: 'user' });
const add = (it: Item, index?: number): Op =>
  index === undefined ? { op: 'add', item: it } : { op: 'add', item: it, index };
const move = (id: string, x: number, y: number): Op => ({ op: 'patch', id, set: { x, y } });

describe('createBoardStore (ported from store/board.test.js)', () => {
  it('add, move, remove, undo and redo', () => {
    const b = createBoardStore();
    b.apply(txn([add(sticky('a'))]));
    b.apply(txn([add(sticky('b'))]));
    expect(b.getOrder()).toEqual(['a', 'b']);
    b.apply(txn([move('a', 10, 20)]));
    expect(b.getItem('a')!.x).toBe(10);
    b.apply(txn([{ op: 'remove', id: 'a' }]));
    expect(b.getItem('a')).toBeUndefined();
    b.undo(); // restores a (after the move)
    expect(b.getItem('a')!.x).toBe(10);
    expect(b.getOrder()).toEqual(['a', 'b']);
    b.undo(); // the move
    b.undo(); // add b
    expect(b.getItem('b')).toBeUndefined();
    b.redo();
    expect(b.getItem('b')).toBeTruthy();
    expect(b.canRedo()).toBe(true);
  });

  it('a drag is one undo step (a step, then merges)', () => {
    const b = createBoardStore({ items: [sticky('a')] });
    for (let i = 1; i <= 20; i++) b.apply(txn([move('a', i, i)], i === 1 ? 'step' : 'merge', 'Move'));
    expect(b.getItem('a')!.x).toBe(20);
    expect(b.undoLabel()).toBe('Move');
    b.undo();
    expect(b.getItem('a')!.x).toBe(0);
    expect(b.canUndo()).toBe(false);
    b.redo();
    expect(b.getItem('a')!.x).toBe(20);
    expect(b.redoLabel()).toBeNull();
  });

  it('history is capped at 60 steps', () => {
    const b = createBoardStore();
    for (let i = 0; i < 80; i++) b.apply(txn([add(sticky(`s${i}`))]));
    let n = 0;
    while (b.canUndo()) {
      b.undo();
      n++;
    }
    expect(n).toBe(60);
    expect(b.getOrder()).toHaveLength(20);
    const small = createBoardStore(undefined, { history: 2 });
    for (let i = 0; i < 5; i++) small.apply(txn([add(sticky(`s${i}`))]));
    small.undo();
    small.undo();
    expect(small.canUndo()).toBe(false);
    const none = createBoardStore(undefined, { history: 0 });
    none.apply(txn([add(sticky('a'))]));
    expect(none.canUndo()).toBe(false);
  });

  it("'none' is not undoable and keeps redo; a new step clears redo; merge with no step becomes a step", () => {
    const b = createBoardStore({ items: [sticky('a')] });
    b.apply(txn([move('a', 5, 5)], 'merge'));
    expect(b.canUndo()).toBe(true);
    b.undo();
    expect(b.canRedo()).toBe(true);
    b.apply(txn([{ op: 'patch', id: 'a', set: { locked: true } }], 'none'));
    expect(b.canRedo()).toBe(true);
    expect(b.canUndo()).toBe(false);
    b.apply(txn([move('a', 1, 1)]));
    expect(b.canRedo()).toBe(false);
    b.undo();
    b.undo(); // nothing left: no-op
    b.redo();
    b.redo(); // nothing left: no-op
    expect(b.getItem('a')!.x).toBe(1);
  });

  it('diffFields reports changed and removed fields', () => {
    expect(diffFields({ a: 1 }, { a: 1 })).toBeNull();
    expect(diffFields<Record<string, unknown>>({ a: 1, n: 'x' }, { a: 2 })).toEqual({ a: 2, n: undefined });
    expect(diffFields({ q: { a: 1 } }, { q: { a: 1 } })).toBeNull();
  });

  it('subscribers: any change and per item; getOrder is stable until it changes', () => {
    const b = createBoardStore({ items: [sticky('a'), sticky('b')], order: ['b', 'a', 'ghost', 'b'] });
    expect(b.getOrder()).toEqual(['b', 'a']);
    const all = vi.fn();
    const onA = vi.fn();
    const onB = vi.fn();
    b.subscribe(all);
    const offA = b.subscribeItem('a', onA);
    b.subscribeItem('b', onB);
    const order0 = b.getOrder();
    b.apply(txn([move('a', 3, 3)]));
    expect(b.getOrder()).toBe(order0);
    expect(all).toHaveBeenCalledTimes(1);
    expect(onA).toHaveBeenCalledTimes(1);
    expect(onB).not.toHaveBeenCalled();
    b.apply(txn([move('a', 3, 3)])); // no change: no events, no step
    expect(all).toHaveBeenCalledTimes(1);
    b.apply(txn([{ op: 'reorder', ids: ['a'], to: 'top' }])); // already on top
    expect(b.getOrder()).toBe(order0);
    b.apply(txn([{ op: 'reorder', ids: ['b'], to: 'top' }]));
    expect(b.getOrder()).not.toBe(order0);
    expect(b.getOrder()).toEqual(['a', 'b']);
    expect(onA).toHaveBeenCalledTimes(1);
    offA();
    b.apply(txn([{ op: 'remove', id: 'a' }]));
    expect(onA).toHaveBeenCalledTimes(1);
    expect(onB).not.toHaveBeenCalled();
  });

  it('onTxn gets every change with its inverse, including undo and redo', () => {
    const seen: [string, Op[], Op[]][] = [];
    const b = createBoardStore({ items: [sticky('a')] }, { onTxn: (t, inv) => seen.push([t.label, t.ops, inv.ops]) });
    b.apply(txn([move('a', 4, 0)], 'step', 'Move'));
    expect(seen[0]).toEqual(['Move', [move('a', 4, 0)], [{ op: 'patch', id: 'a', set: { x: 0, y: 0 } }]]);
    b.undo();
    expect(seen[1]![0]).toBe('Undo Move');
    b.redo();
    expect(seen[2]![0]).toBe('Move');
    b.applyExternal([move('a', 9, 9)]);
    expect(seen).toHaveLength(3);
    expect(b.getItem('a')!.x).toBe(9);
  });

  it('remote changes survive undo of an unrelated field', () => {
    const b = createBoardStore({ items: [sticky('a')] });
    b.apply(txn([{ op: 'patch', id: 'a', set: {}, data: { text: 'mine' } }]));
    b.applyExternal([move('a', 50, 50)]);
    b.undo();
    expect(b.getItem('a')!.data.text).toBe('a');
    expect(b.getItem('a')!.x).toBe(50);
  });

  it('snapshot and replace', () => {
    const b = createBoardStore({ items: [sticky('a')] });
    const snap = b.snapshot();
    b.apply(txn([move('a', 1, 1)]));
    expect(snap.items.a!.x).toBe(0);
    const onA = vi.fn();
    const onC = vi.fn();
    b.subscribeItem('a', onA);
    b.subscribeItem('c', onC);
    b.replace({ items: { c: sticky('c') } });
    expect(b.getOrder()).toEqual(['c']);
    expect(b.canUndo()).toBe(false);
    expect(onA).toHaveBeenCalledTimes(1);
    expect(onC).toHaveBeenCalledTimes(1);
    expect(b.getState().items.c).toBeTruthy();
  });
});

describe('applyOps', () => {
  const s0 = { items: { a: sticky('a'), b: sticky('b'), c: sticky('c') }, order: ['a', 'b', 'c'] };

  it('patch sets and deletes fields, merges data', () => {
    const s = applyOps(s0, [
      {
        op: 'patch',
        id: 'a',
        set: { x: 5, locked: undefined, fold: true },
        data: { text: 'hi', color: undefined, extra: 1 },
      },
    ]);
    expect(s.items.a).toMatchObject({ x: 5, fold: true, data: { text: 'hi', extra: 1 } });
    expect('locked' in s.items.a!).toBe(false);
    expect('color' in s.items.a!.data).toBe(false);
    expect(s.items.b).toBe(s0.items.b);
    expect(applyOps(s0, [{ op: 'patch', id: 'zz', set: { x: 1 } }])).toBe(s0);
    expect(applyOps(s0, [{ op: 'patch', id: 'a', set: { x: 0 }, data: { text: 'a' } }])).toBe(s0);
    const noData = {
      items: { n: { ...sticky('n'), data: undefined as unknown as Record<string, unknown> } },
      order: ['n'],
    };
    expect(applyOps(noData, [{ op: 'patch', id: 'n', set: {}, data: { k: 1 } }]).items.n!.data).toEqual({ k: 1 });
  });

  it('add at an index, add over an existing id, remove, and reorder', () => {
    expect(applyOps(s0, [add(sticky('d'), 1)]).order).toEqual(['a', 'd', 'b', 'c']);
    expect(applyOps(s0, [add(sticky('d'), -5)]).order).toEqual(['d', 'a', 'b', 'c']);
    const over = applyOps(s0, [add(sticky('b', { x: 9 }))]);
    expect(over.order).toEqual(['a', 'b', 'c']);
    expect(over.items.b!.x).toBe(9);
    expect(applyOps(s0, [add(sticky('b'), 0)]).order).toEqual(['b', 'a', 'c']);
    const lost = applyOps({ items: { a: sticky('a') }, order: [] }, [add(sticky('a', { x: 2 }))]);
    expect(lost.order).toEqual(['a']);
    expect(applyOps(s0, [{ op: 'remove', id: 'b' }]).order).toEqual(['a', 'c']);
    expect(applyOps(s0, [{ op: 'remove', id: 'zz' }])).toBe(s0);
    expect(applyOps(s0, [{ op: 'reorder', ids: ['c', 'a'] }]).order).toEqual(['c', 'a', 'b']);
    expect(applyOps(s0, [{ op: 'reorder', ids: ['a', 'zz', 'a'], to: 'top' }]).order).toEqual(['b', 'c', 'a']);
    expect(applyOps(s0, [{ op: 'reorder', ids: ['c'], to: 'bottom' }]).order).toEqual(['c', 'a', 'b']);
    expect(applyOps(s0, [{ op: 'reorder', ids: ['a', 'b', 'c'], to: 'replace' }])).toBe(s0);
  });

  it('inverse ops restore the state exactly', () => {
    const ops: Op[] = [
      move('a', 3, 4),
      { op: 'patch', id: 'b', set: { glue: { g: 'g1', ax: 'row' } }, data: { text: 'x' } },
      add(sticky('d'), 0),
      { op: 'remove', id: 'c' },
      add(sticky('a', { w: 1 })),
      { op: 'reorder', ids: ['b'], to: 'bottom' },
    ];
    const r = applyOpsWithInverse(s0, ops);
    expect(r.changed.sort()).toEqual(['a', 'b', 'c', 'd']);
    const back = applyOps(r.state, r.inverse);
    expect(back.order).toEqual(s0.order);
    expect(back.items).toEqual(s0.items);
    const inv = invertTxn(s0, txn(ops));
    expect(inv.ops).toEqual(r.inverse);
    expect(inv.label).toBe('Edit');
  });
});

describe('selectors', () => {
  const store = createBoardStore({
    items: [
      sticky('p'),
      sticky('s2', { parent: { id: 'p', order: 2 } }),
      sticky('s1', { parent: { id: 'p', order: 1 } }),
      sticky('c1', { parent: { id: 'p', slot: 1 } }),
      sticky('c0', { parent: { id: 'p', slot: 0 } }),
      sticky('named', { parent: { id: 'p', slot: 'done' } }),
      sticky('deep', { parent: { id: 's1' } }),
      sticky('orphan', { parent: { id: 'gone' } }),
      sticky('g2', { x: 300, glue: { g: 'G', ax: 'row' } }),
      sticky('g1', { x: 0, glue: { g: 'G', ax: 'row' } }),
      sticky('gx', { glue: { g: 'G', ax: 'row', cross: true } }),
      sticky('v2', { y: 300, glue: { g: 'V', ax: 'col' } }),
      sticky('v1', { y: 0, glue: { g: 'V', ax: 'col' } }),
      sticky('cyc1', { parent: { id: 'cyc2' } }),
      sticky('cyc2', { parent: { id: 'cyc1' } }),
    ],
  });

  it('childrenOf orders by slot, then order, then z', () => {
    expect(childrenOf(store, 'p').map((i) => i.id)).toEqual(['s1', 's2', 'c0', 'c1', 'named']);
    expect(childrenInSlot(store, 'p', 1).map((i) => i.id)).toEqual(['c1']);
    expect(childrenOf(store, 'none')).toEqual([]);
  });

  it('groupOf sorts along the axis, cross cards last', () => {
    expect(groupIds(store, 'g2')).toEqual(['g1', 'g2', 'gx']);
    expect(groupIds(store, 'v2')).toEqual(['v1', 'v2']);
    expect(groupIds(store, 'p')).toEqual(['p']);
    expect(groupOf(store, 'missing')).toEqual([]);
  });

  it('descendants, ancestors, depth and top level', () => {
    expect(descendants(store, 'p').map((i) => i.id)).toEqual(['s1', 'deep', 's2', 'c0', 'c1', 'named']);
    expect(ancestors(store, 'deep').map((i) => i.id)).toEqual(['s1', 'p']);
    expect(ancestors(store, 'cyc1').map((i) => i.id)).toEqual(['cyc2']);
    expect(depthOf(store, 'deep')).toBe(2);
    expect(depthOf(store, 'p')).toBe(0);
    expect(descendants(store, 'cyc1').map((i) => i.id)).toEqual(['cyc2']);
    expect(topLevelOrder(store)).toEqual(['p', 'orphan', 'g2', 'g1', 'gx', 'v2', 'v1']);
    expect(itemsOf(store)).toHaveLength(15);
  });

  it('removeOps cascades children first, unless told not to', () => {
    const ops = removeOps(store, ['s1', 'p', 'missing']);
    const ids = ops.map((o) => (o as { id: string }).id);
    expect(ids.indexOf('deep')).toBeLessThan(ids.indexOf('s1'));
    expect(ids.indexOf('s1')).toBeLessThan(ids.indexOf('p'));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(7);
    expect(removeOps(store, ['p'], () => false)).toEqual([{ op: 'remove', id: 'p' }]);
  });
});
