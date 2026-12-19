import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import type { DropPreview, Item } from '../../board/core/types';
import type { WidgetRenderProps } from '../../board/react/defs';
import {
  CAL,
  VIEWS,
  anchorOf,
  calCellBox,
  calFormat,
  daysOf,
  gridDays,
  notesByDay,
  setViewOps,
  shownMonth,
  stepAnchor,
  viewLabel,
  calViewOf,
  type CalView,
} from '../../board/core/layout/calendar';
import { reds } from '../../tokens/palette';
import { cx } from '../../internal/cx';
import { Segmented } from '../../primitives/Segmented';
import { useDropPreview, useToday } from './context';
import { ON_TINT } from './tones';
import type { CalendarItem } from './types';

export interface CalendarLabels {
  /** Weekday names for the month's column heads, Sunday first. */
  days: readonly string[];
  /** Subtitle in the Month, Week and Day views. */
  subtitle: string;
  /** Subtitle in the Year view. */
  subtitleYear: string;
  moveHint: string;
  /** Accessible name of the view switcher. */
  views: string;
  /** Names of the views in the switcher. */
  view: Record<CalView, string>;
  /** Arrow names, by the unit the view steps. */
  prev: Record<CalView, string>;
  next: Record<CalView, string>;
  today: string;
  /** Title of a month's name button and of a day button in the Year view. */
  openMonth: string;
  openDay: string;
  /** "3 notes" (a day's or a month's count). */
  notes: (n: number) => string;
  /** Undo label for a change of view or date. */
  change: string;
  /** Month heading. Default: "December 2026" in `locale`. */
  month?: (ym: string) => string;
  /** The 1st of a month in a cell. Default "Dec 1" in `locale`. */
  first?: (ymd: string) => string;
}

export const CALENDAR_LABELS: CalendarLabels = {
  days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  subtitle: 'Put a note on a day: Jody takes it on that day.',
  subtitleYear: 'Click a day or a month to open it.',
  moveHint: 'Drag to move it, with its notes',
  views: 'Calendar view',
  view: { year: 'Year', month: 'Month', week: 'Week', day: 'Day' },
  prev: { year: 'Previous year', month: 'Previous month', week: 'Previous week', day: 'Previous day' },
  next: { year: 'Next year', month: 'Next month', week: 'Next week', day: 'Next day' },
  today: 'Today',
  openMonth: 'Open this month',
  openDay: 'Open this day',
  notes: (n) => `${n} ${n === 1 ? 'note' : 'notes'}`,
  change: 'Change calendar view',
};

export interface CalendarProps extends WidgetRenderProps<CalendarItem> {
  /** Drop preview (its `slot` is the day 'YYYY-MM-DD'). Default: read from ContainerViewProvider. */
  drop?: DropPreview | null;
  /** Today 'YYYY-MM-DD'. Default: provider, else the host clock. */
  today?: string;
  /** Notes on this calendar (items whose `data.cal.id` is this calendar); they move to their days when the view changes. Default `api.children`. */
  notes?: Item[];
  /** Locale for month and weekday names. Default 'en-US'. */
  locale?: string;
  labels?: Partial<CalendarLabels>;
  className?: string;
}

const NAV =
  'focus-ring pointer-events-auto grid h-10 w-10 place-items-center rounded-[10px] text-ink-2 hover:bg-[color:var(--panel2)]';
const TODAY_BTN =
  'focus-ring pointer-events-auto h-10 rounded-[10px] px-3.5 text-[15px] font-medium text-ink-2 hover:bg-[color:var(--panel2)]';
/** The marker of today: the day number on the app's red, white text. */
const TODAY_DOT = { background: reds.today, color: ON_TINT } as const;
/** Ring around today's column or cell in the Week and Day views. */
const TODAY_RING = `inset 0 0 0 2px color-mix(in srgb, ${reds.today} 55%, transparent)`;

/**
 * The calendar template (templates/Calendar.jsx, D-118): Year, Month, Week and Day views in the board's theme. The
 * header is the handle; the switcher changes the view, the arrows step a year, a month, a week or a day, Today comes
 * back to today. Notes on days are board items placed by the core `calendar` layout; the day under a dragged note
 * lights up. In the Year view the notes wait off the board and a day shows a dot, a month a count.
 */
