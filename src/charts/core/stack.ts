// Stack layout. Pure.

export interface StackedPoint {
  /** Lower edge of the segment. */
  y0: number;
  /** Upper edge of the segment. */
  y1: number;
  /** The value that made the segment. */
  value: number;
}

/**
 * Stacks series on top of each other. `series[s][i]` is series `s` at position `i`. Positive values stack up from zero,
 * negative values stack down from zero, so mixed signs never overlap. Missing values count as zero and give empty segments.
 * Returns `out[s][i]`.
 */
export function stackSeries(series: readonly (readonly (number | null | undefined)[])[]): StackedPoint[][] {
  const n = Math.max(0, ...series.map((s) => s.length));
  const pos = new Array<number>(n).fill(0);
  const neg = new Array<number>(n).fill(0);
  return series.map((s) =>
    Array.from({ length: n }, (_, i) => {
      const v = s[i];
      const value = typeof v === 'number' && Number.isFinite(v) ? v : 0;
      if (value >= 0) {
        const y0 = pos[i] as number;
        pos[i] = y0 + value;
        return { y0, y1: y0 + value, value };
      }
      const y0 = neg[i] as number;
      neg[i] = y0 + value;
      return { y0, y1: y0 + value, value };
    }),
  );
}

/** The `[min, max]` that a stack covers (always includes 0). */
export function stackExtent(stacked: readonly (readonly StackedPoint[])[]): [number, number] {
  let min = 0;
  let max = 0;
  for (const s of stacked)
    for (const p of s) {
      min = Math.min(min, p.y0, p.y1);
      max = Math.max(max, p.y0, p.y1);
    }
  return [min, max];
}
