// Pure handle geometry, ported from jody-app extension/src/newtab/cursors/engine.js (read-only source):
//   halfW / linePath / roundN / sp / arcPath / rr (712-750), offCorner / offRect (269-295), toLocal / fromLocal (436-447),
//   fitSize / zRef / zoomK / fitK / fitS / selWid / strokeOf / ARf / roomOf / gapAt / arcPctFor (953-1085),
//   the frame closures cornerArc / figCorner / figSet (1176-1256), groupRing / cornerOn (828-874), handleTarget (756),
//   curveAdj (618), bezierAt / sqEase (1454-1479).
// The engine read `lab()`, `S`, `kv()` and `getCam()` from module globals; here every function takes a `HandleCtx`
// (the resolved look bag, the zoom and the keyed-value reader) so the math stays DOM-free and testable.
// String output keeps the engine's number formatting so `d` strings match the original byte for byte.

import type { Corner, Side } from '../../core/types';

export const DEG = Math.PI / 180;
/** Start angle of each corner's quarter (engine A0). */
export const A0: Record<Corner, number> = { se: 0, sw: 90, nw: 180, ne: 270 };
export const CORNERS: readonly Corner[] = ['nw', 'ne', 'sw', 'se'];

/** The look values the engine read through `lab()` and `S` (settings.look), flat. */
export type LookBag = Readonly<Record<string, number | string | boolean>>;

/** Everything a handle function reads besides geometry. */
export interface HandleCtx {
  look: LookBag;
  /** Camera scale. */
  zoom: number;
  /** A keyed (zoom-keyframed) setting at the current zoom: out, inn, corner, llen, thick, gap, arcR, selW, selGap ... */
  kv(key: string): number;
}

/** Which corner-handle set an item declares (`Capabilities.handles.set`). */
export type HandleSet = 'card' | 'fold' | 'sticky' | 'section';

/** Screen geometry of a card (board-root px), the engine's `geo()` result. */
export interface Geo {
  id: string;
  type: string;
  l: number;
  t: number;
  r: number;
  b: number;
  cx: number;
  cy: number;
  /** Corner radius on screen, px. */
  R: number;
  /** Corner superellipse power: 2 a circle, 4 the CSS squircle. */
  N: number;
  /**
   * Lean of the drawn card, degrees: only the gesture look (a held card about to join leans by look.joinTilt). Items
   * themselves never turn (owner decision C1).
   */
  tilt: number;
  /** Camera scale (1 for docked windows). */
  z: number;
  collapsed?: boolean;
  /** A docked window (screen space, no fit scaling). */
  dock?: boolean;
  /** The corner-handle set the item declares (`caps.handles.set`). Omitted: picked by size (card). */
  set?: HandleSet;
  /** A group ring: the card that owns each outer corner. */
  cg?: Record<Corner, Geo>;
  /** A leaning group ring: the lean and its pivot. */
  turn?: number;
  px?: number;
  py?: number;
}

// ---------------------------------------------------------------------------------- look readers

/** A number from the look bag (`+value`), or `def` when missing or not finite. */
export function num(look: LookBag, k: string, def = 0): number {
  const v = look[k];
  if (v === undefined || v === '') return def;
  const n = +v;
  return Number.isFinite(n) ? n : def;
}
/** jody-app's `+lab(k) || def`: 0 counts as missing. */
export const numOr = (look: LookBag, k: string, def: number): number => num(look, k, 0) || def;
/** jody-app's `+(lab(k) ?? def)`: only a missing key takes the default. */
export const numQ = (look: LookBag, k: string, def: number): number => (look[k] === undefined ? def : +look[k]!);

/** Parses `cubic-bezier(a, b, c, d)` (the look bag's easing form) into its four numbers. */
export function parseBezier(v: unknown): [number, number, number, number] | null {
  if (Array.isArray(v) && v.length === 4) return v as [number, number, number, number];
  if (typeof v !== 'string') return null;
  const m = /cubic-bezier\(([^)]+)\)/.exec(v);
  if (!m) return null;
  const p = m[1]!.split(',').map((s) => +s.trim());
  return p.length === 4 && p.every(Number.isFinite) ? (p as [number, number, number, number]) : null;
}

// ---------------------------------------------------------------------------------- frames

