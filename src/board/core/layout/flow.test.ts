import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import {
  FLOW_SKIP,
  LINKS_DEFAULT,
  LINKS_MIN,
  SET,
  VIEW_H,
  VIEW_W,
  absorbs,
  flowAddLinksOps,
  flowDropOps,
  flowDropTarget,
  flowLayout,
  flowNest,
  flowOutOps,
  flowReflow,
  flowReorderOps,
  flowViewOps,
  gapOf,
  headOf,
  normalizeUrl,
  setTitle,
} from './flow';
import { World, dense, mk, noOverlap, rng } from './testWorld';

const set = (extra: Partial<Item> = {}) =>
  mk('s', 'linkset', 0, 0, LINKS_DEFAULT.w, LINKS_DEFAULT.h, { data: { title: 'Links', view: 'gallery' }, ...extra });
const link = (id: string, order?: number, extra: Partial<Item> = {}) =>
  mk(id, 'link', 0, 900, 300, 330, {
    data: { url: `https://example.org/${id}` },
    ...(order !== undefined ? { parent: { id: 's', order } } : {}),
    ...extra,
  });
let n = 0;
const makeItem = (type: string, data: Record<string, unknown>): Item => mk(`new${++n}`, type, 0, 0, 10, 10, { data });

describe('constants', () => {
  it('match links.js and LinkViews.jsx', () => {
    expect(VIEW_W).toEqual({ gallery: 300, summary: 300, compact: 260 });
    expect(VIEW_H).toEqual({ gallery: 330, summary: 124, compact: 46 });
    expect(LINKS_DEFAULT).toEqual({ w: 988, h: 780 });
    expect(LINKS_MIN).toEqual({ w: 360, h: 200 });
    expect(SET).toMatchObject({ pad: 24, head: 76, gap: 20, minH: 300 });
  });
  it('reads view, gap, head and title from the set', () => {
    expect(gapOf(set())).toBe(20);
    expect(gapOf(set({ data: { view: 'compact' } }))).toBe(12);
    expect(headOf(set({ data: { narrowHead: true } }))).toBe(124);
    expect(setTitle(set({ data: { title: 'Relevant links' } }))).toBe('Links');
    expect(setTitle(set({ data: { title: 'Reading' } }))).toBe('Reading');
  });
});

describe('flowLayout', () => {
  it('flows three gallery cards to a row, then wraps, and grows the set', () => {
    const r = flowLayout(
      { x: 0, y: 0, w: 988, h: 780 },
      ['a', 'b', 'c', 'd'].map((id) => ({ id, w: 300, h: 330 })),
    );
    expect(r.at).toEqual({ a: { x: 24, y: 76 }, b: { x: 344, y: 76 }, c: { x: 664, y: 76 }, d: { x: 24, y: 426 } });
    expect(r.h).toBe(426 + 330 + 24);
  });
  it('never shrinks under the minimum or the user-set height', () => {
    expect(flowLayout({ x: 0, y: 0, w: 988, h: 100 }, []).h).toBe(300);
    expect(flowLayout({ x: 0, y: 0, w: 988, h: 100 }, [], { userH: 900 }).h).toBe(900);
  });
  it('never overlaps members at any width (property)', () => {
    const rand = rng(3);
    for (let k = 0; k < 30; k++) {
      const members = Array.from({ length: 1 + Math.floor(rand() * 15) }, (_, i) => ({
        id: `m${i}`,
        w: 100 + Math.round(rand() * 300),
        h: 40 + Math.round(rand() * 300),
      }));
      const r = flowLayout({ x: 0, y: 0, w: 360 + rand() * 2000, h: 300 }, members, { gap: rand() < 0.5 ? 12 : 20 });
      expect(noOverlap(members.map((m) => ({ ...r.at[m.id]!, w: m.w, h: m.h })))).toBe(true);
    }
  });
});

