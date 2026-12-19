// Mini map geometry (jody-app board/MiniMap.jsx `draw`), pure.
import type { Box, Point } from '../../core/types';

/** jody-app's map limits, px. */
export const MAP_MAX = { w: 220, h: 140 } as const;

export interface MapFrame {
  /** World point at the map's top-left corner. */
  x0: number;
  y0: number;
  /** Map px per world unit. */
  k: number;
  /** Map size, px. */
  w: number;
  h: number;
}

/**
 * The map frame around everything and the view: the union of the shapes and the view rect, padded by 6% of its longer
 * side, scaled to fit `max`; at least 60 by 40 px.
 */
export function mapFrame(shapes: readonly Box[], view: Box, max: { w: number; h: number } = MAP_MAX): MapFrame {
  let x0 = view.x;
  let y0 = view.y;
  let x1 = view.x + view.w;
  let y1 = view.y + view.h;
  for (const o of shapes) {
    x0 = Math.min(x0, o.x);
    y0 = Math.min(y0, o.y);
    x1 = Math.max(x1, o.x + o.w);
    y1 = Math.max(y1, o.y + o.h);
  }
  const pad = Math.max(x1 - x0, y1 - y0) * 0.06;
  x0 -= pad;
  y0 -= pad;
  x1 += pad;
  y1 += pad;
  const k = Math.min(max.w / Math.max(1e-6, x1 - x0), max.h / Math.max(1e-6, y1 - y0));
  return { x0, y0, k, w: Math.max(60, Math.round((x1 - x0) * k)), h: Math.max(40, Math.round((y1 - y0) * k)) };
}

/** A world box on the map, px (at least 1.5 px a side so small cards stay visible). */
export const toMap = (b: Box, f: MapFrame): Box => ({
  x: (b.x - f.x0) * f.k,
  y: (b.y - f.y0) * f.k,
  w: Math.max(1.5, b.w * f.k),
  h: Math.max(1.5, b.h * f.k),
});

/** The world point under a map point. */
export const fromMap = (p: Point, f: MapFrame): Point => ({ x: f.x0 + p.x / f.k, y: f.y0 + p.y / f.k });
