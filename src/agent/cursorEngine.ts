// Pure physics for the agent cursor (ported from jody-app newtab/jody/cursor.js): a spring chasing an aim point that
// travels along a curved, slightly wobbling path. No DOM, no timers, no globals: the caller feeds elapsed time and may
// pass a seeded random source, so every motion is reproducible in tests.

/** A point in the cursor's own coordinate space. */
export interface Vec {
  x: number;
  y: number;
}

/** A random source returning numbers in [0, 1). */
export type Rng = () => number;

/** Spring stiffness (jody-app cursor.js). */
export const SPRING_K = 150;
/** Spring damping: slightly under-damped (zeta about 0.84) so the cursor settles like a hand. */
export const SPRING_D = 20.5;
/** Fixed integration step in seconds used by {@link CursorSim.advance}. */
export const FIXED_DT = 1 / 120;
/** The longest wall-clock slice one `advance` call simulates, in ms (a paused tab must not fast-forward physics). */
export const MAX_ADVANCE_MS = 100;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Small seeded generator (mulberry32). Same seed, same sequence. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Minimum-jerk profile: 0 to 1 with zero velocity and acceleration at both ends. */
export const minJerk = (t: number): number => t * t * t * (10 - 15 * t + 6 * t * t);
/** Human reach: minimum jerk skewed so the landing is longer than the launch. */
export const easeReach = (t: number): number => minJerk(Math.pow(t, 0.8));
/** Smoothstep, used for straight moves (`curve: 0`). */
export const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Options for a move. */
export interface PathOptions {
  /** Fixed duration in ms. Default derived from the distance and `speed`. */
  duration?: number;
  /** Arc strength as a fraction of the distance. 0 gives a straight, smoothstep-eased move without wobble. Default 0.2. */
  curve?: number;
  /** Speed multiplier. Default 1. */
  speed?: number;
  /** Current velocity, which bends the start of the path so a move does not kink. */
  velocity?: Vec;
  /** Random source. Default `Math.random`. */
  rng?: Rng;
}

/** A planned move: a cubic bezier with a fading perpendicular wobble. */
export interface CursorPath {
  p0: Vec;
  p1: Vec;
  c1: Vec;
  c2: Vec;
  /** Unit normal of the flight line. */
  nx: number;
  ny: number;
  /** Wobble amplitude in px, frequency and phase. */
  wob: number;
  wf: number;
  wp: number;
  /** Duration in ms. */
  dur: number;
  /** Easing, `'reach'` for arcs and `'smooth'` for straight moves. */
  ease: 'reach' | 'smooth';
}

/** Default duration of a move of `dist` px at `speed`, clamped to 420 to 1700 ms. */
export function pathDuration(dist: number, speed = 1): number {
  return clamp((380 + Math.sqrt(dist) * 38) / speed, 420, 1700);
}

/** Plans a move from `from` to `to`. */
export function makePath(from: Vec, to: Vec, opts: PathOptions = {}): CursorPath {
  const { duration, curve = 0.2, speed = 1, velocity = { x: 0, y: 0 }, rng = Math.random } = opts;
  const rand = (a: number, b: number) => a + rng() * (b - a);
  const p0 = { ...from };
  const dx = to.x - p0.x;
  const dy = to.y - p0.y;
  const dist = Math.hypot(dx, dy);
  const dur = duration ?? pathDuration(dist, speed);
  const ux = dx / (dist || 1);
  const uy = dy / (dist || 1);
  const nx = -uy;
  const ny = ux;
  // arc: usually one-sided, sometimes a gentle S; the start direction blends with the current momentum
  const side = rng() < 0.5 ? -1 : 1;
  const b1 = dist * curve * rand(0.5, 1.1) * side;
  const b2 = rng() < 0.25 ? -b1 * rand(0.3, 0.6) : b1 * rand(0.4, 0.9);
  const sp = Math.hypot(velocity.x, velocity.y);
  const mom = Math.min(dist * 0.25, sp * 0.12);
  const c1 = {
    x: p0.x + ux * dist * 0.3 + nx * b1 + (sp ? (velocity.x / sp) * mom : 0),
    y: p0.y + uy * dist * 0.3 + ny * b1 + (sp ? (velocity.y / sp) * mom : 0),
  };
  const c2 = { x: p0.x + ux * dist * 0.72 + nx * b2, y: p0.y + uy * dist * 0.72 + ny * b2 };
  const wob = curve === 0 ? 0 : Math.min(dist * 0.025, 7) * rand(0.4, 1);
  return {
    p0,
    p1: { ...to },
    c1,
    c2,
    nx,
    ny,
    wob,
    wf: rand(0.8, 1.6),
    wp: rand(0, Math.PI),
    dur,
    ease: curve === 0 ? 'smooth' : 'reach',
  };
}

/** The point on `path` at eased progress `t` in [0, 1]: bezier plus the fading wobble. */
export function pathPoint(path: CursorPath, t: number): Vec {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  const x = a * path.p0.x + b * path.c1.x + c * path.c2.x + d * path.p1.x;
  const y = a * path.p0.y + b * path.c1.y + c * path.c2.y + d * path.p1.y;
  const w = path.wob * Math.sin(Math.PI * t) * Math.sin(2 * Math.PI * t * path.wf + path.wp);
  return { x: x + path.nx * w, y: y + path.ny * w };
}

/** The aim point on `path` after `elapsedMs` (linear time is clamped to [0, dur], then eased). */
export function pathAim(path: CursorPath, elapsedMs: number): Vec {
  const k = clamp(elapsedMs / path.dur, 0, 1);
  return pathPoint(path, path.ease === 'smooth' ? smooth(k) : easeReach(k));
}

