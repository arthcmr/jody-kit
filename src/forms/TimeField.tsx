import { forwardRef, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Clock } from 'lucide-react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { Popover } from '../overlays';
import { useControlProps } from './fieldContext';
import {
  formatTime,
  isISOTime,
  minutesToTime,
  parseTimeInput,
  timeToMinutes,
  uses12Hour,
  type ISOTime,
} from './dateMath';

export interface TimeFieldProps {
  /** Controlled time as `HH:mm` (24 hours), or null when empty. */
  value?: ISOTime | null;
  /** Initial time when uncontrolled. */
  defaultValue?: ISOTime | null;
  /** Called with the new time, or null when the text is cleared. */
  onChange?: (value: ISOTime | null) => void;
  /** Minutes between the suggestions in the list and one ArrowUp or ArrowDown step (default 15). */
  step?: number;
  /** Earliest time that can be chosen. */
  min?: ISOTime;
  /** Latest time that can be chosen. */
  max?: ISOTime;
  /** BCP 47 locale for display (default: the browser's). */
  locale?: string;
  /** Force a 12 or 24 hour display (default: the locale's). */
  hour12?: boolean;
  /** Placeholder (default `9:00 AM` or `09:00`). */
  placeholder?: string;
  /** Accessible name when there is no surrounding Field label. */
  label?: string;
  /** Disables the field. */
  disabled?: boolean;
  /** Marks the field invalid. */
  'aria-invalid'?: boolean;
  /** Called when the text could not be read as an allowed time (on blur, before it reverts). */
  onInvalidInput?: (text: string) => void;
  /** Id of the text input. */
  id?: string;
  /** Submitted form field name; `HH:mm` goes in a hidden input. */
  name?: string;
  /** Visible strings. */
  labels?: { open?: string; list?: string };
  /** Classes for the wrapper. */
  className?: string;
}

/**
 * Time text field. Type 9, 930, 9:30 pm or 21:30; ArrowUp and ArrowDown step by `step` minutes; the clock button (or Alt and
 * ArrowDown) opens a list of times to pick with the arrow keys.
 */
export const TimeField = forwardRef<HTMLInputElement, TimeFieldProps>(function TimeField(
  {
    value: valueProp,
    defaultValue = null,
    onChange,
    step = 15,
    min = '00:00',
    max = '23:59',
    locale,
    hour12,
    placeholder,
    label,
    disabled: disabledProp,
    onInvalidInput,
    name,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const c = useControlProps({ id: rest.id, 'aria-invalid': rest['aria-invalid'], disabled: disabledProp });
  const [value, setValue] = useControllable<ISOTime | null>({ value: valueProp, defaultValue, onChange });
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement | null>(null);
  const list = useRef<HTMLUListElement | null>(null);
  const merged = useMergedRefs<HTMLInputElement>(ref);
  const h12 = hour12 ?? uses12Hour(locale);
  const lo = timeToMinutes(min);
  const hi = timeToMinutes(max);
  const allowed = (t: ISOTime) => timeToMinutes(t) >= lo && timeToMinutes(t) <= hi;
  const times = useMemo(() => {
    const out: ISOTime[] = [];
    for (let m = Math.ceil(lo / step) * step; m <= hi; m += step) out.push(minutesToTime(m));
    return out;
  }, [lo, hi, step]);
  const shown = draft ?? (value ? formatTime(value, locale, h12) : '');

  const commit = (text: string, blur: boolean) => {
    const t = text.trim();
    if (!t) {
      setDraft(null);
      setBad(false);
      setValue(null);
      return;
    }
    const parsed = parseTimeInput(t);
    if (parsed && allowed(parsed)) {
      setValue(parsed);
      setDraft(null);
      setBad(false);
    } else if (blur) {
      onInvalidInput?.(t);
      setDraft(null);
      setBad(false);
    } else setBad(true);
  };
  const nudge = (dir: 1 | -1) => {
    const base = value && isISOTime(value) ? timeToMinutes(value) : dir > 0 ? lo - step : hi + step;
    const aligned = dir > 0 ? Math.floor(base / step) * step + step : Math.ceil(base / step) * step - step;
    const next = Math.min(hi, Math.max(lo, aligned));
    setDraft(null);
    setValue(minutesToTime(next));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && e.altKey) {
      e.preventDefault();
      setOpen(true);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      nudge(e.key === 'ArrowUp' ? 1 : -1);
    } else if (e.key === 'Enter' && draft !== null) {
      e.preventDefault();
      commit(draft, false);
    } else if (e.key === 'Escape' && draft !== null) {
      e.preventDefault();
      e.stopPropagation();
      setDraft(null);
      setBad(false);
    }
  };
  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const items = [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const to = (n: number) => (e.preventDefault(), items[Math.max(0, Math.min(items.length - 1, n))]?.focus());
    if (e.key === 'ArrowDown') to(i + 1);
    else if (e.key === 'ArrowUp') to(i - 1);
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(items.length - 1);
    else if (e.key === 'PageDown') to(i + 8);
    else if (e.key === 'PageUp') to(i - 8);
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.click();
    }
  };
  const near = value ?? times[0];
  const invalid = bad || c['aria-invalid'];
  return (
    <div ref={wrap} data-jk="time-field" className={cx('relative', className)}>
      <input
        ref={merged}
        id={c.id}
        type="text"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        aria-describedby={c['aria-describedby']}
        aria-invalid={invalid ? true : undefined}
        required={c.required}
        disabled={c.disabled}
        placeholder={placeholder ?? formatTime('09:00', locale, h12)}
        value={shown}
        onChange={(e) => {
          setDraft(e.target.value);
          setBad(false);
        }}
        onBlur={() => draft !== null && commit(draft, true)}
        onKeyDown={onKeyDown}
        className="jk-input ui-input h-9 w-full pr-10 touch:h-10"
      />
      <button
        type="button"
        disabled={c.disabled}
        aria-label={labels?.open ?? 'Choose a time'}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="focus-ring absolute right-1 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-ink-3 hover:bg-panel2 hover:text-ink disabled:opacity-40 touch:h-9 touch:w-9"
      >
        <Clock size={16} />
      </button>
      {name && <input type="hidden" name={name} value={value ?? ''} />}
      <Popover
        open={open}
        onOpenChange={setOpen}
        anchor={wrap}
        matchWidth
        variant="plain"
        title={label ?? labels?.list ?? 'Times'}
        initialFocus='[role="option"][data-near="true"]'
        className="max-h-[260px]"
        sheetOnPhone
      >
        <ul
          ref={list}
          role="listbox"
          aria-label={label ?? labels?.list ?? 'Times'}
          onKeyDown={onListKey}
          className="m-0 list-none p-1"
        >
          {times.map((t) => {
            const on = t === value;
            const closest = value
              ? timeToMinutes(t) <= timeToMinutes(value) && timeToMinutes(t) + step > timeToMinutes(value)
              : t === near;
            return (
              <li
                key={t}
                role="option"
                aria-selected={on}
                tabIndex={-1}
                data-near={closest || undefined}
                onClick={() => {
                  setValue(t);
                  setDraft(null);
                  setBad(false);
                  setOpen(false);
                }}
                className={cx(
                  'flex min-h-9 cursor-pointer items-center rounded-[9px] px-2.5 text-[14px] tabular-nums text-ink outline-none touch:min-h-11',
                  'hover:bg-panel2 focus-visible:bg-panel2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-acc',
                  on && 'bg-acc-soft font-medium text-acc-ink',
                )}
              >
                {formatTime(t, locale, h12)}
              </li>
            );
          })}
        </ul>
      </Popover>
    </div>
  );
});
