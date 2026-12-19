// Axis tick generation. Pure.
import { clean } from './format';

/**
 * Port of VizCard's `ticks(max)`: step 10^floor(log10(max/3)), the first of [1, 2, 2.5, 5, 10] times it that gives at most
 * 4 intervals; ticks from 0 up to the first one at or above `max`. Returns `[0, 1]` when `max` is not positive.
 */
export function niceStep(span: number): number {
  const step = 10 ** Math.floor(Math.log10(span / 3));
  return [1, 2, 2.5, 5, 10].map((m) => m * step).find((s) => span / s <= 4) || step * 10;
}

/** Ticks for `[0, max]`, exactly as the app draws them. */
export function ticksFromZero(max: number): number[] {
  if (!(max > 0)) return [0, 1];
  const nice = niceStep(max);
  return Array.from({ length: Math.ceil(max / nice) + 1 }, (_, i) => clean(i * nice));
}

/**
 * Nice ticks that cover `[min, max]`, aligned to round numbers. For `min` = 0 this is identical to `ticksFromZero(max)`.
 * With negative values the ticks start at the first multiple of the step at or below `min`.
 */
export function niceTicks(min: number, max: number): number[] {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  if (!(hi - lo > 0)) return [0, 1];
  const nice = niceStep(hi - lo);
  const start = Math.floor(clean(lo / nice));
  const end = Math.ceil(clean(hi / nice));
  const out: number[] = [];
  for (let i = start; i <= end; i++) out.push(clean(i * nice));
  return out;
}

/**
 * Nice ticks that fit `[min, max]` without reaching for zero: for rates and usage, where a zero baseline would flatten
 * the change into a straight line. A flat series gets a band around its value. Zero stays in when the data crosses it.
 */
export function fitTicks(min: number, max: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  let lo = min;
  let hi = max;
  if (!(hi > lo)) {
    const pad = Math.abs(hi) * 0.1 || 1;
    lo -= pad;
    hi += pad;
  }
  const nice = niceStep(hi - lo);
  const start = Math.floor(clean(lo / nice));
  const end = Math.ceil(clean(hi / nice));
  const out: number[] = [];
  for (let i = start; i <= end; i++) out.push(clean(i * nice));
  // never a lone interval: give the line room to move
  if (out.length < 3) out.push(clean((end + 1) * nice));
  return out;
}

/**
 * Indices of labels to draw on a category or point axis so none overlap. `widths` are estimated label widths in px,
 * `step` the distance in px between neighbouring positions. Keeps every `k`th label, and always the first.
 */
export function thinLabels(count: number, step: number, labelWidth: number, gap = 8): number[] {
  if (count <= 0) return [];
  const every = Math.max(1, Math.ceil((labelWidth + gap) / Math.max(1, step)));
  const out: number[] = [];
  for (let i = 0; i < count; i += every) out.push(i);
  return out;
}

/** Estimated width of an 11px sans label, for overlap checks. Rough on purpose: no DOM. */
export function estimateTextWidth(text: string, fontSize = 11): number {
  return text.length * fontSize * 0.56;
}

export interface LabelFit {
  /** Pixel centre of label `i`. */
  at: (i: number) => number;
  /** Estimated pixel width of label `i`. */
  width: (i: number) => number;
}

/**
 * Which x labels to draw so none touch. Tries the app's rule first (every label up to 6 points, else first, middle and last),
 * then first, middle, last, then first and last, then the first only. The first label is anchored at its start and the last
 * at its end (so they stay inside the plot), the others are centred. `gap` is the clear space required between labels.
 */
export function fitLabelIndices(n: number, fit: LabelFit, gap = 8): number[] {
  if (n <= 0) return [];
  if (n === 1) return [0];
  const mid = Math.floor((n - 1) / 2);
  const extent = (i: number): [number, number] => {
    const w = fit.width(i);
    const c = fit.at(i);
    if (i === 0) return [c, c + w];
    if (i === n - 1) return [c - w, c];
    return [c - w / 2, c + w / 2];
  };
  const clear = (idx: number[]): boolean =>
    idx.every((v, k) => k === 0 || (extent(v)[0] as number) - (extent(idx[k - 1] as number)[1] as number) >= gap);
  const sets = [n <= 6 ? Array.from({ length: n }, (_, i) => i) : [0, mid, n - 1], [0, mid, n - 1], [0, n - 1]];
  const seen: number[][] = [];
  for (const s of sets) {
    const u = [...new Set(s)];
    if (!seen.some((x) => x.join() === u.join())) seen.push(u);
  }
  return seen.find(clear) ?? [0];
}
