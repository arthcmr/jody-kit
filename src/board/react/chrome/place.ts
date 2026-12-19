// Where floating chrome goes. Pure, so the rules are tested without a DOM.
import type { Box, Point } from '../../core/types';

export interface BarPlacement extends Point {
  /** Which side of the selection the bar ended up on. */
  side: 'above' | 'below' | 'right' | 'inside';
}

export interface PlaceBarOptions {
  /** Space between the selection and the bar, px (jody-app: 26 for one card, clear of its top handle; 14 for several). */
  gap?: number;
  /** Space kept from the viewport edges, px. */
  margin?: number;
}

/**
 * The bar's top-left corner, px, for a selection box in screen px (jody-app overlays/OnDemand.jsx ContextBar and
 * MultiBar): centred above the selection when there is room, else below it, else to its right; always inside the view.
 */
export function placeBar(
  sel: Box,
  bar: { w: number; h: number },
  view: { w: number; h: number },
  opts: PlaceBarOptions = {},
): BarPlacement {
  const gap = opts.gap ?? 26;
  const m = opts.margin ?? 8;
  const clampX = (x: number) => Math.max(m, Math.min(x, view.w - bar.w - m));
  const clampY = (y: number) => Math.max(m, Math.min(y, view.h - bar.h - m));
  const cx = sel.x + sel.w / 2 - bar.w / 2;
  const above = sel.y - gap - bar.h;
  if (above >= m) return { x: clampX(cx), y: clampY(above), side: 'above' };
  const below = sel.y + sel.h + gap;
  if (below + bar.h <= view.h - m) return { x: clampX(cx), y: clampY(below), side: 'below' };
  const right = sel.x + sel.w + gap;
  if (right + bar.w <= view.w - m) return { x: right, y: clampY(sel.y + sel.h / 2 - bar.h / 2), side: 'right' };
  // a selection bigger than the view: keep the bar at the top of the view, over it
  return { x: clampX(cx), y: m, side: 'inside' };
}

/** The union of boxes, or null. */
export function unionBox(boxes: readonly (Box | null | undefined)[]): Box | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const b of boxes) {
    if (!b) continue;
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return Number.isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** A box rotated by `deg` about its middle, as the axis-aligned box around it. */
export function rotatedBounds(b: Box & { rot?: number }): Box {
  const r = ((b.rot ?? 0) * Math.PI) / 180;
  if (!r) return { x: b.x, y: b.y, w: b.w, h: b.h };
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  const w = b.w * c + b.h * s;
  const h = b.w * s + b.h * c;
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
}
