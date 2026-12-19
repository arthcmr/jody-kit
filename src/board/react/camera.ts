// One camera per board, outside React (jody-app lib/camera.js without the module singleton): the transform is written
// straight to the world element, `--cam-z` to the root and the world, and the dot grid to the grid layer, so pan and
// zoom render nothing. Listeners are called at most once per frame.
import type { Box, Camera, Point } from '../core/types';
import {
  CAM_ANIM_MS,
  camTransform,
  fitCamera,
  gridStyle,
  lerpCam,
  screenToWorld,
  worldToScreen,
  zoomLabel,
} from '../core/geometry';
import { prefersReducedMotion } from '../../internal/motion';
import type { CameraApi } from './runtime';

export interface CameraHost {
  /** Zoom limits (settings.minZoom, maxZoom) and the scale shown as 100%. */
  limits(): { min: number; max: number; full: number };
  /** World box of an item, for centerOn. */
  boxOf(id: string): Box | null;
  /** World box of everything on the canvas, for fit. */
  bounds(): Box | null;
  onChange?(c: Camera): void;
}

export interface CameraController extends CameraApi {
  attach(root: HTMLElement | null, world: HTMLElement | null, grid: HTMLElement | null): void;
  /** Write the current camera to the DOM now. */
  paint(): void;
  dispose(): void;
}

const raf = (f: FrameRequestCallback): number =>
  typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(f)
    : (setTimeout(() => f(Date.now()), 16) as unknown as number);
const caf = (h: number) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(h) : clearTimeout(h));

export function createCamera(initial: Camera, host: CameraHost): CameraController {
  let cam: Camera = { ...initial };
  let root: HTMLElement | null = null;
  let world: HTMLElement | null = null;
  let grid: HTMLElement | null = null;
  const ls = new Set<() => void>();
  let pending = 0;
  let anim = 0;
  let animTimer: ReturnType<typeof setTimeout> | null = null;

  const clampZ = (z: number) => {
    const { min, max } = host.limits();
    return Math.min(max, Math.max(min, z));
  };

  function paint() {
    if (world) {
      world.style.transform = camTransform(cam);
      world.style.setProperty('--cam-z', String(cam.z));
    }
    if (root) root.style.setProperty('--cam-z', String(cam.z));
    if (grid) Object.assign(grid.style, gridStyle(cam));
  }

  function emit() {
    if (pending) return;
    pending = raf(() => {
      pending = 0;
      ls.forEach((l) => l());
    });
  }

  function set(next: Camera) {
    const z = clampZ(next.z);
    if (z === cam.z && next.x === cam.x && next.y === cam.y) return;
    cam = { x: next.x, y: next.y, z };
    paint();
    host.onChange?.(cam);
    emit();
  }

  function stopAnim() {
    if (anim) caf(anim);
    anim = 0;
    if (animTimer) clearTimeout(animTimer);
    animTimer = null;
  }

  function animateTo(to: Camera, ms = CAM_ANIM_MS) {
    stopAnim();
    const target = { ...to, z: clampZ(to.z) };
    if (prefersReducedMotion() || ms <= 0) return set(target);
    const from = { ...cam };
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      set(lerpCam(from, target, k));
      anim = k < 1 ? raf(step) : 0;
    };
    anim = raf(step);
    // background tabs pause rAF: land anyway (lib/camera.js)
    animTimer = setTimeout(() => {
      stopAnim();
      set(target);
    }, ms + 600);
  }

  const viewport = () => ({ w: root?.clientWidth || 0, h: root?.clientHeight || 0 });
  const center = (): Point => {
    const v = viewport();
    return { x: v.w / 2, y: v.h / 2 };
  };

  function zoomTo(z: number, around: Point = center()) {
    const nz = clampZ(z);
    const w = screenToWorld(around, cam);
    set({ z: nz, x: around.x - w.x * nz, y: around.y - w.y * nz });
  }

  return {
    get: () => cam,
    set: (c) => {
      stopAnim();
      set(c);
    },
    animateTo,
    subscribe(l) {
      ls.add(l);
      return () => ls.delete(l);
    },
    screenToWorld: (p) => screenToWorld(p, cam),
    worldToScreen: (p) => worldToScreen(p, cam),
    zoomTo: (z, around) => {
      stopAnim();
      zoomTo(z, around);
    },
    zoomBy: (f, around) => {
      stopAnim();
      zoomTo(cam.z * f, around);
    },
    fit(box, opts = {}) {
      const b = box ?? host.bounds();
      const v = viewport();
      if (!b || !v.w || !v.h) return;
      const pad = opts.padding ?? 48;
      const next = fitCamera(b, v.w, v.h, {
        maxZ: opts.maxZoom ?? host.limits().full,
        pad: { t: pad, r: pad, b: pad, l: pad },
      });
      // fitCamera floors the scale at the app's built-in minimum; settings.minZoom may allow less, so re-fit then
      const want = Math.min(opts.maxZoom ?? host.limits().full, (v.w - 2 * pad) / b.w, (v.h - 2 * pad) / b.h);
      const z = clampZ(Math.min(next.z, want));
      const c =
        z === next.z
          ? next
          : { z, x: pad + (v.w - 2 * pad - b.w * z) / 2 - b.x * z, y: pad + (v.h - 2 * pad - b.h * z) / 2 - b.y * z };
      if (opts.animate === false) set(c);
      else animateTo(c, 420);
    },
    centerOn(ids, opts = {}) {
      const bs = (typeof ids === 'string' ? [ids] : ids).map((id) => host.boxOf(id)).filter((x): x is Box => !!x);
      const v = viewport();
      if (!bs.length) return;
      const x0 = Math.min(...bs.map((q) => q.x));
      const y0 = Math.min(...bs.map((q) => q.y));
      const b = {
        x: x0,
        y: y0,
        w: Math.max(...bs.map((q) => q.x + q.w)) - x0,
        h: Math.max(...bs.map((q) => q.y + q.h)) - y0,
      };
      // 'fit': 100% when it fits with 48 px around it, else zoomed out just enough (itemActions.js centerOn)
      const pad = 48;
      const fitZ = Math.min(host.limits().full, (v.w - 2 * pad) / Math.max(1, b.w), (v.h - 2 * pad) / Math.max(1, b.h));
      const z = clampZ(opts.zoom === 'fit' ? (v.w && v.h ? fitZ : host.limits().full) : (opts.zoom ?? cam.z));
      const c = { z, x: v.w / 2 - (b.x + b.w / 2) * z, y: v.h / 2 - (b.y + b.h / 2) * z };
      if (opts.animate === false) set(c);
      else animateTo(c, 420);
    },
    label: () => zoomLabel(cam.z, true, host.limits().min),
    viewport,
    attach(r, w, g) {
      root = r;
      world = w;
      grid = g;
      paint();
    },
    paint,
    dispose() {
      stopAnim();
      if (pending) caf(pending);
      pending = 0;
      ls.clear();
    },
  };
}
