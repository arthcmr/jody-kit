import { describe, expect, it } from 'vitest';
import type { Item, Op } from '../types';
import { AREAS, PLACE_GAP, nearestFree, reveal, smartSpot } from './place';
import { pack, placeIn, shelf } from './pack';
import {
  BIG_TYPES,
  MIME,
  asMainNote,
  canCopy,
  clipText,
  copyInPlace,
  decodeClip,
  encodeClip,
  emptyPasteState,
  gather,
  mainNoteOps,
  pasteClip,
  plainText,
} from './clip';
import { boardBounds, fitBoard } from './fit';
import { FULL_Z } from '../geometry/cameraMath';

const mk = (id: string, over: Partial<Item> = {}): Item => ({
  id,
  type: 'note',
  x: 0,
  y: 0,
  w: 100,
  h: 100,
  data: {},
  ...over,
});
const ids = () => {
  let n = 0;
  return () => `n${++n}`;
};

describe('pack (ported from board/pack.test.js)', () => {
  it('tidy packs into rows close to the Kanban shape, with nothing overlapping', () => {
    const boxes = Array.from({ length: 9 }, (_, i) => ({
      id: `i${i}`,
      x: i * 300,
      y: (i % 2) * 400,
      w: 240,
      h: 180 + (i % 3) * 20,
    }));
    const r = pack(boxes, { pad: 48 });
    const ratio = (r.w + 96) / (r.h + 96);
    expect(ratio > 1.6 && ratio < 3.2).toBe(true);
    const placed = boxes.map((b) => ({ ...r.at[b.id]!, w: b.w, h: b.h }));
    for (let i = 0; i < placed.length; i++)
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i]!;
        const b = placed[j]!;
        expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
      }
  });

  it('shelf starts a new row when the next box would not fit', () => {
    const r = shelf(
      [
        { id: 'a', w: 100, h: 50 },
        { id: 'b', w: 100, h: 50 },
      ],
      150,
      10,
    );
    expect(r.at.b).toEqual({ x: 0, y: 60 });
    expect(r.h).toBe(110);
    expect(pack([])).toEqual({ at: {}, w: 0, h: 0 });
  });
});

describe('place', () => {
  it('nearestFree centres on the point when clear, else searches rings', () => {
    expect(nearestFree(100, 50, { x: 0, y: 0 })).toEqual({ x: -50, y: -25, w: 100, h: 50, moved: false });
    const others = [{ id: 'o', type: 'note', x: -60, y: -60, w: 120, h: 120 }];
    const p = nearestFree(100, 50, { x: 0, y: 0 }, { others, card: true });
    expect(p.moved).toBe(true);
    const clear = !(p.x < 60 + 24 && p.x + 100 + 24 > -60 && p.y < 60 + 24 && p.y + 50 + 24 > -60);
    expect(clear).toBe(true);
    // a card may go inside an area, a big thing may not
    const area = [{ id: 'f', type: 'frame', x: -500, y: -500, w: 1000, h: 1000 }];
    expect(nearestFree(100, 50, { x: 0, y: 0 }, { others: area, card: true }).moved).toBe(false);
    expect(nearestFree(100, 50, { x: 0, y: 0 }, { others: area }).moved).toBe(true);
    expect(nearestFree(100, 50, { x: 0, y: 0 }, { others: area, skip: 'f' }).moved).toBe(false);
    // nowhere to go: stays put
    const wall = [{ id: 'w', type: 'note', x: -1e5, y: -1e5, w: 2e5, h: 2e5 }];
    expect(nearestFree(10, 10, { x: 0, y: 0 }, { others: wall, card: true })).toMatchObject({
      x: -5,
      y: -5,
      moved: false,
    });
    expect(AREAS.has('frame')).toBe(true);
  });

  it('smartSpot goes beside the anchor, then beside what is on screen, then the middle of the view', () => {
    const view = { x: 0, y: 0, w: 1600, h: 1000 };
    const anchor = { id: 'a', x: 100, y: 100, w: 200, h: 200 };
    expect(smartSpot(100, 100, { anchor, others: [anchor], view })).toEqual({
      x: 300 + PLACE_GAP,
      y: 100,
      w: 100,
      h: 100,
    });
    const blocker = { id: 'b', x: 300, y: 0, w: 400, h: 400 };
    expect(smartSpot(100, 100, { anchor, others: [anchor, blocker], view })).toEqual({
      x: 100,
      y: 360,
      w: 100,
      h: 100,
    });
    const onScreen = smartSpot(100, 100, { others: [blocker], view });
    expect(onScreen).toEqual({ x: 700 + PLACE_GAP, y: 0, w: 100, h: 100 });
    expect(smartSpot(100, 100, { view })).toEqual({ x: 750, y: 400, w: 100, h: 100 });
    const wall = { id: 'w', x: -1e5, y: -1e5, w: 2e5, h: 2e5 };
    expect(smartSpot(100, 100, { others: [wall], view, skip: 'x' })).toMatchObject({ w: 100, h: 100 });
    const far = { id: 'f', x: 0, y: 0, w: 10, h: 10 };
    const r = smartSpot(100, 100, { others: [wall, far], view, skip: 'w' });
    expect(r).toEqual({ x: 10 + PLACE_GAP, y: 0, w: 100, h: 100 });
  });

  it('reveal centres or fits', () => {
    const cam = { x: 0, y: 0, z: 1 };
    const c = reveal({ x: 0, y: 0, w: 100, h: 100 }, cam, 1000, 800);
    expect(c.ms).toBe(520);
    expect(c.camera).toEqual({ z: 1, x: 450, y: 800 * 0.47 - 50 });
    const f = reveal({ x: 0, y: 0, w: 5000, h: 5000 }, cam, 1000, 800);
    expect(f.ms).toBe(900);
    expect(f.camera.z).toBeLessThan(1);
  });
});

