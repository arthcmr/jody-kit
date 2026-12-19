import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import {
  ARCH,
  AREA_WRAP_MIN,
  archiveDropTarget,
  archiveLayoutOps,
  archiveNest,
  archiveOps,
  archiveReflow,
  areaAt,
  carryOps,
  containOf,
  freeDropTarget,
  freeMembers,
  freeNest,
  minSizeToContain,
  nextAreaName,
  organizeOps,
  packTidy,
  shelfPack,
  tidyAreaOps,
  unarchiveOps,
  wrapBox,
  wrapInAreaOps,
} from './free';
import { World, dense, mk, noOverlap } from './testWorld';

const area = (extra: Partial<Item> = {}) => mk('A', 'area', 0, 0, 960, 640, { data: { title: 'Section 1' }, ...extra });

describe('section membership and carry', () => {
  it('takes what has its middle strictly inside, skipping containers and docked cards', () => {
    const items = [
      area(),
      mk('a', 'sticky', 10, 10, 160, 112),
      mk('edge', 'sticky', 880, 560, 160, 160), // middle at (960, 640): on the edge, not inside
      mk('s', 'sticker', 10, 10, 20, 20),
      mk('d', 'sticky', 10, 10, 160, 112, { dock: { side: 'left', col: 0, row: 0, w: 420 } }),
    ];
    expect(freeMembers(area(), items).map((o) => o.id)).toEqual(['a']);
  });
  it('picks the innermost section under a point', () => {
    const big = area();
    const small = mk('B', 'area', 100, 100, 200, 200);
    expect(areaAt({ x: 150, y: 150 }, [big, small])?.id).toBe('B');
    expect(areaAt({ x: 150, y: 150 }, [big, small], ['B'])?.id).toBe('A');
    expect(areaAt({ x: 5000, y: 0 }, [big])).toBeNull();
  });
  it('carries members by the move', () => {
    expect(carryOps([mk('a', 'sticky', 1, 2, 3, 4)], 10, -5)).toEqual([
      { op: 'patch', id: 'a', set: { x: 11, y: -3 } },
    ]);
    expect(carryOps([mk('a', 'sticky', 1, 2, 3, 4)], 0, 0)).toEqual([]);
  });
});

describe('wrap, contain, names', () => {
  it('wraps a selection with 48 around it, at least 380x280', () => {
    expect(wrapBox([mk('a', 'sticky', 100, 100, 160, 112), mk('b', 'sticky', 400, 300, 160, 112)])).toEqual({
      x: 52,
      y: 52,
      w: 556,
      h: 408,
    });
    expect(wrapBox([mk('a', 'sticky', 100, 100, 10, 10)])).toEqual({
      x: 52,
      y: 52,
      w: AREA_WRAP_MIN.w,
      h: AREA_WRAP_MIN.h,
    });
    expect(wrapBox([mk('e', 'edge', 0, 0, 1, 1)])).toBeNull();
    const ops = wrapInAreaOps(
      [mk('a', 'sticky', 100, 100, 160, 112)],
      (type, data) => mk('new', type, 0, 0, 0, 0, { data }),
      { title: 'Section 2' },
    );
    expect(ops).toEqual([
      {
        op: 'add',
        item: { id: 'new', type: 'area', x: 52, y: 52, w: 380, h: 280, data: { stroke: 'grey', title: 'Section 2' } },
      },
    ]);
    expect(wrapInAreaOps([], () => mk('x', 'area', 0, 0, 0, 0))).toEqual([]);
  });
  it('names the next section', () => {
    expect(nextAreaName(['Section 1', 'Section 3'])).toBe('Section 2');
    expect(nextAreaName([])).toBe('Section 1');
  });
  it('stops shrinking at what is inside', () => {
    const m = [mk('a', 'sticky', 100, 80, 600, 420)];
    expect(containOf(m)).toEqual({ x0: 100, y0: 80, x1: 700, y1: 500 });
    expect(containOf([])).toBeNull();
    expect(minSizeToContain({ x: 0, y: 0, w: 1000, h: 600 }, m)).toEqual({ w: 700, h: 500 });
    expect(minSizeToContain({ x: 0, y: 0, w: 1000, h: 600 }, [])).toEqual({ w: 240, h: 160 });
  });
});

