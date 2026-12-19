import { forwardRef, useState, type KeyboardEvent } from 'react';
import { IconPlus } from '../icons';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { useControlProps } from './fieldContext';
import { clamp, decimals, snap } from './rangeMath';

export interface NumberStepperProps {
  /** Controlled value; `null` means empty (shows the placeholder). */
  value?: number | null;
  /** Initial value when uncontrolled. */
  defaultValue?: number | null;
  /** Called with the committed number, or `null` when emptied and `allowEmpty` is on. */
  onChange?: (value: number | null) => void;
  /** Lowest value. */
  min?: number;
  /** Highest value. */
  max?: number;
  /** Amount of one step (default 1). Typed values snap to it only when `snapToStep` is on. */
  step?: number;
  /** Amount of a big step: PageUp, PageDown and Shift with the arrows (default 10 times `step`). */
  bigStep?: number;
  /** Round typed values to the step grid. */
  snapToStep?: boolean;
  /** Allow an empty value (for "Auto"). */
  allowEmpty?: boolean;
  /** Where the first step starts from when empty (default `min` or 0). */
  startAt?: number;
  /** Shown when empty. */
  placeholder?: string;
  /** Unit text after the number, for example `px`. */
  suffix?: string;
  /** Accessible name. Required unless a surrounding Field labels it. */
  label?: string;
  /** `sm` 32px (the sticky bar) or `md` 36px. */
  size?: 'sm' | 'md';
  /** Disables the control. */
  disabled?: boolean;
  /** Marks the control invalid. */
  'aria-invalid'?: boolean;
  /** Id of the text input. */
  id?: string;
  /** Visible strings. */
  labels?: { decrease?: string; increase?: string };
  /** Classes for the wrapper. */
  className?: string;
}

/**
 * Number field with minus and plus buttons. Type a value and press Enter or leave to commit (Escape reverts); ArrowUp and
 * ArrowDown step, Shift or PageUp and PageDown take a big step, Home and End jump to `min` and `max`.
 */
export const NumberStepper = forwardRef<HTMLInputElement, NumberStepperProps>(function NumberStepper(
  {
    value: valueProp,
    defaultValue = null,
    onChange,
    min,
    max,
    step = 1,
    bigStep,
    snapToStep,
    allowEmpty,
    startAt,
    placeholder,
    suffix,
    label,
    size = 'sm',
    disabled: disabledProp,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const [value, setValue] = useControllable<number | null>({ value: valueProp, defaultValue, onChange });
  const c = useControlProps({ id: rest.id, 'aria-invalid': rest['aria-invalid'], disabled: disabledProp });
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const own = useMergedRefs<HTMLInputElement>(ref);
  const lo = min ?? -Infinity;
  const hi = max ?? Infinity;
  const big = bigStep ?? step * 10;
  const places = decimals(step);
  const fix = (n: number) => Number(clamp(n, lo, hi).toFixed(Math.max(places, 6)));

  const commitNumber = (n: number | null) => {
    setDraft(null);
    setBad(false);
    setValue(n);
  };
  const stepBy = (dir: 1 | -1, amount = step) => {
    const from = value ?? startAt ?? (min != null && Number.isFinite(min) ? min : 0);
    const next = value == null ? from : from + dir * amount;
    commitNumber(fix(snapToStep ? snap(next, Number.isFinite(lo) ? lo : 0, hi, step) : next));
  };
  const commitDraft = () => {
    if (draft === null) return;
    const t = draft.trim().replace(',', '.');
    if (t === '') {
      if (allowEmpty) return commitNumber(null);
      setDraft(null);
      return;
    }
    const n = Number(t);
    if (!Number.isFinite(n)) {
      setBad(true);
      setDraft(null);
      return;
    }
    commitNumber(fix(snapToStep ? snap(n, Number.isFinite(lo) ? lo : 0, hi, step) : n));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        stepBy(1, e.shiftKey ? big : step);
        break;
      case 'ArrowDown':
        e.preventDefault();
        stepBy(-1, e.shiftKey ? big : step);
        break;
      case 'PageUp':
        e.preventDefault();
        stepBy(1, big);
        break;
      case 'PageDown':
        e.preventDefault();
        stepBy(-1, big);
        break;
      case 'Home':
        if (min != null && draft === null) {
          e.preventDefault();
          commitNumber(min);
        }
        break;
      case 'End':
        if (max != null && draft === null) {
          e.preventDefault();
          commitNumber(max);
        }
        break;
      case 'Enter':
        commitDraft();
        break;
      case 'Escape':
        if (draft !== null) {
          e.preventDefault();
          e.stopPropagation();
          setDraft(null);
          setBad(false);
        }
        break;
    }
  };
  const shown = draft ?? (value == null ? '' : String(value));
  const invalid = bad || c['aria-invalid'];
  const atMin = value != null && value <= lo;
  const atMax = value != null && value >= hi;
  return (
    <div
      data-jk="number-stepper"
      data-size={size}
      data-disabled={c.disabled || undefined}
      aria-invalid={invalid || undefined}
      className={cx('jk-stepper', className)}
    >
      <button
        type="button"
        tabIndex={-1}
        className="jk-stepper-btn"
        aria-label={labels?.decrease ?? 'Decrease'}
        disabled={c.disabled || atMin}
        onClick={() => stepBy(-1)}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M5 12h14" />
        </svg>
      </button>
      <input
        ref={own}
        id={c.id}
        type="text"
        inputMode={places > 0 || lo < 0 ? 'decimal' : 'numeric'}
        role="spinbutton"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        aria-describedby={c['aria-describedby']}
        aria-invalid={invalid ? true : undefined}
        aria-valuenow={value ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={value == null ? 'Empty' : suffix ? `${value} ${suffix}` : undefined}
        placeholder={placeholder}
        disabled={c.disabled}
        required={c.required}
        value={shown}
        onChange={(e) => {
          setDraft(e.target.value);
          setBad(false);
        }}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={commitDraft}
        onKeyDown={onKeyDown}
        className="jk-stepper-input"
      />
      {suffix && (
        <span className="jk-stepper-suffix" aria-hidden="true">
          {suffix}
        </span>
      )}
      <button
        type="button"
        tabIndex={-1}
        className="jk-stepper-btn"
        aria-label={labels?.increase ?? 'Increase'}
        disabled={c.disabled || atMax}
        onClick={() => stepBy(1)}
      >
        <IconPlus size={14} strokeWidth={2.2} />
      </button>
    </div>
  );
});
