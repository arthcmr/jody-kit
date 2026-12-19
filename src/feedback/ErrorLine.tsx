import { type ReactNode } from 'react';
import { cx } from '../internal/cx';

export interface ErrorLineProps {
  /** The error text. Nothing is rendered when empty. */
  children?: ReactNode;
  /** Extra classes, merged last. */
  className?: string;
  /** Id, so a field can point at it with `aria-describedby`. */
  id?: string;
}

/** One line of form error text in the danger color (jody-app settings ErrorLine). Announced as an alert. */
export function ErrorLine({ children, className, id }: ErrorLineProps) {
  if (children == null || children === false || children === '') return null;
  return (
    <p id={id} role="alert" data-jk="error-line" className={cx('jk-error-line', className)}>
      {children}
    </p>
  );
}
