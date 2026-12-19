import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import {
  allowZone,
  dockBelow,
  dockHitTest,
  dockSideZone,
  hitBandsAt,
  hitReach,
  hitTest,
  toLocal,
  zoneAt,
  zoomAtLeast,
  type DockHitWindow,
  type HitCandidate,
  type HitSettings,
} from './hitTest';
import { DEFAULT_LOOK, KP, blendAt, cursorSettings } from '../model/settings';
import { FULL_Z, MAX_Z, minZ } from '../geometry/cameraMath';

const S: HitSettings = { edgeOut: 16, edgeIn: 10, cornerZone: 44 };
const card = (id: string, x: number, y: number, w = 200, h = 100, extra: Partial<HitCandidate> = {}): HitCandidate => ({
  id,
  box: { x, y, w, h },
  sides: 'all',
  z: 0,
  ...extra,
});
const item = (id: string, x: number, y: number, w: number, h: number, glue?: Item['glue']): Item => ({
  id,
  type: 'card',
  x,
  y,
  w,
  h,
  data: {},
  ...(glue ? { glue } : {}),
});

describe('zoneAt (engine geometry)', () => {
  const b = { O: 16, I: 10, C: 44, Oc: 16, Ic: 10 };
  it('finds sides inside and outside the edge', () => {
    expect(zoneAt(100, -10, 200, 100, b)).toBe('n');
    expect(zoneAt(100, 5, 200, 100, b)).toBe('n');
    expect(zoneAt(205, 50, 200, 100, b)).toBe('e');
    expect(zoneAt(-15, 50, 200, 100, b)).toBe('w');
    expect(zoneAt(100, 95, 200, 100, b)).toBe('s');
  });
  it('finds corners within the 44 px corner zone', () => {
    expect(zoneAt(5, 5, 200, 100, b)).toBe('nw');
    expect(zoneAt(40, -5, 200, 100, b)).toBe('nw');
    expect(zoneAt(195, 95, 200, 100, b)).toBe('se');
  });
  it('takes the nearer corner on a box smaller than two corner zones', () => {
    // 44 by 28 on screen (a minimum-size card far out): its right edge is a right corner, not the top left one
    expect(zoneAt(42, 14, 44, 28, b)).toBe('ne');
    expect(zoneAt(42, 20, 44, 28, b)).toBe('se');
    expect(zoneAt(2, 20, 44, 28, b)).toBe('sw');
    expect(zoneAt(2, 2, 44, 28, b)).toBe('nw');
  });
  it('is null in the middle and far outside', () => {
    expect(zoneAt(100, 50, 200, 100, b)).toBeNull();
    expect(zoneAt(100, -17, 200, 100, b)).toBeNull();
    expect(zoneAt(-20, -20, 200, 100, b)).toBeNull();
  });
});