describe('clip', () => {
  const board = (): Record<string, Item> => ({
    s: mk('s', { type: 'sticky', x: 0, y: 0, data: { text: 'Plan' } }),
    st: mk('st', {
      type: 'sticky',
      x: 0,
      y: 120,
      parent: { id: 's', order: 0 },
      data: { text: 'Step', archived: false },
    }),
    k: mk('k', { type: 'sticker', x: 10, y: 10, w: 20, h: 20, parent: { id: 's' } }),
    f: mk('f', { type: 'frame', x: 500, y: 0, w: 600, h: 400 }),
    in: mk('in', { x: 550, y: 50, data: { url: 'https://example.org/a' } }),
    inner: mk('inner', { type: 'frame', x: 700, y: 100, w: 100, h: 100 }),
    dead: mk('dead', { x: 600, y: 60, data: { dying: true } }),
    m: mk('m', { type: 'matrix', x: 0, y: 1000, w: 1000, h: 700 }),
    g1: mk('g1', { x: 2000, glue: { g: 'G', ax: 'row' } }),
    g2: mk('g2', { x: 2108, glue: { g: 'G', ax: 'row' } }),
    d: mk('d', {
      dock: { side: 'left', col: 0, row: 0, w: 420 },
      tab: { host: 'd', index: 0 },
      data: { pdock: null, title: 'Docked', page: 'p1' },
    }),
  });

  it('gather takes descendants and frame contents, skips NO_CLIP and dying', () => {
    const p = gather(board(), ['s', 'f', 'm', 'missing']);
    expect(p.items.map((o) => o.id).sort()).toEqual(['f', 'in', 'k', 's', 'st']);
    expect(gather(Object.values(board()), ['k']).items).toEqual([]);
  });

  it('text, encode and decode', () => {
    const p = gather(board(), ['s', 'f']);
    expect(plainText(p.items).split('\n')).toEqual(['Plan', 'Step', 'https://example.org/a']);
    expect(clipText({ v: 1, items: [mk('a')] })).toBe('1 Jody card');
    expect(clipText({ v: 1, items: [mk('a'), mk('b')] })).toBe('2 Jody cards');
    expect(decodeClip(encodeClip(p))).toEqual(p);
    expect(decodeClip('')).toBeNull();
    expect(decodeClip('nope')).toBeNull();
    expect(decodeClip('{"v":1,"items":[]}')).toBeNull();
    expect(decodeClip('{"v":1,"items":[{"id":"x"}]}')).toBeNull();
    // jody-app's shape: recs plus stickers
    const legacy = decodeClip(
      JSON.stringify({
        v: 1,
        recs: [{ id: 'a', type: 'note', x: 0, y: 0, w: 1, h: 1 }],
        stickers: [{ id: 'k', type: 'sticker', x: 0, y: 0 }],
      }),
    )!;
    expect(legacy.items.map((o) => o.id)).toEqual(['a', 'k']);
    expect(legacy.items[0]!.data).toEqual({});
    expect(MIME).toBe('application/x-jody-items');
  });

  it('pasteClip remaps ids and relations and drops place-bound fields', () => {
    const b = board();
    const p = gather(b, ['s', 'g1', 'g2', 'd']);
    const r = pasteClip(p, { x: 5000, y: 5000 }, { newId: ids(), now: 100 });
    expect(r.spot.moved).toBe(false);
    const added = r.ops.map((o) => (o as { item: Item }).item);
    const byOld = (old: string) => added[p.items.findIndex((o) => o.id === old)]!;
    expect(byOld('st').parent).toEqual({ id: byOld('s').id, order: 0 });
    expect(byOld('k').parent!.id).toBe(byOld('s').id);
    expect(byOld('st').data.archived).toBeUndefined();
    expect(byOld('g1').glue!.g).toBe(byOld('g2').glue!.g);
    expect(byOld('g1').glue!.g).not.toBe('G');
    expect(byOld('d').dock).toBeUndefined();
    expect(byOld('d').tab).toBeUndefined();
    expect(byOld('d').data).toEqual({ title: 'Docked' });
    expect(byOld('s').born).toBe(100);
    expect(r.top.sort()).toEqual([byOld('s').id, byOld('g1').id, byOld('g2').id, byOld('d').id].sort());
    // block centred on the point
    const xs = added.map((o) => o.x);
    expect(Math.min(...xs)).toBe(Math.round(5000 - (2208 - 0) / 2));
  });

  it('pasteClip: a step alone stands alone, a sticker alone is dropped, decorate, big things', () => {
    const b = board();
    const r = pasteClip(
      { v: 1, items: [b.st!, b.k!] },
      { x: 0, y: 0 },
      { newId: ids(), decorate: (i) => ({ ...i, data: { ...i.data, board: 'focus' } }) },
    );
    expect(r.ops).toHaveLength(1);
    const step = (r.ops[0] as { item: Item }).item;
    expect(step.parent).toBeUndefined();
    expect(step.data.board).toBe('focus');
    expect(pasteClip({ v: 1, items: [b.m!] }, { x: 0, y: 0 }, { newId: ids() }).ops).toEqual([]);
    const others = [{ id: 'o', type: 'frame', x: -1000, y: -1000, w: 2000, h: 2000 }];
    const big = pasteClip({ v: 1, items: [mk('w', { type: 'widget' })] }, { x: 0, y: 0 }, { newId: ids(), others });
    expect(big.spot.moved).toBe(true);
    const small = pasteClip({ v: 1, items: [mk('n')] }, { x: 0, y: 0 }, { newId: ids(), others });
    expect(small.spot.moved).toBe(false);
    expect(BIG_TYPES.has('widget')).toBe(true);
  });

  it('copyInPlace and canCopy', () => {
    const b = board();
    expect(canCopy(b, ['s', 'g1'])).toBe(true);
    expect(canCopy(b, ['m'])).toBe(false);
    expect(canCopy(b, [])).toBe(false);
    expect(canCopy(b, ['zz'])).toBe(false);
    const r = copyInPlace(b, ['s', 'g1'], ids(), 7);
    const added = r.ops.map((o) => (o as { item: Item }).item);
    expect(r.ids).toHaveLength(2);
    const s2 = added.find((o) => o.id === r.ids[0])!;
    expect(s2.x).toBe(0);
    expect(added.filter((o) => o.parent?.id === s2.id)).toHaveLength(2); // step and sticker
    const g = added.find((o) => o.id === r.ids[1])!;
    expect(g.glue).toBeUndefined(); // part of a group: starts unlinked
    const whole = copyInPlace(b, ['g1', 'g2'], ids());
    const ws = whole.ops.map((o) => (o as { item: Item }).item);
    expect(ws[0]!.glue!.g).toBe(ws[1]!.glue!.g);
  });
});