/** Mutable spring state for one axis pair. */
export interface SpringState {
  pos: Vec;
  vel: Vec;
}

/** One semi-implicit Euler step of the spring toward `aim` (mutates `s`). */
export function springStep(s: SpringState, aim: Vec, dt: number, k = SPRING_K, d = SPRING_D): void {
  s.vel.x += (k * (aim.x - s.pos.x) - d * s.vel.x) * dt;
  s.vel.y += (k * (aim.y - s.pos.y) - d * s.vel.y) * dt;
  s.pos.x += s.vel.x * dt;
  s.pos.y += s.vel.y * dt;
}

/** Why a path ended: it arrived within 1.6 px, or the grace period ran out. */
export interface AdvanceResult {
  /** True when a move finished during this call. */
  arrived: boolean;
}

/** Options for {@link CursorSim}. */
export interface CursorSimOptions {
  /** Starting position. Default 0,0. */
  start?: Vec;
  /** Random source for paths. Default `Math.random`. */
  rng?: Rng;
}

const REST_EPS = 0.02;

/**
 * The cursor's physics: a spring-driven point that follows planned paths, plus the tilt the arrow leans with.
 * Time is explicit (`advance(ms)`), integration uses a fixed step.
 */
export class CursorSim {
  pos: Vec;
  vel: Vec = { x: 0, y: 0 };
  aim: Vec;
  /** Degrees to rotate the arrow by, pivoting on its tip. */
  tilt = 0;
  path: CursorPath | null = null;
  /** Simulated time in ms. */
  time = 0;
  private acc: Vec = { x: 0, y: 0 };
  private t0 = 0;
  private carry = 0;
  private rng: Rng;

  constructor({ start = { x: 0, y: 0 }, rng = Math.random }: CursorSimOptions = {}) {
    this.pos = { ...start };
    this.aim = { ...start };
    this.rng = rng;
  }

  /** Teleports (no travel). Cancels any move. */
  setPosition(p: Vec): void {
    this.pos = { ...p };
    this.aim = { ...p };
    this.vel = { x: 0, y: 0 };
    this.acc = { x: 0, y: 0 };
    this.tilt = 0;
    this.path = null;
  }

  /** Starts a move from the current position and returns the planned path. */
  moveTo(to: Vec, opts: Omit<PathOptions, 'velocity' | 'rng'> = {}): CursorPath {
    const path = makePath(this.pos, to, { ...opts, velocity: this.vel, rng: this.rng });
    this.path = path;
    this.t0 = this.time;
    return path;
  }

  /** Ends the current move on its target at once. */
  snap(): void {
    if (this.path) this.setPosition(this.path.p1);
  }

  /** True when nothing moves: no path, spring and tilt at rest. */
  get idle(): boolean {
    return (
      !this.path &&
      Math.hypot(this.vel.x, this.vel.y) < REST_EPS &&
      Math.hypot(this.aim.x - this.pos.x, this.aim.y - this.pos.y) < REST_EPS &&
      Math.abs(this.tilt) < REST_EPS
    );
  }

  /** Advances by `ms` of wall time in fixed steps. Snaps to rest once everything is below the threshold. */
  advance(ms: number): AdvanceResult {
    const span = clamp(ms, 0, MAX_ADVANCE_MS);
    let arrived = false;
    this.carry += span / 1000;
    while (this.carry >= FIXED_DT - 1e-9) {
      this.carry -= FIXED_DT;
      this.time += FIXED_DT * 1000;
      if (this.path) {
        const elapsed = this.time - this.t0;
        this.aim = pathAim(this.path, elapsed);
        if (elapsed >= this.path.dur) {
          const dist = Math.hypot(this.pos.x - this.path.p1.x, this.pos.y - this.path.p1.y);
          if (dist < 1.6 || elapsed > this.path.dur + 420) {
            this.aim = { ...this.path.p1 };
            this.path = null;
            arrived = true;
          }
        }
      }
      this.integrate(FIXED_DT);
    }
    if (this.idleCandidate()) {
      this.pos = { ...this.aim };
      this.vel = { x: 0, y: 0 };
      this.tilt = 0;
    }
    return { arrived };
  }

  private idleCandidate(): boolean {
    return (
      !this.path &&
      Math.hypot(this.vel.x, this.vel.y) < 0.5 &&
      Math.hypot(this.aim.x - this.pos.x, this.aim.y - this.pos.y) < 0.05 &&
      Math.abs(this.tilt) < 0.05
    );
  }

  private integrate(dt: number): void {
    const pvx = this.vel.x;
    const pvy = this.vel.y;
    springStep(this, this.aim, dt);
    // smoothed acceleration drives the centripetal lean
    const f = 1 - Math.exp(-dt * 12);
    this.acc.x += ((this.vel.x - pvx) / dt - this.acc.x) * f;
    this.acc.y += ((this.vel.y - pvy) / dt - this.acc.y) * f;
    const sp = Math.hypot(this.vel.x, this.vel.y);
    const lat = sp > 25 ? (this.vel.x * this.acc.y - this.vel.y * this.acc.x) / sp : 0; // signed sideways acceleration
    const target = clamp(clamp(lat * 0.007, -9, 9) + clamp(this.vel.x * 0.005, -5, 5), -11, 11);
    this.tilt += (target - this.tilt) * (1 - Math.exp(-dt * 7));
  }
}