describe('hitTest', () => {
  it('hits the body and edges of one card at zoom 1', () => {
    const c = [card('a', 0, 0)];
    expect(hitTest({ x: 100, y: 50 }, c, S, 1)).toEqual({ kind: 'item', id: 'a', zone: 'body' });
    expect(hitTest({ x: 100, y: -8 }, c, S, 1)).toEqual({ kind: 'item', id: 'a', zone: 'n' });
    expect(hitTest({ x: 210, y: 50 }, c, S, 1)).toEqual({ kind: 'item', id: 'a', zone: 'e' });
    expect(hitTest({ x: 198, y: 98 }, c, S, 1)).toEqual({ kind: 'item', id: 'a', zone: 'se', corner: 'se' });
    expect(hitTest({ x: 100, y: -30 }, c, S, 1)).toBeNull();
  });

  it('divides the screen-px bands by the zoom', () => {
    const c = [card('a', 0, 0)];
    // 30 world units above the card: 15 px at zoom 0.5 (inside the 16 px band), 60 px at zoom 2
    expect(hitTest({ x: 100, y: -30 }, c, S, 0.5)).toMatchObject({ zone: 'n' });
    expect(hitTest({ x: 100, y: -30 }, c, S, 2)).toBeNull();
    // 12 world units inside: 24 px at zoom 2 (body), 6 px at zoom 0.5 (edge)
    expect(hitTest({ x: 100, y: 12 }, c, S, 2)).toMatchObject({ zone: 'body' });
    expect(hitTest({ x: 100, y: 12 }, c, S, 0.5)).toMatchObject({ zone: 'n' });
  });

  it('takes the top card by z first, and its inner band over a neighbour below', () => {
    const c = [card('low', 0, 0, 200, 100, { z: 1 }), card('top', 150, 0, 200, 100, { z: 2 })];
    expect(hitTest({ x: 170, y: 50 }, c, S, 1)).toEqual({ kind: 'item', id: 'top', zone: 'body' });
    expect(hitTest({ x: 155, y: 50 }, c, S, 1)).toEqual({ kind: 'item', id: 'top', zone: 'w' });
  });

  it('gives selected cards priority on their handle zones', () => {
    const c = [card('sel', 0, 0, 200, 100, { z: 1, selected: true }), card('top', 150, 0, 200, 100, { z: 2 })];
    // the selected card's east edge lies under the top card: selected wins
    expect(hitTest({ x: 205, y: 50 }, c, S, 1)).toEqual({ kind: 'item', id: 'sel', zone: 'e' });
  });

  it('only offers zones the item resizes on', () => {
    const c = [card('a', 0, 0, 200, 100, { sides: ['e', 'w'] })];
    expect(hitTest({ x: 100, y: -8 }, c, S, 1)).toBeNull();
    expect(hitTest({ x: 100, y: 4 }, c, S, 1)).toMatchObject({ zone: 'body' });
    expect(hitTest({ x: 198, y: 98 }, c, S, 1)).toMatchObject({ zone: 'e' });
    const none = [card('b', 0, 0, 200, 100, { sides: false })];
    expect(hitTest({ x: 100, y: 4 }, none, S, 1)).toMatchObject({ zone: 'body' });
    expect(hitTest({ x: 100, y: -8 }, none, S, 1)).toBeNull();
    expect(allowZone('ne', ['e'])).toBe('e');
    expect(allowZone('n', ['e'])).toBeNull();
  });

  it('reads the point relative to the box (nothing is turned)', () => {
    expect(toLocal({ x: 100, y: -50 }, card('r', 40, 10))).toEqual({ x: 60, y: -60 });
  });

  it('lets the pointer through a zone body but hits its edges and header', () => {
    const z = [card('zone', 0, 0, 600, 400, { zone: true, header: 56 }), card('in', 100, 100, 100, 80, { z: 1 })];
    expect(hitTest({ x: 300, y: 300 }, z, S, 1)).toBeNull();
    expect(hitTest({ x: 300, y: 30 }, z, S, 1)).toMatchObject({ id: 'zone', zone: 'body' });
    expect(hitTest({ x: 595, y: 200 }, z, S, 1)).toMatchObject({ id: 'zone', zone: 'e' });
    expect(hitTest({ x: 150, y: 140 }, z, S, 1)).toMatchObject({ id: 'in', zone: 'body' });
  });

  it('finds the seam between linked cards before the cards', () => {
    const a = item('a', 0, 0, 200, 100, { g: 'g1', ax: 'row' });
    const b = item('b', 208, 0, 200, 100, { g: 'g1', ax: 'row' });
    const c = [card('a', 0, 0, 200, 100, { item: a }), card('b', 208, 0, 200, 100, { item: b, z: 1 })];
    expect(hitTest({ x: 204, y: 50 }, c, S, 1)).toEqual({
      kind: 'seam',
      group: 'g1',
      a: 'a',
      b: 'b',
      axis: 'row',
      rect: { x: 200, y: 0, w: 8, h: 100 },
    });
    // on a card body, the card wins
    expect(hitTest({ x: 100, y: 50 }, c, S, 1)).toMatchObject({ kind: 'item', id: 'a', zone: 'body' });
  });

  it('finds a level seam in a column', () => {
    const a = item('a', 0, 0, 200, 100, { g: 'g2', ax: 'col' });
    const b = item('b', 0, 108, 200, 100, { g: 'g2', ax: 'col' });
    const c = [card('a', 0, 0, 200, 100, { item: a }), card('b', 0, 108, 200, 100, { item: b })];
    expect(hitTest({ x: 100, y: 104 }, c, S, 1)).toMatchObject({ kind: 'seam', axis: 'col', a: 'a', b: 'b' });
  });

  it('has no rotate zone: off the corner bands, nothing is hit', () => {
    const c = [card('r', 0, 0, 200, 100)];
    // where the rotate ring used to be (16..34 px out from the nw corner)
    expect(hitTest({ x: -20, y: -20 }, c, S, 1)).toBeNull();
    expect(hitTest({ x: 220, y: 120 }, c, S, 1)).toBeNull();
    expect(hitTest({ x: -5, y: -5 }, c, S, 1)).toMatchObject({ zone: 'nw' });
  });

  it('reach covers the widest band', () => {
    expect(hitReach(S, 1)).toBe(20);
    expect(hitReach(S, 2)).toBe(10);
  });
});

