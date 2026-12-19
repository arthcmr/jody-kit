import { describe, expect, it } from 'vitest';
import {
  FULL_Z,
  MAX_Z,
  MIN_Z,
  camTransform,
  fitCamera,
  fullZ,
  maxZ,
  minZ,
  toScreen,
  toWorld,
  validCam,
  zoomLabel,
} from './cameraMath';
import {
  KEEP_X,
  boxToScreen,
  boxToWorld,
  centerOn,
  clampCam,
  clampZoom,
  easeInOutCubic,
  fitRect,
  labelToScale,
  lerpCam,
  panBy,
  scaleToLabel,
  screenToWorld,
  viewRect,
  wheelZoomFactor,
  worldToScreen,
  zoomAt,
  zoomLimits,
} from './camera';

describe('cameraMath', () => {
  it('zoom range and labels (0.9 shows as 100%)', () => {
    expect(minZ()).toBeCloseTo(MIN_Z * 9 ** 0.4, 10);
    expect(maxZ()).toBe(MAX_Z);
    expect(fullZ()).toBe(FULL_Z);
    expect(minZ(false)).toBe(0.35);
    expect(maxZ(false)).toBe(2);
    expect(fullZ(false)).toBe(1);
    expect(zoomLabel(0.9)).toBe(100);
    expect(zoomLabel(1.35)).toBe(150);
    expect(zoomLabel(minZ())).toBe(40);
    expect(zoomLabel(0.5, false)).toBe(50);
  });

  it('transforms round-trip', () => {
    const c = { x: 100, y: -50, z: 0.5 };
    const p = { x: 30, y: 40 };
    expect(toWorld(toScreen(p, c), c)).toEqual(p);
    expect(camTransform(c)).toBe('translate(100px, -50px) scale(0.5)');
  });

  it('validCam and fitCamera', () => {
    expect(validCam({ x: 0, y: 0, z: 1 })).toBe(true);
    expect(validCam({ x: 0, y: 0, z: 5 })).toBe(false);
    expect(validCam({ x: NaN, y: 0, z: 1 })).toBe(false);
    expect(validCam(null)).toBe(false);
    const c = fitCamera({ x: 0, y: 0, w: 1000, h: 500 }, 1500, 900);
    expect(c.z).toBe(FULL_Z);
    const small = fitCamera({ x: 0, y: 0, w: 100000, h: 100000 }, 1500, 900);
    expect(small.z).toBe(minZ());
  });
});

describe('camera', () => {
  it('screen and world conversions', () => {
    const c = { x: 10, y: 20, z: 2 };
    expect(worldToScreen({ x: 1, y: 1 }, c)).toEqual({ x: 12, y: 22 });
    expect(screenToWorld({ x: 12, y: 22 }, c)).toEqual({ x: 1, y: 1 });
    expect(boxToScreen({ x: 1, y: 1, w: 5, h: 5 }, c)).toEqual({ x: 12, y: 22, w: 10, h: 10 });
    expect(boxToWorld({ x: 12, y: 22, w: 10, h: 10 }, c)).toEqual({ x: 1, y: 1, w: 5, h: 5 });
    expect(viewRect({ x: -100, y: -50, z: 0.5 }, 1000, 800)).toEqual({ x: 200, y: 100, w: 2000, h: 1600 });
  });

  it('zoomAt keeps the point under the pointer and clamps', () => {
    const c = { x: 0, y: 0, z: 1 };
    const pt = { x: 300, y: 200 };
    const w = screenToWorld(pt, c);
    const n = zoomAt(c, pt, 1.2);
    expect(n.z).toBe(1.2);
    const back = worldToScreen(w, n);
    expect(back.x).toBeCloseTo(300, 9);
    expect(back.y).toBeCloseTo(200, 9);
    expect(zoomAt(c, pt, 99).z).toBe(MAX_Z);
    expect(zoomAt(c, pt, 0.001).z).toBe(minZ());
    expect(zoomAt(c, pt, 3, { min: 0.1, max: 4 }).z).toBe(3);
    expect(clampZoom(10)).toBe(MAX_Z);
    expect(zoomLimits(false)).toEqual({ min: 0.35, max: 2 });
  });

  it('pan, wheel factor, fit and centre', () => {
    expect(panBy({ x: 1, y: 2, z: 1 }, 10, -5)).toEqual({ x: 11, y: -3, z: 1 });
    expect(wheelZoomFactor(0)).toBe(1);
    expect(wheelZoomFactor(-100, 1, 2.5)).toBeGreaterThan(wheelZoomFactor(-100));
    expect(fitRect({ x: 0, y: 0, w: 100, h: 100 }, 800, 600)).toEqual(
      fitCamera({ x: 0, y: 0, w: 100, h: 100 }, 800, 600),
    );
    const cc = centerOn({ x: 100, y: 100 }, 1, 800, 600);
    expect(worldToScreen({ x: 100, y: 100 }, cc)).toEqual({ x: 400, y: 300 });
  });

  it('clampCam keeps part of the board in view', () => {
    const bounds = { x: 0, y: 0, w: 1000, h: 1000 };
    const view = { w: 1000, h: 800 };
    const c = clampCam({ x: -5000, y: 0, z: 1 }, { bounds, view });
    // with room 1 the far edge stays KEEP_X px in view
    expect(c.x).toBe(KEEP_X - 1000);
    expect(clampCam({ x: 5000, y: 0, z: 1 }, { bounds, view }).x).toBe(1000 - KEEP_X);
    // room 0: the whole view must stay covered as far as the content allows
    expect(clampCam({ x: -5000, y: 0, z: 1 }, { bounds, view, room: 0 }).x).toBe(0);
    const same = { x: 1, y: 2, z: 1 };
    expect(clampCam(same, { bounds: null, view })).toBe(same);
  });

  it('animation curve and lerp', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(lerpCam({ x: 0, y: 0, z: 1 }, { x: 10, y: 20, z: 2 }, 1)).toEqual({ x: 10, y: 20, z: 2 });
    expect(lerpCam({ x: 0, y: 0, z: 1 }, { x: 10, y: 20, z: 2 }, -1)).toEqual({ x: 0, y: 0, z: 1 });
  });

  it('zoom label mapping both ways', () => {
    expect(scaleToLabel(0.9)).toBe(100);
    expect(scaleToLabel(1.35)).toBe(150);
    expect(labelToScale(100)).toBeCloseTo(0.9, 10);
    expect(labelToScale(150)).toBeCloseTo(1.35, 10);
    expect(labelToScale(40)).toBeCloseTo(minZ(), 10);
    for (const pct of [40, 55, 80, 100, 120, 150]) expect(scaleToLabel(labelToScale(pct))).toBe(pct);
  });
});
