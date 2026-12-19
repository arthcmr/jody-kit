import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import {
  CELL_CARD_TYPES,
  addColumnOps,
  cellAt,
  cellCounts,
  cellLabel,
  cellRect,
  cellRects,
  cellsDropOps,
  cellsDropTarget,
  cellsLayoutOps,
  cellsNest,
  cellsOutOps,
  cellsReflow,
  clampInCell,
  colFr,
  doneCellIndex,
  dropLabel,
  frameModelData,
  frameModelOf,
  layoutCell,
  removeColumnOps,
  renameColumnOps,
  reorderInCell,
  setDoneColumnOps,
  type FrameModel,
} from './cells';
import { TEMPLATES, doneFromLabels, frameDataFor, sizeFor, templateById } from './templates';
import { World, dense, mk, noOverlap, rng } from './testWorld';

const kanbanData = () => frameDataFor(templateById('kanban')!)!;
const frame = (extra: Partial<Item> = {}) => mk('f', 'frame', 0, 0, 1242, 540, { data: kanbanData(), ...extra });
const card = (id: string, x: number, y: number, extra: Partial<Item> = {}) => mk(id, 'sticky', x, y, 160, 112, extra);
const inCell = (slot: number, order: number, extra: Partial<Item['parent']> = {}) => ({
  parent: { id: 'f', slot, order, ...extra },
});

describe('templates', () => {
  it('computes effective sizes with sizeFor (the w/h literals are dead)', () => {
    const want: Record<string, [number, number]> = {
      kanban: [1242, 540],
      'one-three-five': [422, 712],
      'ivy-lee': [422, 1348],
      frog: [832, 540],
      'impact-effort': [832, 752],
      moscow: [1652, 540],
      'time-blocks': [422, 924],
      'weekly-review': [1242, 540],
      okrs: [422, 924],
      standup: [1242, 540],
      retro: [1242, 540],
      swot: [832, 752],
      decision: [1652, 540],
    };
    for (const [id, [w, h]] of Object.entries(want))
      expect([templateById(id)!.w, templateById(id)!.h], id).toEqual([w, h]);
    expect(sizeFor(3, 1)).toEqual({ w: 1242, h: 540 });
    expect(templateById('calendar')).toMatchObject({ kind: 'calendar', w: 1400, h: 1040, cols: 7, rows: 6 });
    expect(templateById('eisenhower')).toMatchObject({ kind: 'matrix', cols: 2, rows: 2 });
    expect(templateById('eisenhower')!.w).toBeUndefined();
    expect(templateById('nope')).toBeNull();
    expect(frameDataFor(templateById('calendar')!)).toBeNull();
  });

  it('has every template with labels, hints and tones per cell, Done from the label rule', () => {
    expect(TEMPLATES).toHaveLength(15);
    for (const t of TEMPLATES) {
      const n = t.cols * t.rows;
      expect(t.labels).toHaveLength(n);
      expect(t.hints).toHaveLength(n);
      expect(t.tones).toHaveLength(n);
      expect(t.done).toHaveLength(n);
    }
    const k = templateById('kanban')!;
    expect(k.labels).toEqual(['To do', 'Doing', 'Done']);
    expect(k.hints).toEqual(['Everything waiting', 'Keep this short', 'Shipped']);
    expect(k.tones).toEqual(['grey', 'blue', 'green']);
    expect(k.done).toEqual([false, false, true]);
    expect(templateById('ivy-lee')!.hints[0]).toBe('Start here, and finish it before the next');
    expect(templateById('moscow')!.labels[3]).toBe('Won’t have');
    expect(doneFromLabels([' shipped ', 'DONE', 'Doing'])).toEqual([true, true, false]);
  });
});

