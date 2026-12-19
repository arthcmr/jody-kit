import { forwardRef, type ElementType, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { Surface, type SurfaceProps } from './Surface';

export interface CardProps extends Omit<SurfaceProps, 'title'> {
  /** Heading text. */
  title?: ReactNode;
  /** Small text under the title. */
  description?: ReactNode;
  /** Slot at the right of the header, for buttons. */
  actions?: ReactNode;
  /** Slot below the body, for buttons or notes. */
  footer?: ReactNode;
  /** Heading level of the title. Defaults to 3. */
  headingLevel?: 2 | 3 | 4;
}

/** Content card: Surface with an optional header (title, description, actions) and footer. Defaults to raised, md padding, `--rad-card`. */
export const Card = forwardRef<HTMLElement, CardProps>(function Card(
  {
    title,
    description,
    actions,
    footer,
    headingLevel = 3,
    variant = 'raised',
    padding = 'md',
    radius = 'card',
    className,
    children,
    ...rest
  },
  ref,
) {
  const bar = padding === 'none' ? '' : undefined;
  const H = `h${headingLevel}` as ElementType;
  const hasHead = title != null || actions != null || description != null;
  return (
    <Surface
      ref={ref}
      variant={variant}
      padding={padding}
      radius={radius}
      className={cx('jk-card', className)}
      {...rest}
      data-jk="card"
    >
      {hasHead && (
        <div
          data-jk-part="header"
          data-bar={bar}
          className={cx('jk-card-head', children != null && padding !== 'none' && 'mb-3')}
        >
          <div className="min-w-0 flex-1">
            {title != null && <H className="m-0 text-[15px] font-semibold leading-snug text-ink">{title}</H>}
            {description != null && (
              <p className="m-0 mt-0.5 text-[12.5px] leading-snug text-[color:var(--mute)]">{description}</p>
            )}
          </div>
          {actions != null && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
      {footer != null && (
        <div data-jk-part="footer" data-bar={bar} className={cx('jk-card-foot', padding !== 'none' && 'mt-3')}>
          {footer}
        </div>
      )}
    </Surface>
  );
});
