import { forwardRef, type CSSProperties, type InputHTMLAttributes } from 'react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useControlProps } from './fieldContext';
import { keyValue, percent, ticksFor } from './rangeMath';

export interface RangeProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'size' | 'min' | 'max' | 'step'
> {
  /** Controlled value. */
  value?: number;
  /** Initial value when uncontrolled. */
  defaultValue?: number;
  /** Called with the new number. */
  onChange?: (value: number) => void;
  /** Lowest value (default 0). */
  min?: number;
  /** Highest value (default 100). */
  max?: number;
  /** Step (default 1). */
  step?: number;
  /** Accessible name. Required unless a surrounding Field labels it. */
  label?: string;
  /** Track and thumb size: `md` 8px and 18px (the volume slider), `sm` 4px and 14px. */
  size?: 'sm' | 'md';
  /** Tick marks: `true` on every step, a number every that many units, or an array of values. */
  ticks?: boolean | number | number[];
  /** Label the end ticks with the min and max. */
  tickLabels?: boolean;
  /** Show the value to the right. A function formats it. */
  showValue?: boolean | ((value: number) => string);
  /** Spoken text for the value (`aria-valuetext`), for example "60 percent". */
  valueText?: (value: number) => string;
  /** Classes for the wrapper. */
  className?: string;
  /** Classes for the input element. */
  inputClassName?: string;
}

/** Slider on a native range input: pill track filled with the accent, 18px white thumb, Arrow, PageUp, PageDown, Home and End keys. */
export const Range = forwardRef<HTMLInputElement, RangeProps>(function Range(
  {
    value: valueProp,
    defaultValue,
    onChange,
    onKeyDown,
    min = 0,
    max = 100,
    step = 1,
    label,
    size = 'md',
    ticks,
    tickLabels,
    showValue,
    valueText,
    className,
    inputClassName,
    disabled: disabledProp,
    ...rest
  },
  ref,
) {
  const [value, setValue] = useControllable<number>({ value: valueProp, defaultValue: defaultValue ?? min, onChange });
  const c = useControlProps({
    id: rest.id,
    'aria-describedby': rest['aria-describedby'],
    'aria-invalid': rest['aria-invalid'],
    disabled: disabledProp,
  });
  const marks = ticksFor(ticks, min, max, step);
  const fmt = typeof showValue === 'function' ? showValue : (v: number) => String(v);
  return (
    <div data-jk="range" data-size={size} className={cx('jk-range-wrap', className)}>
      <div className="jk-range-stack">
        <input
          ref={ref}
          type="range"
          aria-label={label}
          aria-valuetext={valueText?.(value)}
          {...rest}
          id={c.id}
          aria-describedby={c['aria-describedby']}
          aria-invalid={c['aria-invalid']}
          disabled={c.disabled}
          min={min}
          max={max}
          step={step}
          value={value}
          data-size={size}
          onChange={(e) => setValue(Number(e.target.value))}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
            const next = keyValue(e.key, value, min, max, step);
            if (next === null) return;
            e.preventDefault();
            setValue(next);
          }}
          className={cx('jk-range', inputClassName)}
          style={{ '--v': `${percent(value, min, max)}%` } as CSSProperties}
        />
        {marks.length > 0 && (
          <div
            className="jk-range-ticks"
            aria-hidden="true"
            style={{ paddingInline: 'calc(var(--jk-thumb, 18px) / 2)' }}
          >
            <div className="relative h-full">
              {marks.map((t) => (
                <span
                  key={t.value}
                  className="jk-range-tick"
                  data-major={t.major}
                  style={{ left: `${percent(t.value, min, max)}%` }}
                >
                  {tickLabels && t.major && (
                    <span className="jk-range-tick-label" style={{ top: 9 }}>
                      {fmt(t.value)}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      {showValue && (
        <output className="jk-range-value" htmlFor={c.id}>
          {fmt(value)}
        </output>
      )}
    </div>
  );
});
