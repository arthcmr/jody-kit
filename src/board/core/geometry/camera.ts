// Pure camera math beyond cameraMath.ts: the parts of jody-app lib/camera.js that do not touch the DOM or module state
// (zoom at a point, pan, fit, the D-57 bounds clamp, the animation curve), plus the zoom label mapping both ways.
// screen = world * z + (x, y). Nothing here reads `window`: callers pass the viewport size.

import type { Box, Camera, Point } from '../types';
import { FULL_Z, MIN_Z, fitCamera, maxZ, minZ, toScreen, toWorld, type FitOpts } from './cameraMath';

export interface ZoomLimits {
  min: number;
  max: number;
}

/** The zoom range jody-app ships (deep zoom on): about 0.24 to 1.35. */
export const zoomLimits = (deep = true): ZoomLimits => ({ min: minZ(deep), max: maxZ(deep) });

export const clampZoom = (z: number, limits: ZoomLimits = zoomLimits()): number =>
  Math.min(limits.max, Math.max(limits.min, z));

/** Screen point to world point. */
export const screenToWorld = (p: Point, c: Camera): Point => toWorld(p, c);
/** World point to screen point. */
export const worldToScreen = (p: Point, c: Camera): Point => toScreen(p, c);

/** A world box on screen. */
export const boxToScreen = (b: Box, c: Camera): Box => ({
  x: b.x * c.z + c.x,
  y: b.y * c.z + c.y,
  w: b.w * c.z,
  h: b.h * c.z,
});
/** A screen box in world units. */
export const boxToWorld = (b: Box, c: Camera): Box => ({
  x: (b.x - c.x) / c.z,
  y: (b.y - c.y) / c.z,
  w: b.w / c.z,
  h: b.h / c.z,
});

/** The world rect visible in a viewport of `vw` x `vh` px. */
export const viewRect = (c: Camera, vw: number, vh: number): Box => ({
  x: -c.x / c.z,
  y: -c.y / c.z,
  w: vw / c.z,
  h: vh / c.z,
});

/** The camera after zooming to `nextZ` (clamped to `limits`) so the world point under `point` stays under it. */
export function zoomAt(c: Camera, point: Point, nextZ: number, limits: ZoomLimits = zoomLimits()): Camera {
  const z = clampZoom(nextZ, limits);
  const w = toWorld(point, c);
  return { z, x: point.x - w.x * z, y: point.y - w.y * z };
}

/** The camera moved by (dx, dy) screen px. */
export const panBy = (c: Camera, dx: number, dy: number): Camera => ({ x: c.x + dx, y: c.y + dy, z: c.z });

/** Wheel zoom factor (Board.jsx wheel handler): exp(-deltaY * 0.0045 * rate * boost). */
export const wheelZoomFactor = (deltaY: number, rate = 1, boost = 1): number =>
  Math.exp(-deltaY * 0.0045 * rate * boost);

/** The camera that fits a world rect in a viewport (lib/camera.js `fitRect`, without the animation). */
export const fitRect = (rect: Box, vw: number, vh: number, opts?: FitOpts): Camera => fitCamera(rect, vw, vh, opts);

/** The camera centred on a world point at zoom `z`. */
export const centerOn = (p: Point, z: number, vw: number, vh: number): Camera => ({
  z,
  x: vw / 2 - p.x * z,
  y: vh / 2 - p.y * z,
});

// ---------- D-57: the board's edges ----------
/** Screen px of the board's things that stay in view on each axis (lib/camera.js). */
export const KEEP_X = 220;
export const KEEP_Y = 160;

const axis = (pos: number, lo: number, len: number, z: number, view: number, keep: number) => {
  const need = Math.min(len * z, keep);
  const min = need - (lo + len) * z; // its far edge `need` px into the view
  const max = view - need - lo * z; // its near edge `need` px from the other side
  return Math.min(max, Math.max(min, pos));
};

export interface ClampOpts {
  /** World box around what is on the board; null means no limit. */
  bounds: Box | null;
  /** Viewport size, px. */
  view: { w: number; h: number };
  /** Empty board you can pan into past the content, 0..1 (Board lab `boardRoom` 75% -> 0.75). Default 1. */
  room?: number;
  keepX?: number;
  keepY?: number;
}

/** The camera `c`, moved the least so the board's things stay in view (lib/camera.js `clampCam`). */
export function clampCam(c: Camera, { bounds, view, room = 1, keepX = KEEP_X, keepY = KEEP_Y }: ClampOpts): Camera {
  if (!bounds) return c;
  const k = Math.max(0, Math.min(1, +room || 0));
  const keep = (v: number, base: number) => v - k * Math.max(0, v - base);
  return {
    z: c.z,
    x: axis(c.x, bounds.x, bounds.w, c.z, view.w, keep(view.w, keepX)),
    y: axis(c.y, bounds.y, bounds.h, c.z, view.h, keep(view.h, keepY)),
  };
}

// ---------- animation (lib/camera.js `animateCam`: 900 ms cubic in-out) ----------
export const CAM_ANIM_MS = 900;
export const easeInOutCubic = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
/** The camera at progress `t` (0..1, linear time) from `from` to `to`, eased. */
export function lerpCam(from: Camera, to: Camera, t: number): Camera {
  const e = easeInOutCubic(Math.min(1, Math.max(0, t)));
  return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z: from.z + (to.z - from.z) * e };
}

// ---------- zoom labels ----------
/** The scale shown as a zoom-bar percentage (0.9 shows as 100%). Same as `zoomLabel` with deep zoom on. */
export const scaleToLabel = (z: number): number =>
  z > FULL_Z ? Math.round((100 * z) / FULL_Z) : Math.round((100 * Math.log(z / MIN_Z)) / Math.log(FULL_Z / MIN_Z));
/** The scale for a zoom-bar percentage (inverse of `scaleToLabel`; 100 gives 0.9, 150 gives 1.35, 40 about 0.24). */
export const labelToScale = (pct: number): number =>
  pct > 100 ? (pct / 100) * FULL_Z : MIN_Z * Math.pow(FULL_Z / MIN_Z, pct / 100);
