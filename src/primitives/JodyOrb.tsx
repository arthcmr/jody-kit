import { forwardRef, type HTMLAttributes } from 'react';
import { cx } from '../internal/cx';

/** Diameter in px. */
export type JodyOrbSize = 20 | 24 | 32 | 40;

export interface JodyOrbProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** Diameter in px. Defaults to 24. */
  size?: JodyOrbSize;
  /** Accessible name. Without it the orb is decorative and hidden from assistive tech. */
  label?: string;
}

/** The Jody gradient orb. Gradient colors come from `--jk-orb-hi` and `--jk-orb-lo` (styles/avatar.css). */
export const JodyOrb = forwardRef<HTMLSpanElement, JodyOrbProps>(function JodyOrb(
  { size = 24, label, className, ...rest },
  ref,
) {
  return (
    <span
      ref={ref}
      data-jk="jody-orb"
      data-size={size}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx('jk-orb', className)}
      {...rest}
    />
  );
});
