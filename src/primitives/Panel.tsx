import { forwardRef, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { Surface, type SurfaceProps } from './Surface';

export interface PanelProps extends Omit<SurfaceProps, 'title'> {
  /** Heading shown in the header bar. Doubles as the accessible name of the panel. */
  title?: ReactNode;
  /** Slot at the right of the header bar. */
  actions?: ReactNode;
}

/** Floating chrome panel (jody-app `.jd-panel`): panel fill, 1px line, `--sh` shadow, 24px radius. */
export const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  { title, actions, variant = 'raised', radius = 'xl', className, children, ...rest },
  ref,
) {
  return (
    <Surface
      ref={ref}
      as="section"
      variant={variant}
      radius={radius}
      className={cx('jk-panel flex flex-col overflow-hidden', className)}
      {...rest}
      data-jk="panel"
    >
      {(title != null || actions != null) && (
        <div data-jk-part="header" className="flex min-h-[48px] items-center gap-2 px-4 pt-2">
          {title != null && <h3 className="m-0 min-w-0 flex-1 truncate text-[15px] font-bold text-ink">{title}</h3>}
          {actions != null && <div className="ml-auto flex shrink-0 items-center gap-1">{actions}</div>}
        </div>
      )}
      {children}
    </Surface>
  );
});
