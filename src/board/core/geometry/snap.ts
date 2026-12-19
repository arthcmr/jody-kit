// Alignment guides while dragging and resizing (D-37, D-51, Dec 15 Figma guides). Port of the pure part of jody-app
// board/dragExtras.js `makeSnapper`: the inputs are boxes (what to line up with and the moving box), the outputs are
// the nudge and the guide lines to draw. Picking which items count (board, page, docked, on screen) is the caller's job;
// `snapTargets` does the on-screen filter and the 300 cap. Tolerance is 6 screen px for moves, 7 for resizes.

import type { Box } from '../types';

export interface GuideLine {
  /** 'x': a vertical line at x = `at`; 'y': a horizontal line at y = `at`. */
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
  /** 'edge': an edge line through every match; 'mid': a gap segment between neighbours whose middles line up. */
  kind: 'edge' | 'mid';
  /** Edge lines: where the crosses go along the line. */
  marks?: number[];
}

export interface SnapResult {
  dx: number;
  dy: number;
  lines: GuideLine[];
}
export interface SizeSnapResult {
  dw: number;
  dh: number;
  dx: number;
  dy: number;
  lines: GuideLine[];
}
export interface SizeSides {
  x?: 'left' | 'right';
  y?: 'top' | 'bottom';
}

export interface Snapper {
  /** The union of the moving boxes at the start. */
  moving: Box;
  /** `b`: the moving box now, unsnapped. `free` (Cmd held) skips snapping; `silent` snaps without lines (no Shift). */
  snap(b: Box, free?: boolean, silent?: boolean): SnapResult;
  /** While resizing: `b` is the box with its new size, `sides` says which edges move. */
  size(b: Box, sides: SizeSides, free?: boolean): SizeSnapResult;
}

export interface SnapperOpts {
  /** Camera zoom; tolerances are in screen px divided by it. */
  zoom?: number;
  /** Move tolerance in screen px (6). */
  tol?: number;
  /** Resize tolerance in screen px (7). */
  sizeTol?: number;
}

export const SNAP_TOL = 6;
export const SIZE_TOL = 7;
export const MAX_SNAP_TARGETS = 300;

export const boxUnion = (list: Box[]): Box => {
  const x = Math.min(...list.map((b) => b.x));
  const y = Math.min(...list.map((b) => b.y));
  return { x, y, w: Math.max(...list.map((b) => b.x + b.w)) - x, h: Math.max(...list.map((b) => b.y + b.h)) - y };
};

/** Boxes worth lining up with: non-empty, on screen (whole or in part), at most `max`. */
export function snapTargets(boxes: Box[], view: Box | null, max = MAX_SNAP_TARGETS): Box[] {
  const near = (b: Box) =>
    !view || (b.x < view.x + view.w && b.x + b.w > view.x && b.y < view.y + view.h && b.y + b.h > view.y);
  return boxes
    .filter((b) => b.w && b.h)
    .filter(near)
    .slice(0, max);
}

/** Where the crosses go on an edge guide: one per box it lines up with, on that box's end nearest the moving box. */
function edgeMarks(span: Box[], axis: 'x' | 'y', at: number): number[] {
  const [mv, ...rest] = span as [Box, ...Box[]];
  const c = axis === 'x' ? mv.y + mv.h / 2 : mv.x + mv.w / 2;
  const out: number[] = [];
  for (const o of rest) {
    const on =
      axis === 'x'
        ? [o.x, o.x + o.w].some((t) => Math.abs(t - at) < 0.5)
        : [o.y, o.y + o.h].some((t) => Math.abs(t - at) < 0.5);
    if (!on) continue;
    const ends = axis === 'x' ? [o.y, o.y + o.h] : [o.x, o.x + o.w];
    out.push(ends.reduce((a, b) => (Math.abs(b - c) < Math.abs(a - c) ? b : a)));
  }
  return [...new Set(out.map((v) => Math.round(v * 10) / 10))];
}

/** Middles line up: the gaps between neighbours along the line ([from, to] pairs); none when they overlap. */
function midSegs(span: Box[], axis: 'x' | 'y', at: number): [number, number][] {
  const lo = (o: Box) => (axis === 'x' ? o.y : o.x);
  const hi = (o: Box) => (axis === 'x' ? o.y + o.h : o.x + o.w);
  const mid = (o: Box) => (axis === 'x' ? o.x + o.w / 2 : o.y + o.h / 2);
  const list = span.filter((o) => Math.abs(mid(o) - at) < 0.5).sort((a, b) => lo(a) - lo(b));
  const segs: [number, number][] = [];
  for (let i = 1; i < list.length; i++)
    if (lo(list[i]!) > hi(list[i - 1]!) + 1) segs.push([hi(list[i - 1]!), lo(list[i]!)]);
  return segs;
}
const stops = (b: Box) => ({ x: [b.x, b.x + b.w / 2, b.x + b.w], y: [b.y, b.y + b.h / 2, b.y + b.h] });