describe('cell geometry', () => {
  const m = frameModelOf(frame());
  it('mirrors the CSS grid: pad 12, gap 12, head 64', () => {
    expect(cellRects({ x: 0, y: 0, w: 1242, h: 540 }, m)).toEqual([
      { x: 12, y: 76, w: 398, h: 452 },
      { x: 422, y: 76, w: 398, h: 452 },
      { x: 832, y: 76, w: 398, h: 452 },
    ]);
    expect(cellRect({ x: 0, y: 0, w: 1242, h: 540 }, m, 5)).toBeNull();
  });
  it('normalises fractions, falling back to equal ones, each at least 0.05', () => {
    expect(colFr({ ...m, colW: [2, 1, 1] })).toEqual([0.5, 0.25, 0.25]);
    expect(colFr({ ...m, colW: [1, 1] })).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(colFr({ ...m, colW: [0, 1, 1] })[0]).toBeCloseTo(1 / 3);
    expect(colFr({ ...m, colW: [0.01, 1, 1] })[0]).toBeCloseTo(0.05 / 2.05);
  });
  it('finds the cell under a point, edges included', () => {
    const b = { x: 0, y: 0, w: 1242, h: 540 };
    expect(cellAt(b, m, { x: 500, y: 200 })).toBe(1);
    expect(cellAt(b, m, { x: 12, y: 76 })).toBe(0);
    expect(cellAt(b, m, { x: 416, y: 200 })).toBe(-1);
    expect(cellAt(b, m, { x: 100, y: 30 })).toBe(-1);
  });
  it('labels a hot cell, and the Done cell by its property', () => {
    expect(dropLabel(m, 1)).toBe('Drop in Doing');
    expect(dropLabel(m, 2)).toBe('Drop to mark it done');
    expect(dropLabel(m, 0, { dropIn: (l) => `Put in ${l}` })).toBe('Put in To do');
    expect(dropLabel({ ...m, done: [false, false, false] }, 2)).toBe('Drop in Done');
    expect(doneCellIndex(m)).toBe(2);
    expect(cellLabel(m, 9)).toBe('');
  });
  it('reads and writes the model', () => {
    const md: FrameModel = { cols: 2, rows: 1, labels: ['a', 'b'], colW: [1, 2], rowH: [1] };
    expect(frameModelOf(mk('x', 'frame', 0, 0, 1, 1, { data: frameModelData(md) }))).toEqual(md);
    expect(frameModelOf(mk('x', 'frame', 0, 0, 1, 1))).toEqual({ cols: 1, rows: 1, labels: [] });
  });
});

describe('layoutCell', () => {
  const r = { x: 12, y: 76, w: 398, h: 452 };
  it('flows cards in order from the top left, 14 apart, wrapping rows', () => {
    const list = ['a', 'b', 'c'].map((id, i) => card(id, 0, 0, inCell(0, i)));
    expect(layoutCell(r, list)).toEqual({ a: { x: 24, y: 152 }, b: { x: 198, y: 152 }, c: { x: 24, y: 278 } });
  });
  it('keeps hand-placed cards inside the cell and flows the rest around them', () => {
    const list = [card('p', 20, 150, inCell(0, 0, { free: true })), card('a', 0, 0, inCell(0, 1))];
    const at = layoutCell(r, list);
    expect(at.p).toEqual({ x: 24, y: 152 });
    expect(at.a).toEqual({ x: 198, y: 152 });
  });
  it('clamps by the card size (default 160x112)', () => {
    expect(clampInCell({ x: 9999, y: 9999 }, r)).toEqual({ x: 12 + 398 - 12 - 160, y: 76 + 452 - 12 - 112 });
    expect(clampInCell({ x: -50, y: -50, w: 1000, h: 1000 }, r)).toEqual({ x: 24, y: 152 });
  });
  it('never overlaps cards, whatever their sizes and the cell width', () => {
    const rand = rng(7);
    for (let n = 0; n < 40; n++) {
      const cell = { x: 0, y: 0, w: 200 + rand() * 900, h: 900 };
      const list = Array.from({ length: 1 + Math.floor(rand() * 12) }, (_, i) =>
        mk(
          `c${i}`,
          'sticky',
          0,
          0,
          80 + Math.round(rand() * 200),
          40 + Math.round(rand() * 140),
          inCell(0, i, rand() < 0.2 ? { free: true } : {}),
        ),
      );
      // free cards placed apart so they do not overlap each other to begin with
      list.filter((c) => c.parent!.free).forEach((c, k) => Object.assign(c, { x: 12 + k * 300, y: 76 + 500 }));
      const at = layoutCell(cell, list);
      const boxes = list.map((c) => ({ ...at[c.id]!, w: c.w, h: c.h }));
      const flowed = list.map((c, i) => ({ c, b: boxes[i]! })).filter(({ c }) => !c.parent!.free);
      expect(noOverlap(flowed.map((f) => f.b))).toBe(true);
    }
  });
});

