// Tiny local glyphs for the controls (close, chevron, check), so these primitives need no icon package.
import type { ReactNode, SVGProps } from 'react';

type GlyphProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number };

function Glyph({ size = 16, children, ...rest }: GlyphProps & { children: ReactNode }) {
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

/** Close cross. */
export function GlyphX(p: GlyphProps) {
  return (
    <Glyph {...p}>
      <path d="M18 6 6 18M6 6l12 12" />
    </Glyph>
  );
}

/** Chevron pointing down. */
export function GlyphChevronDown(p: GlyphProps) {
  return (
    <Glyph {...p}>
      <path d="m6 9 6 6 6-6" />
    </Glyph>
  );
}

/** Check mark. */
export function GlyphCheck(p: GlyphProps) {
  return (
    <Glyph {...p}>
      <path d="M20 6 9 17l-5-5" />
    </Glyph>
  );
}
