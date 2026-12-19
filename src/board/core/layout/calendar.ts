/**
 * Calendar: Year, Month, Week and Day views (templates/calendar.js, D-118). Events are ordinary notes with `data.cal = { id, date, dx, dy,
 * fired? }`: which calendar, which day ('YYYY-MM-DD'), where in the day. A note whose day is not shown waits
 * (`data.calAway`; in the Year view every note waits). Date math is in UTC and "today" is passed in, so results do not
 * depend on the host's time zone or clock.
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

// ---------- views (D-118) ----------

/** The views, in the order the switcher shows them. */
export const VIEWS = ['year', 'month', 'week', 'day'] as const;
export type CalView = (typeof VIEWS)[number];
/** What a calendar item stores about what it shows. `month` stays for older calendars and follows `day`. */
export interface CalShape {
  view?: string;
  /** The date it is on, 'YYYY-MM-DD'. */
  day?: string;
  /** 'YYYY-MM'. */
  month?: string;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The view a calendar is in; `month` when none is stored. */
export const calViewOf = (data: CalShape | null | undefined): CalView =>
  (VIEWS as readonly string[]).includes(data?.view ?? '') ? (data!.view as CalView) : 'month';

/**
 * The date a calendar is on: its `day`; else, for an older calendar that only has `month`, the 1st of it (today when it
 * is the current month). `today` is 'YYYY-MM-DD'.
 */
export function anchorOf(data: CalShape | null | undefined, today: string): string {
  if (data?.day && DAY_RE.test(data.day)) return data.day;
  if (data?.month && !today.startsWith(data.month)) return `${data.month}-01`;
  return today || '1970-01-01';
}

/** 'YYYY-MM-DD' moved by `n` days. */
export function addDays(day: string, n: number): string {
  return ymdUTC(new Date(parse(day).getTime() + n * 86400000));
}

/** The Sunday on or before a day. */
export function weekStart(day: string): string {
  return addDays(day, -parse(day).getUTCDay());
}

/** The month a Month view shows ('YYYY-MM'): the stored `month`, else the month of the date it is on. */
export const shownMonth = (data: CalShape, today: string): string => data.month || anchorOf(data, today).slice(0, 7);

/** How many days a view has places for (the Year view has none: it shows only where notes are). */
export const viewDayCount = (view: CalView): number =>
  view === 'month' ? 42 : view === 'week' ? 7 : view === 'day' ? 1 : 0;

/** The days a calendar has places for, in order: 42 (month), 7 (week), 1 (day) or none (year). */
export function daysOf(data: CalShape, today: string): string[] {
  const v = calViewOf(data);
  const a = anchorOf(data, today);
  if (v === 'month') return gridDays(shownMonth(data, today));
  if (v === 'week') return Array.from({ length: 7 }, (_, i) => addDays(weekStart(a), i));
  if (v === 'day') return [a];
  return [];
}

/** The date after one step back or on (`n` -1 or 1) in the view: a year, a month, a week or a day. Year and month land on the 1st. */
export function stepAnchor(data: CalShape, n: number, today: string): string {
  const v = calViewOf(data);
  const a = anchorOf(data, today);
  if (v === 'day') return addDays(a, n);
  if (v === 'week') return addDays(a, 7 * n);
  const [y = 1970, m = 1] = a.split('-').map(Number);
  const t = v === 'year' ? new Date(Date.UTC(y + n, m - 1, 1, 12)) : new Date(Date.UTC(y, m - 1 + n, 1, 12));
  return ymdUTC(t);
}

/** A stored date formatted in `locale` (UTC, so the host's zone never moves the day). */
export function calFormat(day: string, locale: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(parse(day));
}

/** The title for what the calendar shows: "2026", "December 2026", "Dec 13 – 19, 2026" or "Friday, December 18, 2026". */
export function viewLabel(data: CalShape, locale: string, today: string): string {
  const v = calViewOf(data);
  const a = anchorOf(data, today);
  if (v === 'year') return a.slice(0, 4);
  if (v === 'month') return calFormat(`${shownMonth(data, today)}-01`, locale, { month: 'long', year: 'numeric' });
  if (v === 'day') return calFormat(a, locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const f = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  return f.formatRange(parse(weekStart(a)), parse(addDays(weekStart(a), 6)));
}

/** Notes per day on a calendar, `{ 'YYYY-MM-DD': count }` (the Year view's dots and counts). */
export function notesByDay(items: Iterable<Item>, calId: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of items) {
    const c = calOf(o);
    if (c?.id === calId && c.date) out[c.date] = (out[c.date] ?? 0) + 1;
  }
  return out;
}

/** Day cell `i` relative to the calendar's corner: a month cell (0 to 41), a full-height week column (0 to 6) or the whole day. */
export function calCellBox(size: { w: number; h: number }, i: number, view: CalView = 'month'): Box {
  const gw = size.w - CAL.pad * 2;
  const gh = size.h - CAL.head - CAL.week - CAL.pad;
  if (view === 'day') return { x: CAL.pad, y: CAL.head + CAL.week, w: gw, h: gh };
  const cw = (gw - CAL.gap * 6) / 7;
  if (view === 'week') return { x: CAL.pad + i * (cw + CAL.gap), y: CAL.head + CAL.week, w: cw, h: gh };
  const ch = (gh - CAL.gap * 5) / 6;
  return {
    x: CAL.pad + (i % 7) * (cw + CAL.gap),
    y: CAL.head + CAL.week + Math.floor(i / 7) * (ch + CAL.gap),
    w: cw,
    h: ch,
  };
}

/** Month `i` (0 to 11) of the Year view, relative to the corner: a 4 by 3 grid (calendar.js monthBox). */
export function monthBox(size: { w: number; h: number }, i: number): Box {
  const gw = size.w - CAL.pad * 2;
  const gh = size.h - CAL.head - CAL.pad;
  const g = CAL.gap * 4;
  const mw = (gw - g * 3) / 4;
  const mh = (gh - g * 2) / 3;
  return { x: CAL.pad + (i % 4) * (mw + g), y: CAL.head + Math.floor(i / 4) * (mh + g), w: mw, h: mh };
}

/** Day cell `i` in world units. */
export function calDayRect(cal: Box, i: number, view: CalView = 'month'): Box {
  const b = calCellBox(cal, i, view);
  return { x: cal.x + b.x, y: cal.y + b.y, w: b.w, h: b.h };
}

/** Index of the day under a world point, or -1 (strictly inside; calendar.js:53-59). `data`: the view; default Month. */
export function calDayAt(cal: Box, p: Point, data: CalShape = {}): number {
  const n = viewDayCount(calViewOf(data));
  for (let i = 0; i < n; i++) {
    const b = calDayRect(cal, i, calViewOf(data));
    if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) return i;
  }
  return -1;
}

