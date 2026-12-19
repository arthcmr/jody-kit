// Formatting for the executive cards. Everything goes through the kit's formatters (`formatValue`, `formatDelta`,
// `formatDate` in charts/core/format.ts); a treatment builds `Fmt` values with the helpers below and never a string.
import { MISSING, formatDate, formatDelta, formatValue, type ValueUnit } from '../../charts';
import { dayStartIn, sameDayIn } from '../../internal/zone';
import type { Delta, ExecUnit, Fmt, Rich, Tone } from './types';

/** Locale and zone a card is drawn in. Both default to the kit's defaults (en-US, the runtime's zone). */
export interface ExecFormatOptions {
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  /** IANA zone for dates. Default the runtime's zone. */
  timeZone?: string;
}

const isDateUnit = (u: ExecUnit): u is 'date' | 'monthYear' => u === 'date' || u === 'monthYear';

/** A `Fmt` as text: "$1.2M", "17.4 mo", "38%", "Jun 2027". Missing values are an en dash. */
export function fmt(f: Fmt | null | undefined, opts: ExecFormatOptions = {}, compact: boolean | 'axis' = true): string {
  if (!f) return MISSING;
  if (isDateUnit(f.unit)) return formatDate(f.value, f.unit === 'date' ? 'day' : 'monthYear', opts);
  return formatValue(f.value, f.unit, f.currency ?? null, { locale: opts.locale, compact });
}

/** A `Fmt` in full, for tooltips and assistive tech: "$1,204,300". */
export const fmtFull = (f: Fmt | null | undefined, opts: ExecFormatOptions = {}): string => fmt(f, opts, false);

/** A plain number in a unit as text. */
export function fmtValue(
  value: number | null | undefined,
  unit: ValueUnit,
  currency: string | null | undefined,
  opts: ExecFormatOptions = {},
  compact: boolean | 'axis' = true,
): string {
  return formatValue(value, unit, currency ?? null, { locale: opts.locale, compact });
}

/** A change as signed text: "+$84K", "-1.9 mo", "+2.5 pts". */
export function fmtDelta(d: Delta, opts: ExecFormatOptions = {}): string {
  return formatDelta(d.value, d.unit, d.currency ?? null, { locale: opts.locale, points: d.points });
}

/** Whether a change is good, bad or not judged. Zero and missing changes are never judged. */
export function deltaTone(d: Pick<Delta, 'value' | 'goodWhen'>): Tone {
  if (!d.goodWhen || d.value === null || !Number.isFinite(d.value) || d.value === 0) return 'neutral';
  return d.value > 0 === (d.goodWhen === 'up') ? 'good' : 'crit';
}

// ---- builders: what a treatment calls to make a `Fmt` ----

/** An amount of money. */
export const money = (value: number | null, currency?: string | null): Fmt => ({ value, unit: 'money', currency });
/** A plain count. */
export const count = (value: number | null): Fmt => ({ value, unit: 'count' });
/** A percentage (42 is 42%). */
export const percent = (value: number | null): Fmt => ({ value, unit: 'percent' });
/** A number of months. */
export const months = (value: number | null): Fmt => ({ value, unit: 'months' });
/** A number of minutes (downtime, a meeting). */
export const minutes = (value: number | null): Fmt => ({ value, unit: 'minutes' });
/** A number of days. */
export const days = (value: number | null): Fmt => ({ value, unit: 'days' });
/** A multiple (2.1 is 2.1x). */
export const ratio = (value: number | null): Fmt => ({ value, unit: 'ratio' });
/** A calendar day, epoch ms ("Jan 16"). */
export const date = (value: number | null): Fmt => ({ value, unit: 'date' });
/** A month and year, epoch ms ("Jun 2027"). */
export const monthYear = (value: number | null): Fmt => ({ value, unit: 'monthYear' });

// ---- calendar days in a zone: a card's "today" is the host's local day, never UTC's ----

/** Midnight at the start of the local day `t` falls on in `timeZone` (default the runtime's), epoch ms. */
export const localDayStart = (t: number, timeZone?: string): number => dayStartIn(t, timeZone);

/** True when two times fall on the same local calendar day in `timeZone` (default the runtime's). */
export const sameLocalDay = (a: number, b: number, timeZone?: string): boolean => sameDayIn(a, b, timeZone);

/** `part / whole` as a 0 to 1 share, 0 when there is no whole. Clamped. */
export function shareOf(part: number, whole: number): number {
  if (!(whole > 0) || !Number.isFinite(part)) return 0;
  return Math.min(1, Math.max(0, part / whole));
}

/** Adds numbers, skipping missing ones. */
export const sum = (values: ReadonlyArray<number | null | undefined>): number =>
  values.reduce<number>((a, v) => a + (typeof v === 'number' && Number.isFinite(v) ? v : 0), 0);

/**
 * Builds a sentence that holds values, for a note, a caption or a second line:
 * say`${money(d.cash)} in the bank at ${money(d.burn)} a month`. The values stay values; the display formats them.
 */
export function say(strings: TemplateStringsArray, ...values: Array<Fmt | string | number>): Rich {
  const out: Array<string | Fmt> = [];
  strings.forEach((s, i) => {
    if (s) out.push(s);
    const v = values[i];
    if (v === undefined) return;
    out.push(typeof v === 'object' ? v : String(v));
  });
  return out;
}

/** A sentence as text, each value formatted in the given locale and zone. */
export function rich(r: Rich | null | undefined, opts: ExecFormatOptions = {}): string {
  if (r === null || r === undefined) return '';
  if (typeof r === 'string') return r;
  return r.map((p) => (typeof p === 'string' ? p : fmt(p, opts))).join('');
}
