import { describe, expect, it } from 'vitest';
import type { DropTarget, Item, Op } from '../types';
import { calLeaveOps } from '../layout/calendar';
import { cellsDropTarget, frameModelOf } from '../layout/cells';
import { flowDropTarget } from '../layout/flow';
import { frameDataFor, templateById } from '../layout/templates';
import { World, mk } from '../layout/testWorld';
import {
  kindsTarget,
  commitDrop,
  dragMiddle,
  dragOutOps,
  findDropTarget,
  findExternalTarget,
  looseOf,
  previewDrop,
  type DropCandidate,
} from './protocol';

/** A fake target that records calls. */
function fake(name: string, opts: { accepts?: boolean; over?: boolean | null; out?: boolean } = {}) {
  const calls: string[] = [];
  const t: DropTarget = {
    accepts: () => (calls.push(`${name}.accepts`), opts.accepts ?? true),
    drop: (dragged, _at, ctx): Op[] => (
      calls.push(`${name}.drop`),
      dragged.map((d) => ({ op: 'patch', id: d.id, set: { parent: { id: ctx.target.id } } }))
    ),
  };
  if (opts.over !== undefined)
    t.over = () => (calls.push(`${name}.over`), opts.over ? { label: `Drop in ${name}` } : null);
  if (opts.out)
    t.out = (item) => (
      calls.push(`${name}.out`),
      [{ op: 'patch', id: item.id, set: { parent: undefined }, data: { left: name } }]
    );
  return { t, calls };
}

const card = (id: string, x: number, y: number, extra: Partial<Item> = {}) => mk(id, 'sticky', x, y, 100, 100, extra);

describe('findDropTarget', () => {
  it('picks the topmost container under the middle that accepts', () => {
    const w = new World([mk('A', 'area', 0, 0, 1000, 1000), mk('B', 'area', 100, 100, 400, 400), card('c', 900, 900)]);
    const a = fake('A');
    const b = fake('B');
    const cands: DropCandidate[] = [
      { item: w.get('A'), target: a.t },
      { item: w.get('B'), target: b.t },
    ];
    const at = dragMiddle({ x: 150, y: 150, w: 100, h: 100 });
    expect(at).toEqual({ x: 200, y: 200 });
    expect(findDropTarget([w.get('c')], at, cands, w.ctxFor)?.item.id).toBe('B');
    expect(findDropTarget([w.get('c')], { x: 800, y: 800 }, cands, w.ctxFor)?.item.id).toBe('A');
    expect(findDropTarget([w.get('c')], { x: 5000, y: 5000 }, cands, w.ctxFor)).toBeNull();
  });

  it('skips targets that refuse, by accepts or by over', () => {
    const w = new World([
      mk('A', 'area', 0, 0, 1000, 1000),
      mk('B', 'area', 0, 0, 1000, 1000),
      mk('C', 'area', 0, 0, 1000, 1000),
      card('c', 0, 0),
    ]);
    const a = fake('A', { over: true });
    const b = fake('B', { accepts: false });
    const c = fake('C', { over: null });
    const hit = findDropTarget(
      [w.get('c')],
      { x: 10, y: 10 },
      [
        { item: w.get('A'), target: a.t },
        { item: w.get('B'), target: b.t },
        { item: w.get('C'), target: c.t },
      ],
      w.ctxFor,
    );
    expect(hit?.item.id).toBe('A');
    expect(hit?.preview).toEqual({ rect: { x: 0, y: 0, w: 1000, h: 1000 }, label: 'Drop in A' });
    expect(c.calls).toEqual(['C.accepts', 'C.over']);
    expect(b.calls).toEqual(['B.accepts']);
  });

  it('never drops a card into itself or its own child; carried children are not dropped on their own', () => {
    const w = new World([
      card('p', 0, 0, { w: 500, h: 500 }),
      card('k', 10, 10, { parent: { id: 'p', order: 0 } }),
      mk('A', 'area', 0, 0, 1000, 1000),
    ]);
    const f = fake('x');
    const cands: DropCandidate[] = [
      { item: w.get('A'), target: f.t },
      { item: w.get('p'), target: f.t },
      { item: w.get('k'), target: f.t },
    ];
    const hit = findDropTarget([w.get('p'), w.get('k')], { x: 20, y: 20 }, cands, w.ctxFor);
    expect(hit?.item.id).toBe('A');
    expect(looseOf([w.get('p'), w.get('k')]).map((d) => d.id)).toEqual(['p']);
    expect(findDropTarget([], { x: 0, y: 0 }, cands, w.ctxFor)).toBeNull();
  });

  it('previews as a drop intent', () => {
    const w = new World([mk('A', 'area', 0, 0, 100, 100), card('c', 0, 0)]);
    const cands = [{ item: w.get('A'), target: fake('A', { over: true }).t }];
    expect(previewDrop([w.get('c')], { x: 5, y: 5 }, cands, w.ctxFor)).toEqual({
      kind: 'drop',
      targetId: 'A',
      preview: { rect: { x: 0, y: 0, w: 100, h: 100 }, label: 'Drop in A' },
    });
    expect(
      previewDrop([w.get('c')], { x: 500, y: 5 }, [{ item: w.get('A'), target: fake('A').t }], w.ctxFor),
    ).toBeNull();
  });
});

