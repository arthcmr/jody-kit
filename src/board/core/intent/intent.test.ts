import { describe, expect, it } from 'vitest';
import type { Intent, Item } from '../types';
import { joinPreview } from '../glue/join';
import {
  applyPatchOps,
  commitIntent,
  edgeDock,
  findContainer,
  intentKeepsMove,
  resolveIntent,
  type CommitCtx,
  type IntentCtx,
} from './index';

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
const settings = { dockEdge: 44, dockWidth: 420, nestMargin: 12, safeGap: 24 };
const A = card('a', 0, 0, 200, 100);
const B = card('b', 300, 0, 150, 100);
const items = [A, B];
const join = joinPreview(['b'], 'a', 'e', items);
const dockI: Extract<Intent, { kind: 'dock' }> = {
  kind: 'dock',
  side: 'left',
  col: 0,
  row: 0,
  rect: { x: 0, y: 0, w: 420, h: 800 },
};
const dropI: Extract<Intent, { kind: 'drop' }> = { kind: 'drop', targetId: 'k', preview: { label: 'Drop in Doing' } };
const nestI: Extract<Intent, { kind: 'nest' }> = {
  kind: 'nest',
  parentId: 'p',
  index: 2,
  slot: { x: 0, y: 0, w: 1, h: 1 },
};
const tabI: Extract<Intent, { kind: 'tab' }> = { kind: 'tab', hostId: 'h', index: 1 };

const ctx = (over: Partial<IntentCtx> = {}): IntentCtx => ({
  leadId: 'b',
  carry: ['b'],
  items,
  settings,
  box: { x: 210, y: 0, w: 150, h: 100 },
  pointer: { x: 500, y: 300 },
  ...over,
});

describe('resolveIntent precedence: dock > drop/nest > tab > join > unlink > none', () => {
  const all = {
    canDock: true,
    dock: () => dockI,
    container: () => dropI,
    tab: () => tabI,
    join,
    tearOff: true,
  };
  it('dock wins over everything', () => {
    expect(resolveIntent(ctx(all))).toBe(dockI);
  });
  it('dock only when every carried card can dock', () => {
    expect(resolveIntent(ctx({ ...all, canDock: false }))).toBe(dropI);
  });
  it('drop or nest next, tested at the dragged middle', () => {
    let seen = null as unknown;
    expect(resolveIntent(ctx({ ...all, dock: () => null, container: (m) => ((seen = m), nestI) }))).toBe(nestI);
    expect(seen).toEqual({ x: 285, y: 50 });
  });
  it('tab next', () => {
    expect(resolveIntent(ctx({ ...all, dock: () => null, container: () => null }))).toBe(tabI);
  });
  it('join next', () => {
    expect(resolveIntent(ctx({ ...all, dock: () => null, container: () => null, tab: () => null }))).toEqual({
      kind: 'join',
      targetId: 'a',
      side: 'e',
      slot: join.slot,
    });
  });
  it('then a torn-off card unlinks, then nothing', () => {
    expect(resolveIntent(ctx({ tearOff: true }))).toEqual({ kind: 'unlink', ids: ['b'] });
    expect(resolveIntent(ctx())).toBeNull();
  });
  it('without a dock solver, the screen edge within dockEdge docks', () => {
    expect(
      resolveIntent(ctx({ canDock: true, viewport: { w: 1200, h: 800 }, pointer: { x: 30, y: 10 } })),
    ).toMatchObject({ kind: 'dock', side: 'left' });
    expect(resolveIntent(ctx({ canDock: true, pointer: { x: 30, y: 10 } }))).toBeNull();
  });
  it('the edge dock is as wide as the lead docks (dockWidthFor its dock capability)', () => {
    const at = { canDock: true, viewport: { w: 1200, h: 800 }, pointer: { x: 30, y: 10 } };
    // b is 150 wide: its own width clamped to 280; a declared width wins
    expect(resolveIntent(ctx({ ...at, dockCap: () => ({}) }))).toMatchObject({ rect: { w: 280 } });
    expect(resolveIntent(ctx({ ...at, dockCap: () => ({ width: 360 }) }))).toMatchObject({ rect: { w: 360 } });
  });
});

describe('helpers', () => {
  it('edgeDock', () => {
    const vp = { w: 1200, h: 800 };
    expect(edgeDock({ x: 44, y: 0 }, vp, settings)).toMatchObject({ side: 'left', rect: { x: 0, w: 420, h: 800 } });
    expect(edgeDock({ x: 1160, y: 0 }, vp, settings)).toMatchObject({ side: 'right', rect: { x: 780 } });
    expect(edgeDock({ x: 600, y: 0 }, vp, settings)).toBeNull();
    expect(edgeDock({ x: 44, y: 0 }, vp, settings, 300)).toMatchObject({ rect: { w: 300 } });
  });
  it('findContainer: topmost accepting container under the middle, with a margin', () => {
    const a = card('k1', 0, 0, 100, 100);
    const b = card('k2', 0, 0, 300, 300);
    const hid = card('k3', 0, 0, 300, 300, { hidden: true });
    expect(findContainer({ x: 50, y: 50 }, [hid, a, b], () => true)?.id).toBe('k1');
    expect(findContainer({ x: 50, y: 50 }, [a, b], (c) => c.id === 'k2')?.id).toBe('k2');
    expect(findContainer({ x: 50, y: 50 }, [a, b], () => true, ['k1'])?.id).toBe('k2');
    expect(findContainer({ x: 105, y: 50 }, [a], () => true)).toBeNull();
    expect(findContainer({ x: 105, y: 50 }, [a], () => true, [], 12)?.id).toBe('k1');
  });
  it('intentKeepsMove', () => {
    expect(intentKeepsMove(null)).toBe(true);
    expect(intentKeepsMove(dockI)).toBe(false);
    expect(intentKeepsMove(tabI)).toBe(false);
    expect(intentKeepsMove(dropI)).toBe(true);
  });
  it('applyPatchOps applies patches only', () => {
    const out = applyPatchOps(items, [
      { op: 'patch', id: 'a', set: { x: 5 }, data: { k: 1 } },
      { op: 'remove', id: 'b' },
    ]);
    expect(out[0]).toMatchObject({ x: 5, data: { k: 1 } });
    expect(out).toHaveLength(2);
  });
});

