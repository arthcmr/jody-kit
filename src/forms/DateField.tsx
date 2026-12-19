import { forwardRef, useRef, useState, type KeyboardEvent } from 'react';
import { Calendar } from 'lucide-react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { Popover } from '../overlays';
import { useControlProps } from './fieldContext';
import {
  datePlaceholder,
  formatDate,
  fromISO,
  isISO,
  parseDateInput,
  todayISO,
  type ISODate,
  type WeekStart,
} from './dateMath';
import { MonthGrid } from './MonthGrid';

export interface DateFieldProps {
  /** Controlled day as `YYYY-MM-DD`, or null when empty. */
  value?: ISODate | null;
  /** Initial day when uncontrolled. */
  defaultValue?: ISODate | null;
  /** Called with the new day, or null when the text is cleared. */
  onChange?: (value: ISODate | null) => void;
  /** Earliest day that can be chosen. */
  min?: ISODate | null;
  /** Latest day that can be chosen. */
  max?: ISODate | null;
  /** Extra rule for days that cannot be chosen. */
  isDisabled?: (iso: ISODate) => boolean;
  /** First day of the week, 0 Sunday to 6 Saturday (default 0). */
  weekStartsOn?: WeekStart;
  /** BCP 47 locale for names, order and parsing (default: the browser's). */
  locale?: string;
  /** Placeholder (default built from the locale, for example MM/DD/YYYY). */
  placeholder?: string;
  /** Accessible name when there is no surrounding Field label. */
  label?: string;
  /** Disables the field. */
  disabled?: boolean;
  /** Marks the field invalid. */
  'aria-invalid'?: boolean;
  /** Called when the text could not be read as an allowed day (on blur, before it reverts). */
  onInvalidInput?: (text: string) => void;
  /** Id of the text input. */
  id?: string;
  /** Submitted form field name; the ISO day goes in a hidden input. */
  name?: string;
  /** Today, injectable for tests and stories. */
  today?: ISODate;
  /** Visible strings. */
  labels?: { open?: string; prev?: string; next?: string };
  /** Classes for the wrapper. */
  className?: string;
}

/**
 * Text field with a calendar popover. Type a day in the locale's order (12/18/2026, 18.12.2026, Dec 18 2026) and press Enter
 * or leave; or press the calendar button or ArrowDown to open the month grid and pick with the keyboard.
 */
export const DateField = forwardRef<HTMLInputElement, DateFieldProps>(function DateField(
  {
    value: valueProp,
    defaultValue = null,
    onChange,
    min,
    max,
    isDisabled,
    weekStartsOn = 0,
    locale,
    placeholder,
    label,
    disabled: disabledProp,
    onInvalidInput,
    name,
    today,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const c = useControlProps({ id: rest.id, 'aria-invalid': rest['aria-invalid'], disabled: disabledProp });
  const [value, setValue] = useControllable<ISODate | null>({ value: valueProp, defaultValue, onChange });
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const merged = useMergedRefs<HTMLInputElement>(ref, input);
  const allowed = (iso: ISODate) => !((min && iso < min) || (max && iso > max) || isDisabled?.(iso));
  const shown = draft ?? (value ? formatDate(value, locale) : '');

  const commit = (text: string, blur: boolean) => {
    const t = text.trim();
    if (!t) {
      setDraft(null);
      setBad(false);
      setValue(null);
      return;
    }
    const iso = parseDateInput(t, locale, (today ? fromISO(today) : null) ?? undefined);
    if (iso && allowed(iso)) {
      setValue(iso);
      setDraft(null);
      setBad(false);
    } else if (blur) {
      onInvalidInput?.(t);
      setDraft(null);
      setBad(false);
    } else setBad(true);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && draft !== null) {
      e.preventDefault();
      commit(draft, false);
    } else if (e.key === 'ArrowDown' && !c.disabled) {
      e.preventDefault();
      setOpen(true);
    } else if (e.key === 'Escape' && draft !== null) {
      e.preventDefault();
      e.stopPropagation();
      setDraft(null);
      setBad(false);
    }
  };
  const invalid = bad || c['aria-invalid'];
  return (
    <div ref={wrap} data-jk="date-field" className={cx('relative', className)}>
      <input
        ref={merged}
        id={c.id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        aria-describedby={c['aria-describedby']}
        aria-invalid={invalid ? true : undefined}
        required={c.required}
        disabled={c.disabled}
        placeholder={placeholder ?? datePlaceholder(locale)}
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
        aria-label={labels?.open ?? 'Open calendar'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="focus-ring absolute right-1 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-ink-3 hover:bg-panel2 hover:text-ink disabled:opacity-40 touch:h-9 touch:w-9"
      >
        <Calendar size={16} />
      </button>
      {name && <input type="hidden" name={name} value={value ?? ''} />}
      <Popover
        open={open}
        onOpenChange={setOpen}
        anchor={wrap}
        title={label ?? 'Calendar'}
        placement="bottom-start"
        initialFocus='[data-jk-day][tabindex="0"]'
        sheetOnPhone
      >
        <div data-jk-calendar="" className="flex justify-center">
          <MonthGrid
            value={value && isISO(value) ? value : null}
            min={min}
            max={max}
            isDisabled={isDisabled}
            weekStartsOn={weekStartsOn}
            locale={locale}
            today={today ?? todayISO()}
            labels={labels}
            onSelect={(iso) => {
              setValue(iso);
              setDraft(null);
              setBad(false);
              setOpen(false);
            }}
          />
        </div>
      </Popover>
    </div>
  );
});
