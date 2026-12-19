import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Short heading. Optional: the default is text only, as in jody-app. */
  title?: ReactNode;
  /** The message, for example "Clear day.". Can also be passed as `children`. */
  description?: ReactNode;
  /** Icon above the text. */
  icon?: ReactNode;
  /** Slot below the text, usually a Button. */
  action?: ReactNode;
  /** `sm` is the widget Empty (80px), `md` is roomier. Defaults to `sm`. */
  size?: 'sm' | 'md';
  /** Fills the height of the parent, centering the content. */
  fill?: boolean;
}

/** Nothing-here message. Text only by default; optional icon, title and action. */
export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
  { title, description, icon, action, size = 'sm', fill, className, children, ...rest },
  ref,
) {
  const body = description ?? children;
  return (
    <div
      ref={ref}
      data-jk="empty-state"
      data-size={size}
      data-fill={fill ? '' : undefined}
      className={cx('jk-empty', className)}
      {...rest}
    >
      {icon != null && (
        <span data-jk-part="icon" aria-hidden="true" className="jk-empty-icon">
          {icon}
        </span>
      )}
      {title != null && (
        <p data-jk-part="title" className="jk-empty-title">
          {title}
        </p>
      )}
      {body != null && (
        <p data-jk-part="text" className="jk-empty-text">
          {body}
        </p>
      )}
      {action != null && (
        <div data-jk-part="action" className="jk-empty-action">
          {action}
        </div>
      )}
    </div>
  );
});
