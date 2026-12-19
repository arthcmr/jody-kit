import { useEffect, useId, useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { IconChevronLeft, IconChevronRight } from '../icons';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import {
  addDays,
  addMonths,
  clampISO,
  endOfWeek,
  formatDateLong,
  formatMonth,
  fromISO,
  monthMatrix,
  startOfMonth,
  startOfWeek,
  todayISO,
  weekdayNames,
  type ISODate,
  type WeekStart,
} from './dateMath';

/** What a day cell knows about itself, for `renderDay`. */
export interface DayState {
  /** The day. */
  iso: ISODate;
  /** True for today. */
  today: boolean;
  /** True when this is the selected day. */
  selected: boolean;
  /** True when it cannot be chosen (outside min and max, or `isDisabled`). */
  disabled: boolean;
  /** True for a day from the neighbouring months. */
  outside: boolean;
  /** True between the range ends (and on them). */
  inRange: boolean;
}

export interface MonthGridProps {
  /** Any day in the month to show (controlled). Stored as the first of that month. */
  month?: ISODate;
  /** Initial month when uncontrolled (default: the value's month, else today's). */
  defaultMonth?: ISODate;
  /** Called with the first day of the month when the view changes (buttons, PageUp, PageDown, arrows past the edge). */
  onMonthChange?: (month: ISODate) => void;
  /** The selected day. */
  value?: ISODate | null;
  /** Called when a day is chosen with a click, Enter or Space. */
  onSelect?: (iso: ISODate) => void;
  /** Earliest day that can be chosen. */
  min?: ISODate | null;
  /** Latest day that can be chosen. */
  max?: ISODate | null;
  /** Extra rule for days that cannot be chosen. */
  isDisabled?: (iso: ISODate) => boolean;
  /** First day of the week, 0 Sunday to 6 Saturday (default 0). */
  weekStartsOn?: WeekStart;
  /** BCP 47 locale for names (default: the browser's). */
  locale?: string;
  /** Start of a highlighted range. */
  rangeStart?: ISODate | null;
  /** End of a highlighted range. */
  rangeEnd?: ISODate | null;
  /** While a range is being picked: the day under the pointer or keyboard, shown as a provisional end. */
  previewEnd?: ISODate | null;
  /** Called when the pointer or keyboard focus moves over a day (and with null on leave). */
  onHoverDate?: (iso: ISODate | null) => void;
  /** The day that holds the tab stop (controlled). */
  focusedDate?: ISODate;
  /** Called when keyboard navigation moves the focused day. */
  onFocusedDateChange?: (iso: ISODate) => void;
  /** Move focus to the day on mount. */
  autoFocus?: boolean;
  /** Render the days of the neighbouring months (default true). */
  showOutsideDays?: boolean;
  /** Hide the previous month button (for the right month of a two month view). */
  hidePrev?: boolean;
  /** Hide the next month button. */
  hideNext?: boolean;
  /** Custom content of a day cell, for example event dots. Default: the day number. */
  renderDay?: (state: DayState) => ReactNode;
  /** Give the tab stop to the focused day only: no stop when that day is in another month (for linked grids). */
  strictStop?: boolean;
  /** Today, injectable for tests and stories. */
  today?: ISODate;
  /** Visible strings. */
  labels?: { prev?: string; next?: string };
  /** Classes for the root. */
  className?: string;
}

/**
 * Month grid following the ARIA grid pattern for date pickers. Arrow keys move by day and week, Home and End to the ends of
 * the week, PageUp and PageDown by month (Shift for a year); Enter or Space chooses. No date library: days are `YYYY-MM-DD`.
 */
export function MonthGrid({
  month: monthProp,
  defaultMonth,
  onMonthChange,
  value = null,
  onSelect,
  min,
  max,
  isDisabled,
  weekStartsOn = 0,
  locale,
  rangeStart,
  rangeEnd,
  previewEnd,
  onHoverDate,
  focusedDate: focusProp,
  onFocusedDateChange,
  autoFocus,
  showOutsideDays = true,
  hidePrev,
  hideNext,
  renderDay,
  strictStop,
  today: todayProp,
  labels,
  className,
}: MonthGridProps) {
  const today = todayProp ?? todayISO();
  const [view, setView] = useControllable<ISODate>({
    value: monthProp ? startOfMonth(monthProp) : undefined,
    defaultValue: startOfMonth(defaultMonth ?? value ?? today),
    onChange: onMonthChange,
  });
  const [focus, setFocus] = useControllable<ISODate>({
    value: focusProp,
    defaultValue: clampISO(value ?? today, min, max),
    onChange: onFocusedDateChange,
  });
  const root = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const year = Number(view.slice(0, 4));
  const month0 = Number(view.slice(5, 7)) - 1;
  const weeks = useMemo(() => monthMatrix(year, month0, weekStartsOn), [year, month0, weekStartsOn]);
  const names = useMemo(() => weekdayNames(locale, weekStartsOn, 'short'), [locale, weekStartsOn]);
  const longNames = useMemo(() => weekdayNames(locale, weekStartsOn, 'long'), [locale, weekStartsOn]);
  const off = (iso: ISODate) => !!((min && iso < min) || (max && iso > max) || isDisabled?.(iso));
  const inView = (iso: ISODate) => iso.slice(0, 7) === view.slice(0, 7);

  // The roving tab stop is the focused day when it is on screen, else the same day number, else the first of the month.
  const stop = useMemo(() => {
    if (inView(focus)) return focus;
    if (strictStop) return null;
    const last = Number(addDays(addMonths(view, 1), -1).slice(8, 10));
    return `${view.slice(0, 7)}-${String(Math.min(Number(focus.slice(8, 10)), last)).padStart(2, '0')}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, view, strictStop]);

  const scope = () => root.current?.closest<HTMLElement>('[data-jk-calendar]') ?? root.current;
  useEffect(() => {
    const s = scope();
    if (!s || s.dataset.jkKb !== '1') return;
    const btn = stop ? root.current?.querySelector<HTMLElement>(`[data-iso="${stop}"]`) : null;
    if (btn) {
      btn.focus();
      delete s.dataset.jkKb;
    }
  });
  useEffect(() => {
    if (autoFocus && stop) root.current?.querySelector<HTMLElement>(`[data-iso="${stop}"]`)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moveTo = (iso: ISODate) => {
    const next = clampISO(iso, min, max);
    const s = scope();
    if (s) s.dataset.jkKb = '1';
    setFocus(next);
    if (startOfMonth(next) !== view) setView(startOfMonth(next));
    onHoverDate?.(next);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-iso]');
    if (!t || e.altKey || e.ctrlKey || e.metaKey) return;
    const cur = t.dataset.iso!;
    let next: ISODate | null = null;
    switch (e.key) {
      case 'ArrowLeft':
        next = addDays(cur, -1);
        break;
      case 'ArrowRight':
        next = addDays(cur, 1);
        break;
      case 'ArrowUp':
        next = addDays(cur, -7);
        break;
      case 'ArrowDown':
        next = addDays(cur, 7);
        break;
      case 'Home':
        next = startOfWeek(cur, weekStartsOn);
        break;
      case 'End':
        next = endOfWeek(cur, weekStartsOn);
        break;
      case 'PageUp':
        next = addMonths(cur, e.shiftKey ? -12 : -1);
        break;
      case 'PageDown':
        next = addMonths(cur, e.shiftKey ? 12 : 1);
        break;
    }
    if (next) {
      e.preventDefault();
      moveTo(next);
    }
  };
  const shift = (n: number) => setView(startOfMonth(addMonths(view, n)));
  const lo =
    rangeStart && (rangeEnd ?? previewEnd)
      ? rangeStart < (rangeEnd ?? previewEnd)!
        ? rangeStart
        : (rangeEnd ?? previewEnd)!
      : null;
  const hi =
    rangeStart && (rangeEnd ?? previewEnd)
      ? rangeStart < (rangeEnd ?? previewEnd)!
        ? (rangeEnd ?? previewEnd)!
        : rangeStart
      : null;
  const navBtn =
    'grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-panel2 hover:text-ink focus-ring touch:h-11 touch:w-11';
  return (
    <div ref={root} data-jk="month-grid" data-month={view} className={cx('w-[266px] select-none', className)}>
      <div className="mb-1 flex items-center justify-between px-0.5">
        {hidePrev ? (
          <span className="h-8 w-8" />
        ) : (
          <button
            type="button"
            className={navBtn}
            aria-label={labels?.prev ?? 'Previous month'}
            onClick={() => shift(-1)}
          >
            <IconChevronLeft size={16} />
          </button>
        )}
        <div id={titleId} aria-live="polite" className="text-[14px] font-semibold text-ink">
          {formatMonth(locale, year, month0)}
        </div>
        {hideNext ? (
          <span className="h-8 w-8" />
        ) : (
          <button type="button" className={navBtn} aria-label={labels?.next ?? 'Next month'} onClick={() => shift(1)}>
            <IconChevronRight size={16} />
          </button>
        )}
      </div>
      <div role="grid" aria-labelledby={titleId} onKeyDown={onKeyDown} onMouseLeave={() => onHoverDate?.(null)}>
        <div role="row" className="grid grid-cols-7">
          {names.map((n, i) => (
            <div
              key={i}
              role="columnheader"
              aria-label={longNames[i]}
              className="grid h-8 place-items-center text-[12px] font-medium text-mute"
            >
              {n}
            </div>
          ))}
        </div>
        {weeks.map((w, r) => (
          <div key={r} role="row" className="grid grid-cols-7">
            {w.map((iso) => {
              const outside = !inView(iso);
              if (outside && !showOutsideDays) return <div key={iso} role="gridcell" className="h-9" />;
              const disabled = off(iso);
              const selected = iso === value;
              const inRange = !!lo && !!hi && iso >= lo && iso <= hi;
              const edge = inRange && (iso === lo || iso === hi);
              const state: DayState = { iso, today: iso === today, selected, disabled, outside, inRange };
              return (
                <div
                  key={iso}
                  role="gridcell"
                  aria-selected={selected || (inRange && edge) || undefined}
                  className={cx(
                    'grid h-9 place-items-center',
                    inRange && !edge && 'bg-acc-soft',
                    inRange && iso === lo && 'rounded-l-[10px]',
                    inRange && iso === hi && 'rounded-r-[10px]',
                    inRange && iso === lo && iso === hi && 'rounded-[10px]',
                  )}
                >
                  <button
                    type="button"
                    data-jk-day=""
                    data-iso={iso}
                    tabIndex={iso === stop ? 0 : -1}
                    aria-label={formatDateLong(iso, locale)}
                    aria-current={state.today ? 'date' : undefined}
                    aria-disabled={disabled || undefined}
                    data-today={state.today || undefined}
                    data-selected={selected || edge || undefined}
                    data-outside={outside || undefined}
                    onClick={() => {
                      if (disabled) return;
                      setFocus(iso);
                      if (outside) setView(startOfMonth(iso));
                      onSelect?.(iso);
                    }}
                    onMouseEnter={() => onHoverDate?.(iso)}
                    className={cx(
                      'grid h-9 w-9 place-items-center rounded-[10px] text-[13.5px] tabular-nums transition-colors touch:h-11 touch:w-11',
                      'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc',
                      selected || edge ? 'bg-inkp font-semibold text-panel' : 'text-ink hover:bg-panel2',
                      inRange && !edge && 'hover:bg-acc-soft',
                      state.today &&
                        !selected &&
                        !edge &&
                        'font-semibold text-acc-ink shadow-[inset_0_0_0_1px_var(--acc)]',
                      outside && !selected && !edge && 'text-mute',
                      disabled && 'cursor-not-allowed text-mute line-through hover:bg-transparent',
                    )}
                  >
                    {renderDay ? renderDay(state) : fromISO(iso)!.getDate()}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
