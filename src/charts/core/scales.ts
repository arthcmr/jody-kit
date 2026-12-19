// Scales: map data to pixels. Pure.

export interface LinearScale {
  (v: number): number;
  domain: [number, number];
  range: [number, number];
  /** Inverse: pixel to value. */
  invert: (px: number) => number;
}

/** Linear scale. A flat domain maps to the start of the range (the app divides by `top - min || 1`). */
export function linearScale(domain: [number, number], range: [number, number]): LinearScale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  const fn = ((v: number) => r0 + ((v - d0) / span) * (r1 - r0)) as LinearScale;
  fn.domain = domain;
  fn.range = range;
  fn.invert = (px: number) => d0 + ((px - r0) / (r1 - r0 || 1)) * span;
  return fn;
}

export interface PointScale {
  (i: number): number;
  count: number;
  /** Index of the position nearest to `px`. */
  nearest: (px: number) => number;
}

/**
 * Evenly spaced positions for `count` points between `r0` and `r1`. One point sits in the middle. This is VizCard's `X(i)`:
 * `L + i / (n - 1) * (W - L - 8)` for a range of `[L, W - 8]`.
 */
export function pointScale(count: number, range: [number, number]): PointScale {
  const [r0, r1] = range;
  const fn = ((i: number) => (count < 2 ? (r0 + r1) / 2 : r0 + (i / (count - 1)) * (r1 - r0))) as PointScale;
  fn.count = count;
  fn.nearest = (px: number) => {
    let best = 0;
    for (let i = 1; i < count; i++) if (Math.abs(fn(i) - px) < Math.abs(fn(best) - px)) best = i;
    return best;
  };
  return fn;
}

export interface BandScale {
  (i: number): number;
  /** Width of one band without padding. */
  bandwidth: number;
  /** Distance between the starts of two neighbouring bands. */
  step: number;
  count: number;
  /** Index of the band that contains `px`, clamped. */
  indexAt: (px: number) => number;
}

/**
 * Bands for categories. `padding` (0 to 1) is the share of each step left empty, split evenly on both sides of a band, so
 * the first band starts `padding * step / 2` in from `r0`.
 */
export function bandScale(count: number, range: [number, number], padding = 0.3): BandScale {
  const [r0, r1] = range;
  const step = count > 0 ? (r1 - r0) / count : 0;
  const bandwidth = step * (1 - padding);
  const inset = (step - bandwidth) / 2;
  const fn = ((i: number) => r0 + i * step + inset) as BandScale;
  fn.bandwidth = bandwidth;
  fn.step = step;
  fn.count = count;
  fn.indexAt = (px: number) =>
    count === 0 || step === 0 ? 0 : Math.max(0, Math.min(count - 1, Math.floor((px - r0) / step)));
  return fn;
}

export interface TimeScale {
  (t: number): number;
  nearest: (px: number) => number;
}

/** Positions by real time (epoch ms), so uneven gaps show. `times` must be ascending. */
export function timeScale(times: readonly number[], range: [number, number]): TimeScale {
  const t0 = times[0] ?? 0;
  const t1 = times[times.length - 1] ?? 1;
  const lin = linearScale([t0, t1], range);
  const fn = ((t: number) => (times.length < 2 ? (range[0] + range[1]) / 2 : lin(t))) as TimeScale;
  fn.nearest = (px: number) => {
    let best = 0;
    for (let i = 1; i < times.length; i++)
      if (Math.abs(fn(times[i] as number) - px) < Math.abs(fn(times[best] as number) - px)) best = i;
    return best;
  };
  return fn;
}