describe('drop into cells', () => {
  it('adopts a card from the board into the cell under it, in flow', () => {
    const w = new World([frame(), card('a', 0, 600)]);
    const d = w.moved('a', 450, 200);
    const ops = cellsDropOps(w.get('f'), frameModelOf(w.get('f')), [d], { x: 530, y: 256 }, w.ctx('f'));
    w.apply(ops);
    expect(w.get('a').parent).toEqual({ id: 'f', slot: 1, order: 0 });
    expect([w.get('a').x, w.get('a').y]).toEqual([434, 152]);
  });

  it('inserts at the index under the pointer and keeps orders dense', () => {
    const w = new World([
      frame(),
      card('a', 24, 152, inCell(0, 0)),
      card('b', 198, 152, inCell(0, 1)),
      card('c', 0, 700),
    ]);
    const ops = cellsDropOps(
      w.get('f'),
      frameModelOf(w.get('f')),
      [w.moved('c', 30, 160)],
      { x: 30, y: 160 },
      w.ctx('f'),
    );
    w.apply(ops);
    expect(w.childrenOf('f').map((c) => c.id)).toEqual(['c', 'a', 'b']);
    expect(dense(w.childrenOf('f'))).toBe(true);
    expect(w.get('c')).toMatchObject({ x: 24, y: 152 });
    expect(w.get('a')).toMatchObject({ x: 198, y: 152 });
    expect(w.get('b')).toMatchObject({ x: 24, y: 278 });
  });

  it('fades a card dropped in Done and opens it again when it moves out', () => {
    const w = new World([frame(), card('a', 0, 700)]);
    const m = frameModelOf(w.get('f'));
    w.apply(cellsDropOps(w.get('f'), m, [w.moved('a', 900, 200)], { x: 980, y: 256 }, w.ctx('f')));
    expect(w.get('a').data).toMatchObject({ faded: true, doneBy: 'frame' });
    w.apply(cellsDropOps(w.get('f'), m, [w.moved('a', 30, 200)], { x: 110, y: 256 }, w.ctx('f')));
    expect(w.get('a').data).toMatchObject({ faded: false, doneBy: null });
    expect(w.get('a').parent).toEqual({ id: 'f', slot: 0, order: 0 });
  });

  it('does not reopen a card marked done by hand', () => {
    const w = new World([frame(), card('a', 844, 152, { ...inCell(2, 0), data: { faded: true, doneBy: 'you' } })]);
    w.apply(
      cellsDropOps(w.get('f'), frameModelOf(w.get('f')), [w.moved('a', 30, 200)], { x: 110, y: 256 }, w.ctx('f')),
    );
    expect(w.get('a').data).toEqual({ faded: true, doneBy: 'you' });
  });

  it('keeps a card moved inside its own cell where it is let go (parity) or reorders it (unified)', () => {
    const base = () => [frame(), card('a', 24, 152, inCell(0, 0)), card('b', 198, 152, inCell(0, 1))];
    const w = new World(base());
    w.apply(
      cellsDropOps(w.get('f'), frameModelOf(w.get('f')), [w.moved('b', 100, 300)], { x: 180, y: 356 }, w.ctx('f'), {
        sameCell: 'free',
      }),
    );
    expect(w.get('b')).toMatchObject({ x: 100, y: 300, parent: { id: 'f', slot: 0, order: 1, free: true } });
    const u = new World(base());
    u.apply(
      cellsDropOps(u.get('f'), frameModelOf(u.get('f')), [u.moved('b', 10, 150)], { x: 30, y: 160 }, u.ctx('f'), {
        sameCell: 'reorder',
      }),
    );
    expect(u.childrenOf('f').map((c) => c.id)).toEqual(['b', 'a']);
    expect(u.get('b')).toMatchObject({ x: 24, y: 152 });
  });

  it('places Option-drag copies by hand, and fades them in Done', () => {
    const w = new World([frame(), card('a', 0, 700)]);
    w.apply(
      cellsDropOps(w.get('f'), frameModelOf(w.get('f')), [w.moved('a', 900, 300)], { x: 980, y: 356 }, w.ctx('f'), {
        free: true,
      }),
    );
    expect(w.get('a')).toMatchObject({ x: 900, y: 300, parent: { id: 'f', slot: 2, free: true } });
    expect(w.get('a').data).toMatchObject({ faded: true });
  });

  it('closes up the cell a card leaves, within the frame and out of it', () => {
    const w = new World([
      frame(),
      card('a', 24, 152, inCell(0, 0)),
      card('b', 198, 152, inCell(0, 1)),
      card('c', 24, 278, inCell(0, 2)),
    ]);
    const m = frameModelOf(w.get('f'));
    w.apply(cellsDropOps(w.get('f'), m, [w.moved('a', 450, 200)], { x: 530, y: 256 }, w.ctx('f')));
    expect(w.get('b')).toMatchObject({ x: 24, y: 152, parent: { order: 0 } });
    expect(w.get('c')).toMatchObject({ x: 198, y: 152, parent: { order: 1 } });
    w.apply(cellsOutOps(w.get('f'), m, w.get('b'), w.ctx('f')));
    expect(w.get('b').parent).toBeUndefined();
    expect(w.get('c')).toMatchObject({ x: 24, y: 152, parent: { slot: 0, order: 0 } });
  });

  it('clears the Done look when a card leaves the frame from Done', () => {
    const w = new World([frame(), card('a', 844, 152, { ...inCell(2, 0), data: { faded: true, doneBy: 'frame' } })]);
    w.apply(cellsOutOps(w.get('f'), frameModelOf(w.get('f')), w.get('a'), w.ctx('f')));
    expect(w.get('a').data).toEqual({ faded: false, doneBy: null });
    expect(cellsOutOps(w.get('f'), frameModelOf(w.get('f')), w.get('a'), w.ctx('f'))).toEqual([]);
  });

  it('skips cards over no cell', () => {
    const w = new World([frame(), card('a', 0, 700)]);
    expect(
      cellsDropOps(w.get('f'), frameModelOf(w.get('f')), [w.moved('a', 0, 0)], { x: 5, y: 5 }, w.ctx('f')),
    ).toEqual([]);
  });
});