describe('absorb and drop', () => {
  it('absorbs by middle, not when docked or a container', () => {
    expect(absorbs(set(), mk('a', 'sticky', 100, 100, 160, 112))).toBe(true);
    expect(absorbs(set(), mk('a', 'sticky', 980, 100, 160, 112))).toBe(false);
    expect(
      absorbs(set({ dock: { side: 'left', col: 0, row: 0, w: 420 } }), mk('a', 'sticky', 100, 100, 160, 112)),
    ).toBe(false);
    expect(absorbs(set(), mk('f', 'frame', 100, 100, 160, 112))).toBe(false);
    expect(FLOW_SKIP).toContain('edge');
  });

  it('joins at the index, keeps orders dense and lines the set up', () => {
    const w = new World([set(), link('a', 0, { x: 24, y: 76 }), link('b', 1, { x: 344, y: 76 }), link('c')]);
    w.apply(flowDropOps(w.get('s'), [w.moved('c', 300, 80)], 1, w.ctx('s')));
    expect(w.childrenOf('s').map((c) => c.id)).toEqual(['a', 'c', 'b']);
    expect(dense(w.childrenOf('s'))).toBe(true);
    expect(w.get('c')).toMatchObject({ x: 344, y: 76, rot: 0 });
    expect(w.get('b')).toMatchObject({ x: 664, y: 76 });
  });

  it('appends by default and reorders inside', () => {
    const w = new World([set(), link('a', 0, { x: 24, y: 76 }), link('b', 1, { x: 344, y: 76 }), link('z')]);
    w.apply(flowReorderOps(w.get('s'), w.get('b'), 0, w.ctx('s')));
    expect(w.childrenOf('s').map((c) => c.id)).toEqual(['b', 'a']);
    w.apply(flowDropOps(w.get('s'), [w.get('z')], undefined, w.ctx('s')));
    expect(w.childrenOf('s').map((c) => c.id)).toEqual(['b', 'a', 'z']);
  });

  it('drag out removes the ref and closes up', () => {
    const w = new World([set(), link('a', 0, { x: 24, y: 76 }), link('b', 1, { x: 344, y: 76 })]);
    w.apply(flowOutOps(w.get('s'), w.get('a'), w.ctx('s')));
    expect(w.get('a').parent).toBeUndefined();
    expect(w.get('b')).toMatchObject({ x: 24, y: 76, parent: { order: 0 } });
  });

  it('reflows members as the set is resized', () => {
    const w = new World([set(), link('a', 0, { x: 24, y: 76 }), link('b', 1, { x: 344, y: 76 })]);
    w.apply(flowReflow(w.get('s'), { x: 0, y: 0, w: 400, h: 780 }, w.ctx('s')));
    expect(w.get('b')).toMatchObject({ x: 24, y: 426 });
    expect(w.get('s').h).toBe(780);
  });

  it('switches view: links take the view size, others keep theirs', () => {
    const w = new World([set(), link('a', 0), mk('n', 'sticky', 0, 0, 160, 112, { parent: { id: 's', order: 1 } })]);
    w.apply(flowViewOps(w.get('s'), 'compact', w.childrenOf('s')));
    expect(w.get('s').data.view).toBe('compact');
    expect(w.get('a')).toMatchObject({ w: 260, h: 46, x: 24, y: 76 });
    expect(w.get('n')).toMatchObject({ w: 160, h: 112, x: 24 + 260 + 12 });
    expect(flowViewOps(w.get('s'), 'compact', [])).toEqual([]);
  });

  it('adds pasted links without doubles, sized for the view', () => {
    const w = new World([set({ data: { view: 'summary' } }), link('a', 0)]);
    const ops = flowAddLinksOps(
      w.get('s'),
      ['example.org/a', 'example.org/b', 'example.org/b', { url: 'example.org/c', title: 'C' }, 'not a url'],
      w.childrenOf('s'),
      makeItem,
    );
    w.apply(ops);
    const kids = w.childrenOf('s');
    expect(kids.map((k) => k.data.url)).toEqual([
      'https://example.org/a',
      'https://example.org/b',
      'https://example.org/c',
    ]);
    expect(kids[1]).toMatchObject({ w: 300, h: 124, x: 344, y: 76 });
    expect(kids[2]!.data.title).toBe('C');
    expect(dense(kids)).toBe(true);
    expect(flowAddLinksOps(w.get('s'), ['example.org/a'], w.childrenOf('s'), makeItem)).toEqual([]);
  });

  it('normalises URLs', () => {
    expect(normalizeUrl('example.org/x')).toBe('https://example.org/x');
    expect(normalizeUrl('http://example.org')).toBe('http://example.org/');
    expect(normalizeUrl('')).toBe('');
    expect(normalizeUrl('https://exa mple')).toBe('');
  });
});

