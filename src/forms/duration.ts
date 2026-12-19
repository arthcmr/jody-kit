// What you type into a timer, in seconds, or null when it is not a duration. Pure. Ported from focus/duration.js.
//   45        45 minutes          45:30     45 min 30 s        1:30:00   1 h 30 min
//   1h30      1 h 30 min          1h 30m    1 h 30 min         25m       25 minutes
//   90s       1 min 30 s          1.5h      1 h 30 min
// The timer holds up to 99:59.

/** The longest duration the clock holds, in seconds (99:59). */
export const MAX_DURATION = 99 * 60 + 59;

/** Parses typed text such as `45`, `45:30`, `1h30`, `90s` into seconds (at most {@link MAX_DURATION}), or null. */
export function parseDuration(raw: unknown, max: number = MAX_DURATION): number | null {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!s) return null;
  let sec: number;
  if (/^\d+(:\d{1,2}){1,2}$/.test(s)) {
    const p = s.split(':').map(Number);
    if (p.slice(1).some((n) => n > 59)) return null;
    sec = p.length === 3 ? p[0]! * 3600 + p[1]! * 60 + p[2]! : p[0]! * 60 + p[1]!;
  } else if (/^\d+(\.\d+)?$/.test(s)) {
    sec = Math.round(parseFloat(s) * 60);
  } else {
    const re = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|m|min|mins|minutes?|s|sec|secs|seconds?)\b/g;
    let m: RegExpExecArray | null;
    let used = '';
    sec = 0;
    while ((m = re.exec(s))) {
      const n = parseFloat(m[1]!);
      const u = m[2]![0];
      sec += u === 'h' ? n * 3600 : u === 'm' ? n * 60 : n;
      used += m[0];
    }
    // "1h30": minutes after hours with no unit
    const tail = s.match(/^(\d+(?:\.\d+)?)\s*h\s*(\d{1,2})$/);
    if (tail) {
      sec = parseFloat(tail[1]!) * 3600 + Number(tail[2]) * 60;
      used = s;
    }
    if (!used || used.replace(/\s/g, '').length !== s.replace(/\s/g, '').length) return null;
    sec = Math.round(sec);
  }
  if (!sec || sec < 1) return null;
  return Math.min(sec, max);
}

/** Seconds as `mm:ss` (minutes keep counting past 59, so 90 minutes is `90:00`). */
export function formatDuration(seconds: number): string {
  const t = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