describe('cellsDropTarget', () => {
  const t = cellsDropTarget();
  it('accepts cards, not containers or the frame itself', () => {
    const w = new World([frame(), card('a', 0, 700), mk('z', 'linkset', 0, 0, 10, 10)]);
    expect(t.accepts([w.get('a')], w.ctx('f'))).toBe(true);
    expect(t.accepts([w.get('z')], w.ctx('f'))).toBe(false);
    expect(t.accepts([w.get('f')], w.ctx('f'))).toBe(false);
    expect(t.accepts([], w.ctx('f'))).toBe(false);
  });
  it('previews the cell with tint tone, pill, index and insertion line', () => {
    const w = new World([frame(), card('a', 24, 152, inCell(0, 0)), card('c', 0, 700)]);
    const pv = t.over!([w.get('c')], { x: 300, y: 200 }, w.ctx('f'))!;
    expect(pv).toMatchObject({
      slot: 0,
      label: 'Drop in To do',
      tone: 'accept',
      index: 1,
      rect: { x: 12, y: 76, w: 398, h: 452 },
    });
    expect(pv.line).toEqual({ x1: 24 + 160 + 7, y1: 152, x2: 24 + 160 + 7, y2: 264 });
    expect(t.over!([w.get('c')], { x: 1000, y: 200 }, w.ctx('f'))).toMatchObject({
      tone: 'done',
      label: 'Drop to mark it done',
      index: 0,
    });
    expect(t.over!([w.get('c')], { x: 5, y: 5 }, w.ctx('f'))).toBeNull();
  });
  it('shows no insertion line for a hand-placed move within the cell under parity', () => {
    const w = new World([frame(), card('a', 24, 152, inCell(0, 0))], { profile: 'parity' });
    const pv = t.over!([w.get('a')], { x: 100, y: 300 }, w.ctx('f'))!;
    expect(pv.index).toBeUndefined();
    w.apply(t.drop([w.moved('a', 100, 300)], { x: 180, y: 356 }, w.ctx('f')));
    expect(w.get('a').parent?.free).toBe(true);
  });
  it('drops and cleans up through the protocol shape', () => {
    const w = new World([frame(), card('a', 0, 700)]);
    w.apply(t.drop([w.moved('a', 450, 200)], { x: 530, y: 256 }, w.ctx('f')));
    expect(w.get('a').parent?.slot).toBe(1);
    w.apply(t.out!(w.get('a'), w.ctx('f')));
    expect(w.get('a').parent).toBeUndefined();
  });
  it('exposes the nest spec', () => {
    expect(cellsNest).toMatchObject({ layout: 'cells', carry: true });
    expect(cellsNest.accepts).toEqual([...CELL_CARD_TYPES]);
    expect(cellsNest.rollup!([card('a', 0, 0, { data: { faded: true } }), card('b', 0, 0)])).toEqual({
      done: 1,
      total: 2,
    });
  });
});

