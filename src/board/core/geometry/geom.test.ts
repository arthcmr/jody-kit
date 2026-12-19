import { describe, expect, it } from 'vitest';
import {
  MATRIX,
  QUADRANT_KEYS,
  SLOT_W,
  STICKY,
  STICKY_W,
  ZONE,
  center,
  contentBounds,
  freeArea,
  freeSlot,
  getMatrix,
  inboxRect,
  inside,
  jodyRect,
  overlaps,
  planArea,
  quadrantOf,
  quadrantRect,
  slotGrid,
  slotPos,
  tidyPositions,
  zoneOf,
  zoneRect,
  type GeomItems,
} from './geom';

const matrix = { id: 'm', type: 'matrix', x: 0, y: 0, w: 1100, h: 760 };

describe('geom (ported from lib/geom.test.js)', () => {
  it('sized plan zones (D-37) move the zones and the plan area', () => {
    const m = { id: 'm', type: 'matrix', x: 0, y: 0, w: 840, h: 690, inboxW: 600, jodyW: 300 };
    expect(inboxRect(m).x).toBe(-ZONE.gap - 600);
    expect(inboxRect(m).w).toBe(600);
    expect(jodyRect(m).w).toBe(300);
    const a = planArea(m);
    expect(a.x).toBe(-ZONE.gap - 600);
    expect(a.w).toBe(840 + 2 * ZONE.gap + 900);
    expect(inboxRect({ id: 'm', type: 'matrix', x: 0, y: 0, w: 840, h: 690 }).w).toBe(ZONE.w);
  });

  it('reads zone widths from kit item data too', () => {
    const m = { id: 'm', type: 'matrix', x: 0, y: 0, w: 840, h: 690, data: { inboxW: 500 } };
    expect(inboxRect(m).w).toBe(500);
    expect(planArea(m, false)).toEqual({ x: 0, y: 0, w: 840, h: 690 });
  });
});

