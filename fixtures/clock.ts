/** Fixed clock for all fixtures: Thursday January 15 2026, 09:41 America/Los_Angeles (UTC-8, so 17:41 UTC). */
export const FIXED_NOW = Date.UTC(2026, 0, 15, 17, 41, 0);
/** The time zone every label is rendered in. */
export const FIXED_TIME_ZONE = 'America/Los_Angeles';
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** Midnight at the start of the fixed day, Pacific Time. */
export const FIXED_DAY_START = Date.UTC(2026, 0, 15, 8, 0, 0);

/** A new Date at FIXED_NOW. Always a fresh object so callers cannot mutate a shared one. */
export function fixedNow(): Date {
  return new Date(FIXED_NOW);
}

/** Milliseconds before FIXED_NOW. */
export const ago = (ms: number): number => FIXED_NOW - ms;
/** Milliseconds after FIXED_NOW. */
export const fromNow = (ms: number): number => FIXED_NOW + ms;

const timeFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: FIXED_TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
});
const dateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: FIXED_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const shortFmt = new Intl.DateTimeFormat('en-US', { timeZone: FIXED_TIME_ZONE, month: 'short', day: 'numeric' });

/** Clock label in Pacific Time, for example "9:41 AM". */
export const timeLabel = (ms: number): string => timeFmt.format(ms);
/** ISO calendar date (YYYY-MM-DD) in Pacific Time. */
export const isoDate = (ms: number): string => dateFmt.format(ms);
/** Short date in Pacific Time, for example "Jan 15". */
export const shortDate = (ms: number): string => shortFmt.format(ms);
/** Midnight (PT) of a given January 2026 day number. */
export const januaryDay = (day: number): number => Date.UTC(2026, 0, day, 8, 0, 0);
