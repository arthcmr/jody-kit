import { describe, expect, it } from 'vitest';
import { boxUnion, makeSnapper, snapBoxToGrid, snapTargets, snapToGrid } from './snap';
import { pathOf } from './path';
import { resizeBox } from './resize';

describe('makeSnapper', () => {
  const other = { x: 0, y: 0, w: 100, h: 100 };

  it('returns null with nothing to line up with', () => {
    expect(makeSnapper([], { x: 0, y: 0, w: 10, h: 10 })).toBeNull();
    expect(makeSnapper([other], [])).toBeNull();
  });

  it('snaps an edge within tolerance and draws an edge line with crosses', () => {
    const s = makeSnapper([other], { x: 200, y: 0, w: 50, h: 50 })!;
    expect(s.moving).toEqual({ x: 200, y: 0, w: 50, h: 50 });
    // left edge at 104: 4 px from the other's right edge 100
    const r = s.snap({ x: 104, y: 300, w: 50, h: 50 });
    expect(r.dx).toBe(-4);
    expect(r.dy).toBe(0);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatchObject({ axis: 'x', at: 100, kind: 'edge' });
    expect(r.lines[0]!.marks).toEqual([100]);
    expect(r.lines[0]!.from).toBe(-8);
    expect(r.lines[0]!.to).toBe(358);
  });

  it('respects zoom, free and silent', () => {
    const s = makeSnapper([other], { x: 0, y: 0, w: 50, h: 50 }, { zoom: 2 })!;
    expect(s.snap({ x: 104, y: 300, w: 50, h: 50 }).dx).toBe(0); // tolerance 3 world units
    expect(s.snap({ x: 102, y: 300, w: 50, h: 50 }).dx).toBe(-2);
    expect(s.snap({ x: 102, y: 300, w: 50, h: 50 }, true)).toEqual({ dx: 0, dy: 0, lines: [] });
    expect(s.snap({ x: 102, y: 300, w: 50, h: 50 }, false, true).lines).toEqual([]);
  });

  it('middles lining up across a gap draw gap segments', () => {
    const a = { x: 0, y: 0, w: 100, h: 100 }; // middle y 50
    const s = makeSnapper([a], { x: 0, y: 0, w: 40, h: 40 })!;
    const r = s.snap({ x: 300, y: 32, w: 40, h: 40 }); // middle y 52
    expect(r.dy).toBe(-2);
    const mid = r.lines.find((l) => l.axis === 'y')!;
    expect(mid.kind).toBe('mid');
    expect([mid.from, mid.to]).toEqual([100, 300]);
  });

  it('snaps a resizing edge', () => {
    const s = makeSnapper([other], { x: 200, y: 200, w: 50, h: 50 })!;
    const right = s.size({ x: 40, y: 200, w: 55, h: 50 }, { x: 'right' });
    expect(right.dw).toBe(5);
    expect(right.lines[0]).toMatchObject({ axis: 'x', at: 100 });
    const left = s.size({ x: 103, y: 200, w: 50, h: 50 }, { x: 'left', y: 'top' });
    expect(left.dx).toBe(-3);
    expect(left.dw).toBe(3);
    const top = s.size({ x: 300, y: 104, w: 50, h: 50 }, { y: 'top' });
    expect(top).toMatchObject({ dy: -4, dh: 4 });
    const bottom = s.size({ x: 300, y: 40, w: 50, h: 57 }, { y: 'bottom' });
    expect(bottom.dh).toBe(3);
    expect(s.size({ x: 40, y: 200, w: 55, h: 50 }, { x: 'right' }, true)).toEqual({
      dw: 0,
      dh: 0,
      dx: 0,
      dy: 0,
      lines: [],
    });
  });

  it('snapTargets filters to the view and caps', () => {
    const list = [
      { x: 0, y: 0, w: 10, h: 10 },
      { x: 5000, y: 0, w: 10, h: 10 },
      { x: 0, y: 0, w: 0, h: 10 },
    ];
    expect(snapTargets(list, { x: 0, y: 0, w: 100, h: 100 })).toHaveLength(1);
    expect(snapTargets(list, null)).toHaveLength(2);
    expect(snapTargets(list, null, 1)).toHaveLength(1);
    expect(boxUnion([list[0]!, list[1]!])).toEqual({ x: 0, y: 0, w: 5010, h: 10 });
  });

  it('grid snap', () => {
    expect(snapToGrid(13)).toBe(16);
    expect(snapToGrid(11)).toBe(8);
    expect(snapBoxToGrid({ x: 3, y: 13, w: 7, h: 9 })).toEqual({ x: 0, y: 16, w: 7, h: 9 });
  });
});

describe('pathOf', () => {
  it('builds smoothed quadratic segments', () => {
    expect(pathOf([])).toBe('');
    expect(pathOf(null)).toBe('');
    expect(pathOf([[0, 0]])).toBe('M0 0 L0 0');
    expect(
      pathOf([
        [0, 0],
        [10, 10],
        [20, 0],
      ]),
    ).toBe('M0 0 Q10 10 15 5 L20 0');
  });
});

describe('resizeBox (ported from board/pack.test.js)', () => {
  it('a section stops shrinking at what is inside it', () => {
    const b = { x: 0, y: 0, w: 1000, h: 600 };
    const contain = { x0: 100, y0: 80, x1: 700, y1: 500 };
    expect(resizeBox(b, 'e', -800, 0, { min: { w: 160, h: 120 }, contain }).w).toBe(700);
    expect(resizeBox(b, 'w', 900, 0, { min: { w: 160, h: 120 }, contain }).x).toBe(100);
    expect(resizeBox(b, 's', 0, -500, { min: { w: 160, h: 120 }, contain }).h).toBe(500);
    expect(resizeBox(b, 'n', 0, 500, { min: { w: 160, h: 120 }, contain }).y).toBe(80);
    expect(resizeBox(b, 'e', 200, 0, { min: { w: 160, h: 120 }, contain }).w).toBe(1200);
  });

  it('minimums, maximum and aspect', () => {
    const b = { x: 0, y: 0, w: 200, h: 100 };
    expect(resizeBox(b, 'se', -500, -500)).toEqual({ x: 0, y: 0, w: 120, h: 80 });
    expect(resizeBox(b, 'e', 50000, 0, { max: 1000 }).w).toBe(1000);
    const s = resizeBox(b, 's', 0, 100, { aspect: true });
    expect(s).toEqual({ x: -100, y: 0, w: 400, h: 200 });
    const e = resizeBox(b, 'e', 200, 0, { aspect: true });
    expect(e).toEqual({ x: 0, y: -50, w: 400, h: 200 });
    const se = resizeBox(b, 'se', 200, 10, { aspect: true });
    expect(se.w / se.h).toBe(2);
    const se2 = resizeBox(b, 'se', 10, 200, { aspect: true });
    expect(se2).toEqual({ x: 0, y: 0, w: 600, h: 300 });
    const tiny = resizeBox(b, 'nw', 190, 95, { aspect: true, min: { w: 100, h: 50 } });
    expect(tiny).toEqual({ x: 100, y: 50, w: 100, h: 50 });
  });
});
