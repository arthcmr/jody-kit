// Pure camera math. Port of jody-app lib/cameraMath.js. `deep` is the `canvas.deepZoom` flag as a parameter
// (default on, as shipped). screen = world * z + (x, y).

import type { Box, Camera, Point } from '../types';

// Zoom range (D-32, D-62, D-63, D-65): 100% is shown at a scale of 0.9, 150% at most, 40% at the furthest out.
export const MIN_Z = 0.1;
export const FULL_Z = 0.9; // shown as 100%
export const MAX_Z = FULL_Z * 1.5; // shown as 150%
// Dec 15: zooming out stops at 40% as shown (0% would be MIN_Z)
export const OUT_LABEL = 40;
export const minZ = (deep = true): number => (deep ? MIN_Z * (FULL_Z / MIN_Z) ** (OUT_LABEL / 100) : 0.35);
export const maxZ = (deep = true): number => (deep ? MAX_Z : 2);
/** The zoom as "100%": what Shift+0 goes to and the most a fit uses. */
export const fullZ = (deep = true): number => (deep ? FULL_Z : 1);
/** The zoom as shown in the zoom bar: 0% at MIN_Z, 100% at 0.9 (even steps on a log scale), 150% at most. */
export const zoomLabel = (z: number, deep = true, floor = MIN_Z): number => {
  if (!deep) return Math.round(z * 100);
  if (z > FULL_Z) return Math.round((100 * z) / FULL_Z);
  // a board that allows zooming out past MIN_Z (settings.minZoom) puts 0% at its own floor, so the label never goes negative
  const lo = Math.min(MIN_Z, Math.max(1e-6, floor));
  return Math.max(0, Math.round((100 * Math.log(z / lo)) / Math.log(FULL_Z / lo)));
};
export const camTransform = (c: Camera): string => `translate(${c.x}px, ${c.y}px) scale(${c.z})`;
export const toScreen = (p: Point, c: Camera): Point => ({ x: p.x * c.z + c.x, y: p.y * c.z + c.y });
export const toWorld = (p: Point, c: Camera): Point => ({ x: (p.x - c.x) / c.z, y: (p.y - c.y) / c.z });

/** True when `c` looks like a usable camera (used for values read from storage). */
export const validCam = (c: unknown, deep = true): c is Camera => {
  if (!c || typeof c !== 'object') return false;
  const o = c as Record<string, unknown>;
  return (
    [o.x, o.y, o.z].every((n) => typeof n === 'number' && Number.isFinite(n)) &&
    (o.z as number) >= minZ(deep) &&
    (o.z as number) <= maxZ(deep)
  );
};

export interface FitPad {
  t: number;
  r: number;
  b: number;
  l: number;
}
export interface FitOpts {
  /** Most zoom a fit uses (1.05). */
  maxZ?: number;
  pad?: FitPad;
  deep?: boolean;
}

/** The camera that fits a world rect in a viewport, leaving room for the dock at the bottom. */
export function fitCamera(
  rect: Box,
  vw: number,
  vh: number,
  { maxZ: most = 1.05, pad = { t: 36, r: 40, b: 104, l: 32 }, deep = true }: FitOpts = {},
): Camera {
  const z = Math.max(
    minZ(deep),
    Math.min(most, fullZ(deep), (vw - pad.l - pad.r) / rect.w, (vh - pad.t - pad.b) / rect.h),
  );
  const x = pad.l + (vw - pad.l - pad.r - rect.w * z) / 2 - rect.x * z;
  const y = pad.t + (vh - pad.t - pad.b - rect.h * z) / 2 - rect.y * z;
  return { x, y, z };
}