export function Calendar({ item, api, drop, today: todayProp, notes, locale, labels: lp, className }: CalendarProps) {
  const L = { ...CALENDAR_LABELS, ...lp };
  const loc = locale ?? 'en-US';
  const today = useToday(todayProp);
  const data = item.data;
  const view = calViewOf(data);
  const anchor = anchorOf(data, today);
  const month = shownMonth(data, today);
  const days = daysOf(data, today);
  const all = notes ?? api.children;
  const pv = useDropPreview(item.id, drop);
  const lit = pv && typeof pv.slot === 'string' ? days.indexOf(pv.slot) : -1;
  const title =
    view === 'month' && L.month
      ? L.month(month)
      : viewLabel({ ...data, month: view === 'month' ? month : data.month }, loc, today);
  const firstLabel = L.first ?? ((d: string) => calFormat(d, loc, { month: 'short', day: 'numeric' }));
  const go = (v: CalView, day: string) => {
    if (v !== view || day !== anchor) api.apply(setViewOps(item, v, day, all, today), L.change);
  };
  const counts = view === 'year' ? notesByDay(all, item.id) : {};

  return (
    <div
      data-jk="calendar"
      data-card="zone"
      data-view={view}
      data-month={month}
      className={cx(
        'absolute inset-0 rounded-[28px] border border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[var(--sh)]',
        className,
      )}
    >
      <div
        data-jk-part="head"
        className="pointer-events-auto absolute inset-x-0 top-0 flex cursor-grab items-center gap-3 px-7 active:cursor-grabbing"
        style={{ height: CAL.head }}
        title={L.moveHint}
      >
        <CalendarDays size={26} className="shrink-0 text-ink-2" aria-hidden="true" />
        <div className="min-w-0">
          <b data-jk-part="month" className="block truncate text-[30px] font-semibold leading-tight text-ink">
            {title}
          </b>
          <span className="block truncate text-[14px] text-[color:var(--mute)]">
            {view === 'year' ? L.subtitleYear : L.subtitle}
          </span>
        </div>
        <span className="flex-1" />
        <Segmented
          data-nodrag
          className="pointer-events-auto shrink-0"
          variant="thumb"
          aria-label={L.views}
          value={view}
          options={VIEWS.map((v) => ({ value: v, label: L.view[v] }))}
          onChange={(v) => go(v, anchor)}
        />
        <button
          type="button"
          data-nodrag
          className={NAV}
          onClick={() => go(view, stepAnchor(data, -1, today))}
          aria-label={L.prev[view]}
        >
          <ChevronLeft size={20} />
        </button>
        <button type="button" data-nodrag className={TODAY_BTN} onClick={() => go(view, today)}>
          {L.today}
        </button>
        <button
          type="button"
          data-nodrag
          className={NAV}
          onClick={() => go(view, stepAnchor(data, 1, today))}
          aria-label={L.next[view]}
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {view === 'year' && <YearGrid year={anchor.slice(0, 4)} today={today} loc={loc} counts={counts} L={L} go={go} />}

      {view === 'month' &&
        L.days.map((d, i) => {
          const b = calCellBox(item, i);
          return (
            <span
              key={d}
              aria-hidden="true"
              className="absolute text-[14px] font-medium text-[color:var(--mute)]"
              style={{ left: b.x + 4, top: CAL.head + 6 }}
            >
              {d}
            </span>
          );
        })}

      {(view === 'week' || view === 'day') &&
        days.map((d, i) => {
          const b = calCellBox(item, i, view);
          const isToday = d === today;
          const n = Number(d.slice(8));
          const numCls =
            'grid h-[24px] min-w-[24px] place-items-center rounded-full px-1 text-[14px] ' +
            (isToday ? 'font-semibold' : 'text-ink');
          return (
            <span
              key={`h${d}`}
              data-jk-part="col-head"
              data-date={d}
              className="absolute flex items-center gap-2 text-[14px] font-medium text-[color:var(--mute)]"
              style={{ left: b.x + 4, top: CAL.head + 4, height: 26 }}
            >
              {calFormat(d, loc, { weekday: view === 'day' ? 'long' : 'short' })}
              {view === 'week' ? (
                <button
                  type="button"
                  data-nodrag
                  onClick={() => go('day', d)}
                  className={cx(numCls, 'focus-ring pointer-events-auto hover:bg-[color:var(--panel2)]')}
                  style={isToday ? TODAY_DOT : undefined}
                  title={L.openDay}
                  aria-label={`${L.openDay}: ${calFormat(d, loc, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}`}
                >
                  {n}
                </button>
              ) : (
                <span className={numCls} style={isToday ? TODAY_DOT : undefined}>
                  {n}
                </span>
              )}
            </span>
          );
        })}

      {view !== 'year' &&
        days.map((d, i) => {
          const b = calCellBox(item, i, view);
          const inMonth = view !== 'month' || d.startsWith(month);
          const isToday = d === today;
          const on = i === lit;
          const n = Number(d.slice(8));
          return (
            <div
              key={d}
              data-jk-part="day"
              data-date={d}
              data-today={isToday ? '' : undefined}
              data-hot={on ? '' : undefined}
              className="absolute rounded-[10px] transition-colors duration-100 motion-reduce:transition-none"
              style={{
                left: b.x,
                top: b.y,
                width: b.w,
                height: b.h,
                background: on
                  ? 'color-mix(in srgb, var(--acc) 14%, var(--panel2))'
                  : inMonth
                    ? 'var(--panel2)'
                    : 'color-mix(in srgb, var(--panel2) 45%, var(--panel))',
                boxShadow: on
                  ? 'inset 0 0 0 2px var(--acc)'
                  : isToday && view !== 'month'
                    ? TODAY_RING
                    : 'inset 0 0 0 1px var(--pline)',
              }}
            >
              {view === 'month' && (
                <span
                  className={cx(
                    'absolute left-2 top-1.5 grid h-[24px] min-w-[24px] place-items-center rounded-full px-1 text-[14px]',
                    isToday ? 'font-semibold' : inMonth ? 'text-ink' : 'text-[color:var(--mute)]',
                  )}
                  style={isToday ? TODAY_DOT : undefined}
                >
                  {n === 1 ? firstLabel(d) : n}
                </span>
              )}
            </div>
          );
        })}
    </div>
  );
}

