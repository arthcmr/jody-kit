import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';

export interface SidebarProps extends HTMLAttributes<HTMLDivElement> {
  /** The panels, top to bottom (DockPanel, Inspector, anything). */
  children?: ReactNode;
  /** Shown when there are no children. */
  empty?: ReactNode;
}

/** The column inside an AppShell sidebar (or sheet): panels stacked with 8 px between them. */
export const Sidebar = forwardRef<HTMLDivElement, SidebarProps>(function Sidebar(
  { children, empty, className, ...rest },
  ref,
) {
  const has = children !== undefined && children !== null && children !== false;
  return (
    <div ref={ref} data-jk="sidebar" className={cx('flex min-h-0 flex-1 flex-col gap-2 px-2', className)} {...rest}>
      {has ? children : empty}
    </div>
  );
});