// Port of board/pack.test.js (the packing parts).
describe('pack.test.js port', () => {
  it('tidy packs into rows close to the Kanban shape, with nothing overlapping', () => {
    const boxes = Array.from({ length: 9 }, (_, i) => ({
      id: `i${i}`,
      x: i * 300,
      y: (i % 2) * 400,
      w: 240,
      h: 180 + (i % 3) * 20,
    }));
    const r = packTidy(boxes, { pad: 48 });
    const ratio = (r.w + 96) / (r.h + 96);
    expect(ratio > 1.6 && ratio < 3.2).toBe(true);
    expect(noOverlap(boxes.map((b) => ({ ...r.at[b.id]!, w: b.w, h: b.h })))).toBe(true);
    expect(packTidy([])).toEqual({ at: {}, w: 0, h: 0 });
  });
  it('shelfPack starts a new row when the next box would not fit', () => {
    const r = shelfPack(
      [
        { id: 'a', w: 100, h: 50 },
        { id: 'b', w: 100, h: 50 },
      ],
      150,
      10,
    );
    expect(r.at.b).toEqual({ x: 0, y: 60 });
    expect(r.h).toBe(110);
  });
});

describe('tidy', () => {
  it('packs contents, keeps linked cards together, moves what sits on holders, fits the section', () => {
    const fr = mk('f', 'frame', 500, 300, 400, 300);
    const onFrame = mk('k', 'sticky', 550, 400, 160, 112);
    const g1 = mk('g1', 'sticky', 200, 50, 160, 112, { glue: { g: 'G', ax: 'row' } });
    const g2 = mk('g2', 'sticky', 368, 50, 160, 112, { glue: { g: 'G', ax: 'row' } });
    const lone = mk('l', 'sticky', 50, 500, 160, 112);
    const a = area({ w: 2000, h: 2000 });
    const w = new World([a, fr, onFrame, g1, g2, lone]);
    w.apply(tidyAreaOps(a, [fr, onFrame, g1, g2, lone]));
    expect(w.get('g2').x - w.get('g1').x).toBe(168);
    expect(w.get('k').x - w.get('f').x).toBe(50);
    expect(noOverlap([w.get('f'), w.get('g1'), w.get('g2'), w.get('l')])).toBe(true);
    expect(w.get('A').w).toBeLessThan(2000);
    expect(Math.min(...['f', 'g1', 'l'].map((id) => w.get(id).x))).toBe(48);
    expect(tidyAreaOps(area({ locked: true }), [lone])).toEqual([]);
    expect(tidyAreaOps(area(), [])).toEqual([]);
  });
});

describe('freeDropTarget', () => {
  it('highlights the section, writes nothing by default', () => {
    const w = new World([area(), mk('a', 'sticky', 100, 100, 160, 112), mk('B', 'area', 0, 0, 10, 10)]);
    const t = freeDropTarget();
    expect(t.accepts([w.get('a')], w.ctx('A'))).toBe(true);
    expect(t.accepts([w.get('B')], w.ctx('A'))).toBe(false);
    expect(t.over!([w.get('a')], { x: 100, y: 100 }, w.ctx('A'))).toEqual({
      rect: { x: 0, y: 0, w: 960, h: 640 },
      tone: 'accept',
    });
    expect(t.over!([w.get('a')], { x: 0, y: 100 }, w.ctx('A'))).toBeNull();
    expect(t.drop([w.get('a')], { x: 1, y: 1 }, w.ctx('A'))).toEqual([]);
    expect(t.out!(w.get('a'), w.ctx('A'))).toEqual([]);
    expect(freeNest).toMatchObject({ layout: 'free', geometric: true, carry: true });
  });
  it('stores membership when asked, with a label', () => {
    const w = new World([area(), mk('a', 'sticky', 100, 100, 160, 112)]);
    const t = freeDropTarget({ stored: true, label: (a) => `Drop in ${a.data.title}` });
    expect(t.over!([w.get('a')], { x: 100, y: 100 }, w.ctx('A'))!.label).toBe('Drop in Section 1');
    w.apply(t.drop([w.get('a')], { x: 1, y: 1 }, w.ctx('A')));
    expect(w.get('a').parent).toEqual({ id: 'A', free: true });
    w.apply(t.out!(w.get('a'), w.ctx('A')));
    expect(w.get('a').parent).toBeUndefined();
  });
});