/** The point read for a dragged note: middle across, middle of its top 40 down (calendar.js:94). */
export const calPoint = (o: { x: number; y: number; w?: number; h?: number }): Point => ({
  x: o.x + (o.w || 0) / 2,
  y: o.y + Math.min(o.h || 0, 40) / 2,
});

const shapeOf = (cal: Item): CalShape => cal.data as CalShape;
const calOf = (o: Item): CalRef | undefined => (o.data as { cal?: CalRef }).cal;

/** Where a note on `ref.date` goes on calendar `cal` showing `data`, or null when that day is not shown (calendar.js:77-84). */
export function placeOn(
  cal: Box,
  data: CalShape,
  note: { w?: number; h?: number },
  ref: Pick<CalRef, 'date' | 'dx' | 'dy'>,
  today = '',
): Point | null {
  const i = daysOf(data, today).indexOf(ref.date);
  if (i < 0) return null;
  const b = calCellBox(cal, i, calViewOf(data));
  const dx = Math.max(6, Math.min(ref.dx ?? 8, b.w - Math.min(note.w || 0, b.w) - 6));
  const dy = Math.max(26, Math.min(ref.dy ?? 30, b.h - Math.min(note.h || 0, b.h - 26) - 4));
  return { x: Math.round(cal.x + b.x + dx), y: Math.round(cal.y + b.y + dy) };
}

