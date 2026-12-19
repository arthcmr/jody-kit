import { forwardRef, type ForwardRefExoticComponent, type ReactNode, type RefAttributes, type SVGProps } from 'react';
import { cx } from '../internal/cx';

/** Props every kit icon takes. Any other SVG attribute passes through to the root `<svg>`. */
export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref' | 'title' | 'children'> {
  /** Width and height. A number is px. Default 16. */
  size?: number | string;
  /** Stroke width in viewBox units. Each icon has the width jody-app draws it with. */
  strokeWidth?: number | string;
  /** Accessible name. When set the icon is `role="img"` with a `<title>`; otherwise it is `aria-hidden`. */
  title?: string;
  /** Extra classes, merged last. */
  className?: string;
}

/** A kit icon component. */
export type IconComponent = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>;

/** Attributes applied when an icon does not say otherwise: the `.jd-i` look in jody-app (stroke 1.8, round caps). */
export const ICON_DEFAULTS: SVGProps<SVGSVGElement> = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/**
 * Builds an icon component.
 * @param name display name, e.g. `IconX`; the root gets `data-jk="icon-x"`
 * @param viewBox the SVG viewBox, e.g. `"0 0 24 24"`
 * @param children the shapes
 * @param defaults attributes for this icon, over {@link ICON_DEFAULTS} (use `{ fill: 'currentColor', stroke: 'none' }` for solid glyphs)
 */
export function createIcon(
  name: string,
  viewBox: string,
  children: ReactNode,
  defaults: SVGProps<SVGSVGElement> = {},
): IconComponent {
  const base = { ...ICON_DEFAULTS, ...defaults };
  const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon({ size = 16, title, className, ...rest }, ref) {
    const named = title != null && title !== '';
    // Passing your own aria-label also makes the icon meaningful.
    const labelled = named || rest['aria-label'] != null || rest['aria-labelledby'] != null;
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={viewBox}
        {...base}
        width={size}
        height={size}
        focusable="false"
        data-jk={`icon-${kebab(name.replace(/^Icon/, ''))}`}
        {...(labelled ? { role: 'img' } : { 'aria-hidden': true })}
        {...rest}
        className={cx('shrink-0', className)}
      >
        {named && <title>{title}</title>}
        {children}
      </svg>
    );
  });
  Icon.displayName = name;
  return Icon;
}
