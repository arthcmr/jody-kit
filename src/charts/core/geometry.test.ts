import { describe, expect, it } from 'vitest';
import {
  areaPath,
  arcPath,
  bandPath,
  bandScale,
  barPath,
  clean,
  estimateTextWidth,
  evalFormula,
  formatPeriod,
  formatShare,
  grainFromStep,
  layoutArcs,
  linePath,
  linearScale,
  niceTicks,
  pointScale,
  stackExtent,
  stackSeries,
  thinLabels,
  ticksFromZero,
  timeScale,
} from './index';

describe('ticks', () => {
  it('ticksFromZero matches the app', () => {
    expect(ticksFromZero(0)).toEqual([0, 1]);
    expect(ticksFromZero(-4)).toEqual([0, 1]);
    expect(ticksFromZero(100)).toEqual([0, 25, 50, 75, 100]);
    expect(ticksFromZero(27900)).toEqual([0, 10000, 20000, 30000]);
    expect(ticksFromZero(9)).toEqual([0, 2.5, 5, 7.5, 10]);
    expect(ticksFromZero(0.9)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(ticksFromZero(412)).toEqual([0, 200, 400, 600]);
  });

  it('niceTicks equals ticksFromZero for positive data and covers negatives', () => {
    for (const max of [3, 9, 100, 412, 27900]) expect(niceTicks(0, max)).toEqual(ticksFromZero(max));
    expect(niceTicks(-37, 120)).toEqual([-50, 0, 50, 100, 150]);
    const t = niceTicks(-37, 120);
    expect(t[0]!).toBeLessThanOrEqual(-37);
    expect(t.at(-1)!).toBeGreaterThanOrEqual(120);
    expect(niceTicks(0, 0)).toEqual([0, 1]);
    expect(niceTicks(-5, -1)[0]).toBeLessThanOrEqual(-5);
  });

  it('thins labels so they fit', () => {
    expect(thinLabels(5, 100, 40)).toEqual([0, 1, 2, 3, 4]);
    expect(thinLabels(10, 20, 40)).toEqual([0, 3, 6, 9]);
    expect(thinLabels(0, 20, 40)).toEqual([]);
    expect(estimateTextWidth('Jan 26')).toBeGreaterThan(30);
  });
});

describe('scales', () => {
  it('linear maps and inverts; a flat domain does not divide by zero', () => {
    const s = linearScale([0, 100], [200, 0]);
    expect(s(0)).toBe(200);
    expect(s(50)).toBe(100);
    expect(s.invert(100)).toBe(50);
    expect(Number.isFinite(linearScale([5, 5], [0, 10])(5))).toBe(true);
  });

  it('point scale is the app X(i): L + i/(n-1)*(W-L-8); one point is centred', () => {
    const W = 568;
    const L = 50;
    const x = pointScale(5, [L, W - 8]);
    expect(x(0)).toBe(L);
    expect(x(4)).toBe(W - 8);
    expect(x(2)).toBe(L + 0.5 * (W - L - 8));
    expect(pointScale(1, [L, W - 8])(0)).toBe(L + (W - 8 - L) / 2);
    expect(x.nearest(x(3) + 4)).toBe(3);
  });

  it('band scale insets by the padding', () => {
    const b = bandScale(4, [0, 400], 0.5);
    expect(b.step).toBe(100);
    expect(b.bandwidth).toBe(50);
    expect(b(0)).toBe(25);
    expect(b(3)).toBe(325);
    expect(b.indexAt(-10)).toBe(0);
    expect(b.indexAt(250)).toBe(2);
    expect(b.indexAt(999)).toBe(3);
    expect(bandScale(0, [0, 100]).indexAt(5)).toBe(0);
  });

  it('time scale spaces by time', () => {
    const t = timeScale([0, 10, 100], [0, 100]);
    expect(t(10)).toBe(10);
    expect(t.nearest(12)).toBe(1);
    expect(timeScale([5], [0, 10])(5)).toBe(5);
  });
});

describe('paths', () => {
  it('linePath writes M/L with one decimal and breaks at gaps', () => {
    expect(
      linePath([
        [0, 0],
        [10.04, 5.55],
        [20, 1],
      ]),
    ).toBe('M0.0,0.0 L10.0,5.5 L20.0,1.0'.replace('5.5', (5.55).toFixed(1)));
    expect(linePath([[0, 0], null, [10, 10], [20, 20]])).toBe('M0.0,0.0 M10.0,10.0 L20.0,20.0');
    expect(linePath([])).toBe('');
  });

  it('areaPath closes to the baseline like VizCard', () => {
    expect(
      areaPath(
        [
          [0, 10],
          [10, 5],
        ],
        20,
      ),
    ).toBe('M0.0,10.0 L10.0,5.0 L10.0,20.0 L0.0,20.0 Z');
    expect(areaPath([[0, 10], null, [10, 5]], 20).match(/Z/g)).toHaveLength(2);
  });

  it('bandPath goes along the top and back along the bottom', () => {
    expect(
      bandPath(
        [
          [0, 0],
          [10, 0],
        ],
        [
          [0, 5],
          [10, 5],
        ],
      ),
    ).toBe('M0.0,0.0 L10.0,0.0 L10.0,5.0 L0.0,5.0 Z');
    expect(bandPath([], [])).toBe('');
  });

  it('barPath rounds only the outer end and clamps the radius', () => {
    expect(barPath(0, 0, 10, 20, 4, 'top')).toContain('Q');
    expect(barPath(0, 0, 10, 20, 4, 'none')).not.toContain('Q');
    expect(barPath(0, 0, 4, 2, 4, 'right')).toContain('Q4.00,0.00');
    expect(barPath(0, 0, -1, -1, 4, 'top')).toBeTypeOf('string');
  });
});

describe('stack', () => {
  it('stacks positives up and negatives down; missing counts as zero', () => {
    const s = stackSeries([
      [1, 2, null],
      [3, -2, 4],
      [2, 1, 1],
    ]);
    expect(s[0]![0]).toEqual({ y0: 0, y1: 1, value: 1 });
    expect(s[1]![0]).toEqual({ y0: 1, y1: 4, value: 3 });
    expect(s[2]![0]).toEqual({ y0: 4, y1: 6, value: 2 });
    expect(s[1]![1]).toEqual({ y0: 0, y1: -2, value: -2 });
    expect(s[2]![1]).toEqual({ y0: 2, y1: 3, value: 1 });
    expect(s[0]![2]).toEqual({ y0: 0, y1: 0, value: 0 });
    expect(stackExtent(s)).toEqual([-2, 6]);
    expect(stackSeries([])).toEqual([]);
  });
});

describe('arcs', () => {
  it('lays out shares around the circle', () => {
    const a = layoutArcs([1, 1, 2]);
    expect(a.map((x) => x.share)).toEqual([0.25, 0.25, 0.5]);
    expect(a[0]!.a0).toBe(0);
    expect(a[2]!.a1).toBeCloseTo(Math.PI * 2, 8);
    expect(layoutArcs([0, -3, NaN]).every((x) => x.share === 0)).toBe(true);
  });

  it('leaves a gap only when there is more than one slice', () => {
    const two = layoutArcs([1, 1], 0.1);
    expect(two[0]!.a1 - two[0]!.a0).toBeCloseTo(Math.PI - 0.1, 8);
    const one = layoutArcs([5], 0.1);
    expect(one[0]!.a1 - one[0]!.a0).toBeCloseTo(Math.PI * 2, 8);
  });

  it('writes arc paths; a full circle is two halves; an empty arc is empty', () => {
    const d = arcPath(50, 50, 30, 40, 0, Math.PI / 2);
    expect(d).toMatch(
      /^M50\.00,10\.00 A40\.00,40\.00 0 0 1 90\.00,50\.00 L80\.00,50\.00 A30\.00,30\.00 0 0 0 50\.00,20\.00 Z$/,
    );
    expect(arcPath(50, 50, 30, 40, 0, Math.PI * 1.5)).toContain(' 0 1 1 ');
    expect(arcPath(50, 50, 30, 40, 0, Math.PI * 2).match(/Z/g)).toHaveLength(2);
    expect(arcPath(50, 50, 30, 40, 1, 1)).toBe('');
  });
});

describe('format helpers', () => {
  it('labels periods in UTC and by locale', () => {
    const t = Date.UTC(2026, 0, 5);
    expect(formatPeriod(t, 'day')).toBe('Jan 5');
    expect(formatPeriod(t, 'month')).toBe('Jan 26');
    expect(formatPeriod(t, 'quarter')).toBe('Q1 2026');
    expect(formatPeriod(t, 'year')).toBe('2026');
    expect(formatPeriod(t, 'day', 'de-DE')).toContain('5');
    expect(formatPeriod(t, 'day', 'de-DE')).not.toBe('Jan 5');
  });

  it('chooses a grain from a step and shares a total', () => {
    expect(grainFromStep(86400000)).toBe('day');
    expect(grainFromStep(7 * 86400000)).toBe('week');
    expect(grainFromStep(30 * 86400000)).toBe('month');
    expect(grainFromStep(91 * 86400000)).toBe('quarter');
    expect(grainFromStep(365 * 86400000)).toBe('year');
    expect(formatShare(1, 4)).toBe('25%');
    expect(formatShare(1, 0)).toBe('–');
    expect(clean(0.1 + 0.2)).toBe(0.3);
  });
});

describe('evalFormula', () => {
  const get = (c: number, r: number) =>
    [
      [2, 3],
      [4, '=A1+B1'],
    ][r]?.[c];
  it('reads arithmetic, references, precedence and unary minus', () => {
    expect(evalFormula('=1+2*3', get)).toBe(7);
    expect(evalFormula('=(1+2)*3', get)).toBe(9);
    expect(evalFormula('=A1*B1', get)).toBe(6);
    expect(evalFormula('=A2+B2', get)).toBe(4 + 5);
    expect(evalFormula('=-A1', get)).toBe(-2);
    expect(evalFormula('=2^3', get)).toBe(8);
    expect(evalFormula('=1/0', get)).toBeNull();
    expect(evalFormula('=SUM(A1)', get)).toBeNull();
    expect(evalFormula('=1+', get)).toBeNull();
    expect(evalFormula('=C9', get)).toBeNull();
  });
  it('stops on a cycle', () => {
    const loop = (): unknown => '=A1+1';
    expect(evalFormula('=A1', loop)).toBeNull();
  });
});

import { fitLabelIndices } from './index';

describe('fitLabelIndices', () => {
  const fit = (_n: number, step: number, w: number) => ({ at: (i: number) => 50 + i * step, width: () => w });
  it('keeps every label of up to 6 when they fit', () => {
    expect(fitLabelIndices(5, fit(5, 100, 40))).toEqual([0, 1, 2, 3, 4]);
  });
  it('falls back to first, middle, last, then first and last', () => {
    expect(fitLabelIndices(6, fit(6, 40, 36))).toEqual([0, 2, 5]);
    expect(fitLabelIndices(12, fit(12, 40, 36))).toEqual([0, 5, 11]);
    expect(fitLabelIndices(12, fit(12, 8, 36))).toEqual([0, 11]);
    expect(fitLabelIndices(3, fit(3, 5, 36))).toEqual([0]);
  });
  it('handles empty and single', () => {
    expect(fitLabelIndices(0, fit(0, 1, 1))).toEqual([]);
    expect(fitLabelIndices(1, fit(1, 1, 1))).toEqual([0]);
  });
});
