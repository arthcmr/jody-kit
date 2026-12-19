import { describe, expect, it } from 'vitest';
import {
  CursorSim,
  FIXED_DT,
  SPRING_D,
  SPRING_K,
  easeReach,
  makePath,
  minJerk,
  pathAim,
  pathDuration,
  pathPoint,
  seededRng,
  smooth,
  springStep,
  type SpringState,
} from './cursorEngine';

const run = (sim: CursorSim, ms: number, step = 16) => {
  for (let t = 0; t < ms; t += step) sim.advance(step);
};

describe('constants and easing', () => {
  it('keeps the jody-app spring', () => {
    expect(SPRING_K).toBe(150);
    expect(SPRING_D).toBe(20.5);
  });
  it('easings run 0 to 1 and are monotone', () => {
    for (const f of [minJerk, easeReach, smooth]) {
      expect(f(0)).toBe(0);
      expect(f(1)).toBeCloseTo(1, 10);
      let prev = -1;
      for (let i = 0; i <= 100; i++) {
        const v = f(i / 100);
        expect(v).toBeGreaterThanOrEqual(prev);
        prev = v;
      }
    }
  });
  it('the reach easing is ahead at the midpoint, so the landing is longer than the launch', () => {
    expect(easeReach(0.5)).toBeGreaterThan(0.5);
  });
});

describe('spring step response', () => {
  const respond = (seconds: number, dt = FIXED_DT) => {
    const s: SpringState = { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 } };
    const trace: number[] = [];
    for (let t = 0; t < seconds; t += dt) {
      springStep(s, { x: 100, y: 0 }, dt);
      trace.push(s.pos.x);
    }
    return trace;
  };
  it('settles on the target', () => {
    const tr = respond(2.5);
    expect(tr[tr.length - 1]).toBeCloseTo(100, 1);
  });
  it('is slightly under-damped: overshoot under 2 percent', () => {
    const peak = Math.max(...respond(2));
    expect(peak).toBeGreaterThan(100);
    expect(peak).toBeLessThan(102);
  });
  it('rises to 90 percent in a quarter second or so', () => {
    const tr = respond(1);
    const i = tr.findIndex((v) => v >= 90);
    const t = (i + 1) * FIXED_DT;
    expect(t).toBeGreaterThan(0.2);
    expect(t).toBeLessThan(0.45);
  });
  it('does not move without a target offset', () => {
    const s: SpringState = { pos: { x: 5, y: 5 }, vel: { x: 0, y: 0 } };
    springStep(s, { x: 5, y: 5 }, 0.01);
    expect(s.pos).toEqual({ x: 5, y: 5 });
  });
});

describe('seededRng', () => {
  it('repeats for a seed and differs across seeds', () => {
    const a = seededRng(7);
    const b = seededRng(7);
    const c = seededRng(8);
    const sa = [a(), a(), a()];
    expect(sa).toEqual([b(), b(), b()]);
    expect(sa).not.toEqual([c(), c(), c()]);
    for (const v of sa) (expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThan(1));
  });
});

describe('paths', () => {
  const from = { x: 0, y: 0 };
  const to = { x: 400, y: 300 };
  it('duration follows the distance and clamps', () => {
    expect(pathDuration(0)).toBe(420);
    expect(pathDuration(500)).toBeCloseTo(380 + Math.sqrt(500) * 38, 6);
    expect(pathDuration(1e7)).toBe(1700);
    expect(pathDuration(500, 2)).toBeLessThan(pathDuration(500, 1));
  });
  it('is deterministic for a seed', () => {
    const a = makePath(from, to, { rng: seededRng(3) });
    const b = makePath(from, to, { rng: seededRng(3) });
    expect(a).toEqual(b);
    expect(makePath(from, to, { rng: seededRng(4) })).not.toEqual(a);
  });
  it('starts and ends exactly on its endpoints', () => {
    const p = makePath(from, to, { rng: seededRng(11) });
    expect(pathPoint(p, 0)).toEqual(from);
    const end = pathPoint(p, 1);
    expect(end.x).toBeCloseTo(400, 6);
    expect(end.y).toBeCloseTo(300, 6);
    expect(pathAim(p, -5)).toEqual(from);
    expect(pathAim(p, p.dur * 3).x).toBeCloseTo(400, 6);
  });
  it('arcs away from the straight line by about curve times distance', () => {
    const p = makePath(from, to, { rng: seededRng(5), curve: 0.2 });
    let maxOff = 0;
    for (let i = 0; i <= 50; i++) {
      const q = pathPoint(p, i / 50);
      // distance of q from the line through from and to (length 500)
      maxOff = Math.max(maxOff, Math.abs((q.x * 300 - q.y * 400) / 500));
    }
    expect(maxOff).toBeGreaterThan(5);
    expect(maxOff).toBeLessThan(500 * 0.2 * 1.1 + 10);
  });
  it('curve 0 is a straight smoothstep move without wobble', () => {
    const p = makePath(from, to, { curve: 0, rng: seededRng(1), duration: 800 });
    expect(p.ease).toBe('smooth');
    expect(p.wob).toBe(0);
    expect(p.dur).toBe(800);
    for (let i = 0; i <= 20; i++) {
      const q = pathAim(p, (i / 20) * 800);
      expect(Math.abs((q.x * 300 - q.y * 400) / 500)).toBeLessThan(1e-6);
    }
  });
  it('a zero-length move does not produce NaN', () => {
    const p = makePath(from, from, { rng: seededRng(2) });
    const q = pathPoint(p, 0.5);
    expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
  });
  it('current velocity bends the start of the path', () => {
    const still = makePath(from, to, { rng: seededRng(9) });
    const moving = makePath(from, to, { rng: seededRng(9), velocity: { x: 0, y: 1000 } });
    expect(moving.c1.y).toBeGreaterThan(still.c1.y);
    expect(moving.c2).toEqual(still.c2);
  });
});