describe('archive', () => {
  const arch = (extra: Partial<Item> = {}) => mk('R', 'archive', 0, 0, 1200, 260, extra);
  it('lays out five to a row, oldest first, and grows to fit', () => {
    const members = Array.from({ length: 6 }, (_, i) =>
      mk(`m${i}`, 'sticky', 0, 0, 160, 112, { parent: { id: 'R', order: i } }),
    );
    const w = new World([arch(), ...members]);
    w.apply(archiveLayoutOps(w.get('R'), w.childrenOf('R')));
    expect(w.get('m0')).toMatchObject({ x: 24, y: 56 });
    expect(w.get('m4')).toMatchObject({ x: 24 + 4 * 180, y: 56 });
    expect(w.get('m5')).toMatchObject({ x: 24, y: 56 + 112 + 20 });
    expect(w.get('R').h).toBe(Math.max(ARCH.minH, 56 + 132 + 112 + 24));
    expect(w.get('R').w).toBe(24 + 5 * 160 + 4 * 20 + 24);
  });
  it('keeps a user-set width and wraps inside it', () => {
    const members = Array.from({ length: 3 }, (_, i) =>
      mk(`m${i}`, 'sticky', 0, 0, 160, 112, { parent: { id: 'R', order: i } }),
    );
    const w = new World([arch({ w: 350, sized: { w: true } }), ...members]);
    w.apply(archiveReflow(w.get('R'), { x: 0, y: 0, w: 350, h: 260 }, w));
    expect(w.get('m1')).toMatchObject({ x: 24, y: 56 + 132 });
    expect(w.get('R').w).toBe(350);
  });
  it('archives and unarchives with dense orders; skips what cannot go in', () => {
    const w = new World([
      arch(),
      mk('a', 'sticky', 0, 600, 160, 112, { dock: { side: 'left', col: 0, row: 0, w: 420 } }),
      mk('b', 'sticky', 0, 600, 160, 112),
      mk('x', 'matrix', 0, 0, 10, 10),
    ]);
    w.apply(archiveOps(w.get('R'), [w.get('a'), w.get('b'), w.get('x')], w.childrenOf('R')));
    expect(w.childrenOf('R').map((c) => c.id)).toEqual(['a', 'b']);
    expect(w.get('a').data.archived).toBe(true);
    expect(w.get('a').dock).toBeUndefined();
    expect(w.get('x').parent).toBeUndefined();
    w.apply(unarchiveOps(w.get('R'), [w.get('a')], w.childrenOf('R')));
    expect(w.get('a')).toMatchObject({ x: 0, y: -112 - 60, data: { archived: false } });
    expect(w.get('a').parent).toBeUndefined();
    expect(dense(w.childrenOf('R'))).toBe(true);
    expect(w.get('b')).toMatchObject({ x: 24, y: 56 });
  });
  it('drop target: middle strictly inside, out clears', () => {
    const w = new World([
      arch(),
      mk('b', 'sticky', 100, 100, 160, 112),
      mk('c', 'sticky', 0, 0, 1, 1, { parent: { id: 'R', order: 0 }, data: { archived: true } }),
    ]);
    const t = archiveDropTarget({ label: 'Put away' });
    expect(t.accepts([w.get('b')], w.ctx('R'))).toBe(true);
    expect(t.accepts([w.get('R')], w.ctx('R'))).toBe(false);
    expect(t.over!([w.get('b')], { x: 10, y: 10 }, w.ctx('R'))).toMatchObject({ label: 'Put away' });
    expect(t.over!([w.get('b')], { x: 0, y: 10 }, w.ctx('R'))).toBeNull();
    expect(archiveDropTarget().over!([w.get('b')], { x: 10, y: 10 }, w.ctx('R'))!.label).toBeUndefined();
    w.apply(t.drop([w.get('b')], { x: 10, y: 10 }, w.ctx('R')));
    expect(w.childrenOf('R').map((c) => c.id)).toEqual(['c', 'b']);
    w.apply(t.out!(w.get('c'), w.ctx('R')));
    expect(w.get('c').data.archived).toBe(false);
    expect(w.get('b').parent).toEqual({ id: 'R', order: 0 });
    expect(archiveNest.layout).toBe('free');
  });
});

