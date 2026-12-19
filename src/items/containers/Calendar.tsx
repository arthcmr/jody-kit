import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import type { DropPreview, Item } from '../../board/core/types';
import type { WidgetRenderProps } from '../../board/react/defs';
import { CAL, addMonths, calCellBox, gridDays, setMonthOps } from '../../board/core/layout/calendar';
import { reds } from '../../tokens/palette';
import { cx } from '../../internal/cx';
import { useDropPreview, useToday } from './context';
import { ON_TINT } from './tones';
import type { CalendarItem } from './types';

export interface CalendarLabels {
  days: readonly string[];
  subtitle: string;
  moveHint: string;
  prev: string;
  next: string;
  today: string;
  /** Month heading. Default: "December 2026" in `locale`. */
  month?: (ym: string) => string;
  /** The 1st of a month in a cell. Default "Dec 1" in `locale`. */
  first?: (ymd: string) => string;
}

export const CALENDAR_LABELS: CalendarLabels = {
  days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  subtitle: 'Put a note on a day: Jody takes it on that day.',
  moveHint: 'Drag to move it, with its notes',
  prev: 'Previous month',
  next: 'Next month',
  today: 'Today',
};

export interface CalendarProps extends WidgetRenderProps<CalendarItem> {
  /** Drop preview (its `slot` is the day 'YYYY-MM-DD'). Default: read from ContainerViewProvider. */
  drop?: DropPreview | null;
  /** Today 'YYYY-MM-DD'. Default: provider, else the host clock. */
  today?: string;
  /** Notes on this calendar (items whose `data.cal.id` is this calendar); they move to their days when the month changes. Default `api.children`. */
  notes?: Item[];
  /** Locale for the month names. Default the host's. */
  locale?: string;
  labels?: Partial<CalendarLabels>;
  className?: string;
}

const at12 = (ymd: string) => new Date(`${ymd}T12:00:00`);

/**
 * The calendar template (templates/Calendar.jsx): a month in the board's theme, six weeks from the Sunday on or before
 * the 1st. The header is the handle; the arrows and Today change the month. Notes on days are board items placed by
 * the core `calendar` layout; the day under a dragged note lights up.
 */
export function Calendar({ item, api, drop, today: todayProp, notes, locale, labels: lp, className }: CalendarProps) {
  const L = { ...CALENDAR_LABELS, ...lp };
  const month = item.data.month;
  const days = gridDays(month);
  const today = useToday(todayProp);
  const pv = useDropPreview(item.id, drop);
  const lit = pv && typeof pv.slot === 'string' ? days.indexOf(pv.slot) : -1;
  const monthLabel =
    L.month ?? ((ym: string) => at12(`${ym}-01`).toLocaleDateString(locale, { month: 'long', year: 'numeric' }));
  const firstLabel = L.first ?? ((d: string) => at12(d).toLocaleDateString(locale, { month: 'short', day: 'numeric' }));
  const go = (ym: string) => {
    if (ym !== month) api.apply(setMonthOps(item, ym, notes ?? api.children), 'Change month');
  };
  const nav =
    'focus-ring pointer-events-auto grid h-10 w-10 place-items-center rounded-[10px] text-ink-2 hover:bg-[color:var(--panel2)]';
  return (
    <div
      data-jk="calendar"
      data-card="zone"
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
        <CalendarDays size={26} className="text-ink-2" aria-hidden="true" />
        <div className="min-w-0">
          <b data-jk-part="month" className="block text-[30px] font-semibold leading-tight text-ink">
            {monthLabel(month)}
          </b>
          <span className="block text-[14px] text-[color:var(--mute)]">{L.subtitle}</span>
        </div>
        <span className="flex-1" />
        <button type="button" data-nodrag className={nav} onClick={() => go(addMonths(month, -1))} aria-label={L.prev}>
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          data-nodrag
          className="focus-ring pointer-events-auto h-10 rounded-[10px] px-3.5 text-[15px] font-medium text-ink-2 hover:bg-[color:var(--panel2)]"
          onClick={() => go(today.slice(0, 7))}
        >
          {L.today}
        </button>
        <button type="button" data-nodrag className={nav} onClick={() => go(addMonths(month, 1))} aria-label={L.next}>
          <ChevronRight size={20} />
        </button>
      </div>
      {L.days.map((d, i) => {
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
      {days.map((d, i) => {
        const b = calCellBox(item, i);
        const inMonth = d.startsWith(month);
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
              boxShadow: on ? 'inset 0 0 0 2px var(--acc)' : 'inset 0 0 0 1px var(--pline)',
            }}
          >
            <span
              className={cx(
                'absolute left-2 top-1.5 grid h-[24px] min-w-[24px] place-items-center rounded-full px-1 text-[14px]',
                isToday ? 'font-semibold' : inMonth ? 'text-ink' : 'text-[color:var(--mute)]',
              )}
              style={isToday ? { background: reds.today, color: ON_TINT } : undefined}
            >
              {n === 1 ? firstLabel(d) : n}
            </span>
          </div>
        );
      })}
    </div>
  );
}
