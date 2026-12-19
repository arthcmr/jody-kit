// The few glyphs overlays and the command bar draw. Local inline SVGs so these modules need no icon package.
import type { SVGProps } from 'react';

/** Props for a glyph: pixel size plus SVG attributes. Decorative (aria-hidden) by default. */
export interface GlyphProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  /** Width and height in px (default 16). */
  size?: number;
}

function Svg({ size = 16, children, ...rest }: GlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Close. */
export const GlyphX = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Svg>
);
/** Search. */
export const GlyphSearch = (p: GlyphProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Svg>
);
/** Chevron pointing right (submenus, next). */
export const GlyphChevronRight = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="m9 18 6-6-6-6" />
  </Svg>
);
/** Chevron pointing left (previous). */
export const GlyphChevronLeft = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="m15 18-6-6 6-6" />
  </Svg>
);
/** Chevron pointing down (menu triggers). */
export const GlyphChevronDown = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
/** Check mark. */
export const GlyphCheck = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="M20 6 9 17l-5-5" />
  </Svg>
);
/** Lightning bolt (quick add). */
export const GlyphBolt = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="M13 2 3 14h9l-1 8 10-12h-9z" />
  </Svg>
);
/** Filled dot (radio items). */
export const GlyphDot = (p: GlyphProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
  </Svg>
);
