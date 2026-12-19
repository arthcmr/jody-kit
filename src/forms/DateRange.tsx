import { forwardRef, useRef, useState, type KeyboardEvent } from 'react';
import { Calendar } from 'lucide-react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useIsPhone } from '../internal/media';
import { Popover } from '../overlays';
import { useControlProps } from './fieldContext';
import {
  addMonths,
  clampISO,
  datePlaceholder,
  formatDate,
  fromISO,
  parseDateInput,
  startOfMonth,
  todayISO,
  withMonth,
  type ISODate,
  type WeekStart,
} from './dateMath';
import { MonthGrid } from './MonthGrid';

/** A range of days. `end` is null while only the start is chosen. */
export interface DateRangeValue {
  /** First day, or null. */
  start: ISODate | null;
  /** Last day (inclusive), or null. */
  end: ISODate | null;
}

export interface DateRangeProps {
  /** Controlled range. */
  value?: DateRangeValue;
  /** Initial range when uncontrolled. */
  defaultValue?: DateRangeValue;
  /** Called with the new range. A click on the first day gives `{ start, end: null }`; the second click completes it. */
  onChange?: (value: DateRangeValue) => void;
  /** Earliest day that can be chosen. */
  min?: ISODate | null;
  /** Latest day that can be chosen. */
  max?: ISODate | null;
  /** Extra rule for days that cannot be chosen. */
  isDisabled?: (iso: ISODate) => boolean;
  /** First day of the week, 0 Sunday to 6 Saturday (default 0). */
  weekStartsOn?: WeekStart;
  /** BCP 47 locale (default: the browser's). */
  locale?: string;
  /** Accessible name of the pair of fields. */
  label?: string;
  /** Names of the two text fields. */
  fieldLabels?: [string, string];
  /** Disables both fields. */
  disabled?: boolean;
  /** Marks the fields invalid. */
  'aria-invalid'?: boolean;
  /** Id of the start field (a surrounding Field supplies it). */
  id?: string;
  /** Today, injectable for tests and stories. */
  today?: ISODate;
  /** Visible strings. */
  labels?: { to?: string; open?: string; prev?: string; next?: string };
  /** Classes for the wrapper. */
  className?: string;
}

const EMPTY: DateRangeValue = { start: null, end: null };

/**
 * Two day fields and a two-month calendar popover (one month on phones). Pick the first day, then the last; the days in
 * between are shaded as you move. Ends typed or picked out of order are swapped.
 */