/** A screen point into the card's leaning frame. */
export function toLocal(g: Pick<Geo, 'cx' | 'cy' | 'tilt'>, x: number, y: number): { x: number; y: number } {
  const a = g.tilt * DEG;
  const dx = x - g.cx;
  const dy = y - g.cy;
  return { x: g.cx + dx * Math.cos(a) + dy * Math.sin(a), y: g.cy - dx * Math.sin(a) + dy * Math.cos(a) };
}
/** A point in the card's leaning frame back to screen. */
export function fromLocal(g: Pick<Geo, 'cx' | 'cy' | 'tilt'>, x: number, y: number): { x: number; y: number } {
  const a = g.tilt * DEG;
  const dx = x - g.cx;
  const dy = y - g.cy;
  return { x: g.cx + dx * Math.cos(a) - dy * Math.sin(a), y: g.cy + dx * Math.sin(a) + dy * Math.cos(a) };
}

/** Builds a Geo from a screen box (left, top, width, height). */
export function geoOf(
  id: string,
  type: string,
  l: number,
  t: number,
  w: number,
  h: number,
  o: { R: number; N?: number; tilt?: number; z: number; collapsed?: boolean; dock?: boolean; set?: HandleSet },
): Geo {
  return {
    id,
    type,
    l,
    t,
    r: l + w,
    b: t + h,
    cx: l + w / 2,
    cy: t + h / 2,
    R: o.R,
    N: o.N ?? 4,
    tilt: o.tilt ?? 0,
    z: o.z,
    collapsed: o.collapsed,
    dock: o.dock,
    set: o.set,
  };
}

// ---------------------------------------------------------------------------------- path builders

/** Half widths of a handle line: end, middle (`prof` taper). */
export function halfW(T: number, look: LookBag): [number, number] {
  const m = T / 2;
  return [look.prof === 'taper' ? Math.max(0.4, (m * numQ(look, 'taper', 35)) / 100) : m, m];
}

/** The edge handle: a lens or rounded bar centred on (cx, cy), `len` long, `T` thick. */
export function linePath(cx: number, cy: number, len: number, T: number, vert: boolean, look: LookBag): string {
  const [e, m] = halfW(T, look);
  const Pt = (u: number, v: number) => (vert ? `${cx + v} ${cy + u}` : `${cx + u} ${cy + v}`);
  const sw = vert ? 0 : 1;
  const a = -len / 2 + e;
  const b = len / 2 - e;
  const c = 2 * m - e;
  return `M${Pt(a, -e)}Q${Pt(0, -c)} ${Pt(b, -e)}A${e} ${e} 0 0 ${sw} ${Pt(b, e)}Q${Pt(0, c)} ${Pt(a, e)}A${e} ${e} 0 0 ${sw} ${Pt(a, -e)}Z`;
}

/** Roundness (%) to a superellipse power: 100% a circle (2), 0% nearly square (10). */
export const roundN = (p: number): number => 2 + (1 - Math.max(0, Math.min(100, +p)) / 100) * 8;
const sp = (v: number, n: number) => Math.sign(v) * Math.abs(v) ** (2 / n);

/** A filled corner arc around (cx, cy), radius q, starting at angle a0 (radians), thickness T, `pct` of a quarter. */
export function arcPath(
  cx: number,
  cy: number,
  q: number,
  a0: number,
  T: number,
  look: LookBag,
  pct: number | null = null,
  nn = 2,
): string {
  const [e, m] = halfW(T, look);
  const sweep = (Math.PI / 2) * Math.max(0.05, Math.min(1, pct ?? numOr(look, 'arcPct', 100) / 100));
  a0 += (Math.PI / 2 - sweep) / 2;
  const N = 28;
  const o: string[] = [];
  const n: string[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = a0 + t * sweep;
    const h = e + (m - e) * Math.sin(Math.PI * t);
    const ca = nn === 2 ? Math.cos(a) : sp(Math.cos(a), nn);
    const sa = nn === 2 ? Math.sin(a) : sp(Math.sin(a), nn);
    o.push(`${(cx + (q + h) * ca).toFixed(2)} ${(cy + (q + h) * sa).toFixed(2)}`);
    n.push(`${(cx + (q - h) * ca).toFixed(2)} ${(cy + (q - h) * sa).toFixed(2)}`);
  }
  return `M${o[0]}L${o.slice(1).join('L')}A${e} ${e} 0 0 1 ${n[N]}L${n.slice(0, N).reverse().join('L')}A${e} ${e} 0 0 1 ${o[0]}Z`;
}

