// Docked-window resize from jody-app cursors/engine.js `dragMove` (the `dock` branch): the inner edge sets the column's
// width, the bottom its height. The caller passes the pointer delta in screen px.
import type { DockRef, Point, Zone } from '../types';

/** Docked window limits, screen px (engine.js: width 260..560 for widgets, 640 otherwise; height at least 120). */
export const DOCK_RESIZE = { minW: 260, maxW: 560, maxWOther: 640, minH: 120 } as const;

/** One docked-window resize move: the inner edge sets the column's width, the bottom its height. Screen px. */
export function dockResizeStep(input: {
  dock: DockRef;
  zone: Exclude<Zone, 'body'>;
  /** Width and height at gesture start, screen px. */
  start: { w: number; h: number };
  /** Pointer delta, screen px. */
  delta: Point;
  /** Default 560 (widgets; jody-app used 640 for other types). */
  maxW?: number;
}): DockRef {
  const { zone: z, start: k, delta } = input;
  const next: DockRef = { ...input.dock };
  if (z.includes('e') || z.includes('w')) {
    next.w = Math.round(
      Math.max(
        DOCK_RESIZE.minW,
        Math.min(input.maxW ?? DOCK_RESIZE.maxW, k.w + (z.includes('e') ? delta.x : -delta.x)),
      ),
    );
  }
  if (z.includes('s')) next.h = Math.round(Math.max(DOCK_RESIZE.minH, k.h + delta.y));
  return next;
}