export const DateRange = forwardRef<HTMLDivElement, DateRangeProps>(function DateRange(
  {
    value: valueProp,
    defaultValue = EMPTY,
    onChange,
    min,
    max,
    isDisabled,
    weekStartsOn = 0,
    locale,
    label,
    fieldLabels = ['Start date', 'End date'],
    disabled: disabledProp,
    today: todayProp,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const c = useControlProps({ id: rest.id, 'aria-invalid': rest['aria-invalid'], disabled: disabledProp });
  const today = todayProp ?? todayISO();
  const [value, setValue] = useControllable<DateRangeValue>({ value: valueProp, defaultValue, onChange });
  const [drafts, setDrafts] = useState<[string | null, string | null]>([null, null]);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<ISODate | null>(null);
  const [hover, setHover] = useState<ISODate | null>(null);
  const phone = useIsPhone();
  const [base, setBase] = useState<ISODate>(() => startOfMonth(value.start ?? today));
  const [focus, setFocus] = useState<ISODate>(() => clampISO(value.start ?? today, min, max));
  const wrap = useRef<HTMLDivElement | null>(null);
  const L = { to: 'to', open: 'Open calendar', ...labels };
  const allowed = (iso: ISODate) => !((min && iso < min) || (max && iso > max) || isDisabled?.(iso));

  const emit = (a: ISODate | null, b: ISODate | null) => {
    if (a && b && b < a) [a, b] = [b, a];
    setValue({ start: a, end: b });
  };
  const commit = (which: 0 | 1, text: string) => {
    const t = text.trim();
    const next = [...drafts] as [string | null, string | null];
    next[which] = null;
    setDrafts(next);
    if (!t) return which === 0 ? emit(null, value.end) : emit(value.start, null);
    const iso = parseDateInput(t, locale, fromISO(today) ?? undefined);
    if (!iso || !allowed(iso)) return;
    which === 0 ? emit(iso, value.end) : emit(value.start, iso);
  };
  const open_ = (v: boolean) => {
    setOpen(v);
    if (v) {
      const b = startOfMonth(value.start ?? today);
      setBase(b);
      setFocus(clampISO(value.start ?? today, min, max));
      setPending(null);
    }
  };
  const pick = (iso: ISODate) => {
    if (!pending) {
      setPending(iso);
      setValue({ start: iso, end: null });
    } else {
      emit(pending, iso);
      setPending(null);
      setOpen(false);
    }
  };
  const nav = (m: ISODate, slot: 0 | 1) => {
    const nb = slot === 0 ? m : addMonths(m, -1);
    const mine = phone ? [base] : [base, addMonths(base, 1)];
    if (mine.includes(m)) return;
    setBase(nb);
    const visible = phone ? [nb] : [nb, addMonths(nb, 1)];
    if (!visible.includes(startOfMonth(focus))) setFocus(withMonth(focus, nb));
  };
  const field = (which: 0 | 1) => {
    const iso = which === 0 ? value.start : value.end;
    const shown = drafts[which] ?? (iso ? formatDate(iso, locale) : '');
    return (
      <input
        id={which === 0 ? c.id : undefined}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        aria-label={fieldLabels[which]}
        aria-describedby={c['aria-describedby']}
        aria-invalid={c['aria-invalid']}
        disabled={c.disabled}
        placeholder={datePlaceholder(locale)}
        value={shown}
        onChange={(e) => setDrafts((d) => (which === 0 ? [e.target.value, d[1]] : [d[0], e.target.value]))}
        onBlur={() => drafts[which] !== null && commit(which, drafts[which]!)}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === 'Enter' && drafts[which] !== null) (e.preventDefault(), commit(which, drafts[which]!));
          else if (e.key === 'ArrowDown' && !c.disabled) (e.preventDefault(), open_(true));
          else if (e.key === 'Escape' && drafts[which] !== null)
            (e.preventDefault(), e.stopPropagation(), setDrafts([null, null]));
        }}
        className="jk-input ui-input h-9 min-w-0 flex-1 touch:h-10"
      />
    );
  };
  const grid = (slot: 0 | 1) => (
    <MonthGrid
      key={slot}
      month={slot === 0 ? base : addMonths(base, 1)}
      onMonthChange={(m) => nav(m, slot)}
      value={null}
      rangeStart={value.start}
      rangeEnd={pending ? null : value.end}
      previewEnd={pending ? hover : null}
      onHoverDate={setHover}
      focusedDate={focus}
      onFocusedDateChange={setFocus}
      strictStop={!phone}
      min={min}
      max={max}
      isDisabled={isDisabled}
      weekStartsOn={weekStartsOn}
      locale={locale}
      today={today}
      labels={labels}
      showOutsideDays={phone}
      hidePrev={!phone && slot === 1}
      hideNext={!phone && slot === 0}
      onSelect={pick}
    />
  );
  return (
    <div
      ref={(el) => {
        wrap.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
      role="group"
      aria-label={label}
      aria-labelledby={label ? undefined : c.labelId}
      data-jk="date-range"
      className={cx('flex items-center gap-2', className)}
    >
      {field(0)}
      <span className="flex-none text-[13px] text-ink-3">{L.to}</span>
      {field(1)}
      <button
        type="button"
        disabled={c.disabled}
        aria-label={L.open}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => open_(!open)}
        className="focus-ring grid h-9 w-9 flex-none place-items-center rounded-lg text-ink-3 hover:bg-panel2 hover:text-ink disabled:opacity-40 touch:h-10 touch:w-10"
      >
        <Calendar size={16} />
      </button>
      <Popover
        open={open}
        onOpenChange={open_}
        anchor={wrap}
        title={label ?? 'Calendar'}
        initialFocus='[data-jk-day][tabindex="0"]'
        sheetOnPhone
      >
        <div data-jk-calendar="" className="flex gap-4">
          {grid(0)}
          {!phone && grid(1)}
        </div>
      </Popover>
    </div>
  );
});