/** A rounded rectangle path. */
export function rr(x0: number, y0: number, x1: number, y1: number, q: number): string {
  q = Math.max(0, Math.min(q, (x1 - x0) / 2, (y1 - y0) / 2));
  return `M${x0 + q} ${y0}H${x1 - q}A${q} ${q} 0 0 1 ${x1} ${y0 + q}V${y1 - q}A${q} ${q} 0 0 1 ${x1 - q} ${y1}H${x0 + q}A${q} ${q} 0 0 1 ${x0} ${y1 - q}V${y0 + q}A${q} ${q} 0 0 1 ${x0 + q} ${y0}Z`;
}

/** A superellipse corner (radius R, power n) pushed out by `o` along its normal, corner-local, N segments. */
export function offCorner(R: number, n: number, o: number, N = 24): Array<[number, number]> {
  const pts: Array<[number, number]> = [[R, -o]];
  for (let i = N - 1; i >= 1; i--) {
    const t = (i / N) * (Math.PI / 2);
    const a = Math.cos(t) ** (2 / n);
    const b = Math.sin(t) ** (2 / n);
    const nx = a ** (n - 1);
    const ny = b ** (n - 1);
    const nl = Math.hypot(nx, ny) || 1;
    pts.push([R - R * a - (o * nx) / nl, R - R * b - (o * ny) / nl]);
  }
  pts.push([-o, R]);
  return pts;
}

/** A card's outline pushed out by `o` (the selected ring), same radius and corner shape as the card. */
export function offRect(g: Pick<Geo, 'l' | 't' | 'r' | 'b' | 'R' | 'N'>, o: number): string {
  const R = Math.max(0, Math.min(g.R || 0, Math.min(g.r - g.l, g.b - g.t) / 2));
  const c = offCorner(R, g.N || 4, o);
  const f = (v: number) => v.toFixed(2);
  const out: string[] = [];
  const corners: Array<[number, number, number, number, boolean]> = [
    [g.l, g.t, 1, 1, true],
    [g.r, g.t, -1, 1, false],
    [g.r, g.b, -1, -1, true],
    [g.l, g.b, 1, -1, false],
  ];
  for (const [X, Y, sx, sy, flip] of corners) {
    const pts = flip ? [...c].reverse() : c;
    for (const p of pts) out.push(`${out.length ? 'L' : 'M'}${f(X + sx * p[0])} ${f(Y + sy * p[1])}`);
  }
  return out.join('') + 'Z';
}

// ---------------------------------------------------------------------------------- scaling (handles that fit)

/** The zoom the handles were tuned at ("Tuned at", 150%). */
export const zRef = (ctx: HandleCtx): number => Math.max(0.1, numOr(ctx.look, 'zoomRef', 150) / 100);

/** How handle part `kind` (zDist, zLen, zStroke) follows a zoom-out below the tuned zoom. */
export function zoomK(ctx: HandleCtx, kind: string): number {
  const z = ctx.zoom || 1;
  const ref = zRef(ctx);
  if (z >= ref) return 1;
  const p = Math.max(0, numQ(ctx.look, kind, 1));
  const mn = Math.max(0, Math.min(1, numQ(ctx.look, kind + 'Min', 0.3)));
  return Math.max(mn, Math.pow(z / ref, p));
}

/** How big a card's handles are, 0..1, from its short side measured at the tuned zoom. */
export function fitSize(g: Geo | null, ctx: HandleCtx): number {
  if (!g || !ctx.look.handleFit || g.dock || g.type === 'dock') return 1;
  const z = ctx.zoom || 1;
  const ref = zRef(ctx);
  const short = Math.min(g.r - g.l, g.b - g.t) * (z < ref ? ref / z : 1);
  return Math.max(
    Math.min(1, numOr(ctx.look, 'fitMin', 0.4)),
    Math.min(1, short / Math.max(40, numOr(ctx.look, 'fitRef', 200))),
  );
}
export const fitK = (g: Geo, ctx: HandleCtx): number => fitSize(g, ctx) * zoomK(ctx, 'zDist');
export const fitS = (g: Geo, ctx: HandleCtx): number => fitSize(g, ctx) * zoomK(ctx, 'zStroke');