describe('reflow on resize', () => {
  it('keeps cards with their cell and hand-placed ones at their offset', () => {
    const w = new World([
      frame(),
      card('a', 434, 152, inCell(1, 0)),
      card('p', 500, 300, inCell(1, 1, { free: true })),
    ]);
    w.apply(cellsReflow(w.get('f'), { x: 0, y: 0, w: 1842, h: 540 }, w.ctx('f')));
    const r1 = cellRects({ x: 0, y: 0, w: 1842, h: 540 }, frameModelOf(w.get('f')))[1]!;
    expect(w.get('a')).toMatchObject({ x: r1.x + 12, y: 152 });
    expect(w.get('p')).toMatchObject({ x: 500 + r1.x - 422, y: 300 });
  });
  it('never overlaps flowed cards after a reflow (property)', () => {
    const rand = rng(42);
    for (let n = 0; n < 25; n++) {
      const kids = Array.from({ length: 12 }, (_, i) =>
        mk(
          `k${i}`,
          'sticky',
          0,
          0,
          100 + Math.round(rand() * 120),
          44 + Math.round(rand() * 100),
          inCell(Math.floor(rand() * 3), i),
        ),
      );
      const w = new World([frame(), ...kids]);
      const next = { x: 0, y: 0, w: 500 + rand() * 2000, h: 540 + rand() * 600 };
      w.apply(cellsLayoutOps(next, frameModelOf(w.get('f')), w.childrenOf('f')));
      for (const s of [0, 1, 2]) expect(noOverlap(w.childrenOf('f').filter((c) => c.parent!.slot === s))).toBe(true);
    }
  });
});

