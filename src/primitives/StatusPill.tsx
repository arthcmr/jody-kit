import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../internal/cx';

export type StatusPillTone = 'neutral' | 'blue' | 'green' | 'amber' | 'red';

export interface StatusPillProps extends HTMLAttributes<HTMLSpanElement> {
  /** The status text, for example "To do". */
  children: ReactNode;
  /** Color. Defaults to `neutral`. */
  tone?: StatusPillTone;
  /** Show a leading dot. */
  dot?: boolean;
}

/** Status label pill: the Kanban column labels (To do neutral, Doing blue, Done green). */
export function StatusPill({ children, tone = 'neutral', dot, className, ...rest }: StatusPillProps) {
  return (
    <span data-jk="status-pill" data-tone={tone} className={cx('jk-status', className)} {...rest}>
      {dot && <span aria-hidden="true" className="jk-status-dot" />}
      {children}
    </span>
  );
}