describe('commitDrop', () => {
  it('calls the old parent out, then the new target drop, merging patches', () => {
    const w = new World([
      mk('A', 'area', 0, 0, 100, 100),
      mk('B', 'area', 200, 0, 100, 100),
      card('c', 0, 0, { parent: { id: 'A' } }),
    ]);
    const a = fake('A', { out: true });
    const b = fake('B');
    const hit = findDropTarget([w.get('c')], { x: 250, y: 50 }, [{ item: w.get('B'), target: b.t }], w.ctxFor)!;
    const ops = commitDrop([w.get('c')], { x: 250, y: 50 }, hit, {
      getItem: w.getItem,
      ctxFor: w.ctxFor,
      targetFor: (id) => (id === 'A' ? a.t : id === 'B' ? b.t : undefined),
    });
    expect(a.calls).toEqual(['A.out']);
    expect(b.calls).toContain('B.drop');
    expect(ops).toEqual([{ op: 'patch', id: 'c', set: { parent: { id: 'B' } }, data: { left: 'A' } }]);
  });

  it('does not out a card that stays in the same parent (reorder)', () => {
    const w = new World([mk('A', 'area', 0, 0, 100, 100), card('c', 0, 0, { parent: { id: 'A' } })]);
    const a = fake('A', { out: true });
    const hit = findDropTarget([w.get('c')], { x: 50, y: 50 }, [{ item: w.get('A'), target: a.t }], w.ctxFor)!;
    commitDrop([w.get('c')], { x: 50, y: 50 }, hit, { getItem: w.getItem, ctxFor: w.ctxFor, targetFor: () => a.t });
    expect(a.calls).not.toContain('A.out');
  });

  it('drag out to the board: out, or clearing the ref when the parent has no out; leave hook runs', () => {
    const w = new World([
      mk('A', 'area', 0, 0, 100, 100),
      card('c', 0, 0, { parent: { id: 'A' }, data: { cal: { id: 'K', date: '2026-12-01', dx: 0, dy: 0 } } }),
    ]);
    const opts = {
      getItem: w.getItem,
      ctxFor: w.ctxFor,
      targetFor: () => undefined,
      leave: (i: Item, next: Item | null) => calLeaveOps(i, next?.id),
    };
    expect(dragOutOps(w.get('c'), opts)).toEqual([
      { op: 'patch', id: 'c', set: { parent: undefined }, data: { cal: null, calAway: false } },
    ]);
    const a = fake('A', { out: true });
    expect(dragOutOps(w.get('c'), { ...opts, leave: undefined, targetFor: () => a.t })).toEqual([
      { op: 'patch', id: 'c', set: { parent: undefined }, data: { left: 'A' } },
    ]);
    expect(commitDrop([card('z', 0, 0)], { x: 0, y: 0 }, null, opts)).toEqual([]);
  });

  it('moves a card from a Kanban Done cell into Links in one transaction', () => {
    const f = mk('F', 'frame', 0, 0, 1242, 540, { data: frameDataFor(templateById('kanban')!)! });
    const s = mk('S', 'linkset', 0, 700, 988, 780, { data: { view: 'gallery' } });
    const w = new World([
      f,
      s,
      card('c', 844, 152, {
        w: 160,
        h: 112,
        parent: { id: 'F', slot: 2, order: 0 },
        data: { faded: true, doneBy: 'frame' },
      }),
      card('d', 1018, 152, { w: 160, h: 112, parent: { id: 'F', slot: 2, order: 1 } }),
    ]);
    const targets: Record<string, DropTarget> = { F: cellsDropTarget(), S: flowDropTarget() };
    const cands = [
      { item: w.get('F'), target: targets.F! },
      { item: w.get('S'), target: targets.S! },
    ];
    const moved = w.moved('c', 100, 800);
    const at = dragMiddle(moved);
    const hit = findDropTarget([moved], at, cands, w.ctxFor)!;
    expect(hit.item.id).toBe('S');
    expect(hit.preview.label).toBe('Drop in Links');
    w.apply(commitDrop([moved], at, hit, { getItem: w.getItem, ctxFor: w.ctxFor, targetFor: (id) => targets[id] }));
    expect(w.get('c')).toMatchObject({
      x: 24,
      y: 776,
      parent: { id: 'S', order: 0 },
      data: { faded: false, doneBy: null },
    });
    expect(w.get('d')).toMatchObject({ x: 844, parent: { id: 'F', slot: 2, order: 0 } });
    expect(frameModelOf(w.get('F')).cols).toBe(3);
  });
});