describe('commitIntent', () => {
  const cctx = (over: Partial<CommitCtx> = {}): CommitCtx => ({ leadId: 'b', carry: ['b'], items, settings, ...over });
  it('join: the glue ops', () => {
    const ops = commitIntent({ kind: 'join', targetId: 'a', side: 'e', slot: join.slot }, cctx());
    expect(ops.map((o) => o.op === 'patch' && o.id)).toEqual(['a', 'b']);
    expect(
      commitIntent({ kind: 'join', targetId: 'a', side: 'e', slot: join.slot }, cctx({ canLink: () => false })),
    ).toEqual([]);
  });
  it('dock: the lead gets a dock at the default width, or the injected writer', () => {
    expect(commitIntent(dockI, cctx())).toEqual([
      { op: 'patch', id: 'b', set: { dock: { side: 'left', col: 0, row: 0, w: 420 } } },
    ]);
    expect(commitIntent(dockI, cctx({ leadId: 'zz' }))).toEqual([]);
    expect(commitIntent(dockI, cctx({ dockCap: () => ({}) }))).toEqual([
      { op: 'patch', id: 'b', set: { dock: { side: 'left', col: 0, row: 0, w: 280 } } },
    ]);
    expect(commitIntent(dockI, cctx({ dockOps: () => [{ op: 'remove', id: 'x' }] }))).toEqual([
      { op: 'remove', id: 'x' },
    ]);
  });
  it('drop: only through the injected writer', () => {
    expect(commitIntent(dropI, cctx())).toEqual([]);
    expect(commitIntent(dropI, cctx({ dropOps: (i) => [{ op: 'remove', id: i.targetId }] }))).toEqual([
      { op: 'remove', id: 'k' },
    ]);
  });
  it('nest and tab: defaults and injected writers', () => {
    expect(commitIntent(nestI, cctx())).toEqual([{ op: 'patch', id: 'b', set: { parent: { id: 'p', order: 2 } } }]);
    expect(commitIntent(nestI, cctx({ nestOps: () => [] }))).toEqual([]);
    expect(commitIntent(tabI, cctx())).toEqual([
      { op: 'patch', id: 'b', set: { tab: { host: 'h', index: 1, active: true } } },
    ]);
    expect(commitIntent(tabI, cctx({ tabOps: () => [] }))).toEqual([]);
  });
  it('null: nothing, or the tear-off', () => {
    expect(commitIntent(null, cctx())).toEqual([]);
    const linked = [
      card('a', 0, 0, 200, 100, { glue: { g: 'g', ax: 'row' } }),
      card('b', 208, 0, 200, 100, { glue: { g: 'g', ax: 'row' } }),
    ];
    const ops = commitIntent(null, cctx({ items: linked, tearOff: true }));
    const out = applyPatchOps(linked, ops);
    expect(out.every((o) => !o.glue)).toBe(true);
    expect(out[1]).toMatchObject({ x: 208, y: 0 });
  });
  it('a torn-off card joins elsewhere after leaving its group', () => {
    const linked = [
      card('a', 0, 0, 200, 100, { glue: { g: 'g', ax: 'row' } }),
      card('b', 208, 0, 200, 100, { glue: { g: 'g', ax: 'row' } }),
      card('c', 0, 400, 200, 100),
    ];
    const ops = commitIntent(
      { kind: 'join', targetId: 'c', side: 'e', slot: { x: 0, y: 0, w: 1, h: 1 } },
      cctx({ items: linked, carry: ['b'], tearOff: true }),
    );
    const out = Object.fromEntries(applyPatchOps(linked, ops).map((o) => [o.id, o]));
    expect(out.a.glue).toBeUndefined();
    expect(out.b).toMatchObject({ x: 208, y: 400, glue: { g: 'glu-c', ax: 'row' } });
  });
  it('unlink: each card leaves its group without a nudge', () => {
    const linked = [
      card('a', 0, 0, 200, 100, { glue: { g: 'g', ax: 'row' } }),
      card('b', 208, 0, 200, 100, { glue: { g: 'g', ax: 'row' } }),
      card('c', 416, 0, 200, 100, { glue: { g: 'g', ax: 'row' } }),
    ];
    const out = Object.fromEntries(
      applyPatchOps(
        linked,
        commitIntent({ kind: 'unlink', ids: ['a', 'c'] }, cctx({ items: linked, tearOff: true })),
      ).map((o) => [o.id, o]),
    );
    expect(out.a.glue).toBeUndefined();
    expect(out.c.glue).toBeUndefined();
    expect(out.b.glue).toBeUndefined();
    expect(out.a).toMatchObject({ x: 0, y: 0 });
  });
});
