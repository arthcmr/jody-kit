import { cx } from '../internal/cx';

export interface SpinnerProps {
  /** Extra classes, merged last. Set the color with a text color class. */
  className?: string;
  /** Accessible name. The spinner is decorative when omitted. */
  label?: string;
}

/** Small ring spinner that uses `currentColor`. */
export function Spinner({ className, label }: SpinnerProps) {
  return (
    <span
      data-jk="spinner"
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx('jk-spinner', className)}
    />
  );
}