describe('commitDrop between two frames', () => {
  it('the new target sees the card after it left: Done to Done stays done', () => {
    const data = frameDataFor(templateById('kanban')!)!;
    const A = mk('A', 'frame', 0, 0, 1242, 540, { data });
    const B = mk('B', 'frame', 0, 1000, 1242, 540, { data });
    const w = new World([
      A,
      B,
      card('c', 844, 152, {
        w: 160,
        h: 112,
        parent: { id: 'A', slot: 2, order: 0 },
        data: { faded: true, doneBy: 'frame' },
      }),
    ]);
    const t = cellsDropTarget();
    const moved = w.moved('c', 900, 1200);
    const hit = findDropTarget(
      [moved],
      dragMiddle(moved),
      [
        { item: w.get('A'), target: t },
        { item: w.get('B'), target: t },
      ],
      w.ctxFor,
    )!;
    expect(hit.item.id).toBe('B');
    w.apply(commitDrop([moved], dragMiddle(moved), hit, { getItem: w.getItem, ctxFor: w.ctxFor, targetFor: () => t }));
    expect(w.get('c')).toMatchObject({
      parent: { id: 'B', slot: 2, order: 0 },
      data: { faded: true, doneBy: 'frame' },
      x: 844,
      y: 1152,
    });
  });
});

describe('external and kindsTarget', () => {
  it('finds the topmost target that takes the payload', () => {
    const w = new World([mk('A', 'area', 0, 0, 100, 100), mk('B', 'area', 0, 0, 100, 100)]);
    const takes: DropTarget = {
      accepts: () => true,
      drop: () => [],
      external: (p) => (p.urls ? [{ op: 'remove', id: 'x' }] : null),
    };
    const refuses: DropTarget = { accepts: () => true, drop: () => [], external: () => null };
    const cands = [
      { item: w.get('A'), target: takes },
      { item: w.get('B'), target: refuses },
    ];
    expect(
      findExternalTarget({ kinds: ['url'], urls: ['https://example.org'] }, { x: 5, y: 5 }, cands, w.ctxFor),
    ).toEqual({ item: w.get('A'), ops: [{ op: 'remove', id: 'x' }] });
    expect(findExternalTarget({ kinds: ['text'] }, { x: 5, y: 5 }, cands, w.ctxFor)).toBeNull();
    expect(findExternalTarget({ kinds: ['url'], urls: ['u'] }, { x: 500, y: 5 }, cands, w.ctxFor)).toBeNull();
  });

  it('kindsTarget accepts by kind, highlights the target, hands off the drop', () => {
    const w = new World([mk('W', 'widget', 0, 0, 300, 200), mk('l', 'link', 0, 0, 10, 10), card('n', 0, 0)]);
    const t = kindsTarget(['link'], () => [{ op: 'remove', id: 'l' }], {
      label: (x) => `Add to ${x.id}`,
      out: () => [],
      external: () => null,
    });
    expect(t.accepts([w.get('l')], w.ctx('W'))).toBe(true);
    expect(t.accepts([w.get('n')], w.ctx('W'))).toBe(false);
    expect(t.accepts([w.get('W')], w.ctx('W'))).toBe(false);
    expect(t.over!([w.get('l')], { x: 10, y: 10 }, w.ctx('W'))).toEqual({
      rect: { x: 0, y: 0, w: 300, h: 200 },
      tone: 'accept',
      label: 'Add to W',
    });
    expect(t.over!([w.get('l')], { x: 1000, y: 10 }, w.ctx('W'))).toBeNull();
    const u = kindsTarget(['link'], () => [], { label: 'Add', rect: () => ({ x: 0, y: 0, w: 10, h: 10 }) });
    expect(u.over!([w.get('l')], { x: 5, y: 5 }, w.ctx('W'))).toMatchObject({ label: 'Add', rect: { w: 10 } });
    expect(kindsTarget(['link'], () => []).over!([w.get('l')], { x: 5, y: 5 }, w.ctx('W'))!.label).toBeUndefined();
    expect(t.out).toBeTypeOf('function');
    expect(t.external).toBeTypeOf('function');
  });
});