/** Width of the selected ring, screen px: `selStroke` (TUNED 3) when a number, else the keyed `selW`. */
export function selWid(ctx: HandleCtx): number {
  const v = ctx.look.selStroke;
  return Math.max(0.5, typeof v === 'number' ? v : ctx.kv('selW'));
}
/** Offset of the ring's centre line from the card: `selGap` in style '2', 0 in style '1' (hug), plus half the width. */
export function selOffset(ctx: HandleCtx): number {
  const sw = selWid(ctx);
  return (String(ctx.look.selStyle ?? '1') === '2' ? Math.max(0, ctx.kv('selGap')) : 0) + sw / 2;
}

/**
 * Stroke of a corner set `p` (m, f, c, b, a) between grey (held 0) and blue (held 1), px. The big set and the section
 * set (D-120) scale with the card's fit when the card is given; the others follow the zoom.
 */
export function strokeOf(p: string, held: number, ctx: HandleCtx, g: Geo | null = null): number {
  const w = numOr(ctx.look, p + 'Wid', 4) * (1 - held) + numOr(ctx.look, p + 'WidHeld', 5) * held;
  return Math.max(1, w * ((p === 'b' || p === 'a') && g ? fitS(g, ctx) : zoomK(ctx, 'zStroke')));
}

/** Radius of the corner arcs: the card's own corner, or the keyed `arcR`. */
export const AR = (g: Geo, ctx: HandleCtx): number => (ctx.look.arcMatch !== false ? g.R : Math.max(0, ctx.kv('arcR')));
/** The corner radius, never more than half the short side. */
export const ARf = (g: Geo, ctx: HandleCtx): number => Math.min(AR(g, ctx), Math.min(g.r - g.l, g.b - g.t) / 2);

/** Free room on each side, screen px (Infinity: none). `others` are screen rects of the cards around. */
export type Room = Record<Side, number>;
export const NO_ROOM: Room = { n: Infinity, s: Infinity, e: Infinity, w: Infinity };
export function roomOf(
  g: Geo,
  others: ReadonlyArray<{ l: number; t: number; r: number; b: number }>,
  ctx: HandleCtx,
): Room {
  if (!ctx.look.handleRoom || g.tilt || g.dock) return { ...NO_ROOM };
  const out = { ...NO_ROOM };
  for (const o of others) {
    const { l, t, r, b } = o;
    if (t < g.b && b > g.t) {
      if (l >= g.r - 1) out.e = Math.min(out.e, l - g.r);
      if (r <= g.l + 1) out.w = Math.min(out.w, g.l - r);
    }
    if (l < g.r && r > g.l) {
      if (t >= g.b - 1) out.s = Math.min(out.s, t - g.b);
      if (b <= g.t + 1) out.n = Math.min(out.n, g.t - b);
    }
  }
  return out;
}

/** The handle's distance from the card on side (or corner) `k`: the gap, scaled, pulled in when a card is close. */
export function gapAt(g: Geo, k: string, gap: number, room: Room, ctx: HandleCtx): number {
  const f = gap * fitK(g, ctx);
  if (!ctx.look.handleRoom) return f;
  const min = Math.max(0, numOr(ctx.look, 'roomMin', 0));
  const T = Math.max(1, ctx.kv('thick'));
  const pct = Math.max(5, Math.min(50, numOr(ctx.look, 'roomPct', 30))) / 100;
  const one = (sd: Side) => (room[sd] >= 2 * (f + T) ? f : Math.max(Math.min(min, f), Math.min(f, room[sd] * pct)));
  return Math.min(...(k.split('') as Side[]).map(one));
}

/** Corner arcs on a small card get shorter so two neighbouring arcs keep a clear gap. */
export function arcPctFor(g: Geo, q: number, T: number, ctx: HandleCtx): number {
  const base = Math.max(0.05, Math.min(1, numOr(ctx.look, 'arcPct', 100) / 100));
  if (!ctx.look.handleFit) return base;
  const R = ARf(g, ctx);
  const straight = Math.min(g.r - g.l, g.b - g.t) - 2 * R;
  const sep = 2.5 * T;
  if (straight >= sep || q <= 0) return base;
  return Math.max(0.2, Math.min(base, 1 - (sep - Math.max(0, straight)) / (q * (Math.PI / 2))));
}

// ---------------------------------------------------------------------------------- corner handles

