// Number and date formatting for charts. Pure. The app hard-codes en-US; here `locale` is a parameter with that default.

/**
 * What a number measures. `hours` is a plain number with an `h` suffix; `minutes`, `days` and `months` are durations with
 * a spaced short suffix (`38 min`, `12 d`, `17.4 mo`); `ratio` is a multiple (`2.1x`).
 */
export type ValueUnit = 'count' | 'money' | 'percent' | 'hours' | 'minutes' | 'days' | 'months' | 'ratio';

/** Suffix of each duration unit. Short forms, the same in every locale the kit ships (English copy). */
const DURATION_SUFFIX: Partial<Record<ValueUnit, string>> = { minutes: ' min', days: ' d', months: ' mo' };

/** Time grain of a date axis. */
export type Grain = 'day' | 'week' | 'month' | 'quarter' | 'year';

export interface FormatValueOptions {
  /** `true` (default) abbreviates from 10,000; `'axis'` from 1,000; `false` never abbreviates (tooltips). */
  compact?: boolean | 'axis';
  /** BCP 47 locale. Defaults to en-US. */
  locale?: string;
}

/** The glyph that stands for a missing value. */
export const MISSING = '–';

/**
 * Plain-language format of a number for a unit. Port of profile.js `fmt`: percent has 1 decimal under 10 and none above,
 * money has a symbol prefix (`$` unless `currency` is given), compact notation (1.2K, 3.45M) from 10,000 (1,000 on axes).
 */
export function formatValue(
  v: number | null | undefined,
  unit: ValueUnit = 'count',
  currency: string | null = null,
  { compact = true, locale = 'en-US' }: FormatValueOptions = {},
): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return MISSING;
  const abs = Math.abs(v);
  const nf = (o: Intl.NumberFormatOptions): string => new Intl.NumberFormat(locale, o).format(v);
  if (unit === 'percent') return `${nf({ maximumFractionDigits: abs < 10 ? 1 : 0 })}%`;
  if (unit === 'ratio') return `${nf({ maximumFractionDigits: abs < 10 ? 1 : 0 })}x`;
  const suffix = DURATION_SUFFIX[unit];
  // durations keep one decimal under 100 (17.4 mo) and never abbreviate
  if (suffix) return `${nf({ maximumFractionDigits: abs < 100 && !Number.isInteger(v) ? 1 : 0 })}${suffix}`;
  const body =
    compact && abs >= (compact === 'axis' ? 1000 : 10000)
      ? nf({ notation: 'compact', maximumFractionDigits: abs >= 1e6 ? 2 : 1 })
      : nf({ maximumFractionDigits: abs < 100 && !Number.isInteger(v) ? 2 : 0 });
  if (unit === 'money') return `${v < 0 ? '-' : ''}${currency || '$'}${body.replace('-', '')}`;
  if (unit === 'hours') return `${body}h`;
  return body;
}

const PERIOD_FMT: Record<Grain, Intl.DateTimeFormatOptions> = {
  day: { month: 'short', day: 'numeric' },
  week: { month: 'short', day: 'numeric' },
  month: { month: 'short', year: '2-digit' },
  quarter: { month: 'short', year: 'numeric' },
  year: { year: 'numeric' },
};

/** A UTC time (ms) as a short label for its period: "Jan 5", "Jan 26", "Q1 2026", "2026". */
export function formatPeriod(t: number, grain: Grain = 'day', locale = 'en-US'): string {
  if (grain === 'quarter') {
    const d = new Date(t);
    return `Q${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`;
  }
  return new Intl.DateTimeFormat(locale, { ...PERIOD_FMT[grain], timeZone: 'UTC' }).format(t);
}

/** How much of a date to write: "Jan 16", "Fri, Jan 16", "Fri", "Jun 2027" or "Jan 16, 2026". */
export type DateStyle = 'day' | 'weekday' | 'dow' | 'monthYear' | 'full';

const DATE_FMT: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  day: { month: 'short', day: 'numeric' },
  weekday: { weekday: 'short', month: 'short', day: 'numeric' },
  dow: { weekday: 'short' },
  monthYear: { month: 'short', year: 'numeric' },
  full: { month: 'short', day: 'numeric', year: 'numeric' },
};

/**
 * A time (ms) as a calendar date in a zone (the runtime's zone when none is given, as `fmtTime`). A missing or invalid
 * time is the missing glyph. Use `formatPeriod` for the period labels of a chart axis, which are UTC days.
 */
export function formatDate(
  t: number | null | undefined,
  style: DateStyle = 'day',
  { locale = 'en-US', timeZone }: { locale?: string; timeZone?: string } = {},
): string {
  if (t === null || t === undefined || !Number.isFinite(t)) return MISSING;
  return new Intl.DateTimeFormat(locale, { ...DATE_FMT[style], timeZone }).format(t);
}

/**
 * A signed change for a delta line: "+12%", "-$84K", "+1.9 mo". Percent changes of a percentage read as points when
 * `points` is set ("+2.5 pts"). Zero has no sign.
 */
export function formatDelta(
  v: number | null | undefined,
  unit: ValueUnit = 'count',
  currency: string | null = null,
  { points = false, ...opts }: FormatValueOptions & { points?: boolean } = {},
): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return MISSING;
  const body =
    points && unit === 'percent'
      ? `${formatValue(Math.abs(v), 'count', null, opts)} pts`
      : formatValue(Math.abs(v), unit, currency, opts);
  return v === 0 ? body : `${v > 0 ? '+' : '-'}${body}`;
}

/** Pick a grain that fits the distance in ms between two neighbouring points (for date axes without a grain). */
export function grainFromStep(stepMs: number): Grain {
  const day = 86400000;
  if (stepMs < 6 * day) return 'day';
  if (stepMs < 25 * day) return 'week';
  if (stepMs < 80 * day) return 'month';
  if (stepMs < 300 * day) return 'quarter';
  return 'year';
}

/** Rounds away binary noise (0.30000000000000004 to 0.3). */
export function clean(n: number, digits = 10): number {
  return Number(n.toFixed(digits));
}

/** Percent share of `part` in `total` as a short string, for example "42%" or "4.3%". */
export function formatShare(part: number, total: number, locale = 'en-US'): string {
  if (!(total > 0)) return MISSING;
  return formatValue((part / total) * 100, 'percent', null, { locale });
}