describe('organize on drop (areas.js organizeArea, D-96, D-99, D-100)', () => {
  const sec = (extra: Partial<Item> = {}) => mk('S', 'area', 0, 0, 900, 600, extra);
  const patchOf = (ops: ReturnType<typeof organizeOps>, id: string) =>
    (ops.find((o) => o.op === 'patch' && o.id === id) as { set: Partial<Item> } | undefined)?.set;

  it('places only the new thing, beside what is there, and moves nothing that was in', () => {
    const task = mk('t', 'sticky', 48, 48, 160, 400);
    const n = mk('n', 'sticky', 500, 300, 160, 112);
    const ops = organizeOps(sec(), [n], [task]);
    expect(patchOf(ops, 'n')).toEqual({ x: 48 + 160 + 24, y: 48 });
    expect(patchOf(ops, 't')).toBeUndefined();
    expect(patchOf(ops, 'S')).toBeUndefined(); // it fits: the section keeps its size
  });

  it('linked cards move as one block; several new things go in reading order', () => {
    const g1 = mk('g1', 'doc', 400, 400, 200, 100, { glue: { g: 'G', ax: 'row' } });
    const g2 = mk('g2', 'doc', 608, 400, 200, 100, { glue: { g: 'G', ax: 'row' } });
    const lone = mk('l', 'sticky', 300, 100, 160, 112);
    const ops = organizeOps(sec(), [g1, g2, lone], []);
    // the lone note is higher up: placed first, at the corner
    expect(patchOf(ops, 'l')).toEqual({ x: 48, y: 48 });
    // the block: beside it, both cards by the same offset
    const p1 = patchOf(ops, 'g1')!;
    const p2 = patchOf(ops, 'g2')!;
    expect(p1).toEqual({ x: 48 + 160 + 24, y: 48 });
    expect(p2.x! - p1.x!).toBe(208);
    expect(p2.y).toBe(p1.y);
  });

  it('steps follow their task and count in its height; what sits on a holder moves with it', () => {
    const task = mk('t', 'sticky', 500, 300, 160, 112);
    const s1 = mk('s1', 'sticky', 518, 420, 142, 44, { parent: { id: 't', order: 0 } });
    const below = mk('n', 'sticky', 700, 500, 160, 112);
    const ops = organizeOps(mk('S', 'area', 0, 0, 260, 600), [task, s1, below], []);
    expect(patchOf(ops, 't')).toEqual({ x: 48, y: 48 });
    expect(patchOf(ops, 's1')).toEqual({ x: 66, y: 168 });
    // the next thing goes under the task and its step (48 + 164 + 24)
    expect(patchOf(ops, 'n')).toEqual({ x: 48, y: 48 + 164 + 24 });
    const frame = mk('f', 'frame', 300, 300, 300, 200);
    const on = mk('on', 'sticky', 350, 350, 100, 80);
    const fo = organizeOps(sec(), [frame, on], [], { holds: (o) => o.type === 'frame' });
    expect(patchOf(fo, 'f')).toEqual({ x: 48, y: 48 });
    expect(patchOf(fo, 'on')).toEqual({ x: 98, y: 98 });
  });

  it('grows the section when needed, never shrinks it; a locked section is left alone', () => {
    const big = mk('b', 'doc', 0, 0, 804, 500);
    const n = mk('n', 'sticky', 2000, 2000, 160, 112);
    const ops = organizeOps(sec(), [n], [mk('in', 'doc', 48, 48, 804, 500)]);
    expect(patchOf(ops, 'n')).toEqual({ x: 48, y: 48 + 500 + 24 });
    expect(patchOf(ops, 'S')).toEqual({ w: 900, h: 48 + 500 + 24 + 112 + 48 });
    // wider than the section: it grows wider
    const wide = organizeOps(sec(), [{ ...big, w: 1200 }], []);
    expect(patchOf(wide, 'S')).toEqual({ w: 48 + 1200 + 48, h: 600 });
    expect(organizeOps(sec({ locked: true }), [n], [])).toEqual([]);
    expect(organizeOps(sec(), [], [n])).toEqual([]);
    // already in place: no patch for it
    expect(organizeOps(sec(), [mk('c', 'sticky', 48, 48, 100, 100)], [])).toEqual([]);
  });
});