describe('fit', () => {
  it('boardBounds leaves out off-canvas items and adds the plan zones', () => {
    const items = [
      mk('a', { x: 0, y: 0, w: 100, h: 100 }),
      mk('d', { x: 5000, y: 0, dock: { side: 'left', col: 0, row: 0, w: 300 } }),
      mk('h', { x: 0, y: 0, tab: { host: 'h', index: 0 } }),
      mk('t', { x: 9000, y: 0, tab: { host: 'h', index: 1 } }),
      mk('k', { type: 'sticker', x: -9000, y: 0 }),
      mk('x', { type: 'section', x: -9000, y: 0 }),
      mk('hid', { hidden: true, x: 9999 }),
    ];
    expect(boardBounds(items)).toEqual({ x: 0, y: 0, w: 100, h: 100 });
    expect(boardBounds(items, { include: (i) => i.id !== 'a' && i.id !== 'h' })).toBeNull();
    const m = mk('m', { type: 'matrix', x: 0, y: 0, w: 1000, h: 700 });
    const b = boardBounds([m])!;
    expect(b.x).toBeLessThan(0);
    expect(boardBounds([m], { zones: false })).toEqual({ x: 0, y: 0, w: 1000, h: 700 });
  });

  it('fitBoard leaves room for the sidebars', () => {
    expect(fitBoard([], 1000, 800)).toBeNull();
    const c = fitBoard([mk('a', { w: 100, h: 100 })], 1000, 800)!;
    expect(c.z).toBe(FULL_Z);
    const withDock = fitBoard([mk('a', { w: 100, h: 100 })], 1000, 800, { dockLeft: 400 })!;
    expect(withDock.x).toBeGreaterThan(c.x);
  });
});

