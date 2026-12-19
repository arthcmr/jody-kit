import { forwardRef, type HTMLAttributes } from 'react';
import { cx } from '../internal/cx';

export interface ButtonGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Join the buttons into one bar with shared borders. Defaults to true. */
  attached?: boolean;
  /** Layout direction. Defaults to `horizontal`. */
  orientation?: 'horizontal' | 'vertical';
}

/** Groups buttons (`Button`, `IconButton`) in a row or column, optionally fused into one bar. */
export const ButtonGroup = forwardRef<HTMLDivElement, ButtonGroupProps>(function ButtonGroup(
  { attached = true, orientation = 'horizontal', className, role = 'group', ...rest },
  ref,
) {
  return (
    <div
      ref={ref}
      role={role}
      data-jk="button-group"
      data-attached={attached ? 'true' : 'false'}
      data-orientation={orientation}
      className={cx('jk-btn-group', !attached && 'gap-2', className)}
      {...rest}
    />
  );
});
