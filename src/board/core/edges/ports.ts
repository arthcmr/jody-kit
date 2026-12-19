/**
 * Ports on a card's sides (lab/StickyPorts.jsx): a dot shows where the pointer comes near a side, clear of the
 * corners; dragging from it pulls an arrow (edgeGeom `arrowCurve`). Let go on a card: the arrow ends on the side facing
 * it; on the board: it points at that spot. Sizes are screen px unless noted (divided by zoom for world units).
 */
import type { Box, Item, Op, Point, Side } from '../types';
import { arrowCurve, arrowHead, facing } from './edgeGeom';

/** Tuned values (lab/labState.js TUNED). */
export const PORTS = {
  gap: 14,
  minZoom: 70,
  corner: 28,
  reach: 22,
  dot: 9,
  hit: 26,
  inside: 8,
  arrowW: 2,
  arrowHead: 11,
} as const;
/** Types that are never an arrow's end (StickyPorts.jsx:14). */
export const PORT_SKIP: readonly string[] = ['edge', 'sticker', 'section', 'stroke'];

export interface PortSpot {
  id: string;
  side: Side;
  /** Fraction (0..1) along the side where the dot sits. */
  along: number;
}

/** Ports show only at this zoom (displayed percent) or more. */
export const portsVisible = (zoomPct: number, min: number = PORTS.minZoom): boolean => zoomPct >= min;

/**
 * The port under world point `p` on `item`, or null (StickyPorts.jsx `spotAt`): anywhere along an allowed side, from
 * `inside` px in to `reach` px out, at least `corner` px from the corners (which resize). Rotated cards (more than 2
 * degrees) have none.
 */
export function portAt(
  item: Item,
  p: Point,
  zoom: number,
  sides: readonly Side[] = ['e', 'w'],
  o: Partial<typeof PORTS> = {},
): PortSpot | null {
  const z = zoom || 1;
  if ((item.rot || 0) > 2 || (item.rot || 0) < -2) return null;
  const out = Math.max(6, o.reach ?? PORTS.reach) / z;
  const inn = (o.inside ?? PORTS.inside) / z;
  const corner = o.corner ?? PORTS.corner;
  const clV = Math.min(item.h / 2 - 2 / z, Math.max(14 / z, corner / z));
  const clH = Math.min(item.w / 2 - 2 / z, Math.max(14 / z, corner / z));
  const alongY = (p.y - item.y) / Math.max(1, item.h);
  const alongX = (p.x - item.x) / Math.max(1, item.w);
  const vOk = p.y >= item.y + clV && p.y <= item.y + item.h - clV;
  const hOk = p.x >= item.x + clH && p.x <= item.x + item.w - clH;
  if (sides.includes('e') && vOk && p.x >= item.x + item.w - inn && p.x <= item.x + item.w + out)
    return { id: item.id, side: 'e', along: alongY };
  if (sides.includes('w') && vOk && p.x <= item.x + inn && p.x >= item.x - out)
    return { id: item.id, side: 'w', along: alongY };
  if (sides.includes('s') && hOk && p.y >= item.y + item.h - inn && p.y <= item.y + item.h + out)
    return { id: item.id, side: 's', along: alongX };
  if (sides.includes('n') && hOk && p.y <= item.y + inn && p.y >= item.y - out)
    return { id: item.id, side: 'n', along: alongX };
  return null;
}

/** Where the dot of a port is drawn, in world units: `gap` px outside the side, at `along`. */
export function portPoint(item: Box, side: Side, along: number, zoom: number, gap: number = PORTS.gap): Point {
  const g = Math.max(0, gap) / (zoom || 1);
  const f = Math.max(0, Math.min(1, along));
  if (side === 'e') return { x: item.x + item.w + g, y: item.y + item.h * f };
  if (side === 'w') return { x: item.x - g, y: item.y + item.h * f };
  if (side === 's') return { x: item.x + item.w * f, y: item.y + item.h + g };
  return { x: item.x + item.w * f, y: item.y - g };
}

/** The smallest card under `p` that can be an arrow's end (StickyPorts.jsx `cardAt`). */
export function cardAt(p: Point, cards: Iterable<Item>, skip?: string): Item | null {
  let best: Item | null = null;
  for (const o of cards) {
    if (o.id === skip || PORT_SKIP.includes(o.type) || !o.w || !o.h || o.tab) continue;
    if (p.x >= o.x && p.x <= o.x + o.w && p.y >= o.y && p.y <= o.y + o.h && (!best || o.w * o.h < best.w * best.h))
      best = o;
  }
  return best;
}

export interface EdgeEnd {
  box: Box;
  side: Side;
  along?: number;
}

/** The path of an arrow from a port to a card (on the side facing it, or `to.side`) or to a point, and its head. */
export function edgePath(
  from: EdgeEnd,
  to: { box: Box; side?: Side } | Point,
  headLen: number = PORTS.arrowHead,
): { d: string; head: string } {
  const isBox = (t: typeof to): t is { box: Box; side?: Side } => 'box' in t;
  const c = isBox(to)
    ? arrowCurve(from.box, from.side, to.box, to.side, null, from.along)
    : arrowCurve(from.box, from.side, null, null, to, from.along);
  return { d: c.d, head: arrowHead(c.q, c.ang, headLen) };
}

/**
 * Ops creating an arrow from side `fs` of `from` (at `fa`) to card `to` or a free point (StickyPorts.jsx:108-118).
 * The arrow is an `edge` item from `makeItem('edge', data)`; `ts` faces the source's side point.
 */
export function createEdgeOps(
  from: Item,
  fs: Side,
  fa: number,
  to: Item | Point,
  makeItem: (type: string, data: Record<string, unknown>) => Item,
): Op[] {
  const data: Record<string, unknown> = { from: from.id, fs, fa: Math.round(fa * 1000) / 1000 };
  if ('id' in to) {
    if (to.id === from.id) return [];
    data.to = to.id;
    data.ts = facing(to, {
      x: fs === 'e' ? from.x + from.w : fs === 'w' ? from.x : from.x + from.w / 2,
      y: fs === 'n' ? from.y : fs === 's' ? from.y + from.h : from.y + from.h / 2,
    });
  } else {
    data.tx = Math.round(to.x);
    data.ty = Math.round(to.y);
  }
  return [{ op: 'add', item: { ...makeItem('edge', data), x: 0, y: 0, w: 0, h: 0 } }];
}

/** Edges touching any of `ids` (removed with their cards). */
export function edgesOf(ids: readonly string[], edges: Iterable<Item>): Item[] {
  const set = new Set(ids);
  return [...edges].filter((e) => {
    const d = e.data as { from?: string; to?: string };
    return e.type === 'edge' && ((d.from && set.has(d.from)) || (d.to && set.has(d.to)));
  });
}