describe('placeIn (ported from board/pack.test.js, D-100)', () => {
  it('a thing dropped in a section lines up with what is there, which never moves', () => {
    const a = { x: 0, y: 0, w: 900, h: 600 };
    // empty: the top-left corner, inside the padding
    expect(placeIn(a, [], 160, 112)).toEqual({ x: 48, y: 48 });
    // one tall task there: beside it, tops lined up
    const task = { x: 48, y: 48, w: 160, h: 400 };
    expect(placeIn(a, [task], 160, 112)).toEqual({ x: 48 + 160 + 24, y: 48 });
    // a full row: a new row under the shortest thing it fits under, left first
    const row = [0, 1, 2, 3].map((i) => ({ x: 48 + i * 184, y: 48, w: 160, h: i === 0 ? 112 : 400 }));
    expect(placeIn(a, row, 160, 112)).toEqual({ x: 48, y: 48 + 112 + 24 });
    // nothing free inside: a new row under everything
    const full = [{ x: 48, y: 48, w: 804, h: 2000 }];
    expect(placeIn(a, full, 160, 112)).toEqual({ x: 48, y: 48 + 2000 + 24 });
  });

  it('pad and gap are options; a thing wider than the section still starts at the left', () => {
    const a = { x: 100, y: 100, w: 400 };
    expect(placeIn(a, [], 160, 112, { pad: 10 })).toEqual({ x: 110, y: 110 });
    const one = [{ x: 110, y: 110, w: 100, h: 100 }];
    expect(placeIn(a, one, 160, 112, { pad: 10, gap: 8 })).toEqual({ x: 218, y: 110 });
    expect(placeIn(a, [], 900, 50)).toEqual({ x: 148, y: 148 });
  });
});

