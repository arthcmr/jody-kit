import { useId, type CSSProperties } from 'react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useControlProps } from './fieldContext';
import { clamp, keyValue, percent, ticksFor } from './rangeMath';
import type { KeyboardEvent } from 'react';

export interface RangeDualProps {
  /** Controlled `[low, high]`. */
  value?: [number, number];
  /** Initial value when uncontrolled. */
  defaultValue?: [number, number];
  /** Called with the new `[low, high]`. */
  onChange?: (value: [number, number]) => void;
  /** Lowest value (default 0). */
  min?: number;
  /** Highest value (default 100). */
  max?: number;
  /** Step (default 1). */
  step?: number;
  /** Least distance kept between the two thumbs (default 0). */
  minDistance?: number;
  /** Accessible name of the pair. */
  label?: string;
  /** Names of the two thumbs. */
  thumbLabels?: [string, string];
  /** `md` 8px track, `sm` 4px. */
  size?: 'sm' | 'md';
  /** Tick marks: `true` on every step, a number every that many units, or an array of values. */
  ticks?: boolean | number | number[];
  /** Label the end ticks with the min and max. */
  tickLabels?: boolean;
  /** Show "low to high" on the right. A function formats each number. */
  showValue?: boolean | ((value: number) => string);
  /** Disables both thumbs. */
  disabled?: boolean;
  /** Id of the group (a surrounding Field supplies it). */
  id?: string;
  /** Classes for the wrapper. */
  className?: string;
}

/**
 * Two-thumb range: two native range inputs over one track, so each thumb has the full native keyboard support (Arrow,
 * PageUp, PageDown, Home, End). The thumbs never come closer than `minDistance`.
 */
export function RangeDual({
  value: valueProp,
  defaultValue,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  minDistance = 0,
  label,
  thumbLabels = ['Minimum', 'Maximum'],
  size = 'md',
  ticks,
  tickLabels,
  showValue,
  disabled: disabledProp,
  className,
  ...rest
}: RangeDualProps) {
  const [value, setValue] = useControllable<[number, number]>({
    value: valueProp,
    defaultValue: defaultValue ?? [min, max],
    onChange,
  });
  const c = useControlProps({ id: rest.id, disabled: disabledProp });
  const gid = useId();
  const [lo, hi] = [clamp(value[0], min, max), clamp(value[1], min, max)];
  const marks = ticksFor(ticks, min, max, step);
  const fmt = typeof showValue === 'function' ? showValue : (v: number) => String(v);
  const setLo = (v: number) => setValue([clamp(v, min, hi - minDistance), hi]);
  const setHi = (v: number) => setValue([lo, clamp(v, lo + minDistance, max)]);
  const onKey = (set: (v: number) => void, cur: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const next = keyValue(e.key, cur, min, max, step);
    if (next === null) return;
    e.preventDefault();
    set(next);
  };
  const common = { type: 'range' as const, min, max, step, disabled: c.disabled, 'data-size': size };
  return (
    <div
      id={c.id}
      role="group"
      aria-label={label}
      aria-labelledby={label ? undefined : c.labelId}
      aria-describedby={c['aria-describedby']}
      data-jk="range-dual"
      data-size={size}
      className={cx('jk-range-wrap', className)}
    >
      <div
        className="jk-range-stack jk-range-dual"
        data-size={size}
        style={{ '--lo': `${percent(lo, min, max)}%`, '--hi': `${percent(hi, min, max)}%` } as CSSProperties}
      >
        <div className="jk-range-track" aria-hidden="true" />
        <input
          {...common}
          id={`${gid}-lo`}
          aria-label={thumbLabels[0]}
          value={lo}
          onChange={(e) => setLo(Number(e.target.value))}
          onKeyDown={onKey(setLo, lo)}
          className="jk-range"
          style={{ zIndex: percent(lo, min, max) > 50 ? 2 : 1 }}
        />
        <input
          {...common}
          id={`${gid}-hi`}
          aria-label={thumbLabels[1]}
          value={hi}
          onChange={(e) => setHi(Number(e.target.value))}
          onKeyDown={onKey(setHi, hi)}
          className="jk-range"
          style={{ zIndex: percent(lo, min, max) > 50 ? 1 : 2 }}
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
                  {tickLabels && t.major && <span className="jk-range-tick-label">{fmt(t.value)}</span>}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      {showValue && (
        <output className="jk-range-value" htmlFor={`${gid}-lo ${gid}-hi`}>
          {fmt(lo)} to {fmt(hi)}
        </output>
      )}
    </div>
  );
}
