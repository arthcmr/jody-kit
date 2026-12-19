import { describe, expect, it } from 'vitest';
import type { Item, Op } from '../../board/core/types';
import { createBoardStore } from '../../board/core/model/store';
import { childrenOf } from '../../board/core/model/selectors';
import { stackSlot } from '../../board/core/layout/stack';
import {
  addSubNoteOps,
  canHoldSteps,
  nextSubNoteOps,
  parentFromStep,
  previousSubNote,
  removeSubNoteOps,
  setSizeOps,
  stepsIn,
  subNoteKey,
  takeOutOps,
  toggleFormat,
} from './noteOps';

const parent: Item = {
  id: 'p',
  type: 'sticky',
  x: 100,
  y: 50,
  w: 160,
  h: 112,
  by: 'you',
  data: { text: 'Plan', color: 'mint', colorSet: true },
};
const step = (id: string, order: number, data: Record<string, unknown> = {}): Item => ({
  id,
  type: 'sticky',
  ...stackSlot(parent, order),
  parent: { id: 'p', order },
  data: { text: id, size: 'small', ...data },
});

const world = () => {
  const s = createBoardStore({ items: [parent, step('a', 0), step('b', 1, { done: true }), step('c', 2)] });
  return {
    s,
    kids: () => childrenOf(s, 'p'),
    run: (ops: Op[]) => s.apply({ ops, label: 't', undo: 'step', source: 'user' }),
  };
};

describe('subNoteKey', () => {
  it('Enter with text adds the next, Backspace when empty removes', () => {
    expect(subNoteKey('Enter', false, 'buy milk')).toBe('next');
    expect(subNoteKey('Enter', false, '   ')).toBeNull();
    expect(subNoteKey('Enter', true, 'buy milk')).toBeNull();
    expect(subNoteKey('Backspace', false, '')).toBe('remove');
    expect(subNoteKey('Backspace', false, 'a')).toBeNull();
    expect(subNoteKey('a', false, '')).toBeNull();
  });
});

describe('sub-note ops on the core stack layout', () => {
  it('+ Step appends a small sticky in the parent color, in its slot', () => {
    const w = world();
    const ops = addSubNoteOps(parent, w.kids(), 'n1');
    w.run(ops);
    const n = w.s.getItem('n1')!;
    expect(n.parent).toEqual({ id: 'p', order: 3 });
    expect({ x: n.x, y: n.y, w: n.w, h: n.h }).toEqual(stackSlot(parent, 3));
    expect(n.data).toMatchObject({ size: 'small', color: 'mint', colorSet: true, text: '' });
  });

  it('Enter in a step inserts the next one right after it and moves the rest down', () => {
    const w = world();
    const a = w.s.getItem('a')!;
    w.run(nextSubNoteOps(a, { parentItem: parent, siblings: w.kids(), newId: () => 'n2' }));
    expect(stepsIn(w.kids()).map((k) => k.id)).toEqual(['a', 'n2', 'b', 'c']);
    expect(w.s.getItem('c')!.y).toBe(stackSlot(parent, 3).y);
  });

  it('without the parent, the slot is read back from the step box', () => {
    const b = step('b', 1);
    expect(parentFromStep(b)).toMatchObject({ id: 'p', x: parent.x, w: parent.w });
    const ops = nextSubNoteOps(b, { newId: () => 'n3' });
    const add = ops[0] as Extract<Op, { op: 'add' }>;
    expect(add.item.parent).toEqual({ id: 'p', order: 2 });
    expect(add.item.y).toBe(stackSlot(parent, 2).y);
  });

  it('Backspace in an empty step removes it and closes the gap', () => {
    const w = world();
    const b = w.s.getItem('b')!;
    expect(previousSubNote(b, w.kids())?.id).toBe('a');
    w.run(removeSubNoteOps(b, { parentItem: parent, siblings: w.kids() }));
    expect(w.s.getItem('b')).toBeUndefined();
    expect(w.s.getItem('c')).toMatchObject({ parent: { id: 'p', order: 1 }, y: stackSlot(parent, 1).y });
    expect(removeSubNoteOps(b)).toEqual([{ op: 'remove', id: 'b' }]);
  });

  it('take out clears the parent and re-lays the column', () => {
    const w = world();
    w.run(takeOutOps(w.s.getItem('a')!, { parentItem: parent, siblings: w.kids() }));
    expect(w.s.getItem('a')!.parent).toBeUndefined();
    expect(w.s.getItem('b')).toMatchObject({ parent: { id: 'p', order: 0 } });
  });

  it('stickers pinned to the card are not steps', () => {
    const sticker: Item = { id: 's', type: 'sticker', x: 0, y: 0, w: 30, h: 30, parent: { id: 'p' }, data: {} };
    expect(stepsIn([step('a', 0), sticker]).map((k) => k.id)).toEqual(['a']);
  });
});

describe('size and holding', () => {
  it('Main / Small are the two fixed sizes; a task with steps stays Main; steps do not change size', () => {
    expect(setSizeOps(parent, 'small', false)).toEqual([
      { op: 'patch', id: 'p', set: { w: 160, h: 44, rot: 0 }, data: { size: 'small' } },
    ]);
    expect(setSizeOps({ ...parent, rot: 3 }, 'main', false)).toEqual([
      { op: 'patch', id: 'p', set: { w: 160, h: 112, rot: 3 }, data: { size: null } },
    ]);
    expect(setSizeOps(parent, 'small', true)).toEqual([]);
    expect(setSizeOps(step('a', 0), 'main', false)).toEqual([]);
  });
  it('only a main, top-level sticky that is not a task card holds steps', () => {
    expect(canHoldSteps(parent)).toBe(true);
    expect(canHoldSteps(step('a', 0))).toBe(false);
    expect(canHoldSteps({ ...parent, data: { size: 'small' } })).toBe(false);
    expect(canHoldSteps({ ...parent, data: { task: 't1' } })).toBe(false);
  });
});

describe('format toggles', () => {
  it('flip one flag', () => {
    expect(toggleFormat({}, 'bold')).toEqual({ bold: true });
    expect(toggleFormat({ strike: true }, 'strike')).toEqual({ strike: false });
    expect(toggleFormat({ list: false }, 'list')).toEqual({ list: true });
  });
});

describe('samples', () => {
  it('every def has a deterministic sample; the sticky sample nests three steps', async () => {
    const { noteItems } = await import('./widgets');
    expect(noteItems.map((d) => d.type)).toEqual(['sticky', 'text', 'stroke', 'sticker']);
    for (const d of noteItems) expect(d.sample(7)).toEqual(d.sample(7));
    const items = noteItems[0]!.sample('a');
    const parent = items[0]!;
    expect(items.filter((i) => i.parent?.id === parent.id)).toHaveLength(3);
    expect(noteItems[0]!.sample('a', { texts: ['Only this'] })[0]!.data.text).toBe('Only this');
    const ids = new Set([...noteItems[0]!.sample('a'), ...noteItems[0]!.sample('b')].map((i) => i.id));
    expect(ids.size).toBe(items.length * 2);
  });
});
