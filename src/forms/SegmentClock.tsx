import { forwardRef, type HTMLAttributes } from 'react';
import { SevenSegmentDigit } from '../icons';
import { cx } from '../internal/cx';

export interface SegmentClockProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Time to show in seconds. Shown as mm:ss, two digits each. */
  seconds: number;
  /** `md` 64px digits (the timer panel), `sm` 40px, `lg` 88px. */
  size?: 'sm' | 'md' | 'lg';
  /** Builds the spoken text. Default "mm minutes ss seconds". */
  describe?: (minutes: number, seconds: number) => string;
}

const HEIGHT = { sm: 40, md: 64, lg: 88 } as const;

/** Read-only kitchen-timer clock drawn with seven-segment digits, as in the focus timer panel. */
export const SegmentClock = forwardRef<HTMLDivElement, SegmentClockProps>(function SegmentClock(
  { seconds, size = 'md', describe, className, ...rest },
  ref,
) {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  const h = HEIGHT[size];
  return (
    <div
      ref={ref}
      data-jk="segment-clock"
      data-size={size}
      role="timer"
      aria-label={describe ? describe(m, s) : `${mm} minutes ${ss} seconds`}
      className={cx('jk-clock', className)}
      {...rest}
    >
      <SevenSegmentDigit digit={mm[0]!} size={h} />
      <SevenSegmentDigit digit={mm[1]!} size={h} />
      <span className="jk-clock-colon" aria-hidden="true">
        <i />
        <i />
      </span>
      <SevenSegmentDigit digit={ss[0]!} size={h} />
      <SevenSegmentDigit digit={ss[1]!} size={h} />
    </div>
  );
});