/** Ops for a note let go on day `i` of `cal` (calendar.js:96-101). Keeps `fired` when the day does not change. */
export function calDropOps(cal: Item, note: Item, i: number, today = ''): Op[] {
  const b = calCellBox(cal, i, calViewOf(shapeOf(cal)));
  const date = daysOf(shapeOf(cal), today)[i]!;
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

/**
 * Shows another view or date (calendar.js setView): notes on the days shown come to them, the others wait (all of them in
 * the Year view). `day` default: the date the calendar is on. `month` is kept in step (`day.slice(0, 7)`).
 */
export function setViewOps(cal: Item, view: CalView, day: string | undefined, notes: Item[], today = ''): Op[] {
  const v = (VIEWS as readonly string[]).includes(view) ? view : calViewOf(shapeOf(cal));
  const d = day ?? anchorOf(shapeOf(cal), today);
  const shape: CalShape = { view: v, day: d, month: d.slice(0, 7) };
  const out: Op[] = [{ op: 'patch', id: cal.id, set: {}, data: { ...shape } }];
  for (const o of notes) {
    const ref = calOf(o);
    if (ref?.id !== cal.id) continue;
    const p = placeOn(cal, shape, o, ref);
    out.push(
      p
        ? { op: 'patch', id: o.id, set: p, data: { calAway: false } }
        : { op: 'patch', id: o.id, set: {}, data: { calAway: true } },
    );
  }
  return out;
}

/** Shows another month (the Month view): a thin wrapper over `setViewOps`; today when it is the current month, else the 1st. */
export function setMonthOps(cal: Item, month: string, notes: Item[], today = ''): Op[] {
  return setViewOps(cal, 'month', today.startsWith(month) ? today : `${month}-01`, notes, today);
}

/** After a resize: the notes keep to their days. `ResizeCap.reflow` shape, with the notes passed in. */
export function calRelayoutOps(cal: Item, next: Box, notes: Item[], today = ''): Op[] {
  const moved = { ...cal, ...next };
  const shape = shapeOf(cal);
  return setViewOps(moved, calViewOf(shape), anchorOf(shape, today), notes, today).slice(1);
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

/** Calendar drop target: the day under the note lights up; the day is the slot. Nothing lights in the Year view. */
export function calendarDropTarget(today = ''): DropTarget {
  const dayOf = (dragged: Item[], cal: Item) =>
    dragged[0] ? calDayAt(boxOf(cal), calPoint(dragged[0]), shapeOf(cal)) : -1;
  return {
    accepts: (dragged, ctx) =>
      dragged.length > 0 && dragged.every((d) => d.id !== ctx.target.id && !CAL_SKIP.includes(d.type)),
    over(dragged, _at, ctx): DropPreview | null {
      const i = dayOf(dragged, ctx.target);
      if (i < 0) return null;
      const v = calViewOf(shapeOf(ctx.target));
      return {
        rect: calDayRect(boxOf(ctx.target), i, v),
        slot: daysOf(shapeOf(ctx.target), today)[i]!,
        tone: 'accept',
      };
    },
    drop(dragged, _at, ctx) {
      const out: Op[] = [];
      for (const d of dragged) {
        const i = calDayAt(boxOf(ctx.target), calPoint(d), shapeOf(ctx.target));
        out.push(...(i >= 0 ? calDropOps(ctx.target, d, i, today) : calLeaveOps(d, null)));
      }
      return out;
    },
    out: (item) => calLeaveOps(item, null),
  };
}
