import { describe, expect, it } from 'vitest';
import type { DropCtx, Item, WidgetDef } from '../types';
import {
  CONNECTABLE_TYPES,
  DOCKABLE_TYPES,
  NO_DOCK_TYPES,
  PARITY_TABLE,
  SOLID_TYPES,
  STICKY_MIN_ZOOM,
  ZONE_TYPES,
  acceptKinds,
  card,
  createRegistry,
  defaultCap,
  defineWidget,
  hasCap,
  kindsOf,
  media,
  note,
  parityCapsFor,
  resolveCaps,
  zone,
} from './registry';
import { DEFAULT_SETTINGS, resolveSettings } from './settings';

const item = (over: Partial<Item> = {}): Item => ({
  id: 'a',
  type: 'standup',
  x: 0,
  y: 0,
  w: 300,
  h: 200,
  data: {},
  ...over,
});

describe('presets', () => {
  it('card', () => {
    const c = card({ min: { w: 300, h: 180 } });
    expect(c).toEqual({
      move: true,
      resize: { min: { w: 300, h: 180 }, aspect: 'free', sides: 'all' },
      link: { axes: ['row', 'col'] },
      fold: { height: 72, look: 'bar' },
      dock: {},
      tabs: { max: 4 },
    });
    expect('rotate' in c).toBe(false);
    const c2 = card({ min: { w: 1, h: 1 }, resize: { autoHeight: true }, tabs: false });
    expect(c2.resize).toMatchObject({ autoHeight: true, min: { w: 1, h: 1 } });
    expect(c2.tabs).toBe(false);
  });

  it('zone, note and media', () => {
    expect(zone({ min: { w: 240, h: 160 } })).toEqual({
      move: true,
      zone: true,
      resize: { min: { w: 240, h: 160 }, aspect: 'free', sides: 'all' },
    });
    const n = note();
    expect(n.resize).toMatchObject({ aspect: 'keep', min: { h: 84 } });
    expect('rotate' in n).toBe(false);
    expect(n.handles).toEqual({ set: 'sticky', minZoom: STICKY_MIN_ZOOM });
    expect(STICKY_MIN_ZOOM).toBe(76);
    expect(n.ports).toEqual({ sides: ['n', 'e', 's', 'w'] });
    expect(n.nest).toMatchObject({ layout: 'stack', maxDepth: 1 });
    const m = media({ aspect: 'keep-on-shift' });
    expect(m.resize).toMatchObject({ aspect: 'keep-on-shift' });
    expect(m.link).toEqual({ axes: ['row', 'col'] });
    expect('rotate' in m).toBe(false);
    expect(m.dock).toEqual({});
    expect(media().resize).toMatchObject({ aspect: 'keep' });
  });

  it('defineWidget is identity', () => {
    const def = { type: 'x', title: 'X', render: null, caps: { move: true } };
    expect(defineWidget(def)).toBe(def);
  });
});

