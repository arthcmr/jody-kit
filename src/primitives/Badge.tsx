import type { ReactNode } from 'react';
import { cx } from '../internal/cx';

export type BadgeTone = 'neutral' | 'dark' | 'gain' | 'loss' | 'outline' | 'warn' | 'info';

export interface BadgeProps {
  /** Badge content. */
  children: ReactNode;
  /** Color. Defaults to `neutral`. */
  tone?: BadgeTone;
  /** Extra classes, merged last. */
  className?: string;
  /** Native tooltip. */
  title?: string;
}

/** Small rounded label with a tone. Same contract as the alvo Badge. */
export function Badge({ children, tone = 'neutral', className, title }: BadgeProps) {
  return (
    <span data-jk="badge" data-tone={tone} title={title} className={cx('jk-badge', `jk-badge-${tone}`, className)}>
      {children}
    </span>
  );
}
