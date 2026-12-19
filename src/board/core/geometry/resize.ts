// D-63: the box after a resize drag (items/BoxHandles.jsx). D-66: `contain` keeps a section around its contents.
// Port of jody-app items/resize.js.

import type { Box, Size } from '../types';

/** Handle names: a side or corner, written as compass letters ('e', 'nw', ...). */
export type ResizeHandle = 'n' | 'e' | 's' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface ResizeBoxOpts {
  min?: Size;
  max?: number;
  aspect?: boolean;
  /** World rect `{ x0, y0, x1, y1 }` the box must keep enclosing on the sides that move. */
  contain?: { x0: number; y0: number; x1: number; y1: number } | null;
}

/** The box after dragging handle `h` by (dx, dy) world units. Pure. */
export function resizeBox(
  b: Box,
  h: ResizeHandle | string,
  dx: number,
  dy: number,
  { min = { w: 120, h: 80 }, max = 20000, aspect = false, contain = null }: ResizeBoxOpts = {},
): Box {
  let { x, y, w } = b;
  let hh = b.h;
  if (h.includes('e')) w = b.w + dx;
  if (h.includes('w')) w = b.w - dx;
  if (h.includes('s')) hh = b.h + dy;
  if (h.includes('n')) hh = b.h - dy;
  if (aspect) {
    const r = b.w / b.h;
    if (h === 'n' || h === 's') w = hh * r;
    else if (h === 'e' || h === 'w') hh = w / r;
    else if (Math.abs(w / b.w) > Math.abs(hh / b.h)) hh = w / r;
    else w = hh * r;
    const k = Math.max(min.w / w, min.h / hh, 1);
    w *= k;
    hh *= k;
  } else {
    w = Math.max(min.w, w);
    hh = Math.max(min.h, hh);
    // D-66: a section stops at what is inside it, never smaller than it was on that side
    if (contain) {
      if (h.includes('e')) w = Math.max(w, Math.min(b.w, contain.x1 - b.x));
      if (h.includes('w')) w = Math.max(w, Math.min(b.w, b.x + b.w - contain.x0));
      if (h.includes('s')) hh = Math.max(hh, Math.min(b.h, contain.y1 - b.y));
      if (h.includes('n')) hh = Math.max(hh, Math.min(b.h, b.y + b.h - contain.y0));
    }
  }
  w = Math.round(Math.min(max, w));
  hh = Math.round(Math.min(max, hh));
  if (h.includes('w')) x = b.x + b.w - w;
  else if (aspect && (h === 'n' || h === 's')) x = Math.round(b.x + (b.w - w) / 2);
  if (h.includes('n')) y = b.y + b.h - hh;
  else if (aspect && (h === 'e' || h === 'w')) y = Math.round(b.y + (b.h - hh) / 2);
  return { x: Math.round(x), y: Math.round(y), w, h: hh };
}