describe('acceptKinds', () => {
  const target = item({ id: 't', type: 'standup' });
  const ctx = (kinds: Record<string, string[]>): DropCtx => ({
    target,
    getItem: () => undefined,
    childrenOf: () => [],
    kindsOf: (it) => kinds[it.id] || ['card'],
    camera: { x: 0, y: 0, z: 1 },
    settings: DEFAULT_SETTINGS,
  });

  it('accepts by kind and drops through the handler', () => {
    const t = acceptKinds(['note'], (notes) => notes.map((n) => ({ op: 'remove', id: n.id }) as const), {
      label: 'Drop in Standup',
    });
    const n = item({ id: 'n' });
    const k = item({ id: 'k' });
    const c = ctx({ n: ['card', 'note'] });
    expect(t.accepts([n], c)).toBe(true);
    expect(t.accepts([n, k], c)).toBe(false);
    expect(t.accepts([], c)).toBe(false);
    expect(t.accepts([target], ctx({ t: ['note'] }))).toBe(false);
    expect(t.over!([n], { x: 0, y: 0 }, c)).toEqual({ tone: 'accept', label: 'Drop in Standup' });
    expect(t.over!([k], { x: 0, y: 0 }, c)).toBeNull();
    // away from the target: no preview (the board would otherwise drop into it from anywhere)
    expect(t.over!([n], { x: target.x + target.w + 500, y: target.y }, c)).toBeNull();
    expect(t.drop([n], { x: 0, y: 0 }, c)).toEqual([{ op: 'remove', id: 'n' }]);
    expect(t.drop([k], { x: 0, y: 0 }, c)).toEqual([]);
    expect(t.external).toBeUndefined();
  });

  it('passes over, out and external through', () => {
    const t = acceptKinds(['file'], () => [], {
      over: () => ({ label: 'x' }),
      out: () => [{ op: 'remove', id: 'z' }],
      external: () => [{ op: 'remove', id: 'e' }],
    });
    const c = ctx({});
    expect(t.over!([], { x: 0, y: 0 }, c)).toEqual({ label: 'x' });
    expect(t.out!(item(), c)).toHaveLength(1);
    expect(t.external!({ kinds: ['file'] }, { x: 0, y: 0 }, c)).toEqual([{ op: 'remove', id: 'e' }]);
    expect(t.external!({ kinds: ['text'] }, { x: 0, y: 0 }, c)).toBeNull();
    expect(acceptKinds(['a'], () => []).over!([], { x: 0, y: 0 }, c)).toBeNull();
  });
});

describe('resolveCaps', () => {
  const def: WidgetDef = { type: 'standup', title: 'Standup', render: null, caps: card({ min: { w: 300, h: 180 } }) };

  it('uses caps, or parityCaps under the parity profile', () => {
    const parity: WidgetDef = { ...def, parityCaps: { move: true } };
    expect(resolveCaps(parity, item()).link).toBeTruthy();
    expect(resolveCaps(parity, item(), resolveSettings({ profile: 'parity' }))).toEqual({ move: true });
    expect(resolveCaps(def, item(), resolveSettings({ profile: 'parity' })).link).toBeTruthy();
    const fn: WidgetDef = { ...def, caps: (it) => (it.data.audio ? { move: true } : card({ min: { w: 1, h: 1 } })) };
    expect(resolveCaps(fn, item({ data: { audio: true } }))).toEqual({ move: true });
    expect(resolveCaps(undefined, item())).toEqual({ move: true });
  });

  it('applies settings.enable then enableByType', () => {
    const s = resolveSettings({
      enable: { dock: false, nest: true },
      enableByType: { standup: { dock: true, tabs: false } },
    });
    const c = resolveCaps(def, item(), s);
    expect(c.dock).toEqual({});
    expect(c.tabs).toBeUndefined();
    expect(c.nest).toBeUndefined();
    const other = resolveCaps({ ...def, type: 'other' }, item({ type: 'other' }), s);
    expect(other.dock).toBeUndefined();
  });

  it('defaultCap values', () => {
    expect(defaultCap('move')).toBe(true);
    expect(defaultCap('resize')).toMatchObject({ min: { w: 120, h: 80 } });
    expect(defaultCap('link')).toEqual({ axes: ['row', 'col'] });
    expect(defaultCap('fold')).toEqual({ height: 52, look: 'header' });
    expect(defaultCap('dock')).toEqual({});
    expect(defaultCap('tabs')).toEqual({ max: 4 });
    expect(defaultCap('ports')).toEqual({ sides: ['n', 'e', 's', 'w'] });
    expect(defaultCap('drop')).toBeUndefined();
  });

  it('item state: locked, docked, child, sub-note, tab member', () => {
    const locked = resolveCaps(def, item({ locked: true }));
    expect([locked.move, locked.resize, locked.link]).toEqual([false, false, false]);
    const docked = resolveCaps(def, item({ dock: { side: 'left', col: 0, row: 0, w: 420 } }));
    expect(docked.resize).toBe(false);
    expect(docked.link).toBe(false);
    expect(docked.move).toBe(true);
    const child = resolveCaps(def, item({ parent: { id: 'p' } }));
    expect([child.link, child.dock, child.tabs]).toEqual([false, false, false]);
    expect(child.resize).toBeTruthy();
    const sub = resolveCaps({ ...def, caps: note() }, item({ parent: { id: 'p' } }), DEFAULT_SETTINGS, {
      parentCaps: note(),
    });
    expect(sub.resize).toBe(false);
    expect(sub.nest).toBeUndefined();
    const top = resolveCaps({ ...def, caps: note() }, item());
    expect(top.nest).toBeTruthy();
    const deeper = resolveCaps(
      { ...def, caps: note({ nest: { ...note().nest!, maxDepth: 3 } }) },
      item({ parent: { id: 'p' } }),
      resolveSettings({ maxNestDepth: 3 }),
    );
    expect(deeper.nest).toBeTruthy();
    const member = resolveCaps(def, item({ tab: { host: 'h', index: 1 } }));
    expect([member.move, member.resize, member.link, member.dock]).toEqual([false, false, false, false]);
    const host = resolveCaps(def, item({ tab: { host: 'a', index: 0 } }));
    expect(host.move).toBe(true);
    expect(hasCap(host, 'move')).toBe(true);
    expect(hasCap(member, 'move')).toBe(false);
  });

  it('kindsOf defaults to card', () => {
    expect(kindsOf(def, item())).toEqual(['card']);
    expect(kindsOf({ ...def, kinds: () => ['card', 'note'] }, item())).toEqual(['card', 'note']);
    expect(kindsOf(undefined, item())).toEqual(['card']);
  });
});