describe('geom helpers', () => {
  it('center, inside and overlaps', () => {
    expect(center({ x: 10, y: 20, w: 100, h: 40 })).toEqual({ x: 60, y: 40 });
    expect(center({ x: 10, y: 20 })).toEqual({ x: 10, y: 20 });
    expect(inside({ x: 5, y: 5 }, { x: 0, y: 0, w: 10, h: 10 })).toBe(true);
    expect(inside({ x: 11, y: 5 }, { x: 0, y: 0, w: 10, h: 10 })).toBe(false);
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 })).toBe(false);
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }, 1)).toBe(true);
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5 })).toBe(true);
  });

  it('quadrants tile the matrix minus its axes', () => {
    const later = quadrantRect(matrix, 'later');
    const del = quadrantRect(matrix, 'delegate');
    expect(later.x).toBe(MATRIX.axisL);
    expect(del.x + del.w).toBe(matrix.w);
    expect(del.y + del.h).toBe(matrix.h - MATRIX.axisB);
    expect(slotPos(matrix, 'now', 1, 0).x).toBe(quadrantRect(matrix, 'now').x + MATRIX.pad + SLOT_W);
    expect(slotGrid(matrix, 'now').cols).toBeGreaterThanOrEqual(1);
    expect(zoneRect(matrix, 'now')).toEqual(quadrantRect(matrix, 'now'));
    expect(zoneRect(matrix, 'inbox')).toEqual(inboxRect(matrix));
    expect(zoneRect(matrix, 'jody')).toEqual(jodyRect(matrix));
  });

  it('finds the matrix, the quadrant and the zone of a card', () => {
    const items: GeomItems = { m: matrix };
    expect(getMatrix(items)).toBe(matrix);
    const r = quadrantRect(matrix, 'now');
    const card = { id: 'a', type: 'sticky', x: r.x + 10, y: r.y + 10, w: 20, h: 20 };
    expect(quadrantOf(items, card)).toBe('now');
    expect(zoneOf(items, card)).toBe('now');
    const ib = inboxRect(matrix);
    const inbox = { id: 'b', type: 'sticky', x: ib.x + 10, y: ib.y + 10, w: 20, h: 20 };
    expect(quadrantOf(items, inbox)).toBeNull();
    expect(zoneOf(items, inbox)).toBe('inbox');
    expect(zoneOf(items, inbox, false)).toBeNull();
    const jr = jodyRect(matrix);
    expect(zoneOf(items, { id: 'c', type: 'sticky', x: jr.x + 5, y: jr.y + 5, w: 2, h: 2 })).toBe('jody');
    expect(zoneOf(items, { id: 'd', type: 'sticky', x: 5000, y: 5000, w: 2, h: 2 })).toBeNull();
    expect(quadrantOf({}, card)).toBeNull();
    expect(zoneOf({}, card)).toBeNull();
  });

  it('freeSlot skips taken slots and falls back without a matrix', () => {
    expect(freeSlot({}, 'now')).toEqual({ x: 200, y: 200 });
    const first = slotPos(matrix, 'now', 0, 0);
    const items: GeomItems = {
      m: matrix,
      a: { id: 'a', type: 'sticky', x: first.x, y: first.y, w: STICKY_W, h: STICKY },
    };
    expect(freeSlot(items, 'now')).toEqual(slotPos(matrix, 'now', 1, 0));
    expect(freeSlot(items, 'now', 'a')).toEqual(first);
    const z = freeSlot({ m: matrix }, 'inbox');
    expect(z.x).toBe(inboxRect(matrix).x + MATRIX.pad);
  });

  it('freeSlot falls back to the last slot when a quadrant or zone is full', () => {
    const small = { id: 'm', type: 'matrix', x: 0, y: 0, w: 400, h: 300 };
    const r = quadrantRect(small, 'later');
    const blocker = { id: 'b', type: 'area', x: r.x - 1000, y: r.y - 1000, w: 4000, h: 4000 };
    const items: GeomItems = { m: small, b: blocker };
    const p = slotPos(small, 'later', 0, 0);
    expect(freeSlot(items, 'later')).toEqual({ x: p.x + 10, y: p.y + 10 });
    const ib = inboxRect(small);
    expect(freeSlot(items, 'inbox').x).toBe(ib.x + MATRIX.pad + 10);
  });

  it('tidyPositions keeps reading order within a quadrant', () => {
    const r = quadrantRect(matrix, 'later');
    const items: GeomItems = {
      m: matrix,
      b: { id: 'b', type: 'sticky', x: r.x + 300, y: r.y + 60, w: 10, h: 10 },
      a: { id: 'a', type: 'sticky', x: r.x + 20, y: r.y + 70, w: 10, h: 10 },
      c: { id: 'c', type: 'sticky', x: r.x + 20, y: r.y + 250, w: 10, h: 10 },
    };
    const t = tidyPositions(items);
    const { cols } = slotGrid(matrix, 'later');
    expect(t.a).toEqual({ ...slotPos(matrix, 'later', 0, 0), rot: 0 });
    expect(t.b).toEqual({ ...slotPos(matrix, 'later', 1 % cols, Math.floor(1 / cols)), rot: 0 });
    expect(Object.keys(t).sort()).toEqual(['a', 'b', 'c']);
    expect(tidyPositions({})).toEqual({});
    expect(QUADRANT_KEYS).toHaveLength(4);
  });

  it('freeArea avoids existing items, contentBounds wraps them', () => {
    const items: GeomItems = { a: { id: 'a', type: 'doc', x: 900, y: 120, w: 300, h: 300 } };
    const p = freeArea(items, 100, 100);
    expect(overlaps({ ...p, w: 100, h: 100 }, items.a!, 22)).toBe(false);
    const blocked: GeomItems = { a: { id: 'a', type: 'area', x: -10000, y: -10000, w: 40000, h: 40000 } };
    expect(freeArea(blocked, 10, 10, { x: 0, y: 0 })).toEqual({ x: 0, y: 900 });
    expect(contentBounds({})).toEqual({ x: 0, y: 0, w: 1200, h: 800 });
    expect(
      contentBounds({
        a: { id: 'a', type: 'doc', x: 0, y: 0, w: 10, h: 10 },
        b: { id: 'b', type: 'doc', x: 50, y: 20, w: 10, h: 10 },
        k: { id: 'k', type: 'sticker', x: 999, y: 999 },
      }),
    ).toEqual({ x: 0, y: 0, w: 60, h: 30 });
  });
});
