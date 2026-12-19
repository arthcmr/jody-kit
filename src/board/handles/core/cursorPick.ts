// Which cursor shows, from the session state: jody-app's zoneSpec (engine.js 628) plus the page rules it set through CSS
// (PAGE_CSS 150-186: open hand over cards with grabCursor, closed hand while holding, copy with Option, arrow when far,
// open / closed hand for Space and panning). Pure: the overlay hands it plain values.

import type { Corner, Side } from '../../core/types';
import { RZ, ROTATE, type GlyphSpec } from './cursor';
import { curveAdj, type Geo, type HandleCtx } from './geometry';

export type CursorTool = 'select' | 'pan' | 'draw' | 'sticky' | 'section' | 'text';

export interface CursorInput {
  tool: CursorTool;
  phase: string;
  /** What the pointer is over (or what the gesture started on while resizing / rotating). */
  over:
    | { kind: 'none' }
    | { kind: 'body'; linked?: boolean }
    | { kind: 'zone'; zone: Side | Corner; g: Geo }
    | { kind: 'rotate'; g: Geo }
    | { kind: 'seam'; axis: 'row' | 'col' }
    | { kind: 'port' };
  /** Pointer in board-root px. */
  px: number;
  py: number;
  modifiers: { shift: boolean; alt: boolean; meta: boolean; space: boolean };
  /** A card is pressed (the closed hand everywhere, `jd-holding`). */
  holding: boolean;
  /** Zoomed out past `minzc`: pointing and text cursors become the arrow inside cards. */
  far: boolean;
  touch: boolean;
}

/** A glyph cursor, or a CSS keyword. `force` overrides the cursors of everything inside the board. */
export type CursorChoice =
  | { kind: 'glyph'; spec: GlyphSpec; force: boolean; name: string }
  | { kind: 'keyword'; value: string; force: boolean; name: string };

const glyph = (spec: GlyphSpec, force: boolean, name: string): CursorChoice => ({ kind: 'glyph', spec, force, name });

/** The resize glyph for a zone, turned with the card and swung by the corner curve. */
export function resizeSpec(zone: Side | Corner, g: Geo, px: number, py: number, ctx: HandleCtx): GlyphSpec {
  const dir = ctx.look.dir === 'both' || ctx.look.dir === undefined ? 'both' : ctx.look.point === 'in' ? 'in' : 'out';
  const b = RZ[dir][zone]!;
  return [b[0], b[1] + g.rot + curveAdj(g, zone, px, py, ctx), b[2]];
}

/** The rotate glyph for the quadrant of the pointer around the card's middle. */
export function rotateSpec(g: Geo, px: number, py: number): GlyphSpec {
  const q = ((py < g.cy ? 'n' : 's') + (px < g.cx ? 'w' : 'e')) as Corner;
  return [ROTATE[q], 0, 0];
}

/** Picks the cursor. `ctx` carries the look (arrow mode, curve, sweep). */
export function pickCursor(i: CursorInput, ctx: HandleCtx): CursorChoice | null {
  if (i.touch) return null;
  const grabCursor = ctx.look.grabCursor !== false;
  // panning and the hand tool
  if (i.phase === 'pan') return glyph(['grab', 0, 0], true, 'grab');
  if (i.tool === 'pan' || i.modifiers.space) return glyph(['open', 0, 0], true, 'open');
  // creation tools
  if (i.tool === 'draw' || i.tool === 'sticky' || i.tool === 'section')
    return { kind: 'keyword', value: 'crosshair', force: true, name: 'crosshair' };
  if (i.tool === 'text')
    return glyph(
      [
        String(ctx.look.text ?? '') === '180:636'
          ? 'text2'
          : String(ctx.look.text ?? '') === '180:641'
            ? 'text3'
            : 'text1',
        0,
        0,
      ],
      true,
      'text',
    );
  if (i.phase === 'wire') return { kind: 'keyword', value: 'crosshair', force: true, name: 'crosshair' };
  // gestures in progress
  if ((i.phase === 'resize' || i.phase === 'split') && i.over.kind === 'zone')
    return glyph(resizeSpec(i.over.zone, i.over.g, i.px, i.py, ctx), true, 'resize');
  if (i.phase === 'split' && i.over.kind === 'seam')
    return glyph(i.over.axis === 'row' ? RZ.both.e! : RZ.both.n!, true, 'resize');
  if (i.phase === 'rotate' && i.over.kind === 'rotate') return glyph(rotateSpec(i.over.g, i.px, i.py), true, 'rotate');
  if (i.phase === 'drag' || ((i.phase === 'press' || i.holding) && grabCursor))
    return glyph(['grab', 0, 0], true, 'grab');
  if (i.phase === 'band') return glyph(['arrow', 0, 0], true, 'arrow');
  // hover
  switch (i.over.kind) {
    case 'zone':
      return glyph(resizeSpec(i.over.zone, i.over.g, i.px, i.py, ctx), true, 'resize');
    case 'rotate':
      return glyph(rotateSpec(i.over.g, i.px, i.py), true, 'rotate');
    case 'seam':
      // Cmd over a seam: the click breaks the link
      if (i.modifiers.meta) return glyph(['point', 0, 0], true, 'link');
      return glyph(i.over.axis === 'row' ? RZ.both.e! : RZ.both.n!, true, 'resize');
    case 'port':
      return glyph(['point', 0, 0], true, 'link');
    case 'body':
      if (i.modifiers.alt && !i.far) return glyph(['copy', 0, 0], true, 'copy');
      if (i.far) return glyph(['arrow', 0, 0], true, 'arrow');
      return grabCursor ? glyph(['open', 0, 0], false, 'open') : glyph(['arrow', 0, 0], false, 'arrow');
    default:
      return glyph(['arrow', 0, 0], false, 'arrow');
  }
}
