// Wall-clock arithmetic in an IANA zone without a date library: the offset of a zone at an instant, the start of the
// local day, and local hours. Built on Intl only. Used by the timeline axis and the executive cards' same-day helper.

const partsFmt = new Map<string, Intl.DateTimeFormat>();
function fmtFor(timeZone: string | undefined): Intl.DateTimeFormat {
  const key = timeZone ?? '';
  let f = partsFmt.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    partsFmt.set(key, f);
  }
  return f;
}

/** The wall clock of an instant in a zone. */
export function wallClock(t: number, timeZone?: string) {
  const p: Record<string, number> = {};
  for (const x of fmtFor(timeZone).formatToParts(t)) if (x.type !== 'literal') p[x.type] = Number(x.value);
  return { y: p.year!, mo: p.month!, d: p.day!, h: (p.hour ?? 0) % 24, mi: p.minute ?? 0, s: p.second ?? 0 };
}

/** The zone's offset from UTC at an instant, in ms (Pacific winter time is -8 h). */
export function zoneOffset(t: number, timeZone?: string): number {
  const w = wallClock(t, timeZone);
  const asUtc = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s);
  return asUtc - Math.floor(t / 1000) * 1000;
}

/** Midnight at the start of the local day an instant falls on, epoch ms. */
export function dayStartIn(t: number, timeZone?: string): number {
  const w = wallClock(t, timeZone);
  const guess = Date.UTC(w.y, w.mo - 1, w.d) - zoneOffset(t, timeZone);
  // across a change of offset during the day, the offset at the guess is the one that holds at midnight
  return Date.UTC(w.y, w.mo - 1, w.d) - zoneOffset(guess, timeZone);
}

/** True when two instants fall on the same local calendar day. */
export function sameDayIn(a: number, b: number, timeZone?: string): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return dayStartIn(a, timeZone) === dayStartIn(b, timeZone);
}