interface YearGridProps {
  year: string;
  today: string;
  loc: string;
  counts: Record<string, number>;
  L: CalendarLabels;
  go: (view: CalView, day: string) => void;
}

/**
 * Twelve month cards. The app places the cards and days at fixed pixel offsets, which overlap in a small calendar;
 * here they are CSS grids that share the box: 4 by 3 months, each 7 by 6 days, so they always fit.
 */
function YearGrid({ year, today, loc, counts, L, go }: YearGridProps) {
  return (
    <div
      data-jk-part="year"
      className="absolute grid grid-cols-4 grid-rows-3 gap-6"
      style={{ left: CAL.pad, right: CAL.pad, top: CAL.head, bottom: CAL.pad }}
    >
      {Array.from({ length: 12 }, (_, m) => {
        const ym = `${year}-${String(m + 1).padStart(2, '0')}`;
        const grid = gridDays(ym);
        const total = grid.reduce((a, d) => a + (d.startsWith(ym) ? (counts[d] ?? 0) : 0), 0);
        return (
          <section
            key={ym}
            data-jk-part="month-card"
            data-ym={ym}
            className="pointer-events-none grid min-h-0 min-w-0 grid-rows-[auto_auto_minmax(0,1fr)] rounded-[16px] bg-[color:var(--panel2)] p-2 shadow-[inset_0_0_0_1px_var(--pline)]"
          >
            <div className="flex items-center gap-2 px-1">
              <button
                type="button"
                data-nodrag
                onClick={() => go('month', `${ym}-01`)}
                title={L.openMonth}
                className="focus-ring pointer-events-auto truncate rounded-[8px] px-1.5 py-0.5 text-[19px] font-semibold text-ink hover:bg-[color:var(--panel)]"
              >
                {calFormat(`${ym}-01`, loc, { month: 'long' })}
              </button>
              {total > 0 && (
                <span
                  data-jk-part="month-count"
                  className="text-[13px] font-medium text-[color:var(--acc)]"
                  title={L.notes(total)}
                >
                  {total}
                </span>
              )}
            </div>
            <div
              className="grid grid-cols-7 px-1 pt-1 text-center text-[11px] font-medium text-[color:var(--mute)]"
              aria-hidden="true"
            >
              {grid.slice(0, 7).map((d) => (
                <span key={d}>{calFormat(d, loc, { weekday: 'narrow' })}</span>
              ))}
            </div>
            <div className="grid min-h-0 grid-cols-7 grid-rows-6 px-1">
              {grid.map((d) => {
                if (!d.startsWith(ym)) return <span key={d} />;
                const n = counts[d] ?? 0;
                const isToday = d === today;
                return (
                  <span key={d} className="grid min-h-0 min-w-0 place-items-center [container-type:size]">
                    <button
                      type="button"
                      data-nodrag
                      data-date={d}
                      data-today={isToday ? '' : undefined}
                      onClick={() => go('day', d)}
                      title={n ? L.notes(n) : L.openDay}
                      aria-label={`${calFormat(d, loc, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${n ? `, ${L.notes(n)}` : ''}`}
                      className={cx(
                        'focus-ring pointer-events-auto relative grid h-[min(100cqmin,28px)] w-[min(100cqmin,28px)] place-items-center rounded-full text-[13px]',
                        isToday ? 'font-semibold' : 'text-ink hover:bg-[color:var(--panel)]',
                      )}
                      style={isToday ? TODAY_DOT : undefined}
                    >
                      {Number(d.slice(8))}
                      {n > 0 && !isToday && (
                        <i
                          data-jk-part="dot"
                          className="absolute bottom-[2px] h-[5px] w-[5px] rounded-full bg-[color:var(--acc)]"
                        />
                      )}
                    </button>
                  </span>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