describe('noEdges (D-96, D-122)', () => {
  it('allowZone drops a listed edge and keeps its corners', () => {
    expect(allowZone('n', 'all', ['n'])).toBeNull();
    expect(allowZone('nw', 'all', ['n'])).toBe('nw');
    expect(allowZone('ne', 'all', ['n'])).toBe('ne');
    expect(allowZone('s', 'all', ['n'])).toBe('s');
    // a corner cut down to a listed edge by `sides` gives nothing either
    expect(allowZone('nw', ['n', 's'], ['n'])).toBeNull();
  });
  it('a section has no top edge zone (the pointer reaches its header, so it moves), but its top corners size it', () => {
    const c = [card('s', 0, 0, 400, 300, { zone: true, header: 40, noEdges: ['n'] })];
    expect(hitTest({ x: 200, y: -5 }, c, S, 1)).toBeNull();
    expect(hitTest({ x: 200, y: 4 }, c, S, 1)).toMatchObject({ id: 's', zone: 'body' });
    expect(hitTest({ x: 5, y: 5 }, c, S, 1)).toMatchObject({ id: 's', zone: 'nw', corner: 'nw' });
    expect(hitTest({ x: 396, y: -4 }, c, S, 1)).toMatchObject({ id: 's', zone: 'ne' });
    expect(hitTest({ x: 200, y: 304 }, c, S, 1)).toMatchObject({ id: 's', zone: 's' });
  });
});

describe('zoom gates (minz, caps.handles.minZoom D-100)', () => {
  it('zoomAtLeast compares scale x 100 with a percent, undefined is no limit', () => {
    expect(zoomAtLeast(0.76, 76)).toBe(true);
    expect(zoomAtLeast(0.75, 76)).toBe(false);
    expect(zoomAtLeast(0.1, undefined)).toBe(true);
  });
  it('a sticky below its minZoom has no sizing zones, only its body; at or above, it has them', () => {
    const c = [card('n', 0, 0, 200, 200, { minZoom: 76 })];
    expect(hitTest({ x: 197, y: 100 }, c, S, 0.7)).toMatchObject({ id: 'n', zone: 'body' });
    expect(hitTest({ x: 205, y: 100 }, c, S, 0.7)).toBeNull();
    expect(hitTest({ x: 197, y: 100 }, c, S, 0.76)).toMatchObject({ id: 'n', zone: 'e' });
  });
  it('below the global minz there are no sizing zones and no seams, only bodies', () => {
    const a = item('a', 0, 0, 200, 100, { g: 'g', ax: 'row' });
    const b = item('b', 208, 0, 200, 100, { g: 'g', ax: 'row' });
    const c = [card('a', 0, 0, 200, 100, { item: a }), card('b', 208, 0, 200, 100, { item: b })];
    const gated = { ...S, minZoom: 35 };
    expect(hitTest({ x: 204, y: 50 }, c, gated, 0.3)).toBeNull();
    expect(hitTest({ x: 198, y: 50 }, c, gated, 0.3)).toMatchObject({ id: 'a', zone: 'body' });
    expect(hitTest({ x: 204, y: 50 }, c, gated, 0.4)).toMatchObject({ kind: 'seam' });
  });
});

