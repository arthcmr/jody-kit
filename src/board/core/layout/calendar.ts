/**
 * Calendar month grid (templates/calendar.js). Events are ordinary notes with `data.cal = { id, date, dx, dy,
 * fired? }`: which calendar, which day ('YYYY-MM-DD'), where in the day. A note whose day is not shown waits
 * (`data.calAway`). Date math is in UTC so results do not depend on the host's time zone.
 */
import type { Box, DropPreview, DropTarget, Item, Op, Point } from '../types';
import { boxOf } from './rect';

/** calendar.js:13. */
export const CAL = { head: 96, week: 34, pad: 24, gap: 6, w: 1400, h: 1040 } as const;
/** Resize minimum (ZoneHandles.jsx:167-168). */
export const CAL_MIN = { w: 840, h: 620 } as const;
/** Types that never go on a day (calendar.js:14). */
export const CAL_SKIP: readonly string[] = [
  'calendar',
  'area',
  'frame',
  'linkset',
  'matrix',
  'archive',
  'sticker',
  'edge',
  'stroke',
  'section',
  'widget',
];

export interface CalRef {
  id: string;
  date: string;
  dx: number;
  dy: number;
  fired?: string;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const ymdUTC = (d: Date) => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
const parse = (s: string): Date => {
  const [y = 1970, m = 1, d = 1] = String(s).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
};
/** 'YYYY-MM-DD' of a local date. */
export const ymd = (d: Date): string => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
/** 'YYYY-MM' of a local date. */
export const ymOf = (d: Date): string => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;

/** The 42 days shown for a month, from the Sunday on or before the 1st (calendar.js:25-34). */
export function gridDays(ym: string): string[] {
  const first = parse(`${ym}-01`);
  const start = first.getTime() - first.getUTCDay() * 86400000;
  return Array.from({ length: 42 }, (_, i) => ymdUTC(new Date(start + i * 86400000)));
}

/** The six weeks of a month as rows of seven days. */
export function weeksOf(ym: string): string[][] {
  const d = gridDays(ym);
  return Array.from({ length: 6 }, (_, w) => d.slice(w * 7, w * 7 + 7));
}

/** 'YYYY-MM' moved by n months (calendar.js:36-40). */
export function addMonths(ym: string, n: number): string {
  const d = parse(`${ym}-01`);
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1, 12));
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}`;
}

/** Day cell `i` (0 to 41), relative to the calendar's corner (calendar.js:45-51). */
export function calCellBox(size: { w: number; h: number }, i: number): Box {
  const gw = size.w - CAL.pad * 2;
  const gh = size.h - CAL.head - CAL.week - CAL.pad;
  const cw = (gw - CAL.gap * 6) / 7;
  const ch = (gh - CAL.gap * 5) / 6;
  return {
    x: CAL.pad + (i % 7) * (cw + CAL.gap),
    y: CAL.head + CAL.week + Math.floor(i / 7) * (ch + CAL.gap),
    w: cw,
    h: ch,
  };
}

/** Day cell `i` in world units. */
export function calDayRect(cal: Box, i: number): Box {
  const b = calCellBox(cal, i);
  return { x: cal.x + b.x, y: cal.y + b.y, w: b.w, h: b.h };
}

/** Index of the day under a world point, or -1 (strictly inside; calendar.js:53-59). */
export function calDayAt(cal: Box, p: Point): number {
  for (let i = 0; i < 42; i++) {
    const b = calDayRect(cal, i);
    if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) return i;
  }
  return -1;
}

/** The point read for a dragged note: middle across, middle of its top 40 down (calendar.js:94). */
export const calPoint = (o: { x: number; y: number; w?: number; h?: number }): Point => ({
  x: o.x + (o.w || 0) / 2,
  y: o.y + Math.min(o.h || 0, 40) / 2,
});

const monthOf = (cal: Item): string => String((cal.data as { month?: string }).month || '1970-01');
const calOf = (o: Item): CalRef | undefined => (o.data as { cal?: CalRef }).cal;

/** Where a note on `ref.date` goes on calendar `cal` showing `month`, or null when that day is not shown (calendar.js:77-84). */
export function placeOn(
  cal: Box,
  month: string,
  note: { w?: number; h?: number },
  ref: Pick<CalRef, 'date' | 'dx' | 'dy'>,
): Point | null {
  const i = gridDays(month).indexOf(ref.date);
  if (i < 0) return null;
  const b = calCellBox(cal, i);
  const dx = Math.max(6, Math.min(ref.dx ?? 8, b.w - Math.min(note.w || 0, b.w) - 6));
  const dy = Math.max(26, Math.min(ref.dy ?? 30, b.h - Math.min(note.h || 0, b.h - 26) - 4));
  return { x: Math.round(cal.x + b.x + dx), y: Math.round(cal.y + b.y + dy) };
}

/** Ops for a note let go on day `i` of `cal` (calendar.js:96-101). Keeps `fired` when the day does not change. */
export function calDropOps(cal: Item, note: Item, i: number): Op[] {
  const b = calCellBox(cal, i);
  const date = gridDays(monthOf(cal))[i]!;
  const was = calOf(note);
  const ref: CalRef = { id: cal.id, date, dx: Math.round(note.x - cal.x - b.x), dy: Math.round(note.y - cal.y - b.y) };
  if (was?.date === date && was.fired) ref.fired = was.fired;
  return [{ op: 'patch', id: note.id, set: { x: note.x, y: note.y }, data: { cal: ref, calAway: false } }];
}

/** Clears the date of a note taken off its calendar (calendar.js:102). `nextCal`: the calendar it lands on, if any. */
export function calLeaveOps(note: Item, nextCal?: string | null): Op[] {
  const c = calOf(note);
  if (!c || c.id === nextCal) return [];
  return [{ op: 'patch', id: note.id, set: {}, data: { cal: null, calAway: false } }];
}

/** Shows another month: its notes come to their days, the others wait (calendar.js:111-124). */
export function setMonthOps(cal: Item, month: string, notes: Item[]): Op[] {
  const out: Op[] = [{ op: 'patch', id: cal.id, set: {}, data: { month } }];
  for (const o of notes) {
    const ref = calOf(o);
    if (ref?.id !== cal.id) continue;
    const p = placeOn(cal, month, o, ref);
    out.push(
      p
        ? { op: 'patch', id: o.id, set: p, data: { calAway: false } }
        : { op: 'patch', id: o.id, set: {}, data: { calAway: true } },
    );
  }
  return out;
}

/** After a resize: the notes keep to their days. `ResizeCap.reflow` shape, with the notes passed in. */
export function calRelayoutOps(cal: Item, next: Box, notes: Item[]): Op[] {
  return setMonthOps({ ...cal, ...next }, monthOf(cal), notes).slice(1);
}

/** Notes a calendar carries when moved: those on the month it shows (Board.jsx carry rules). */
export const calCarried = (cal: Item, items: Iterable<Item>): Item[] =>
  [...items].filter((o) => calOf(o)?.id === cal.id && !(o.data as { calAway?: boolean }).calAway);

/** Notes whose day has come (today from 9:00, or a past day) not yet taken on (calendar.js:137-140). */
export function dueNotes(items: Iterable<Item>, now: Date): Item[] {
  const today = ymd(now);
  return [...items].filter((o) => {
    const c = calOf(o);
    const d = o.data as { text?: string; title?: string };
    return (
      !!c?.date &&
      !c.fired &&
      (c.date < today || (c.date === today && now.getHours() >= 9)) &&
      !!(d.text || d.title || '').trim()
    );
  });
}

/** Calendar drop target: the day under the note lights up; the day is the slot. */
export function calendarDropTarget(): DropTarget {
  const dayOf = (dragged: Item[], cal: Item) => (dragged[0] ? calDayAt(boxOf(cal), calPoint(dragged[0])) : -1);
  return {
    accepts: (dragged, ctx) =>
      dragged.length > 0 && dragged.every((d) => d.id !== ctx.target.id && !CAL_SKIP.includes(d.type)),
    over(dragged, _at, ctx): DropPreview | null {
      const i = dayOf(dragged, ctx.target);
      if (i < 0) return null;
      return { rect: calDayRect(boxOf(ctx.target), i), slot: gridDays(monthOf(ctx.target))[i]!, tone: 'accept' };
    },
    drop(dragged, _at, ctx) {
      const out: Op[] = [];
      for (const d of dragged) {
        const i = calDayAt(boxOf(ctx.target), calPoint(d));
        out.push(...(i >= 0 ? calDropOps(ctx.target, d, i) : calLeaveOps(d, null)));
      }
      return out;
    },
    out: (item) => calLeaveOps(item, null),
  };
}
