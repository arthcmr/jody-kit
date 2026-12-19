/** Number helpers shared by Range, RangeDual and NumberStepper. Pure. */

/** Clamps `v` into [min, max]. */
export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

/** Digits after the decimal point in `step` (0.25 gives 2), so results can be rounded without float noise. */
export const decimals = (step: number): number => {
  const s = String(step);
  if (s.includes('e-')) return Number(s.split('e-')[1]);
  return s.includes('.') ? s.split('.')[1]!.length : 0;
};

/** Rounds to the nearest multiple of `step` counted from `min`, clamped, without float noise. */
export function snap(v: number, min: number, max: number, step: number): number {
  if (!(step > 0)) return clamp(v, min, max);
  const n = Math.round((v - min) / step);
  const out = Number((min + n * step).toFixed(Math.max(decimals(step), decimals(min))));
  return clamp(out, min, max);
}

/** Position of `v` between min and max as a percentage, 0 to 100. */
export function percent(v: number, min: number, max: number): number {
  if (max <= min) return 0;
  return clamp(((v - min) / (max - min)) * 100, 0, 100);
}

/** One tick mark: its value and whether it carries a label. */
export interface Tick {
  value: number;
  major: boolean;
}

/**
 * Tick values for a range. `true` places a tick on every step (at most `limit`, thinned evenly when there would be more),
 * a number places one every that many units, and an array places them where given.
 */
export function ticksFor(
  ticks: boolean | number | number[] | undefined,
  min: number,
  max: number,
  step: number,
  limit = 51,
): Tick[] {
  if (!ticks) return [];
  let values: number[];
  if (Array.isArray(ticks)) values = ticks.filter((t) => t >= min && t <= max);
  else {
    const every = typeof ticks === 'number' && ticks > 0 ? ticks : step > 0 ? step : (max - min) / 10;
    values = [];
    const count = Math.floor((max - min) / every + 1e-9);
    for (let i = 0; i <= count; i++)
      values.push(Number((min + i * every).toFixed(Math.max(decimals(every), decimals(min)))));
    if (values.length > limit) {
      const k = Math.ceil(values.length / limit);
      values = values.filter((_, i) => i % k === 0 || i === values.length - 1);
    }
  }
  return values.map((value, i) => ({
    value,
    major: i === 0 || i === values.length - 1 || value === min || value === max,
  }));
}

/**
 * The value a slider key press leads to, or null when the key is not a slider key. Arrows move one step, PageUp and
 * PageDown a tenth of the span (at least one step), Home and End go to the ends.
 */
export function keyValue(key: string, value: number, min: number, max: number, step: number): number | null {
  const s = step > 0 ? step : 1;
  const page = Math.max(s, snap((max - min) / 10, 0, max - min, s));
  let next: number;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      next = value + s;
      break;
    case 'ArrowLeft':
    case 'ArrowDown':
      next = value - s;
      break;
    case 'PageUp':
      next = value + page;
      break;
    case 'PageDown':
      next = value - page;
      break;
    case 'Home':
      next = min;
      break;
    case 'End':
      next = max;
      break;
    default:
      return null;
  }
  return snap(next, min, max, s);
}
