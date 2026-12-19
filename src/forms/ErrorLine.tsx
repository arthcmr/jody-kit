import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../internal/cx';

export interface ErrorLineProps extends HTMLAttributes<HTMLParagraphElement> {
  /** The message. Nothing renders when it is empty. */
  children?: ReactNode;
}

/** One line of error text, announced as an alert (settings/bits.jsx ErrorLine). */
export function ErrorLine({ children, className, ...rest }: ErrorLineProps) {
  if (children === undefined || children === null || children === false || children === '') return null;
  return (
    <p role="alert" data-jk="error-line" className={cx('jk-field-error', className)} {...rest}>
      {children}
    </p>
  );
}
