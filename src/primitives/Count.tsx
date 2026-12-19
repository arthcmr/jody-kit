import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../internal/cx';

/** Fill: accent (default), ink or quiet. */
export type CountTone = 'accent' | 'ink' | 'neutral';

export interface CountProps extends HTMLAttributes<HTMLSpanElement> {
  /** The number or short text. */
  children: ReactNode;
  /** Fill color. Defaults to `accent`. */
  tone?: CountTone;
  /** Position it at the top right corner of a relatively positioned parent (the `.jd-badge` look). */
  floating?: boolean;
}

/** Small round count bubble: jody-app `.jd-badge`. */
export function Count({ children, tone = 'accent', floating, className, ...rest }: CountProps) {
  return (
    <span
      data-jk="count"
      data-tone={tone === 'accent' ? undefined : tone}
      data-floating={floating ? 'true' : undefined}
      className={cx('jk-count', className)}
      {...rest}
    >
      {children}
    </span>
  );
}
