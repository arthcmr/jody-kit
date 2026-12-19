import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import {
  allowZone,
  hitReach,
  hitTest,
  rotZoneAt,
  toLocal,
  zoneAt,
  type HitCandidate,
  type HitSettings,
} from './hitTest';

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

  it('tests rotated cards in their own frame', () => {
    // a 200 x 100 card turned 90 degrees about its middle (100, 50) covers x 50..150, y -50..150
    const c = [card('r', 0, 0, 200, 100, { rot: 90 })];
    expect(hitTest({ x: 100, y: -40 }, c, S, 1)).toMatchObject({ zone: 'w' });
    expect(hitTest({ x: 100, y: 140 }, c, S, 1)).toMatchObject({ zone: 'e' });
    expect(hitTest({ x: 10, y: 50 }, c, S, 1)).toBeNull();
    expect(hitTest({ x: 100, y: 50 }, c, S, 1)).toMatchObject({ zone: 'body' });
    const l = toLocal({ x: 100, y: -50 }, c[0]!);
    expect(l.x).toBeCloseTo(0);
    expect(l.y).toBeCloseTo(50);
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

  it('checks rotate rings last, outside the corners', () => {
    const c = [card('r', 0, 0, 200, 100, { rotate: true })];
    // 16..34 px from the nw corner, pointing away from the card (225 degrees)
    expect(hitTest({ x: -20, y: -20 }, c, S, 1)).toEqual({ kind: 'item', id: 'r', zone: 'rotate', corner: 'nw' });
    expect(hitTest({ x: 220, y: 120 }, c, S, 1)).toMatchObject({ zone: 'rotate', corner: 'se' });
    // the corner band itself wins over the ring
    expect(hitTest({ x: -5, y: -5 }, c, S, 1)).toMatchObject({ zone: 'nw' });
    expect(rotZoneAt(100, 50, 200, 100, { Rs: 16, Rr: 18, spread: 90 })).toBeNull();
    const noRot = [card('n', 0, 0)];
    expect(hitTest({ x: -20, y: -20 }, noRot, S, 1)).toBeNull();
  });

  it('reach covers the widest band', () => {
    expect(hitReach(S, 1)).toBe(38);
    expect(hitReach(S, 2)).toBe(19);
  });
});
