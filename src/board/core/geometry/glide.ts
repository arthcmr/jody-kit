// Mouse pan inertia (D-109, D-112, D-116) and edge pan while holding a card (D-117), as pure math. Port of jody-app
// board/Board.jsx `glide`, the trail in `startPan` and `edgeSpeed` / `edgeTick`, without requestAnimationFrame,
// `performance.now()`, the camera store or window listeners: the caller owns the frame loop and the clock, passes
// times and frame lengths in, applies the returned camera deltas, and stops the glide on any press or wheel.
// Speeds are screen px a millisecond; camera deltas are screen px added to the camera's x and y.

import type { Point } from '../types';

/** A pointer sample during a pan: screen position and time (ms, any clock the caller keeps consistent). */
export interface TrailSample {
  x: number;
  y: number;
  t: number;
}

/** The settings keys the glide reads (LAB_TUNED in core/model/settings.ts, same names as the app's lab store). */
export interface GlideSettings {
  /** Off: no glide at all. */
  panInertia?: boolean;
  /** Friction: ms to lose about two thirds of the speed (200). */
  panGlide: number;
  /** Fastest start, px a ms (8.4). */
  panInertiaMax: number;
  /** Slower than this when you let go: no glide, px a ms (0.3). */
  panInertiaMin: number;
  /** 'friction' slows a little every frame; 'ease' runs `piDur` ms on the `piEase` curve. */
  piCurve: string;
  /** x the speed you let go at (0.8). */
  piBoost: number;
  /** Ease: how long the glide takes, ms (1200). */
  piDur: number;
  /** Ease: the cubic-bezier control points, bare or as the settings' Easing object. */
  piEase: readonly number[] | { ease: readonly number[] };
  /** How much of the drag's end sets the speed, ms (100). */
  piWindow: number;
  /** Held still this long before letting go: no glide, ms (60). */
  piHold: number;
  /** Friction: the glide ends under this speed, px a ms (0.03). */
  piStop: number;
  /** A flick this close to straight (degrees) glides straight; 0 off. */
  piAxis: number;
  /** At the board's edge: 'slide' on along it, or 'stop'. */
  piEdge: string;
}

/** The longest frame the friction glide integrates at once (Board.jsx: `Math.min(48, now - last)`). */
export const GLIDE_MAX_DT = 48;

/**
 * Keeps a pan trail to the last `piWindow` ms (at least 16, and never fewer than two samples): call after pushing each
 * pointer move. Returns a new array.
 */
export function trimTrail(trail: readonly TrailSample[], settings: Pick<GlideSettings, 'piWindow'>): TrailSample[] {
  const win = Math.max(16, +settings.piWindow || 100);
  const out = [...trail];
  const t = out.length ? out[out.length - 1]!.t : 0;
  while (out.length > 2 && t - out[0]!.t > win) out.shift();
  return out;
}

/**
 * The speed to glide on with when a mouse pan is let go at time `now` (D-109, D-112): from the first to the last sample
 * of `trail` (trimmed to `piWindow`), px a ms. Null when there is no glide: inertia off, fewer than two samples, or
 * the pointer was held still `piHold` ms or more before letting go. The caller skips the glide for touch pointers.
 */
export function releaseVelocity(
  trail: readonly TrailSample[],
  now: number,
  settings: Pick<GlideSettings, 'piWindow' | 'piHold'> & { panInertia?: boolean },
): Point | null {
  if (settings.panInertia === false) return null;
  const tr = trimTrail(trail, settings);
  if (tr.length < 2) return null;
  const a = tr[0]!;
  const b = tr[tr.length - 1]!;
  if (now - b.t >= Math.max(0, +settings.piHold || 60)) return null;
  const dt = Math.max(1, b.t - a.t);
  return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
}