describe('CursorSim', () => {
  it('travels to the target, reports arrival once and comes to rest', () => {
    const sim = new CursorSim({ rng: seededRng(1) });
    const path = sim.moveTo({ x: 300, y: 120 });
    let arrivals = 0;
    for (let t = 0; t < 4000; t += 16) if (sim.advance(16).arrived) arrivals++;
    expect(arrivals).toBe(1);
    expect(path.dur).toBeGreaterThanOrEqual(420);
    expect(sim.pos).toEqual({ x: 300, y: 120 });
    expect(sim.idle).toBe(true);
    expect(sim.tilt).toBe(0);
  });
  it('arrives no earlier than the planned duration', () => {
    const sim = new CursorSim({ rng: seededRng(2) });
    const path = sim.moveTo({ x: 600, y: 0 }, { duration: 1000 });
    let t = 0;
    while (!sim.advance(10).arrived && t < 5000) t += 10;
    expect(t).toBeGreaterThanOrEqual(path.dur - 20);
    expect(t).toBeLessThan(path.dur + 600);
  });
  it('the spring lags the aim mid flight and leans the arrow', () => {
    const sim = new CursorSim({ rng: seededRng(6) });
    sim.moveTo({ x: 500, y: 200 }, { duration: 1000 });
    let maxTilt = 0;
    for (let t = 0; t < 600; t += 10) {
      sim.advance(10);
      maxTilt = Math.max(maxTilt, Math.abs(sim.tilt));
    }
    expect(maxTilt).toBeGreaterThan(0.1);
    expect(maxTilt).toBeLessThanOrEqual(11);
    expect(Math.hypot(sim.aim.x - sim.pos.x, sim.aim.y - sim.pos.y)).toBeGreaterThan(0);
  });
  it('is reproducible with the same seed and step sizes', () => {
    const go = () => {
      const sim = new CursorSim({ rng: seededRng(42) });
      sim.moveTo({ x: 250, y: 90 });
      run(sim, 500);
      return { ...sim.pos };
    };
    expect(go()).toEqual(go());
  });
  it('gives nearly the same trajectory for different frame sizes (fixed step)', () => {
    const at = (step: number) => {
      const sim = new CursorSim({ rng: seededRng(42) });
      sim.moveTo({ x: 250, y: 90 });
      run(sim, 480, step);
      return sim.pos;
    };
    const a = at(8);
    const b = at(24);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(3);
  });
  it('a second move starts from where the first got to', () => {
    const sim = new CursorSim({ rng: seededRng(5) });
    sim.moveTo({ x: 400, y: 0 });
    run(sim, 300);
    const mid = { ...sim.pos };
    const p2 = sim.moveTo({ x: 0, y: 0 });
    expect(p2.p0).toEqual(mid);
  });
  it('ignores huge frame gaps (paused tab) by capping the slice', () => {
    const sim = new CursorSim({ rng: seededRng(5) });
    sim.moveTo({ x: 400, y: 0 }, { duration: 1000 });
    sim.advance(60_000);
    expect(sim.path).not.toBeNull();
  });
  it('snap and setPosition jump', () => {
    const sim = new CursorSim();
    sim.moveTo({ x: 10, y: 10 });
    sim.snap();
    expect(sim.pos).toEqual({ x: 10, y: 10 });
    expect(sim.path).toBeNull();
    sim.setPosition({ x: 1, y: 2 });
    expect(sim.aim).toEqual({ x: 1, y: 2 });
  });
});
