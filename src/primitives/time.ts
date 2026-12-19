/** Options for the time formatters. Both default to the browser's locale and zone. */
export interface TimeFormatOptions {
  /** BCP 47 locale. Defaults to the browser locale. */
  locale?: string | string[];
  /** IANA zone, for example `America/Los_Angeles`. Defaults to the browser zone. */
  timeZone?: string;
}

/** Clock time such as "9:41 AM". Ported from jody-app lib/time.js; the zone is a parameter instead of implicit. */
export function fmtTime(ms: number, opts: TimeFormatOptions = {}): string {
  return new Date(ms).toLocaleTimeString(opts.locale, { hour: 'numeric', minute: '2-digit', timeZone: opts.timeZone });
}

/**
 * "just now", "3m ago", "2h ago", then a short date such as "Nov 20". Returns '' for a falsy `ms`.
 * `now` is a required parameter so the result is pure and testable.
 */
export function fmtUpdated(ms: number | null | undefined, now: number, opts: TimeFormatOptions = {}): string {
  if (!ms) return '';
  const d = Math.max(0, Math.round((now - ms) / 60000));
  if (d < 1) return 'just now';
  if (d < 60) return `${d}m ago`;
  if (d < 60 * 24) return `${Math.floor(d / 60)}h ago`;
  return new Date(ms).toLocaleDateString(opts.locale, { month: 'short', day: 'numeric', timeZone: opts.timeZone });
}