/** A running glide. Treat as opaque; start one with `startGlide`. */
export interface GlideState {
  curve: 'friction' | 'ease';
  /** Friction: the current speed, px a ms. */
  vx: number;
  vy: number;
  /** Ease: ms since the start, the curve's progress so far, and the whole distance. */
  t: number;
  p: number;
  total: Point;
}

const easeOf = (e: GlideSettings['piEase']): readonly number[] => {
  const v = Array.isArray(e) ? e : (e as { ease?: readonly number[] })?.ease;
  return v && v.length === 4 ? v : [0.25, 0.9, 0.35, 1];
};

/**
 * A glide from release velocity `v` (from `releaseVelocity`), or null when it is too slow (`panInertiaMin`). A flick
 * within `piAxis` degrees of straight goes straight; the speed is boosted by `piBoost` and capped at `panInertiaMax`.
 * Ease: the curve's start slope sets the distance, so the glide starts at the speed you let go at.
 */
export function startGlide(v: Point, settings: GlideSettings): GlideState | null {
  let { x: vx, y: vy } = v;
  if (Math.hypot(vx, vy) < Math.max(0, +settings.panInertiaMin || 0)) return null;
  const lock = +settings.piAxis || 0;
  if (lock > 0) {
    const ang = (Math.atan2(Math.abs(vy), Math.abs(vx)) * 180) / Math.PI;
    if (ang < lock) vy = 0;
    else if (ang > 90 - lock) vx = 0;
  }
  const k0 = Math.max(0.05, +settings.piBoost || 1);
  vx *= k0;
  vy *= k0;
  const max = Math.max(0.1, +settings.panInertiaMax || 3);
  const sp = Math.hypot(vx, vy);
  if (sp > max) {
    vx *= max / sp;
    vy *= max / sp;
  }
  const curve = settings.piCurve === 'ease' ? 'ease' : 'friction';
  const dur = Math.max(60, +settings.piDur || 700);
  const e = easeOf(settings.piEase);
  const slope = e[0]! > 0 ? Math.max(0.2, e[1]! / e[0]!) : 3;
  return { curve, vx, vy, t: 0, p: 0, total: { x: (vx * dur) / slope, y: (vy * dur) / slope } };
}

/** One frame of a glide. */
export interface GlideStepResult {
  /** Add to the camera's x and y (screen px). */
  delta: Point;
  /** The glide after this frame, or null when this was its last frame (apply `delta` first). */
  next: GlideState | null;
  /**
   * `piEdge === 'stop'`: after applying `delta`, call `glideHitEdge(delta, got, true)`; with 'slide' pass false (the
   * glide only stops when the camera did not move at all).
   */
  stopAtEdge: boolean;
}

/**
 * Advances a glide by a frame of `dt` ms. Friction (`piCurve 'friction'`): moves at the current speed for
 * `min(dt, GLIDE_MAX_DT)` ms, then loses `exp(-dt / panGlide)` of it; done under `piStop`. Ease (`'ease'`): moves to
 * `piEase(t / piDur)` of the whole distance; done at `piDur`.
 */
export function glideStep(state: GlideState, dt: number, settings: GlideSettings): GlideStepResult {
  const stopAtEdge = settings.piEdge === 'stop';
  if (state.curve === 'ease') {
    const dur = Math.max(60, +settings.piDur || 700);
    const t = state.t + Math.max(0, dt);
    const k = Math.min(1, t / dur);
    const p = cubicBezier(easeOf(settings.piEase))(k);
    const delta = { x: state.total.x * (p - state.p), y: state.total.y * (p - state.p) };
    return { delta, next: k >= 1 ? null : { ...state, t, p }, stopAtEdge };
  }
  const tau = Math.max(40, +settings.panGlide || 325);
  const stopV = Math.max(0.001, +settings.piStop || 0.02);
  const d = Math.min(GLIDE_MAX_DT, Math.max(0, dt));
  const delta = { x: state.vx * d, y: state.vy * d };
  const k = Math.exp(-d / tau);
  const vx = state.vx * k;
  const vy = state.vy * k;
  return { delta, next: Math.hypot(vx, vy) < stopV ? null : { ...state, vx, vy }, stopAtEdge };
}

