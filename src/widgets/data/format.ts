// Pure helpers ported from jody-app widgets/renderers/parts.jsx:6-14, widgets/host/actions.js:96-104 and
// renderers/index.jsx:64 (initials). Time is a parameter so the results are pure.
import { fmtTime as baseFmtTime, type TimeFormatOptions } from '../../primitives/time';

export type { TimeFormatOptions };

/** Host of a URL without `www.`, or '' when it is not a URL (parts.jsx:6). */
export function domainOf(url: string | null | undefined): string {
  try {
    return new URL(String(url)).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Only web links and mail leave the page: returns the normalized URL or null (actions.js:97-104). */
export function safeUrl(url: unknown): string | null {
  try {
    const u = new URL(String(url));
    return ['https:', 'http:', 'mailto:'].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

/** Clock time such as "9:41 AM" (parts.jsx:7), in the given zone. */
export const fmtTime = (ms: number, opts: TimeFormatOptions = {}): string => baseFmtTime(ms, opts);

/** "just now", "12m ago", "3h ago", else "Jan 4" (parts.jsx:8-14). `now` is explicit so the result is pure. */
export function fmtRel(ms: number, now: number, opts: TimeFormatOptions = {}): string {
  const d = now - ms;
  if (d < 60000) return 'just now';
  if (d < 3600000) return `${Math.round(d / 60000)}m ago`;
  if (d < 86400000) return `${Math.round(d / 3600000)}h ago`;
  return new Date(ms).toLocaleDateString(opts.locale, { month: 'short', day: 'numeric', timeZone: opts.timeZone });
}

/** First letters of the first two words of a sender, without an `<address>` part (index.jsx:64). */
export const senderInitials = (s: string | null | undefined): string =>
  String(s || '?')
    .replace(/<.*>/, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();

/** A sender without its `<address>` part. */
export const senderName = (s: string | null | undefined): string =>
  String(s || '')
    .replace(/<.*>/, '')
    .trim();

/** Clamped percentage of a progress row (index.jsx:169). */
export function progressPct(r: { pct?: number | null; value?: number; target?: number }): number {
  const raw = Number(r.pct ?? ((r.value ?? 0) / (r.target || 1)) * 100) || 0;
  return Math.max(0, Math.min(100, raw));
}
