import { describe, expect, it } from 'vitest';
import { LAB_TUNED } from '../model/settings';
import {
  EDGE_MAX_DT,
  GLIDE_MAX_DT,
  cubicBezier,
  edgePanVelocity,
  edgeSpeed,
  glideHitEdge,
  glideStep,
  releaseVelocity,
  startGlide,
  trimTrail,
  type EdgePanSettings,
  type GlideSettings,
  type GlideState,
} from './glide';

const S: GlideSettings & EdgePanSettings = { ...LAB_TUNED };
const run = (st: GlideState | null, s: GlideSettings, dt = 16) => {
  let total = { x: 0, y: 0 };
  let frames = 0;
  while (st && frames < 10000) {
    const r = glideStep(st, dt, s);
    total = { x: total.x + r.delta.x, y: total.y + r.delta.y };
    st = r.next;
    frames++;
  }
  return { total, frames };
};

describe('releaseVelocity (D-109, D-112)', () => {
  it('reads the speed over the last piWindow ms of the drag', () => {
    const trail = [
      { x: 0, y: 0, t: 0 },
      { x: 100, y: 0, t: 100 }, // outside the window once later samples come
      { x: 200, y: 0, t: 200 },
      { x: 300, y: 50, t: 250 },
    ];
    expect(trimTrail(trail, S).map((p) => p.t)).toEqual([200, 250]);
    expect(releaseVelocity(trail, 260, S)).toEqual({ x: 2, y: 1 });
  });
  it('none when held still piHold ms or more, with too few samples, or with inertia off', () => {
    const trail = [
      { x: 0, y: 0, t: 0 },
      { x: 50, y: 0, t: 50 },
    ];
    expect(releaseVelocity(trail, 50 + 59, S)).not.toBeNull();
    expect(releaseVelocity(trail, 50 + 60, S)).toBeNull();
    expect(releaseVelocity(trail.slice(0, 1), 50, S)).toBeNull();
    expect(releaseVelocity(trail, 50, { ...S, panInertia: false })).toBeNull();
    // two samples at the same time: dt counts as 1 ms
    expect(
      releaseVelocity(
        [
          { x: 0, y: 0, t: 5 },
          { x: 3, y: 0, t: 5 },
        ],
        5,
        S,
      ),
    ).toEqual({ x: 3, y: 0 });
    // the window is at least 16 ms and keeps two samples
    expect(
      trimTrail(
        [
          { x: 0, y: 0, t: 0 },
          { x: 0, y: 0, t: 1000 },
        ],
        { piWindow: 1 },
      ),
    ).toHaveLength(2);
  });
});

describe('startGlide', () => {
  it('too slow: no glide', () => {
    expect(startGlide({ x: 0.2, y: 0 }, S)).toBeNull();
  });
  it('boosts by piBoost and caps at panInertiaMax', () => {
    expect(startGlide({ x: 2, y: 0 }, S)).toMatchObject({ curve: 'friction', vx: 1.6, vy: 0 });
    const fast = startGlide({ x: 30, y: 40 }, S)!;
    expect(Math.hypot(fast.vx, fast.vy)).toBeCloseTo(8.4);
  });
  it('a nearly straight flick goes straight (piAxis)', () => {
    const s = { ...S, piAxis: 10 };
    expect(startGlide({ x: 2, y: 0.2 }, s)!.vy).toBe(0);
    expect(startGlide({ x: 0.2, y: 2 }, s)!.vx).toBe(0);
    const diag = startGlide({ x: 2, y: 2 }, s)!;
    expect(diag.vx).toBeCloseTo(1.6);
    expect(diag.vy).toBeCloseTo(1.6);
  });
});

