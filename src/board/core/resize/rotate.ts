// Rotation and docked-window resize from jody-app cursors/engine.js `dragMove` (the `rot` and `dock` branches).
//
// The engine read the board root's client rect and the card's screen centre from the DOM, and `e.shiftKey`; here the
// caller passes the centre and both pointer positions in any one coordinate space, and `shift`.
import type { DockRef, Point, Zone } from '../types';

/** Rotation snap with Shift, degrees (settings.rotateSnap). */
export const ROTATE_SNAP = 15;

/** One rotate move. */
export interface RotateInput {
  /** Rotation at gesture start, degrees. */
  rot: number;
  /** The item's centre. */
  center: Point;
  /** Pointer at the press. */
  from: Point;
  /** Pointer now. */
  to: Point;
  shift?: boolean;
  /** Default 15. */
  snapDeg?: number;
}

/** New rotation, degrees: Shift snaps, wrapped to [-180, 180), rounded to 0.1. */
export function rotateStep(input: RotateInput): number {
  const { center: c, from, to } = input;
  const a0 = Math.atan2(from.y - c.y, from.x - c.x);
  const a1 = Math.atan2(to.y - c.y, to.x - c.x);
  let a = input.rot + ((a1 - a0) * 180) / Math.PI;
  const snap = input.snapDeg ?? ROTATE_SNAP;
  if (input.shift && snap > 0) a = Math.round(a / snap) * snap;
  a = (((a % 360) + 540) % 360) - 180;
  return Math.round(a * 10) / 10;
}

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
