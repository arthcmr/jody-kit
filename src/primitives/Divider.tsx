import { forwardRef, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { cx } from '../internal/cx';

export interface DividerProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** Direction of the line. Defaults to `horizontal`. */
  orientation?: 'horizontal' | 'vertical';
  /** Text in the middle of a horizontal line. */
  label?: ReactNode;
}

/** A 1px rule in the line colour, horizontal or vertical, with an optional centered label. */
export const Divider = forwardRef<HTMLElement, DividerProps>(function Divider(
  { orientation = 'horizontal', label, className, ...rest },
  ref,
) {
  if (orientation === 'vertical') {
    return (
      <div
        ref={ref as Ref<HTMLDivElement>}
        role="separator"
        aria-orientation="vertical"
        data-jk="divider"
        data-orientation="vertical"
        className={cx('mx-1 h-6 w-px shrink-0 self-center bg-[color:var(--pline)]', className)}
        {...rest}
      />
    );
  }
  if (label != null) {
    return (
      <div
        ref={ref as Ref<HTMLDivElement>}
        role="separator"
        data-jk="divider"
        data-orientation="horizontal"
        className={cx('flex items-center gap-3 text-[12px] text-[color:var(--mute)]', className)}
        {...rest}
      >
        <span aria-hidden="true" className="h-px flex-1 bg-[color:var(--pline)]" />
        <span>{label}</span>
        <span aria-hidden="true" className="h-px flex-1 bg-[color:var(--pline)]" />
      </div>
    );
  }
  return (
    <hr
      ref={ref as Ref<HTMLHRElement>}
      data-jk="divider"
      data-orientation="horizontal"
      className={cx('m-0 h-px w-full border-0 bg-[color:var(--pline)]', className)}
      {...rest}
    />
  );
});