/** The centre of the corner circle of radius R at corner `k`. */
export const cornerCentre = (r: Pick<Geo, 'l' | 't' | 'r' | 'b'>, k: string, R: number): [number, number] => [
  k.includes('e') ? r.r - R : r.l + R,
  k.includes('s') ? r.b - R : r.t + R,
];

/** The 'arc' corner look (cornerLook 'arc'): a filled arc `gp` out from the card, closing onto it as `held` goes to 1. */
export function cornerArc(r: Geo, k: Corner, gp: number, Tk: number, ctx: HandleCtx, held = 0): string {
  const L = ctx.look;
  const R = ARf(r, ctx);
  const kf = fitK(r, ctx);
  const gH = (gp + numOr(L, 'arcGapAdd', 0) * kf) * (1 - held) + numOr(L, 'arcHeldGap', 0) * kf * held;
  const n = r.N || 2;
  const eq = n > 2 ? ((1 - 2 ** (-1 / n)) * Math.SQRT2) / (Math.SQRT2 - 1) : 1;
  const Rq = Math.max(
    0,
    (R * (1 + (eq - 1) * held) + numOr(L, 'arcHeldRad', 0) * kf * held) * (1 + (numOr(L, 'cHeldScale', 1) - 1) * held),
  );
  const [cx, cy] = cornerCentre(r, k, Rq);
  const q = Rq + gH;
  const ext =
    (numOr(L, 'arcExt', 0) * (1 - held) + numOr(L, 'arcExtHeld', 0) * held) * fitSize(r, ctx) * zoomK(ctx, 'zLen');
  const pct = Math.max(0.05, Math.min(1, arcPctFor(r, q, Tk, ctx) + ext / Math.max(1, (q * Math.PI) / 2)));
  const rnd = numQ(L, 'arcRound', 100) * (1 - held) + numQ(L, 'arcRoundHeld', 100) * held;
  return arcPath(cx, cy, q, A0[k] * DEG, Tk, L, pct, roundN(rnd));
}

/** The four corner parameter sets: [gap, ext, held gap, held ext] look keys; the first letter is the set (b m f c). */
export type CornerSet = readonly [string, string, string, string];
export const SET_BIG: CornerSet = ['bGap', 'bExt', 'bGapHeld', 'bExtHeld'];
export const SET_MID: CornerSet = ['mGap', 'mExt', 'mGapHeld', 'mExtHeld'];
export const SET_FOLD: CornerSet = ['fGap', 'fExt', 'fGapHeld', 'fExtHeld'];
export const SET_STICKY: CornerSet = ['cGap', 'cExt', 'cGapHeld', 'cExtHeld'];
/** Sections (D-120): aGap, aExt, aGapHeld, aExtHeld (aRound, aWid and their held values go with them). */
export const SET_SECTION: CornerSet = ['aGap', 'aExt', 'aGapHeld', 'aExtHeld'];

/**
 * Which corner set a card gets, from the set it declares (`caps.handles.set`): sticky and section their own, fold the
 * small one; a card (or nothing declared) by size: folded or short (< foldShort board px) the small one, big
 * (>= bigCard) the big one, else the mid one.
 */
export function figSet(r: Geo, ctx: HandleCtx): CornerSet {
  if (r.set === 'sticky') return SET_STICKY;
  if (r.set === 'section') return SET_SECTION;
  if (r.set === 'fold') return SET_FOLD;
  const short = Math.min(r.r - r.l, r.b - r.t) / (ctx.zoom || 1);
  if (r.collapsed || short < numOr(ctx.look, 'foldShort', 0)) return SET_FOLD;
  if (ctx.look.cornerLook === 'auto' && short >= numOr(ctx.look, 'bigCard', Infinity)) return SET_BIG;
  return SET_MID;
}
/** The set's letter: b, m, f, c or a. */
export const setKey = (s: CornerSet): string => s[0][0]!;

/** Whether corners use the open-stroke Figma curve (every cornerLook but 'arc'). */
export const figLook = (ctx: HandleCtx): boolean => ctx.look.cornerLook !== 'arc';

/**
 * The corner handle as one open stroke (Figma 282:908 hover, 282:623 held): a superellipse curve whose corner point sits
 * `gap` out from the card's corner and whose legs reach `ext` past the card's corner curve. `held` 0..1 closes it onto
 * the card; `trim` < 1 draws only its middle (the draw-in animation).
 */
