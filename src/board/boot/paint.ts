// The boot painter (jody-app board/bootPaint.js): plain DOM, no React, no await. It paints the board's silhouettes from
// a tiny snapshot so the first frame shows the board, then the real board mounts and `dispose()` takes the paint away.
// Kept small on purpose: it runs before anything else loads. Nothing happens on import.
import type { Camera } from '../core/types';
import { gridStyle } from '../core/geometry/grid';

/** One painted silhouette. Keys are short: the snapshot is stored as JSON on the boot path. */
export interface BootShape {
  id: string;
  /** Kind: c card, n note, z zone (container), t text. */
  k: 'c' | 'n' | 'z' | 't';
  x: number;
  y: number;
  w: number;
  h: number;
  /** Rotation, degrees. */
  r?: number;
  /** Fill colour (a note's paper). */
  f?: string;
  /** Text colour on the fill. */
  i?: string;
  /** A short label (title or first words). */
  l?: string;
}

/** The snapshot: a version, the camera and the shapes, bottom first. */
export interface BootSnapshot {
  v: 1;
  cam: Camera | null;
  items: BootShape[];
}

/** What `paintBoot` returns. */
export interface BootPaint {
  /** The camera the paint used: give it to <Board defaultCamera> so the hand-over does not move anything. */
  camera: Camera;
  /** The painted layer. */
  el: HTMLElement;
  /** Remove the paint (after the board has mounted). `fade` lets it fade out over 160 ms. */
  dispose(fade?: boolean): void;
}

export interface PaintOptions {
  /** Camera to use instead of the snapshot's. */
  camera?: Camera;
  /** Viewport size for the fit when there is no camera (default the root's size). */
  viewport?: { w: number; h: number };
}

/** The snapshot from its JSON, or null when absent or not valid. Never throws. */
export function parseBootSnapshot(raw: string | BootSnapshot | null | undefined): BootSnapshot | null {
  try {
    const s = typeof raw === 'string' ? (JSON.parse(raw) as BootSnapshot) : raw;
    return s && s.v === 1 && Array.isArray(s.items) ? s : null;
  } catch {
    return null;
  }
}

const ok = (c: Camera | null | undefined): c is Camera =>
  !!c && [c.x, c.y, c.z].every((n) => typeof n === 'number' && isFinite(n)) && c.z > 0;

/** Fit the shapes in the view, at most at 0.9 (the scale shown as 100%). */
function fit(items: BootShape[], vw: number, vh: number): Camera {
  if (!items.length || !vw || !vh) return { x: 0, y: 0, z: 0.9 };
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const s of items) {
    x0 = Math.min(x0, s.x);
    y0 = Math.min(y0, s.y);
    x1 = Math.max(x1, s.x + s.w);
    y1 = Math.max(y1, s.y + s.h);
  }
  const p = 48;
  const z = Math.max(0.1, Math.min(0.9, (vw - 2 * p) / (x1 - x0 || 1), (vh - 2 * p) / (y1 - y0 || 1)));
  return { z, x: (vw - (x1 - x0) * z) / 2 - x0 * z, y: (vh - (y1 - y0) * z) / 2 - y0 * z };
}

const div = (cls: string, parent: HTMLElement): HTMLElement => {
  const n = document.createElement('div');
  n.className = cls;
  parent.append(n);
  return n;
};

/**
 * Paint `snap` into `root` (appended; `root` should be positioned, as the board's container is). Without a snapshot
 * it paints the empty canvas and grid, which is still a contentful first paint.
 */
export function paintBoot(
  root: HTMLElement,
  snap: BootSnapshot | string | null | undefined,
  opts: PaintOptions = {},
): BootPaint {
  const s = parseBootSnapshot(snap);
  const items = s ? s.items : [];
  const camera = ok(opts.camera)
    ? opts.camera
    : ok(s?.cam)
      ? s!.cam!
      : fit(items, opts.viewport?.w ?? root.clientWidth, opts.viewport?.h ?? root.clientHeight);
  const el = document.createElement('div');
  el.className = 'jk-boot';
  el.setAttribute('data-jk', 'board-boot');
  el.setAttribute('aria-hidden', 'true');
  Object.assign(div('jk-grid', el).style, { position: 'absolute', inset: '0' }, gridStyle(camera));
  const world = div('jk-boot-world', el);
  world.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.z})`;
  for (const it of items) {
    const n = div('jk-boot-item', world);
    n.setAttribute('data-k', it.k);
    n.setAttribute('data-id', it.id);
    const st = n.style;
    st.width = `${it.w}px`;
    st.height = `${it.h}px`;
    st.transform = `translate(${it.x}px, ${it.y}px)${it.r ? ` rotate(${it.r}deg)` : ''}`;
    if (it.f) st.background = it.f;
    if (it.i) st.color = it.i;
    if (it.l) div('jk-boot-label', n).textContent = it.l;
  }
  root.append(el);
  let gone = false;
  return {
    camera,
    el,
    dispose(fade = false) {
      if (gone) return;
      gone = true;
      if (!fade) return el.remove();
      el.setAttribute('data-leaving', '');
      setTimeout(() => el.remove(), 200);
    },
  };
}