const edgeLine = (axis: 'x' | 'y', at: number, span: Box[]): GuideLine => {
  const line =
    axis === 'x'
      ? { axis, at, from: Math.min(...span.map((o) => o.y)) - 8, to: Math.max(...span.map((o) => o.y + o.h)) + 8 }
      : { axis, at, from: Math.min(...span.map((o) => o.x)) - 8, to: Math.max(...span.map((o) => o.x + o.w)) + 8 };
  return { ...line, kind: 'edge', marks: edgeMarks(span, axis, at) };
};

/**
 * A snapper for one drag. `others`: boxes to line up with (use `snapTargets`); `moving`: the boxes being dragged.
 * Returns null when there is nothing to line up with.
 */
export function makeSnapper(
  others: Box[],
  moving: Box[] | Box,
  { zoom = 1, tol = SNAP_TOL, sizeTol = SIZE_TOL }: SnapperOpts = {},
): Snapper | null {
  if (!others.length) return null;
  const list = Array.isArray(moving) ? moving : [moving];
  if (!list.length) return null;
  const mv = boxUnion(list);
  return {
    moving: mv,
    snap(b, free = false, silent = false) {
      if (free) return { dx: 0, dy: 0, lines: [] };
      const t = tol / zoom;
      const mine = stops(b);
      const best: Record<'x' | 'y', { d: number; at: number; mid: boolean } | null> = { x: null, y: null };
      for (const o of others) {
        const st = stops(o);
        for (const axis of ['x', 'y'] as const)
          for (const a of mine[axis])
            for (const tt of st[axis]) {
              const d = tt - a;
              const cur = best[axis];
              if (Math.abs(d) <= t && (cur === null || Math.abs(d) < Math.abs(cur.d)))
                best[axis] = { d, at: tt, mid: st[axis].indexOf(tt) === 1 || mine[axis].indexOf(a) === 1 };
            }
      }
      const dx = best.x ? best.x.d : 0;
      const dy = best.y ? best.y.d : 0;
      const nb = { x: b.x + dx, y: b.y + dy, w: b.w, h: b.h };
      const lines: GuideLine[] = [];
      for (const axis of ['x', 'y'] as const) {
        const m = best[axis];
        if (!m) continue;
        const at = m.at;
        const hits = others.filter((o) => stops(o)[axis].some((tt) => Math.abs(tt - at) < 0.5));
        const span = [nb, ...hits];
        if (m.mid) {
          const segs = midSegs(span, axis, at);
          if (segs.length) {
            segs.forEach((g) => lines.push({ axis, at, from: g[0], to: g[1], kind: 'mid' }));
            continue;
          }
        }
        lines.push(edgeLine(axis, at, span));
      }
      return { dx, dy, lines: silent ? [] : lines };
    },
    size(b, sides, free = false) {
      if (free) return { dw: 0, dh: 0, dx: 0, dy: 0, lines: [] };
      const t = sizeTol / zoom;
      const edge = { x: sides.x === 'left' ? b.x : b.x + b.w, y: sides.y === 'top' ? b.y : b.y + b.h };
      const best: Record<'x' | 'y', { d: number; at: number } | null> = { x: null, y: null };
      for (const o of others)
        for (const axis of ['x', 'y'] as const) {
          if (!sides[axis]) continue;
          const ts = axis === 'x' ? [o.x, o.x + o.w] : [o.y, o.y + o.h];
          for (const tt of ts) {
            const d = tt - edge[axis];
            const cur = best[axis];
            if (Math.abs(d) <= t && (cur === null || Math.abs(d) < Math.abs(cur.d))) best[axis] = { d, at: tt };
          }
        }
      const out = { dw: 0, dh: 0, dx: 0, dy: 0 };
      if (best.x) {
        if (sides.x === 'left') {
          out.dx = best.x.d;
          out.dw = -best.x.d;
        } else out.dw = best.x.d;
      }
      if (best.y) {
        if (sides.y === 'top') {
          out.dy = best.y.d;
          out.dh = -best.y.d;
        } else out.dh = best.y.d;
      }
      const nb = { x: b.x + out.dx, y: b.y + out.dy, w: b.w + out.dw, h: b.h + out.dh };
      const lines: GuideLine[] = [];
      for (const axis of ['x', 'y'] as const) {
        const m = best[axis];
        if (!m) continue;
        const at = m.at;
        const hits = others.filter((o) =>
          (axis === 'x' ? [o.x, o.x + o.w] : [o.y, o.y + o.h]).some((tt) => Math.abs(tt - at) < 0.5),
        );
        lines.push(edgeLine(axis, at, [nb, ...hits]));
      }
      return { ...out, lines };
    },
  };
}

/** Grid snap (Board lab `snap: 'grid'`, step 8 world units). */
export const snapToGrid = (v: number, step = 8): number => Math.round(v / step) * step;
/** A box's position snapped to the grid (size kept). */
export const snapBoxToGrid = (b: Box, step = 8): Box => ({ ...b, x: snapToGrid(b.x, step), y: snapToGrid(b.y, step) });