export function figCorner(r: Geo, k: Corner, ctx: HandleCtx, held = 0, trim = 1): string {
  const L = ctx.look;
  const kf = fitK(r, ctx);
  const R = Math.max(0, Math.min(r.R || 0, Math.min(r.r - r.l, r.b - r.t) / 2));
  const P = figSet(r, ctx);
  const RK = setKey(P) + 'Round';
  const n = roundN(num(L, RK, 0) * (1 - held) + num(L, RK + 'Held', 0) * held);
  const g = (num(L, P[0], 0) * (1 - held) + num(L, P[2], 0) * held) * kf;
  const ext = (num(L, P[1], 0) * (1 - held) + num(L, P[3], 0) * held) * fitSize(r, ctx) * zoomK(ctx, 'zLen');
  const sep = 2.5 * strokeOf(setKey(P), 0, ctx);
  const Lc = Math.max(2, Math.min(R + g + ext, (Math.min(r.r - r.l, r.b - r.t) + 2 * g - sep) / 2));
  const sx = k.includes('e') ? -1 : 1;
  const sy = k.includes('s') ? -1 : 1;
  const X0 = k.includes('e') ? r.r + g : r.l - g;
  const Y0 = k.includes('s') ? r.b + g : r.t - g;
  const f = (v: number) => v.toFixed(2);
  const N = 48;
  let pts: Array<[number, number]> = [];
  for (let i = N; i >= 0; i--) {
    const t = (i / N) * (Math.PI / 2);
    pts.push([Lc - Lc * Math.cos(t) ** (2 / n), Lc - Lc * Math.sin(t) ** (2 / n)]);
  }
  if (trim < 1) {
    const mid = N / 2;
    const half = Math.max(0.5, (trim * N) / 2);
    const a = Math.max(0, Math.floor(mid - half));
    const b = Math.min(N, Math.ceil(mid + half));
    pts = pts.slice(a, b + 1);
  }
  return pts.map((p, i) => `${i ? 'L' : 'M'}${f(X0 + sx * p[0])} ${f(Y0 + sy * p[1])}`).join('');
}

/** Stroke width of a card's corner curve (the set's own width, grey to blue). */
export const figStroke = (r: Geo, held: number, ctx: HandleCtx): number => strokeOf(setKey(figSet(r, ctx)), held, ctx);

// ---------------------------------------------------------------------------------- groups

/**
 * The screen box round a linked group, with the card that owns each outer corner (`cg`). All members must share the
 * lean of `g0` (else null); a leaning group is worked out in its own frame and carries `turn` and its pivot.
 */
export function groupRing(g0: Geo, members: readonly Geo[]): Geo | null {
  if (members.length < 2) return null;
  const tilt = g0.tilt || 0;
  const a = -tilt * DEG;
  const px = g0.cx;
  const py = g0.cy;
  const un = (x: number, y: number) => ({
    x: px + (x - px) * Math.cos(a) - (y - py) * Math.sin(a),
    y: py + (x - px) * Math.sin(a) + (y - py) * Math.cos(a),
  });
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  const gs: Geo[] = [];
  for (const gw of members) {
    if (Math.abs((gw.tilt || 0) - tilt) > 0.01) return null;
    let gg = gw;
    if (tilt) {
      const c = un(gw.cx, gw.cy);
      const W = gw.r - gw.l;
      const H = gw.b - gw.t;
      gg = { ...gw, cx: c.x, cy: c.y, l: c.x - W / 2, r: c.x + W / 2, t: c.y - H / 2, b: c.y + H / 2, tilt: 0 };
    }
    gs.push(gg);
    l = Math.min(l, gg.l);
    t = Math.min(t, gg.t);
    r = Math.max(r, gg.r);
    b = Math.max(b, gg.b);
  }
  const own = (k: Corner): Geo => {
    const X = k.includes('e') ? r : l;
    const Y = k.includes('s') ? b : t;
    const d = (c: Geo) => Math.hypot((k.includes('e') ? c.r : c.l) - X, (k.includes('s') ? c.b : c.t) - Y);
    return gs.reduce((a2, c) => (d(c) < d(a2) ? c : a2));
  };
  const cg = { nw: own('nw'), ne: own('ne'), sw: own('sw'), se: own('se') };
  return { ...g0, l, t, r, b, cx: (l + r) / 2, cy: (t + b) / 2, cg, tilt: 0, turn: tilt, px, py };
}