describe('columns', () => {
  const setup = () =>
    new World([
      frame(),
      card('a', 24, 152, inCell(0, 0)),
      card('b', 434, 152, inCell(1, 0)),
      card('c', 608, 152, inCell(1, 1)),
      card('d', 844, 152, { ...inCell(2, 0), data: { faded: true, doneBy: 'frame' } }),
    ]);

  it('adds a column at the end, growing the frame', () => {
    const w = setup();
    w.apply(addColumnOps(w.get('f'), frameModelOf(w.get('f')), w.childrenOf('f'), { label: 'Review', tone: 'violet' }));
    const m = frameModelOf(w.get('f'));
    expect(m.cols).toBe(4);
    expect(m.labels).toEqual(['To do', 'Doing', 'Done', 'Review']);
    expect(m.tones).toEqual(['grey', 'blue', 'green', 'violet']);
    expect(m.done).toEqual([false, false, true, false]);
    expect(w.get('f').w).toBe(1652);
    expect(w.get('d').parent).toEqual({ id: 'f', slot: 2, order: 0 });
  });

  it('adds a column in front, shifting cards to their new cell numbers', () => {
    const w = setup();
    w.apply(
      addColumnOps(w.get('f'), frameModelOf(w.get('f')), w.childrenOf('f'), { label: 'Ideas' }, 0, { grow: false }),
    );
    expect(frameModelOf(w.get('f')).labels).toEqual(['Ideas', 'To do', 'Doing', 'Done']);
    expect(w.get('f').w).toBe(1242);
    expect(['a', 'b', 'c', 'd'].map((id) => w.get(id).parent!.slot)).toEqual([1, 2, 2, 3]);
    expect(noOverlap(w.childrenOf('f'))).toBe(true);
  });

  it('adds a column to every row of a grid, with fractions', () => {
    const t = templateById('swot')!;
    const f = mk('f', 'frame', 0, 0, t.w!, t.h!, { data: { ...frameDataFor(t)!, colW: [1, 3] } });
    const w = new World([f, card('a', 0, 0, inCell(3, 0))]);
    w.apply(addColumnOps(w.get('f'), frameModelOf(w.get('f')), w.childrenOf('f'), { label: 'New', done: true }, 1));
    const m = frameModelOf(w.get('f'));
    expect(m.labels).toEqual(['Strengths', 'New', 'Weaknesses', 'Opportunities', 'New', 'Threats']);
    expect(m.done).toEqual([false, true, false, false, true, false]);
    expect(m.colW).toEqual([1, 2, 3]);
    expect(w.get('a').parent!.slot).toBe(5);
  });

  it('removes a column; its cards go to the previous one, after what is there', () => {
    const w = setup();
    w.apply(removeColumnOps(w.get('f'), frameModelOf(w.get('f')), w.childrenOf('f'), 1));
    const m = frameModelOf(w.get('f'));
    expect(m.labels).toEqual(['To do', 'Done']);
    expect(w.get('f').w).toBe(832);
    expect(
      w
        .childrenOf('f')
        .filter((c) => c.parent!.slot === 0)
        .map((c) => c.id),
    ).toEqual(['a', 'b', 'c']);
    expect(w.get('d').parent!.slot).toBe(1);
    expect(dense(w.childrenOf('f'))).toBe(true);
    expect(noOverlap(w.childrenOf('f'))).toBe(true);
  });

  it('removes the first column into the next one, and a Done column opens its cards', () => {
    const w = setup();
    w.apply(removeColumnOps(w.get('f'), frameModelOf(w.get('f')), w.childrenOf('f'), 0));
    expect(w.get('a').parent).toMatchObject({ slot: 0, order: 2 });
    const v = setup();
    v.apply(removeColumnOps(v.get('f'), frameModelOf(v.get('f')), v.childrenOf('f'), 2, { shrink: false }));
    expect(v.get('d').data).toEqual({ faded: false, doneBy: null });
    expect(v.get('d').parent!.slot).toBe(1);
    expect(v.get('f').w).toBe(1242);
  });

  it('does not remove the last column or a missing one', () => {
    const f = mk('f', 'frame', 0, 0, 400, 400, { data: { cols: 1, rows: 1, labels: ['Only'] } });
    expect(removeColumnOps(f, frameModelOf(f), [], 0)).toEqual([]);
    const w = setup();
    expect(removeColumnOps(w.get('f'), frameModelOf(w.get('f')), [], 7)).toEqual([]);
  });

  it('renames a column and marks the Done column', () => {
    const w = setup();
    const m = frameModelOf(w.get('f'));
    w.apply(renameColumnOps(w.get('f'), m, 1, '  In progress '));
    expect(frameModelOf(w.get('f')).labels[1]).toBe('In progress');
    expect(renameColumnOps(w.get('f'), m, 1, '   ')).toEqual([]);
    expect(renameColumnOps(w.get('f'), m, 9, 'x')).toEqual([]);
    w.apply(setDoneColumnOps(w.get('f'), frameModelOf(w.get('f')), 1, true, w.childrenOf('f')));
    expect(frameModelOf(w.get('f')).done).toEqual([false, true, true]);
    expect(w.get('b').data).toMatchObject({ faded: true, doneBy: 'frame' });
    w.apply(setDoneColumnOps(w.get('f'), frameModelOf(w.get('f')), 2, false, w.childrenOf('f')));
    expect(w.get('d').data).toMatchObject({ faded: false });
    expect(setDoneColumnOps(w.get('f'), m, -1, true, [])).toEqual([]);
  });

  it('reorders within a cell and counts per cell', () => {
    const w = setup();
    w.apply(reorderInCell(w.get('f'), frameModelOf(w.get('f')), w.get('c'), 0, w.ctx('f')));
    expect(
      w
        .childrenOf('f')
        .filter((c) => c.parent!.slot === 1)
        .map((c) => c.id),
    ).toEqual(['c', 'b']);
    expect(w.get('c')).toMatchObject({ x: 434, y: 152 });
    expect(reorderInCell(w.get('f'), frameModelOf(w.get('f')), card('z', 0, 0), 0, w.ctx('f'))).toEqual([]);
    expect(cellCounts(frameModelOf(w.get('f')), w.childrenOf('f'))).toEqual([1, 2, 1]);
  });
});