/**
 * Whether the glide ends at the board's edge: the camera moved `got` (what the clamp let through) for a wanted `delta`.
 * It always ends when the camera did not move at all; with `stopAtEdge` (piEdge 'stop') it also ends when it moved
 * less than 90% of what was wanted (with 'slide' it slides on along the edge).
 */
export function glideHitEdge(delta: Point, got: Point, stopAtEdge: boolean): boolean {
  const want = Math.hypot(delta.x, delta.y);
  const moved = Math.hypot(got.x, got.y);
  if (moved < 0.01 && want > 0.01) return true;
  return stopAtEdge && moved < want * 0.9;
}

/**
 * cubic-bezier(x1, y1, x2, y2) as y = f(x) on 0..1 (Newton steps on x, as the app's DialPanelBezier).
 * `src/tokens/motion.ts` is not importable from board/core, so this is the core's own.
 */
export function cubicBezier(e: readonly number[]): (x: number) => number {
  const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] = e;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const X = (t: number) => ((ax * t + bx) * t + cx) * t;
  const Y = (t: number) => ((ay * t + by) * t + cy) * t;
  const dX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const d = dX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= (X(t) - x) / d;
      t = Math.min(1, Math.max(0, t));
    }
    return Y(t);
  };
}

// ---------------------------------------------------------------- edge pan while holding a card (D-117)

/** The settings keys edge pan reads. Kit defaults (owner decision A5, faster than the app): 48, 0.3, 3.6, 160, 1.6. */
export interface EdgePanSettings {
  /** Off: no edge pan. */
  dragEdge?: boolean;
  /** Band from the screen's edge where it starts, px. */
  deZone: number;
  /** Speed at the start of the band, px a ms. */
  deMin: number;
  /** Speed at full push, px a ms. */
  deMax: number;
  /** Push (past the window's edge too) to reach full speed, px. */
  deRamp: number;
  /** How it builds: 1 even, more is gentle first then quick. */
  deCurve: number;
}

/** The longest frame the edge pan integrates at once (Board.jsx `edgeTick`: `Math.min(32, ...)`; 16 for the first). */
export const EDGE_MAX_DT = 32;

/** Speed for a push `d` px into the band (0 outside it). Board.jsx `edgeSpeed`. */
export function edgeSpeed(d: number, s: EdgePanSettings): number {
  if (d <= 0) return 0;
  const f = Math.min(1, d / Math.max(1, +s.deRamp || 140)) ** Math.max(0.2, +s.deCurve || 1.6);
  const lo = +s.deMin || 0;
  const hi = +s.deMax || 2;
  return lo + (hi - lo) * f;
}

/**
 * Camera velocity while holding a card with the pointer at `pointer` in a `viewport` (both screen px, the viewport's
 * own origin at 0, 0), px a ms on each axis: positive x moves the camera right (the board slides right, showing what
 * is to the left). Speed builds with the push into the `deZone` band at each edge, past the window's edge too. Zero
 * when `dragEdge` is off. The caller multiplies by `min(dt, EDGE_MAX_DT)` per frame, moves the carried cards by the
 * world distance the camera really moved, and does not run it while a dock or tab target is shown.
 */
export function edgePanVelocity(pointer: Point, viewport: { w: number; h: number }, settings: EdgePanSettings): Point {
  if (settings.dragEdge === false) return { x: 0, y: 0 };
  const zone = +settings.deZone || 48;
  const x = edgeSpeed(zone - pointer.x, settings) - edgeSpeed(pointer.x - (viewport.w - zone), settings);
  const y = edgeSpeed(zone - pointer.y, settings) - edgeSpeed(pointer.y - (viewport.h - zone), settings);
  return { x: x || 0, y: y || 0 };
}