/** Whether the corner hovered or dragged on card `hg` is the ring's corner `k` (drawn blue, not grey). */
export function cornerOn(ring: Geo, hg: Geo, k: Corner, z: string | null): boolean {
  if (k !== z) return false;
  const own = ring.cg?.[k] || ring;
  const x = k.includes('e') ? hg.r : hg.l;
  const y = k.includes('s') ? hg.b : hg.t;
  return Math.abs(x - (k.includes('e') ? own.r : own.l)) < 1 && Math.abs(y - (k.includes('s') ? own.b : own.t)) < 1;
}

/** Union of screen rects (a dock stack, a selection). */
export function unionGeo(g0: Geo, list: readonly Geo[]): Geo {
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  for (const g of list) {
    l = Math.min(l, g.l);
    t = Math.min(t, g.t);
    r = Math.max(r, g.r);
    b = Math.max(b, g.b);
  }
  return { ...g0, l, t, r, b, cx: (l + r) / 2, cy: (t + b) / 2, tilt: 0 };
}

// ---------------------------------------------------------------------------------- edge handle sliding, cursor curve

/**
 * Where the edge handle slides along its side (static: 0; follow: clamped to the pointer; magnet: eased pull). On a
 * docked window it slides to within 6 px of the window's ends (D-98); on a card it stops at the corner radius.
 */
export function handleTarget(g: Geo, z: Side, LINE: number, px: number, py: number, ctx: HandleCtx): number {
  const hor = z === 'n' || z === 's';
  const len = hor ? g.r - g.l : g.b - g.t;
  const mid = hor ? (g.l + g.r) / 2 : (g.t + g.b) / 2;
  const lim = Math.max(0, len / 2 - (g.dock ? 6 : AR(g, ctx)) - LINE / 2);
  const L = toLocal(g, px, py);
  const d = (hor ? L.x : L.y) - mid;
  const mode = ctx.look.mode ?? 'static';
  if (mode === 'static' || lim === 0) return 0;
  if (mode === 'follow') return Math.max(-lim, Math.min(lim, d));
  const m = numQ(ctx.look, 'mag', 60) / 100;
  const a = Math.max(0, Math.abs(d) - m * 40);
  const c = 3 - 2.6 * m;
  return Math.sign(d) * lim * (1 - 1 / ((a * c) / lim + 1));
}

/** Corner resize arrows swing (up to +-45 deg x sweep/90) as the pointer moves around the corner. */
export function curveAdj(g: Geo, zone: string, px: number, py: number, ctx: HandleCtx): number {
  if (ctx.look.curve === false || zone.length !== 2) return 0;
  const L = toLocal(g, px, py);
  const R = AR(g, ctx);
  const cx = zone.includes('e') ? g.r - R : g.l + R;
  const cy = zone.includes('s') ? g.b - R : g.t + R;
  const th = Math.atan2(L.y - cy, L.x - cx) / DEG;
  const diff = ((((th - (A0[zone as Corner] + 45)) % 360) + 540) % 360) - 180;
  return Math.max(-45, Math.min(45, diff)) * (numQ(ctx.look, 'sweep', 90) / 90);
}

// ---------------------------------------------------------------------------------- easing

/** y of a CSS cubic-bezier(x1, y1, x2, y2) at x = t (may dip below 0 or pass 1). */
export function bezierAt([x1, y1, x2, y2]: readonly [number, number, number, number], t: number): number {
  const bx = (u: number) => 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3;
  const by = (u: number) => 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (bx(m) < t) lo = m;
    else hi = m;
  }
  return by((lo + hi) / 2);
}

/** The squeeze curve: the `sqEase` bezier when set (TUNED), else `sqCurve`. */
export function sqEase(t: number, look: LookBag): number {
  const v = parseBezier(look.sqEase);
  if (v) return bezierAt(v, t);
  const c = look.sqCurve || 'spring';
  if (c === 'linear') return t;
  if (c === 'smooth') return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  if (c === 'out') return 1 - (1 - t) ** 3;
  const c2 = Math.max(0, numQ(look, 'sqOver', 1.2)) * 1.525;
  return t < 0.5
    ? ((2 * t) ** 2 * ((c2 + 1) * 2 * t - c2)) / 2
    : ((2 * t - 2) ** 2 * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
}
