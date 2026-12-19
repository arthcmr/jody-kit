// Calendar maths without a date library. Dates travel as `YYYY-MM-DD` strings (no time zone), times as `HH:mm`.
// Everything is computed at local midnight, so a day never shifts with the time zone.

/** A calendar day as `YYYY-MM-DD`. */
export type ISODate = string;
/** A time of day as `HH:mm` (24 hours). */
export type ISOTime = string;
/** 0 is Sunday, 1 is Monday ... 6 is Saturday. */
export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const p2 = (n: number) => String(n).padStart(2, '0');

/** `Date` (local) as `YYYY-MM-DD`. */
export const toISO = (d: Date): ISODate =>
  `${String(d.getFullYear()).padStart(4, '0')}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

/** Builds `YYYY-MM-DD` from a year, a 0-based month and a day; null when that day does not exist. */
export function makeISO(y: number, m0: number, d: number): ISODate | null {
  if (!Number.isInteger(y) || !Number.isInteger(m0) || !Number.isInteger(d) || y < 1 || y > 9999) return null;
  const dt = new Date(2000, 0, 1);
  dt.setFullYear(y, m0, d);
  return dt.getFullYear() === y && dt.getMonth() === m0 && dt.getDate() === d ? toISO(dt) : null;
}

/** Strict `YYYY-MM-DD` to a local `Date`, or null. */
export function fromISO(iso: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return null;
  const out = makeISO(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (!out) return null;
  const d = new Date(2000, 0, 1);
  d.setFullYear(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d;
}

/** True when the string is a real `YYYY-MM-DD` day. */
export const isISO = (s: unknown): s is ISODate => typeof s === 'string' && fromISO(s) !== null;

/** Today as `YYYY-MM-DD`. */
export const todayISO = (now: Date = new Date()): ISODate => toISO(now);

/** Adds days (negative to go back). */
export function addDays(iso: ISODate, n: number): ISODate {
  const d = fromISO(iso)!;
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Adds months, keeping the day when it exists and otherwise the last day of the target month. */
export function addMonths(iso: ISODate, n: number): ISODate {
  const d = fromISO(iso)!;
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toISO(d);
}

/** The first of the month of `iso`. */
export const startOfMonth = (iso: ISODate): ISODate => `${iso.slice(0, 7)}-01`;

/** The last day of the month of `iso`. */
export function endOfMonth(iso: ISODate): ISODate {
  const d = fromISO(iso)!;
  return toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

/** Weekday of a day, 0 Sunday to 6 Saturday. */
export const weekday = (iso: ISODate): number => fromISO(iso)!.getDay();

/** First day of the week that contains `iso`. */
export function startOfWeek(iso: ISODate, weekStartsOn: WeekStart = 0): ISODate {
  return addDays(iso, -((weekday(iso) - weekStartsOn + 7) % 7));
}

/** Last day of the week that contains `iso`. */
export const endOfWeek = (iso: ISODate, weekStartsOn: WeekStart = 0): ISODate =>
  addDays(startOfWeek(iso, weekStartsOn), 6);

/** Compares two days: negative when a is before b. */
export const compareISO = (a: ISODate, b: ISODate): number => (a < b ? -1 : a > b ? 1 : 0);

/** Keeps `iso` inside `min` and `max` (either may be missing). */
export function clampISO(iso: ISODate, min?: ISODate | null, max?: ISODate | null): ISODate {
  if (min && iso < min) return min;
  if (max && iso > max) return max;
  return iso;
}

/** Whole days from a to b. */
export function diffDays(a: ISODate, b: ISODate): number {
  const x = fromISO(a)!;
  const y = fromISO(b)!;
  return Math.round(
    (Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) - Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) /
      86400000,
  );
}

/** The weeks shown for a month: always six rows of seven days, starting on `weekStartsOn`. */
export function monthMatrix(year: number, month0: number, weekStartsOn: WeekStart = 0): ISODate[][] {
  const first = makeISO(year, month0, 1)!;
  const start = startOfWeek(first, weekStartsOn);
  return Array.from({ length: 6 }, (_, r) => Array.from({ length: 7 }, (_, c) => addDays(start, r * 7 + c)));
}

/** Weekday names starting at `weekStartsOn`, in the locale. */
export function weekdayNames(
  locale: string | undefined,
  weekStartsOn: WeekStart = 0,
  width: 'narrow' | 'short' | 'long' = 'short',
): string[] {
  const f = new Intl.DateTimeFormat(locale, { weekday: width });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(2023, 0, 1 + ((weekStartsOn + i) % 7))));
}

/** `December 2026` in the locale. */
export const formatMonth = (locale: string | undefined, year: number, month0: number): string =>
  new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(year, month0, 1));

/** A day in the locale; default is the short numeric form (12/18/2026 in en-US). */
export function formatDate(
  iso: ISODate | null | undefined,
  locale?: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  const d = fromISO(iso);
  if (!d) return '';
  return new Intl.DateTimeFormat(locale, options ?? { year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** Spoken form of a day, for `aria-label`: "Friday, December 18, 2026". */
export const formatDateLong = (iso: ISODate, locale?: string): string => formatDate(iso, locale, { dateStyle: 'full' });

/** The order of day, month and year in the locale, for example `['m', 'd', 'y']` for en-US. */
export function dateOrder(locale?: string): Array<'d' | 'm' | 'y'> {
  const parts = new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(
    new Date(2001, 10, 22),
  );
  const out: Array<'d' | 'm' | 'y'> = [];
  for (const p of parts) {
    if (p.type === 'day') out.push('d');
    else if (p.type === 'month') out.push('m');
    else if (p.type === 'year') out.push('y');
  }
  return out.length === 3 ? out : ['m', 'd', 'y'];
}

/** A placeholder such as `MM/DD/YYYY` built from the locale's order and separator. */
export function datePlaceholder(locale?: string): string {
  const parts = new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(
    new Date(2001, 10, 22),
  );
  return parts
    .map((p) => (p.type === 'day' ? 'DD' : p.type === 'month' ? 'MM' : p.type === 'year' ? 'YYYY' : p.value))
    .join('');
}

const strip = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ.]/g, '');

function monthNameMap(locale?: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const style of ['long', 'short'] as const) {
    const f = new Intl.DateTimeFormat(locale, { month: style });
    for (let m = 0; m < 12; m++) map.set(strip(f.format(new Date(2001, m, 1))), m);
  }
  return map;
}

/**
 * Reads a typed day. Accepts `2026-12-18`, numeric forms in the locale's order (`12/18/2026`, `18.12.2026`, `12/18/26`),
 * and month names (`Dec 18 2026`, `18 December 2026`). A missing year means `now`'s year. Returns `YYYY-MM-DD` or null.
 */
export function parseDateInput(text: string, locale?: string, now: Date = new Date()): ISODate | null {
  const t = text.trim();
  if (!t) return null;
  const year = (s: string) => {
    const n = Number(s);
    return s.length <= 2 ? 2000 + n : n;
  };
  const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(t);
  if (m) return makeISO(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const tokens = t.split(/[\s,./-]+/).filter(Boolean);
  if (tokens.some((x) => /[^\d]/.test(x))) {
    const names = monthNameMap(locale);
    const mi = tokens.findIndex((x) => names.has(strip(x)));
    if (mi < 0) return null;
    const rest = tokens.filter((_, i) => i !== mi);
    if (rest.some((x) => !/^\d+$/.test(x)) || rest.length < 1 || rest.length > 2) return null;
    const month = names.get(strip(tokens[mi]!))!;
    const yearTok = rest.length === 2 ? (rest[0]!.length >= 3 || Number(rest[0]) > 31 ? rest[0]! : rest[1]!) : null;
    const dayTok = rest.length === 2 ? rest.find((x) => x !== yearTok)! : rest[0]!;
    return makeISO(yearTok ? year(yearTok) : now.getFullYear(), month, Number(dayTok));
  }
  if (tokens.length < 2 || tokens.length > 3) return null;
  const order = dateOrder(locale);
  let by: Record<'d' | 'm' | 'y', string | undefined>;
  if (tokens.length === 3) {
    by = { d: undefined, m: undefined, y: undefined };
    tokens.forEach((tok, i) => (by[order[i]!] = tok));
  } else {
    const noYear = order.filter((x) => x !== 'y');
    by = { d: undefined, m: undefined, y: undefined };
    tokens.forEach((tok, i) => (by[noYear[i]!] = tok));
  }
  return makeISO(by.y ? year(by.y) : now.getFullYear(), Number(by.m) - 1, Number(by.d));
}

/** Reads a typed time: `9`, `930`, `9:30`, `9.30`, `9:30 pm`, `9p`, `21:30`. Returns `HH:mm` or null. */
export function parseTimeInput(text: string): ISOTime | null {
  const m = /^(\d{1,2})(?:[:.]?(\d{2}))?\s*([ap])?\.?m?\.?$/i.exec(text.trim());
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const ap = m[3]?.toLowerCase();
  if (min > 59) return null;
  if (ap) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (ap === 'p' ? 12 : 0);
  } else if (h > 23) return null;
  return `${p2(h)}:${p2(min)}`;
}

/** True for a real `HH:mm`. */
export const isISOTime = (s: unknown): s is ISOTime => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** `HH:mm` shown in the locale (`9:30 PM` or `21:30`). */
export function formatTime(value: ISOTime | null | undefined, locale?: string, hour12?: boolean): string {
  if (!isISOTime(value)) return '';
  const [h, m] = value.split(':').map(Number);
  const twelve = hour12 ?? uses12Hour(locale);
  return new Intl.DateTimeFormat(locale, {
    hour: twelve ? 'numeric' : '2-digit',
    minute: '2-digit',
    hour12: twelve,
  }).format(new Date(2000, 0, 1, h, m));
}

/** Whether the locale writes times on a 12 hour clock. */
export const uses12Hour = (locale?: string): boolean =>
  !!new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12;

/** Minutes since midnight of `HH:mm`. */
export const timeToMinutes = (t: ISOTime): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** `HH:mm` of minutes since midnight (wraps within a day). */
export const minutesToTime = (min: number): ISOTime => {
  const x = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${p2(Math.floor(x / 60))}:${p2(x % 60)}`;
};

/** The day of `iso` moved into the month of `monthIso` (the 31st becomes the last day of a shorter month). */
export function withMonth(iso: ISODate, monthIso: ISODate): ISODate {
  const last = Number(endOfMonth(monthIso).slice(8, 10));
  return `${monthIso.slice(0, 7)}-${String(Math.min(Number(iso.slice(8, 10)), last)).padStart(2, '0')}`;
}