describe('flowDropTarget', () => {
  const t = flowDropTarget({ makeItem });
  it('accepts cards unless docked, refuses containers', () => {
    const w = new World([set(), link('a'), mk('f', 'frame', 0, 0, 10, 10)]);
    expect(t.accepts([w.get('a')], w.ctx('s'))).toBe(true);
    expect(t.accepts([w.get('f')], w.ctx('s'))).toBe(false);
    const d = new World([set({ dock: { side: 'right', col: 0, row: 0, w: 420 } }), link('a')]);
    expect(t.accepts([d.get('a')], d.ctx('s'))).toBe(false);
    expect(t.over!([d.get('a')], { x: 10, y: 10 }, d.ctx('s'))).toBeNull();
    expect(flowDropTarget({ accepts: ['note'] }).accepts([w.get('a')], w.ctx('s'))).toBe(false);
  });
  it('highlights the set with "Drop in Links", an index and an insertion line', () => {
    const w = new World([set(), link('a', 0, { x: 24, y: 76 }), link('b', 1, { x: 344, y: 76 }), link('c')]);
    const pv = t.over!([w.get('c')], { x: 400, y: 200 }, w.ctx('s'))!;
    expect(pv).toMatchObject({
      label: 'Drop in Links',
      tone: 'accept',
      index: 1,
      rect: { x: 0, y: 0, w: 988, h: 780 },
    });
    expect(pv.line).toEqual({ x1: 334, y1: 76, x2: 334, y2: 406 });
    const end = t.over!([w.get('c')], { x: 900, y: 200 }, w.ctx('s'))!;
    expect(end.index).toBe(2);
    expect(end.line!.x1).toBe(344 + 300 + 10);
    expect(t.over!([w.get('c')], { x: 2000, y: 200 }, w.ctx('s'))).toBeNull();
    const empty = new World([set(), link('c')]);
    expect(t.over!([empty.get('c')], { x: 400, y: 200 }, empty.ctx('s'))!.line).toEqual({
      x1: 14,
      y1: 76,
      x2: 14,
      y2: 406,
    });
    expect(flowDropTarget({ label: () => 'Put here' }).over!([w.get('c')], { x: 400, y: 200 }, w.ctx('s'))!.label).toBe(
      'Put here',
    );
  });
  it('drops at the pointer index, cleans up on out, takes external URLs', () => {
    const w = new World([set(), link('a', 0, { x: 24, y: 76 }), link('c')]);
    w.apply(t.drop([w.moved('c', 0, 60)], { x: 30, y: 100 }, w.ctx('s')));
    expect(w.childrenOf('s').map((c) => c.id)).toEqual(['c', 'a']);
    w.apply(t.out!(w.get('c'), w.ctx('s')));
    expect(w.childrenOf('s').map((c) => c.id)).toEqual(['a']);
    const ops = t.external!({ kinds: ['url'], urls: ['example.org/new'] }, { x: 100, y: 100 }, w.ctx('s'))!;
    expect(ops[0]).toMatchObject({ op: 'add' });
    expect(t.external!({ kinds: ['text'], text: 'hi' }, { x: 100, y: 100 }, w.ctx('s'))).toBeNull();
    expect(t.external!({ kinds: ['url'], urls: ['example.org/a'] }, { x: 100, y: 100 }, w.ctx('s'))).toBeNull();
    expect(
      flowDropTarget().external!({ kinds: ['url'], urls: ['example.org/z'] }, { x: 100, y: 100 }, w.ctx('s')),
    ).toBeNull();
  });
  it('nest spec: members stay when the set goes', () => {
    expect(flowNest).toMatchObject({ layout: 'flow', carry: true, cascadeDelete: false });
    expect((flowNest.accepts as (c: Item) => boolean)(mk('x', 'sticker', 0, 0, 1, 1))).toBe(false);
  });
});