describe('subnote clipboard (ported from board/subnotes.test.js, D-94, D-95)', () => {
  const P = mk('p', { type: 'sticky', x: 0, y: 0, w: 160, h: 112 });
  const step = (id: string, order: number): Item =>
    mk(id, {
      type: 'sticky',
      x: 18,
      y: 120 + order * 50,
      w: 142,
      h: 44,
      parent: { id: 'p', order },
      data: { size: 'small' },
    });
  const world = (): Record<string, Item> => ({ p: P, a: step('a', 0), b: step('b', 1) });
  const added = (ops: Op[]) => ops.map((o) => (o as Extract<Op, { op: 'add' }>).item);

  it('a subnote copied alone is pasted into its thread, right under the one copied', () => {
    const w = world();
    const r = pasteClip({ v: 1, items: [w.a!] }, { x: 4000, y: 4000 }, { newId: ids(), here: (id) => w[id] });
    expect(r.ids).toHaveLength(1);
    const n = added(r.ops)[0]!;
    expect(n.parent).toEqual({ id: 'p', order: 0.5 });
    expect(r.threads).toEqual(['p']);
    expect(r.state.after).toEqual({ a: n.id });
    // between a (0) and b (1) in the thread's order
    const order = [w.a!, n, w.b!].sort((x, y) => (x.parent!.order ?? 0) - (y.parent!.order ?? 0)).map((o) => o.id);
    expect(order).toEqual(['a', n.id, 'b']);
  });

  it('D-95: pasting the same subnote again stacks each copy under the one before', () => {
    const w = world();
    const newId = ids();
    const one = pasteClip({ v: 1, items: [w.a!] }, { x: 0, y: 0 }, { newId, here: (id) => w[id] });
    const c1 = added(one.ops)[0]!;
    // the thread renumbers after the paste: a 0, c1 1, b 2
    w[c1.id] = { ...c1, parent: { id: 'p', order: 1 } };
    w.b = { ...w.b!, parent: { id: 'p', order: 2 } };
    const two = pasteClip({ v: 1, items: [w.a!] }, { x: 0, y: 0 }, { newId, here: (id) => w[id], state: one.state });
    const c2 = added(two.ops)[0]!;
    expect(c2.parent).toEqual({ id: 'p', order: 1.5 });
    expect(two.state.after.a).toBe(c2.id);
    // the last copy is gone: back under the one copied
    delete w[c2.id];
    const three = pasteClip({ v: 1, items: [w.a!] }, { x: 0, y: 0 }, { newId, here: (id) => w[id], state: two.state });
    expect(added(three.ops)[0]!.parent!.order).toBe(0.5);
  });

  it('a subnote whose thread is not here becomes a normal note at the main size, fold off', () => {
    const w = world();
    const folded = { ...w.a!, fold: true };
    const r = pasteClip({ v: 1, items: [folded] }, { x: 0, y: 0 }, { newId: ids(), here: () => undefined });
    const n = added(r.ops)[0]!;
    expect(n.parent).toBeUndefined();
    expect([n.w, n.h, n.fold, n.data.size]).toEqual([160, 112, false, undefined]);
    expect(r.threads).toEqual([]);
    // no `here` at all: same
    expect(added(pasteClip({ v: 1, items: [w.a!] }, { x: 0, y: 0 }, { newId: ids() }).ops)[0]!.parent).toBeUndefined();
    // a step copied with its task stays its step, untouched
    const both = pasteClip({ v: 1, items: [w.p!, w.a!] }, { x: 0, y: 0 }, { newId: ids(), here: (id) => w[id] });
    const [tp, ta] = added(both.ops);
    expect(ta!.parent).toEqual({ id: tp!.id, order: 0 });
    expect(ta!.data.size).toBe('small');
    expect(both.threads).toEqual([]);
    // a child without the step marker is not turned into a note (its parent is just dropped)
    const plain = mk('q', { parent: { id: 'p', order: 0 }, w: 90, h: 90 });
    expect(added(pasteClip({ v: 1, items: [plain] }, { x: 0, y: 0 }, { newId: ids() }).ops)[0]!.w).toBe(90);
    expect(emptyPasteState()).toEqual({ after: {} });
  });

  it('copy-drag (copyInPlace) and drag-out make a normal note', () => {
    const w = world();
    const r = copyInPlace(w, ['a'], ids(), 5);
    const n = added(r.ops)[0]!;
    expect(n.parent).toBeUndefined();
    expect([n.w, n.h, n.fold]).toEqual([160, 112, false]);
    // with its task: stays a step
    const t = copyInPlace(w, ['p'], ids(), 5);
    expect(added(t.ops).filter((o) => o.parent).length).toBe(2);
    expect(asMainNote(w.a!)).toMatchObject({ w: 160, h: 112, fold: false, data: {} });
    expect(mainNoteOps(w.a!)).toEqual([
      { op: 'patch', id: 'a', set: { parent: undefined, w: 160, h: 112, fold: false }, data: { size: undefined } },
    ]);
    expect(mainNoteOps(P)[0]).not.toHaveProperty('data');
  });
});