describe('createRegistry', () => {
  it('stores, lists, replaces and removes definitions', () => {
    const a: WidgetDef = { type: 'a', title: 'A', render: null, caps: { move: true }, kinds: () => ['file'] };
    const b: WidgetDef = { type: 'b', title: 'B', render: null, caps: card({ min: { w: 10, h: 10 } }) };
    const reg = createRegistry([a]);
    expect(reg.has('a')).toBe(true);
    const off = reg.register(b);
    expect(reg.types()).toEqual(['a', 'b']);
    expect(reg.list()).toHaveLength(2);
    expect(reg.caps(item({ type: 'b' })).link).toBeTruthy();
    expect(reg.caps(item({ type: 'zzz' }))).toEqual({ move: true });
    expect(reg.kindsOf(item({ type: 'a' }))).toEqual(['file']);
    expect(reg.get('a')).toBe(a);
    const b2 = { ...b, title: 'B2' };
    reg.register(b2);
    off(); // stale remover leaves the replacement
    expect(reg.get('b')).toBe(b2);
    expect(createRegistry().list()).toEqual([]);
  });
});

describe('PARITY_TABLE', () => {
  it('matches the jody-app whitelists', () => {
    for (const t of CONNECTABLE_TYPES) expect(PARITY_TABLE[t]!.link, t).toBeTruthy();
    for (const t of Object.keys(PARITY_TABLE))
      if (!(CONNECTABLE_TYPES as readonly string[]).includes(t)) expect(PARITY_TABLE[t]!.link, t).toBeFalsy();
    for (const t of ZONE_TYPES) expect(PARITY_TABLE[t]!.zone, t).toBe(true);
    for (const t of DOCKABLE_TYPES) expect(PARITY_TABLE[t]!.dock, t).toBeTruthy();
    expect(
      Object.entries(PARITY_TABLE)
        .filter(([, c]) => c.dock)
        .map(([t]) => t)
        .sort(),
    ).toEqual([...DOCKABLE_TYPES].sort());
    expect(
      Object.entries(PARITY_TABLE)
        .filter(([, c]) => c.tabs)
        .map(([t]) => t),
    ).toEqual(['widget']);
    // nothing rotates (engine.js canRotate is false since D-94)
    for (const c of Object.values(PARITY_TABLE)) expect('rotate' in c).toBe(false);
    // lib/docking.js NO_DOCK (D-97): everything else docks
    for (const t of NO_DOCK_TYPES) expect(PARITY_TABLE[t]!.dock, t).toBeFalsy();
    expect(
      Object.keys(PARITY_TABLE)
        .filter((t) => !(NO_DOCK_TYPES as readonly string[]).includes(t))
        .sort(),
    ).toEqual([...DOCKABLE_TYPES].sort());
    // lab/dragAssist.js SOLID (D-105)
    expect(
      Object.entries(PARITY_TABLE)
        .filter(([, c]) => c.solid)
        .map(([t]) => t)
        .sort(),
    ).toEqual([...SOLID_TYPES].sort());
    // D-96, D-122: a section has no top edge; D-120: its own corner set; D-100: sticky handles from 76%
    expect(PARITY_TABLE.area!.resize).toMatchObject({ noEdges: ['n'] });
    expect(PARITY_TABLE.area!.handles).toEqual({ set: 'section' });
    expect(PARITY_TABLE.sticky!.handles).toEqual({ set: 'sticky', minZoom: 76 });
    // lab NO_FOLD (sticky, image, media, link, voice, pagethumb, sticker, widget via collapsed) and zones do not lab-fold
    for (const t of [
      'sticky',
      'image',
      'media',
      'link',
      'voice',
      'pagethumb',
      'sticker',
      'frame',
      'linkset',
      'area',
      'calendar',
    ])
      expect(PARITY_TABLE[t]!.fold, t).toBeFalsy();
    expect(PARITY_TABLE.linkset!.dock).toEqual({ width: 420, view: 'compact' });
    expect(PARITY_TABLE.slack!.dock).toEqual({ width: 360 });
    expect(PARITY_TABLE.conn!.dock).toEqual({ width: 360 });
    expect(PARITY_TABLE.widget!.dock).toEqual({});
    expect(PARITY_TABLE.testcard!.fold).toEqual({ height: 72, look: 'bar' });
    const types =
      'sticky text matrix archive stroke sticker frame linkset area edge section table viz calendar doc media prompt player web testcard widget note result link image voice slack conn pagethumb'.split(
        ' ',
      );
    expect(Object.keys(PARITY_TABLE).sort()).toEqual(types.sort());
  });

  it('nest specs accept what they hold', () => {
    const accepts = (t: string, child: string) => {
      const a = PARITY_TABLE[t]!.nest!.accepts;
      return typeof a === 'function' ? a(item({ type: child })) : a.includes(child);
    };
    expect(accepts('sticky', 'sticky')).toBe(true);
    expect(accepts('frame', 'note')).toBe(true);
    expect(accepts('frame', 'widget')).toBe(false);
    expect(accepts('linkset', 'link')).toBe(true);
    expect(accepts('linkset', 'frame')).toBe(false);
    expect(accepts('area', 'anything')).toBe(true);
    expect(accepts('archive', 'anything')).toBe(true);
  });

  it('parityCapsFor adds the field exceptions', () => {
    expect(parityCapsFor('media')(item({ type: 'media', data: { kind: 'audio' } })).link).toBe(false);
    expect(parityCapsFor('media')(item({ type: 'media', data: { kind: 'video' } })).link).toBeTruthy();
    const small = parityCapsFor('sticky')(item({ type: 'sticky', data: { size: 'small' } }));
    expect(small.resize).toBe(false);
    expect(small.nest).toBeUndefined();
    expect(parityCapsFor('sticky')(item({ type: 'sticky', parent: { id: 'p' } })).resize).toBe(false);
    expect(parityCapsFor('sticky')(item({ type: 'sticky' })).nest).toBeTruthy();
    expect(parityCapsFor('doc')(item({ type: 'doc', data: { archived: true } }))).toEqual({
      move: false,
      resize: false,
    });
    expect(parityCapsFor('unknown')(item())).toEqual({ move: true });
    const reg = createRegistry([
      { type: 'media', title: 'Media', render: null, caps: media(), parityCaps: parityCapsFor('media') },
    ]);
    expect(
      reg.caps(item({ type: 'media', data: { kind: 'audio' } }), resolveSettings({ profile: 'parity' })).link,
    ).toBe(false);
  });
});
