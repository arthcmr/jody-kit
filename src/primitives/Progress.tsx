import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';

/** Track height: xs 4px, sm 6px, md 8px. */
export type ProgressSize = 'xs' | 'sm' | 'md';
/** Fill colour: `accent` is Jody blue, `neutral` follows the text colour. */
export type ProgressTone = 'accent' | 'ok' | 'warn' | 'loss' | 'viz' | 'neutral';

export interface ProgressProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Current value, between 0 and `max`. Out of range values are clamped. */
  value: number;
  /** Value that means complete. Defaults to 100. */
  max?: number;
  /** Track height. Defaults to `sm`. */
  size?: ProgressSize;
  /** Fill colour. Defaults to `accent`. */
  tone?: ProgressTone;
  /** Shows "{value} of {max} done" before the bar, as in the sub-note bar. */
  showLabel?: boolean;
  /** Content after the bar, for example a percentage. */
  trailing?: ReactNode;
  /** Accessible name of the bar. Defaults to "Progress". */
  label?: string;
  /** Visible strings. `done` builds the text for `showLabel`. */
  labels?: { done?: (value: number, max: number) => string };
}

const defaultDone = (v: number, m: number) => `${v} of ${m} done`;

/** Horizontal progress bar. Unifies the sub-note bar, widget progress and passphrase strength. */
export const Progress = forwardRef<HTMLDivElement, ProgressProps>(function Progress(
  {
    value,
    max = 100,
    size = 'sm',
    tone = 'accent',
    showLabel = false,
    trailing,
    label = 'Progress',
    labels,
    className,
    ...rest
  },
  ref,
) {
  const safeMax = max > 0 ? max : 1;
  const v = Math.min(safeMax, Math.max(0, Number.isFinite(value) ? value : 0));
  const pct = (v / safeMax) * 100;
  const text = (labels?.done ?? defaultDone)(v, safeMax);
  return (
    <div
      ref={ref}
      data-jk="progress"
      data-size={size}
      data-tone={tone}
      className={cx('jk-progress flex items-center gap-2', className)}
      {...rest}
    >
      {showLabel && (
        <span data-jk-part="label" className="whitespace-nowrap text-[10.5px] font-semibold leading-none text-ink-2">
          {text}
        </span>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={v}
        aria-valuetext={showLabel ? text : undefined}
        className="jk-progress-track"
      >
        <span data-jk-part="fill" className="jk-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      {trailing != null && (
        <span data-jk-part="trailing" className="text-[12.5px] tabular-nums text-[color:var(--mute)]">
          {trailing}
        </span>
      )}
    </div>
  );
});
