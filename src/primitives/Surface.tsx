import { forwardRef, type ElementType, type HTMLAttributes } from 'react';
import { cx } from '../internal/cx';

/** `flat` is a bordered fill, `raised` adds the card shadow, `inset` is a borderless grey tile. */
export type SurfaceVariant = 'flat' | 'raised' | 'inset';
/** Inner padding: none, sm 12px, md `--card-pad` (16px unless the host sets it). */
export type SurfacePadding = 'none' | 'sm' | 'md';
/** Corner radius: sm 8, md 12, lg 16, xl 24, card `--rad-card`. */
export type SurfaceRadius = 'sm' | 'md' | 'lg' | 'xl' | 'card';

export interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  /** Look of the surface. Defaults to `flat`. */
  variant?: SurfaceVariant;
  /** Inner padding. Defaults to `none`. */
  padding?: SurfacePadding;
  /** Corner radius. Defaults to `lg`. */
  radius?: SurfaceRadius;
  /** Marks the surface as clickable (pointer cursor and hover border). Pair with `onClick` and a role. */
  interactive?: boolean;
  /** Element to render. Defaults to `div`. */
  as?: 'div' | 'section' | 'article' | 'aside' | 'li';
}

/** The base container: panel fill, 1px line border, token radius. Card and Panel build on it. */
export const Surface = forwardRef<HTMLElement, SurfaceProps>(function Surface(
  { variant = 'flat', padding = 'none', radius = 'lg', interactive, as = 'div', className, ...rest },
  ref,
) {
  const Tag = as as ElementType;
  return (
    <Tag
      ref={ref}
      data-jk="surface"
      data-variant={variant}
      data-pad={padding}
      data-radius={radius}
      data-interactive={interactive ? '' : undefined}
      className={cx('jk-surface', className)}
      {...rest}
    />
  );
});
