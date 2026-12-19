import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import type { ProgressTone } from './Progress';

export interface ProgressRingProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Current value, between 0 and `max`. Out of range values are clamped. */
  value: number;
  /** Value that means complete. Defaults to 100. */
  max?: number;
  /** Outer diameter in px. Defaults to 28. */
  size?: number;
  /** Ring thickness in px. Defaults to 3 (4 from 36px up). */
  stroke?: number;
  /** Fill colour. Defaults to `accent`. */
  tone?: ProgressTone;
  /** Content in the middle, for example a percentage or a check. */
  children?: ReactNode;
  /** Accessible name. Defaults to "Progress". */
  label?: string;
}

/** Circular progress. New in the kit; same tokens and tones as `Progress`. */
export const ProgressRing = forwardRef<HTMLDivElement, ProgressRingProps>(function ProgressRing(
  { value, max = 100, size = 28, stroke, tone = 'accent', children, label = 'Progress', className, style, ...rest },
  ref,
) {
  const safeMax = max > 0 ? max : 1;
  const v = Math.min(safeMax, Math.max(0, Number.isFinite(value) ? value : 0));
  const sw = stroke ?? (size >= 36 ? 4 : 3);
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      ref={ref}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={v}
      data-jk="progress-ring"
      data-tone={tone}
      className={cx('jk-ring text-[11px] font-semibold tabular-nums text-ink-2', className)}
      style={{ width: size, height: size, ...style }}
      {...rest}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle className="jk-ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={sw} />
        <circle
          className="jk-ring-fill"
          data-jk-part="fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={sw}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / safeMax)}
        />
      </svg>
      {children}
    </div>
  );
});
