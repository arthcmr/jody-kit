/**
 * The lines between cards (media/edgeGeom.js, ported 1:1): legacy "line" edges from a card's right edge to the next
 * card, and arrows pulled from a card's side (lab/StickyPorts.jsx) that end on a side of another card or at a point.
 */
import type { Box, Point, Side } from '../types';

export interface Card extends Box {
  type?: string;
}

export interface Curve {
  p: Point;
  q: Point;
  c1: Point;
  c2: Point;
  /** SVG path. */
  d: string;
}

const mid = (a: Card): Point => ({ x: a.x + (a.w || 0) / 2, y: a.y + (a.h || 0) / 2 });

/** Where a line meets a card: a Text box by its title, a file card a fifth down, the rest in the middle. */
export const portY = (o: Card): number =>
  o.type === 'prompt' ? o.y + 27 : o.type === 'media' ? o.y + Math.max(20, (o.h || 0) / 5) : o.y + (o.h || 0) / 2;

/** The two ends of a line from `a` to `b`, and which way it leaves. */
export function ends(a: Card, b: Card): { p: Point; q: Point; dir: 1 | -1 } {
  const right = mid(b).x >= mid(a).x;
  return {
    p: { x: right ? a.x + a.w : a.x, y: portY(a) },
    q: { x: right ? b.x : b.x + b.w, y: portY(b) },
    dir: right ? 1 : -1,
  };
}

/** The curve's SVG path and its control points. */
export function curve(a: Card, b: Card): Curve {
  const { p, q, dir } = ends(a, b);
  const dx = Math.max(50, Math.abs(q.x - p.x) / 2) * dir;
  const c1 = { x: p.x + dx, y: p.y };
  const c2 = { x: q.x - dx, y: q.y };
  return { p, q, c1, c2, d: `M${p.x},${p.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${q.x},${q.y}` };
}

/** True when a cubic passes through rect `r` (33 samples, as the source). */
export function bezierHits(c: Pick<Curve, 'p' | 'q' | 'c1' | 'c2'>, r: Box): boolean {
  const { p, q, c1, c2 } = c;
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const u = 1 - t;
    const x = u * u * u * p.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * q.x;
    const y = u * u * u * p.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * q.y;
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
  }
  return false;
}

/** True when the line from `a` to `b` passes through the world rect `r`. */
export const curveHits = (a: Card, b: Card, r: Box): boolean => bezierHits(curve(a, b), r);

const NORM: Record<Side, Point> = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, w: { x: -1, y: 0 } };

/** The middle of side `sd` of box `o`. */
export const sidePt = (o: Box, sd: Side): Point =>
  sd === 'n'
    ? { x: o.x + o.w / 2, y: o.y }
    : sd === 's'
      ? { x: o.x + o.w / 2, y: o.y + o.h }
      : sd === 'e'
        ? { x: o.x + o.w, y: o.y + o.h / 2 }
        : { x: o.x, y: o.y + o.h / 2 };

/** The side of box `b` that faces point `p` best. */
export function facing(b: Box, p: Point): Side {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const dx = (p.x - cx) / Math.max(1, b.w);
  const dy = (p.y - cy) / Math.max(1, b.h);
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n';
}

/** A point `fa` (0..1) along side `fs` of `a`; the middle when `fa` is not a number. */
export function sideAt(a: Box, fs: Side, fa?: number | null): Point {
  if (!Number.isFinite(fa)) return sidePt(a, fs);
  const f = fa as number;
  return fs === 'e' || fs === 'w'
    ? { x: fs === 'e' ? a.x + a.w : a.x, y: a.y + a.h * f }
    : { x: a.x + a.w * f, y: fs === 's' ? a.y + a.h : a.y };
}

/** An arrow's curve: from side `fs` of `a` to side `ts` of `b`, or to the point `t` when there is no `b`. */
export function arrowCurve(
  a: Box,
  fs: Side,
  b: Box | null,
  ts: Side | null | undefined,
  t: Point | null,
  fa?: number | null,
): Curve & { ang: number } {
  const p = sideAt(a, fs, fa);
  const n1 = NORM[fs];
  let q: Point;
  let n2: Point;
  if (b) {
    const side = ts || facing(b, p);
    q = sidePt(b, side);
    n2 = NORM[side];
  } else {
    q = t!;
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    n2 = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx) || 1, y: 0 } : { x: 0, y: Math.sign(dy) || 1 };
  }
  const dist = Math.hypot(q.x - p.x, q.y - p.y);
  const k = Math.max(24, Math.min(160, dist * 0.45));
  const c1 = { x: p.x + n1.x * k, y: p.y + n1.y * k };
  const c2 = { x: q.x + n2.x * k, y: q.y + n2.y * k };
  const ang = Math.atan2(q.y - c2.y, q.x - c2.x);
  return { p, q, c1, c2, ang, d: `M${p.x},${p.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${q.x},${q.y}` };
}

/** The open arrowhead at `q`, pointing along `ang`, `s` long. */
export function arrowHead(q: Point, ang: number, s = 11): string {
  const a1 = ang + Math.PI - 0.45;
  const a2 = ang + Math.PI + 0.45;
  return `M${q.x + Math.cos(a1) * s},${q.y + Math.sin(a1) * s} L${q.x},${q.y} L${q.x + Math.cos(a2) * s},${q.y + Math.sin(a2) * s}`;
}

/** An edge record: legacy lines have `from` and `to`; arrows have `fs` (and `fa`), and `to` + `ts` or `tx`, `ty`. */
export interface EdgeData {
  from: string;
  to?: string | null;
  fs?: Side;
  fa?: number;
  ts?: Side;
  tx?: number;
  ty?: number;
}

/** The curve of edge `e` (old lines and arrows alike), or null when it has nothing to draw. */
export function edgeCurve(e: EdgeData, get: (id: string) => Card | undefined): Curve | null {
  const a = get(e.from);
  if (!a) return null;
  if (e.fs) {
    const b = e.to ? get(e.to) : null;
    if (e.to && !b) return null;
    if (!b && !Number.isFinite(e.tx)) return null;
    return arrowCurve(a, e.fs, b || null, e.ts, b ? null : { x: e.tx!, y: e.ty! }, e.fa);
  }
  const b = e.to ? get(e.to) : undefined;
  return b ? curve(a, b) : null;
}

/** True when edge `e` passes through the world rect `r`. */
export function edgeHits(e: EdgeData, get: (id: string) => Card | undefined, r: Box): boolean {
  const c = edgeCurve(e, get);
  return c ? bezierHits(c, r) : false;
}
