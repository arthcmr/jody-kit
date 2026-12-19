import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import {
  activeTab,
  dropTab,
  hostOf,
  isTabMember,
  mergeTabs,
  openTab,
  patchOps,
  reorderTab,
  splitTab,
  tabTarget,
  tabsOf,
  withPatches,
  type TabItems,
} from './tabs';

const it0 = (id: string, over: Partial<Item> = {}): Item => ({
  id,
  type: 'widget',
  x: 0,
  y: 0,
  w: 300,
  h: 300,
  data: {},
  ...over,
});
const base = (): TabItems => ({
  a: it0('a'),
  b: it0('b', { x: 400, h: 200, dock: { side: 'left', col: 0, row: 0, w: 300 } }),
  c: it0('c', { x: 800, h: 200 }),
});
const apply = withPatches;

describe('tabs (ported from lib/tabs.test.js)', () => {
  it('merging puts the dropped widget in the target window and opens it', () => {
    let ws = apply(base(), mergeTabs(base(), 'a', 'b'));
    expect(tabsOf(ws, 'a')).toEqual(['a', 'b']);
    expect(activeTab(ws, 'a')).toBe('b');
    expect(hostOf(ws, 'b')).toBe('a');
    expect(isTabMember(ws.b, ws)).toBe(true);
    expect(ws.b!.dock).toBeUndefined();
    ws = apply(ws, mergeTabs(ws, 'c', 'b'));
    expect(tabsOf(ws, 'c')).toEqual(['c', 'a', 'b']);
    expect(mergeTabs(ws, 'a', 'c')).toBeNull();
  });

  it('splitting a member or the host leaves a sound group', () => {
    let ws = apply(base(), mergeTabs(base(), 'a', 'b'));
    ws = apply(ws, mergeTabs(ws, 'a', 'c'));
    const m = apply(ws, splitTab(ws, 'b'));
    expect(tabsOf(m, 'a')).toEqual(['a', 'c']);
    expect(isTabMember(m.b, m)).toBe(false);
    const h = apply(ws, splitTab(ws, 'a'));
    expect(tabsOf(h, 'b')).toEqual(['b', 'c']);
    expect(h.b!.x).toBe(0);
    expect(hostOf(h, 'c')).toBe('b');
    expect(isTabMember(h.a, h)).toBe(false);
    const two = apply(base(), mergeTabs(base(), 'a', 'b'));
    const one = apply(two, splitTab(two, 'b'));
    expect(tabsOf(one, 'a')).toEqual(['a']);
    expect(one.a!.tab).toBeUndefined();
  });
});

describe('tabs extras', () => {
  const group = () => {
    let ws = apply(base(), mergeTabs(base(), 'a', 'b'));
    ws = apply(ws, mergeTabs(ws, 'a', 'c'));
    return ws;
  };

  it('basics on unknown and lone items', () => {
    const ws = base();
    expect(tabsOf(ws, 'zz')).toEqual([]);
    expect(tabsOf(ws, 'a')).toEqual(['a']);
    expect(activeTab(ws, 'a')).toBe('a');
    expect(hostOf(ws, 'zz')).toBe('zz');
    expect(isTabMember(undefined, ws)).toBe(false);
    expect(splitTab(ws, 'a')).toBeNull();
    expect(openTab(ws, 'a', 'a')).toBeNull();
    expect(reorderTab(ws, 'a', 'a', 0)).toBeNull();
    expect(mergeTabs(ws, 'a', 'zz')).toBeNull();
    // a member whose host is gone stands alone
    const orphan = { x: it0('x', { tab: { host: 'gone', index: 1 } }) };
    expect(hostOf(orphan, 'x')).toBe('x');
    expect(isTabMember(orphan.x, orphan)).toBe(false);
  });

  it('host leaving a two-tab group and the open tab moving on', () => {
    const two = apply(base(), mergeTabs(base(), 'a', 'b'));
    const out = apply(two, splitTab(two, 'a'));
    expect(out.b!.tab).toBeUndefined();
    expect(out.b!.x).toBe(0);
    const ws = group(); // c is open
    const m = apply(ws, splitTab(ws, 'c'));
    expect(activeTab(m, 'a')).toBe('b');
    const o = apply(ws, openTab(ws, 'a', 'a'));
    expect(activeTab(o, 'a')).toBe('a');
    const h = apply(o, splitTab(o, 'a'));
    expect(activeTab(h, 'b')).toBe('b');
  });

  it('reorder, drop and target', () => {
    const ws = group();
    const r = apply(ws, reorderTab(ws, 'a', 'c', 0));
    expect(tabsOf(r, 'a')).toEqual(['c', 'a', 'b']);
    expect(activeTab(r, 'a')).toBe('c');
    expect(dropTab(ws, 'a', 'c', { kind: 'reorder', at: 9 })).toEqual(reorderTab(ws, 'a', 'c', 9));
    const d = it0('d', { x: 2000 });
    const withD = { ...ws, d };
    const merged = apply(withD, dropTab(withD, 'a', 'b', { kind: 'merge', target: 'd' }));
    expect(tabsOf(merged, 'd')).toEqual(['d', 'b']);
    expect(tabsOf(merged, 'a')).toEqual(['a', 'c']);
    const back = apply(ws, dropTab(ws, 'a', 'b', { kind: 'merge', target: 'c' })); // c is in the group b left
    expect(tabsOf(back, 'a')).toEqual(['a', 'c', 'b']);
    const fl = apply(ws, dropTab(ws, 'a', 'b', { kind: 'float', at: { x: 500, y: 500 } }));
    expect(fl.b).toMatchObject({ x: 350, y: 476, fold: false });
    expect(fl.b!.tab).toBeUndefined();
    expect(dropTab(base(), 'a', 'a', { kind: 'float', at: { x: 0, y: 0 }, width: 10 })).toBeNull();
    const headers = { a: { x: 0, y: 0, w: 300, h: 40 }, d: { x: 2000, y: 0, w: 300, h: 40 } };
    expect(tabTarget(withD, { x: 2100, y: 20 }, 'b', headers)).toEqual({ host: 'd', rect: headers.d });
    expect(tabTarget(withD, { x: 100, y: 20 }, 'b', headers)).toBeNull(); // its own window
    expect(tabTarget(withD, { x: 100, y: 200 }, 'd', headers)).toBeNull();
    expect(tabTarget(withD, { x: 100, y: 20 }, 'd', { ...headers, zz: { x: 0, y: 0, w: 300, h: 40 } })).toEqual({
      host: 'a',
      rect: headers.a,
    });
  });

  it('patchOps and withPatches', () => {
    expect(patchOps(null)).toEqual([]);
    expect(patchOps({ a: { x: 1 } })).toEqual([{ op: 'patch', id: 'a', set: { x: 1 } }]);
    const ws = base();
    expect(withPatches(ws, null)).toBe(ws);
    expect(withPatches(ws, { zz: { x: 1 } }).zz).toBeUndefined();
  });
});