describe('hitBandsAt: the bands come from the zoom keyframes (v02), as the overlay draws', () => {
  const cs = cursorSettings();
  it('reads out, inn, corner, cout, cinn at 40%, 100% and 135%', () => {
    expect(hitBandsAt(minZ(), cs)).toMatchObject({
      edgeOut: 24,
      edgeIn: 14,
      cornerZone: 44,
      cornerOut: 8,
      cornerIn: 18,
    });
    expect(hitBandsAt(FULL_Z, cs)).toMatchObject({
      edgeOut: 14,
      edgeIn: 14,
      cornerZone: 44,
      cornerOut: 8,
      cornerIn: 18,
    });
    expect(hitBandsAt(MAX_Z, cs)).toMatchObject({
      edgeOut: 24,
      edgeIn: 14,
      cornerZone: 44,
      cornerOut: 8,
      cornerIn: 18,
    });
    // between keyframes: blended in log zoom
    const mid = hitBandsAt(Math.sqrt(FULL_Z * MAX_Z), cs).edgeOut;
    expect(mid).toBeCloseTo(19);
  });
  it('a host look that sets a keyed value holds it at every zoom; keys it leaves alone follow the keyframes', () => {
    const host = cursorSettings({ ...DEFAULT_LOOK, inn: 30 });
    for (const z of [minZ(), FULL_Z, MAX_Z]) {
      expect(hitBandsAt(z, host).edgeIn, `inn at ${z}`).toBe(30);
      expect(hitBandsAt(z, host).edgeOut, `out at ${z}`).toBe(hitBandsAt(z, cs).edgeOut);
    }
    expect(hitBandsAt(minZ(), host).edgeOut).toBe(24);
    expect(hitBandsAt(FULL_Z, host).edgeOut).toBe(14);
    // the band itself: 20 px inside the edge is the resize band now, the body before
    const c = [card('a', 0, 0, 400, 300)];
    const z = FULL_Z;
    expect(hitTest({ x: 400 - 20 / z, y: 150 }, c, hitBandsAt(z, cs), z)).toMatchObject({ zone: 'body' });
    expect(hitTest({ x: 400 - 20 / z, y: 150 }, c, hitBandsAt(z, host), z)).toMatchObject({ zone: 'e' });
  });
  it('DEFAULT_LOOK reports the keyed values in effect at 100%', () => {
    for (const k of KP) expect(DEFAULT_LOOK[k], k).toBe(blendAt(k, FULL_Z, cs));
  });
  it('carries the global minz gate', () => {
    expect(hitBandsAt(1, cs, 35).minZoom).toBe(35);
  });
  it('at 100% a side is hit 14 px out and a corner 8 px out (screen px), not the old flat 16', () => {
    const z = FULL_Z;
    const b = hitBandsAt(z, cs);
    const c = [card('a', 0, 0, 400, 300)];
    const px = (v: number) => v / z;
    expect(hitTest({ x: 400 + px(13), y: 150 }, c, b, z)).toMatchObject({ zone: 'e' });
    expect(hitTest({ x: 400 + px(15), y: 150 }, c, b, z)).toBeNull();
    expect(hitTest({ x: 400 + px(7), y: 300 + px(7) }, c, b, z)).toMatchObject({ zone: 'se' });
    expect(hitTest({ x: 400 + px(10), y: 300 + px(10) }, c, b, z)).toBeNull();
    // inside, the corner band reaches 18 px in
    expect(hitTest({ x: 400 - px(17), y: 300 - px(17) }, c, b, z)).toMatchObject({ zone: 'se' });
  });
});

describe('dockHitTest (D-97, D-98)', () => {
  const B: HitSettings = { edgeOut: 14, edgeIn: 14, cornerZone: 44, cornerOut: 8, cornerIn: 18 };
  const left = (id: string, row: number, y: number, h: number): DockHitWindow => ({
    id,
    side: 'left',
    col: 0,
    row,
    box: { x: 8, y, w: 360, h },
  });
  const right: DockHitWindow = { id: 'r', side: 'right', col: 0, row: 0, box: { x: 1000, y: 8, w: 360, h: 600 } };
  it('the only handle is the side towards the board: e on the left, w on the right', () => {
    expect(dockSideZone('left')).toBe('e');
    expect(dockSideZone('right')).toBe('w');
    const wins = [left('a', 0, 8, 600), right];
    expect(dockHitTest({ x: 372, y: 300 }, wins, B)).toEqual({ id: 'a', zone: 'e' });
    expect(dockHitTest({ x: 996, y: 300 }, wins, B)).toEqual({ id: 'r', zone: 'w' });
  });
  it('its corners on that side give the side zone; the other edges and corners give nothing but the body', () => {
    const wins = [left('a', 0, 8, 600)];
    expect(dockHitTest({ x: 370, y: 10 }, wins, B)).toEqual({ id: 'a', zone: 'e' });
    expect(dockHitTest({ x: 370, y: 606 }, wins, B)).toEqual({ id: 'a', zone: 'e' });
    // bottom edge: no handle (the column fills the height)
    expect(dockHitTest({ x: 180, y: 606 }, wins, B)).toEqual({ id: 'a', zone: 'body' });
    expect(dockHitTest({ x: 180, y: 612 }, wins, B)).toBeNull();
    // the far corners and the outer side: nothing
    expect(dockHitTest({ x: 10, y: 606 }, wins, B)).toEqual({ id: 'a', zone: 'body' });
    expect(dockHitTest({ x: 4, y: 300 }, wins, B)).toBeNull();
  });
  it('between two stacked windows: one seam (the upper window, s); the gap beside it is the side handle', () => {
    const a = left('a', 0, 8, 300);
    const b = left('b', 1, 316, 300);
    const wins = [a, b];
    expect(dockBelow(wins, a)).toBe(b);
    expect(dockBelow(wins, b)).toBeNull();
    expect(dockHitTest({ x: 180, y: 312 }, wins, B)).toEqual({ id: 'a', zone: 's' });
    expect(dockHitTest({ x: 180, y: 305 }, wins, B)).toEqual({ id: 'a', zone: 's' });
    expect(dockHitTest({ x: 367, y: 312 }, wins, B)).toEqual({ id: 'a', zone: 'e' });
  });
});
