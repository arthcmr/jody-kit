import { describe, expect, it } from 'vitest';
import {
  MATRIX,
  QUADRANT_KEYS,
  ZONE,
  freeSlot,
  guessQ,
  inboxRect,
  jodyRect,
  matrixBoxOf,
  matrixDropLabel,
  matrixDropTarget,
  moveToZoneOps,
  planArea,
  quadrantOf,
  quadrantRect,
  slotGrid,
  slotPos,
  zoneOf,
  zoneRect,
} from './matrix';
import { World, mk } from './testWorld';

const M = { x: 0, y: 0, w: 840, h: 690 };

// Port of focus/planOps.test.js (the quadrant guess).
describe('planOps.test.js port', () => {
  it('Jody guesses a quadrant for new plan cards', () => {
    expect(guessQ('Renew the Notion licenses')).toBe('delegate');
    expect(guessQ('Reply to the team today')).toBe('now');
    expect(guessQ('Read the AI newsletter')).toBe('eliminate');
    expect(guessQ('Write the hiring plan')).toBe('later');
  });
});

// Port of lib/geom.test.js (sized zones, D-37).
describe('geom.test.js port', () => {
  it('sized plan zones move the zones and the plan area', () => {
    const m = { ...M, inboxW: 600, jodyW: 300 };
    expect(inboxRect(m).x).toBe(-ZONE.gap - 600);
    expect(inboxRect(m).w).toBe(600);
    expect(jodyRect(m).w).toBe(300);
    const a = planArea(m);
    expect(a.x).toBe(-ZONE.gap - 600);
    expect(a.w).toBe(840 + 2 * ZONE.gap + 900);
    expect(inboxRect(M).w).toBe(ZONE.w);
    expect(planArea(M, false)).toEqual(M);
  });
});

describe('quadrants', () => {
  it('splits the matrix right of the axis and above it', () => {
    expect(quadrantRect(M, 'later')).toEqual({ x: 38, y: 0, w: 401, h: 327 });
    expect(quadrantRect(M, 'delegate')).toEqual({ x: 439, y: 327, w: 401, h: 327 });
    expect(QUADRANT_KEYS).toEqual(['later', 'now', 'eliminate', 'delegate']);
  });
  it('finds the zone of a card by its middle', () => {
    expect(quadrantOf(M, { x: 500, y: 10, w: 10, h: 10 })).toBe('now');
    expect(zoneOf(M, { x: -100, y: 10, w: 10, h: 10 })).toBe('inbox');
    expect(zoneOf(M, { x: 900, y: 10, w: 10, h: 10 })).toBe('jody');
    expect(zoneOf(M, { x: 900, y: 10, w: 10, h: 10 }, false)).toBeNull();
    expect(zoneOf(M, { x: 5000, y: 10, w: 10, h: 10 })).toBeNull();
    expect(zoneRect(M, 'now')).toEqual(quadrantRect(M, 'now'));
  });
  it('slots fill in reading order and fall back to the last', () => {
    expect(slotPos(M, 'later', 1, 0)).toEqual({ x: 38 + MATRIX.pad + 172, y: MATRIX.head });
    const g = slotGrid(quadrantRect(M, 'later'));
    expect(g).toEqual({ cols: 2, rows: 2 });
    const first = freeSlot(M, 'later', []);
    expect(first).toEqual({ x: 56, y: 46 });
    expect(freeSlot(M, 'later', [{ ...first, w: 160, h: 112 }])).toEqual({ x: 56 + 172, y: 46 });
    const full = [0, 1].flatMap((r) => [0, 1].map((c) => ({ ...slotPos(M, 'later', c, r), w: 160, h: 112 })));
    expect(freeSlot(M, 'later', full)).toEqual({ x: 56 + 172 + 10, y: 46 + 124 + 10 });
    expect(freeSlot(M, 'inbox', [])).toEqual({ x: -ZONE.gap - ZONE.w + MATRIX.pad, y: MATRIX.head });
  });
  it('labels and moves', () => {
    expect(matrixDropLabel('now')).toBe('Drop to move to Do now');
    expect(matrixDropLabel('inbox')).toBe('Drop to move to To sort');
    expect(matrixDropLabel('jody')).toBe('Drop and Jody takes it');
    expect(moveToZoneOps(M, mk('a', 'sticky', 1, 1, 160, 112, { rot: 3 }), 'now', [])).toEqual([
      { op: 'patch', id: 'a', set: { x: 439 + 18, y: 46, rot: 0 }, data: { q: 'now' } },
    ]);
  });
});

describe('matrixDropTarget', () => {
  it('previews the zone under the pointer and snaps on drop', () => {
    const w = new World([
      mk('M', 'matrix', 0, 0, 840, 690, { data: { inboxW: 500 } }),
      mk('a', 'sticky', 500, 10, 160, 112),
      mk('b', 'sticky', 500, 10, 160, 112),
      mk('n', 'note', 0, 0, 1, 1),
    ]);
    const t = matrixDropTarget();
    expect(matrixBoxOf(w.get('M')).inboxW).toBe(500);
    expect(t.accepts([w.get('a')], w.ctx('M'))).toBe(true);
    expect(t.accepts([w.get('n')], w.ctx('M'))).toBe(false);
    expect(t.over!([w.get('a')], { x: 600, y: 50 }, w.ctx('M'))).toMatchObject({
      slot: 'now',
      label: 'Drop to move to Do now',
    });
    expect(t.over!([w.get('a')], { x: 5000, y: 50 }, w.ctx('M'))).toBeNull();
    w.apply(t.drop([w.get('a'), w.get('b'), { ...w.get('n'), x: 5000 }], { x: 600, y: 50 }, w.ctx('M')));
    expect(w.get('a')).toMatchObject({ x: 457, y: 46, data: { q: 'now' } });
    expect(w.get('b')).toMatchObject({ x: 457 + 172, y: 46 });
  });
});