describe('glideStep', () => {
  it('friction: loses speed every frame and stops under piStop', () => {
    const st = startGlide({ x: 2, y: 0 }, S)!;
    const r = glideStep(st, 16, S);
    expect(r.delta).toEqual({ x: 1.6 * 16, y: 0 });
    expect(r.next!.vx).toBeCloseTo(1.6 * Math.exp(-16 / 200));
    const { total } = run(st, S);
    // about v * tau, a bit less for the cut-off under piStop
    expect(total.x).toBeGreaterThan(1.6 * 200 * 0.9);
    expect(total.x).toBeLessThan(1.6 * 200 * 1.1);
    // a long frame is integrated as GLIDE_MAX_DT at most
    expect(glideStep(st, 500, S).delta.x).toBeCloseTo(1.6 * GLIDE_MAX_DT);
  });
  it('ease: runs piDur ms on the piEase curve, starting at the release speed', () => {
    const s = { ...S, piCurve: 'ease' };
    const st = startGlide({ x: 2, y: 0 }, s)!;
    expect(st.curve).toBe('ease');
    const { total, frames } = run(st, s, 16);
    expect(frames).toBe(Math.ceil(1200 / 16));
    // the whole distance: v * dur / slope, slope = y1 / x1 of the curve
    expect(total.x).toBeCloseTo((1.6 * 1200) / (0.85 / 0.15));
    // the first frame moves at about the release speed
    const first = glideStep(st, 1, s).delta.x;
    expect(first).toBeGreaterThan(1.6 * 0.8);
    expect(first).toBeLessThan(1.6 * 1.2);
    // a bare control-point array works as well as the Easing object
    expect(startGlide({ x: 2, y: 0 }, { ...s, piEase: [0.15, 0.85, 0.25, 1] })!.total.x).toBeCloseTo(st.total.x);
  });
  it('piEdge: stop vs slide', () => {
    const st = startGlide({ x: 2, y: 0 }, S)!;
    expect(glideStep(st, 16, S).stopAtEdge).toBe(true);
    expect(glideStep(st, 16, { ...S, piEdge: 'slide' }).stopAtEdge).toBe(false);
    const want = { x: 10, y: 10 };
    expect(glideHitEdge(want, { x: 0, y: 0 }, false)).toBe(true); // did not move at all: always stops
    expect(glideHitEdge(want, { x: 10, y: 0 }, false)).toBe(false); // slides along the edge
    expect(glideHitEdge(want, { x: 10, y: 0 }, true)).toBe(true);
    expect(glideHitEdge(want, want, true)).toBe(false);
  });
});

describe('cubicBezier', () => {
  it('ends at 0 and 1 and follows the curve', () => {
    const f = cubicBezier([0.25, 0.1, 0.25, 1]);
    expect(f(0)).toBeCloseTo(0);
    expect(f(1)).toBeCloseTo(1);
    expect(f(0.5)).toBeCloseTo(0.8024, 3); // CSS `ease` at 50%
    expect(cubicBezier([0, 0, 1, 1])(0.3)).toBeCloseTo(0.3);
  });
});

describe('edgePanVelocity (D-117, kit defaults faster than the app)', () => {
  const vp = { w: 1000, h: 800 };
  it('zero away from the edges; builds with the push, past the window edge too', () => {
    expect(edgePanVelocity({ x: 500, y: 400 }, vp, S)).toEqual({ x: 0, y: 0 });
    // just inside the band: deMin and a bit
    const near = edgePanVelocity({ x: 47, y: 400 }, vp, S);
    expect(near.x).toBeGreaterThan(0.3);
    expect(near.x).toBeLessThan(0.31);
    // full push at deRamp px into the band (here, past the window's edge)
    expect(edgePanVelocity({ x: 48 - 160, y: 400 }, vp, S).x).toBeCloseTo(3.6);
    expect(edgePanVelocity({ x: -1000, y: 400 }, vp, S).x).toBeCloseTo(3.6);
    // the right and bottom edges pan the other way; corners on both axes
    const c = edgePanVelocity({ x: 1000, y: 800 }, vp, S);
    expect(c.x).toBeLessThan(0);
    expect(c.y).toBeLessThan(0);
    expect(c.x).toBeCloseTo(-edgeSpeed(48, S));
    // the curve: half the ramp gives (1/2)^deCurve of the range
    expect(edgeSpeed(80, S)).toBeCloseTo(0.3 + 3.3 * 0.5 ** 1.6);
    expect(edgeSpeed(0, S)).toBe(0);
  });
  it('off with dragEdge false; the kit defaults are the owner-tuned ones', () => {
    expect(edgePanVelocity({ x: 0, y: 0 }, vp, { ...S, dragEdge: false })).toEqual({ x: 0, y: 0 });
    expect([S.deZone, S.deMin, S.deMax, S.deRamp, S.deCurve]).toEqual([48, 0.3, 3.6, 160, 1.6]);
    expect(EDGE_MAX_DT).toBe(32);
  });
});
