// The Figma cursor glyph set as one component. Separate from cursors.tsx so the arrow cursor (and the agent cursor that
// draws it) does not pull in the glyph path data.
import { forwardRef, type SVGProps } from 'react';
import { CURSOR_GRAY } from './brandColors';
import { CURSOR_GLYPHS, type CursorGlyphName } from './cursorGlyphs';
import { cx } from '../internal/cx';

/** Props for {@link CursorGlyph}. */
export interface CursorGlyphProps extends Omit<SVGProps<SVGSVGElement>, 'ref' | 'title' | 'children'> {
  /** Which glyph, by kit name (see `CURSOR_GLYPH_NAMES`). */
  name: CursorGlyphName;
  /** Multiplier on the glyph's natural size (its view box times jody-app's scale). Default 1. */
  scale?: number;
  /** Color of the glyph's black paths. Default `currentColor`. */
  ink?: string;
  /** Color of the glyph's white paths. Default `white`. */
  paper?: string;
  /** Color of the one gray path (the copy cursor's badge shadow). Default is jody-app's literal gray. */
  gray?: string;
  /** Accessible name. When set the glyph is `role="img"`; otherwise it is hidden from assistive tech. */
  title?: string;
  /** Extra classes, merged last. */
  className?: string;
}

/** Renders one cursor glyph, path for path from jody-app's `cursors/glyphs.js`. Black paths take `ink`, white paths `paper`. */
export const CursorGlyph = forwardRef<SVGSVGElement, CursorGlyphProps>(function CursorGlyph(
  { name, scale = 1, ink = 'currentColor', paper = 'white', gray = CURSOR_GRAY, title, className, ...rest },
  ref,
) {
  const g = CURSOR_GLYPHS[name] as { vb: string; sc?: number; p: ReadonlyArray<readonly [string, string]> };
  const [, , w, h] = g.vb.split(' ').map(Number) as [number, number, number, number];
  const k = (g.sc ?? 1) * scale;
  const named = title != null && title !== '';
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={g.vb}
      width={+(w * k).toFixed(2)}
      height={+(h * k).toFixed(2)}
      focusable="false"
      data-jk="cursor-glyph"
      data-glyph={name}
      {...(named ? { role: 'img' } : { 'aria-hidden': true })}
      {...rest}
      className={cx('shrink-0', className)}
    >
      {named && <title>{title}</title>}
      {g.p.map(([f, d], i) => (
        <path key={i} d={d} fill={f === 'k' ? ink : f === 'g' ? gray : paper} />
      ))}
    </svg>
  );
});
