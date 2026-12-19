// Pure hit testing: what the pointer is over, in the order of jody-app cursors/engine.js `findHover` (docs/04 section 8,
// research 06 A.1.2):
//   1. selected cards first: their edge and corner zones win where handle areas overlap (TUNED selPriority);
//   2. seams between linked cards (lab/splits.js `seamAt`, tolerance max(7, JOIN_GAP * z / 2 + 3) screen px);
//   3. cards by z-order, top first: the card under the pointer takes it (its inner bands and body); when the pointer is
//      on no card, the outer bands of nearby cards.
// Nothing rotates (owner decision C1; jody-app D-94 `canRotate` is false): there is no rotate zone.
//
// Geometry follows engine.js `zoneAt`, in world units: every threshold is screen px divided by the zoom.
// What the engine read from the DOM (the element under the pointer, KIND, the selection store) arrives as candidates.

import type { Axis, Box, Corner, Item, Point, Side, Zone } from '../types';
import { seamsOf } from '../glue/seams';
import { seamTolerance } from '../splits/splits';
import { kv, type CursorSettings } from '../model/settings';

/** One thing that can be hit. */
export interface HitCandidate {
  id: string;
  /** Shown box, world units (folded height already applied). */
  box: Box;
  /** Sides that resize (`caps.resize.sides`); false when the item does not resize. */
  sides?: false | 'all' | readonly Side[];
  /** Edges with no handle (`caps.resize.noEdges`, D-96): no hit there; their corners still resize (D-122). */
  noEdges?: readonly Side[];
  /**
   * Camera zoom in percent (like `minz`: scale x 100) below which this item has no sizing zones
   * (`caps.handles.minZoom`, D-100: stickies 76). Its body is still hit.
   */
  minZoom?: number;
  /** Background container (`caps.zone`): hit on its edges and header only; its body lets the pointer through. */
  zone?: boolean;
  /** Header height of a zone container, world units: that strip counts as body. Default 0. */
  header?: number;
  /** Corner radius, world units (reserved for corner-aware tests; zones use the box). */
  radius?: number;
  selected?: boolean;
  /** Stacking order: higher is on top. */
  z: number;
  /** The item, for seams between linked cards (needs `glue`). */
  item?: Item;
}

/**
 * Screen-px thresholds. The board reads them from the zoom keyframes (`hitBandsAt`: engine.js `TA()`, the keyed `out`,
 * `inn`, `corner`, `cout`, `cinn` at the camera zoom), so the hit areas match what the overlay draws.
 */
export interface HitSettings {
  edgeOut: number;
  edgeIn: number;
  cornerZone: number;
  /** Corner bands outside and inside (default edgeOut, edgeIn). */
  cornerOut?: number;
  cornerIn?: number;
  /**
   * Camera zoom in percent (the look's `minz`) below which nothing has sizing zones and seams are not hit (engine.js
   * `handlesOn`: the overlay draws no handles there). Omitted: no limit (touch).
   */
  minZoom?: number;
}

/** Whether camera scale `zoom` is at or above `pct` percent (engine.js `handlesOn`, `z * 100 >= minz`). */
export const zoomAtLeast = (zoom: number, pct: number | undefined): boolean =>
  pct === undefined || zoom * 100 >= pct - 0.01;

/**
 * The hit bands at camera scale `zoom`, from the zoom keyframes of cursor settings `cs` (engine.js `TA()`: `kv('out')`,
 * `kv('inn')`, `kv('corner')`, `kv('cout')`, `kv('cinn')`; preset v02: 14, 14, 44, 8, 18 at 100%), with the global
 * `minz` gate. The overlay reads the same keyframes, so what is drawn and what is hit agree at every zoom.
 */
export function hitBandsAt(zoom: number, cs: CursorSettings, minz?: number): HitSettings {
  return {
    edgeOut: kv('out', zoom, cs),
    edgeIn: kv('inn', zoom, cs),
    cornerZone: kv('corner', zoom, cs),
    cornerOut: kv('cout', zoom, cs),
    cornerIn: kv('cinn', zoom, cs),
    minZoom: minz,
  };
}

/** What part of an item a hit is on. */
export type HitZone = Zone;

export type CoreHit =
  | { kind: 'item'; id: string; zone: HitZone; corner?: Corner }
  | { kind: 'seam'; group: string; a: string; b: string; axis: Axis; rect: Box };

/** The point relative to the candidate's top-left. */
export function toLocal(p: Point, c: Pick<HitCandidate, 'box'>): Point {
  return { x: p.x - c.box.x, y: p.y - c.box.y };
}

interface Bands {
  O: number;
  I: number;
  C: number;
  Oc: number;
  Ic: number;
}

const bandsOf = (s: HitSettings, zoom: number): Bands => {
  const z = zoom > 0 ? zoom : 1;
  return {
    O: s.edgeOut / z,
    I: s.edgeIn / z,
    C: s.cornerZone / z,
    Oc: (s.cornerOut ?? s.edgeOut) / z,
    Ic: (s.cornerIn ?? s.edgeIn) / z,
  };
};

/** engine.js `zoneAt` on a local point (x, y) of a w x h box: a side, a corner, or null. */
export function zoneAt(
  x: number,
  y: number,
  w: number,
  h: number,
  b: Pick<Bands, 'O' | 'I' | 'C' | 'Oc' | 'Ic'>,
): Side | Corner | null {
  const { O, I, C, Oc, Ic } = b;
  // a box smaller than two corner zones on screen: each axis takes the nearer end, so the right edge of a small card
  // reads as its right corners (not the top left one, which wins the tie otherwise)
  const L = x < C && (x <= w / 2 || x <= w - C);
  const R = x > w - C && !L;
  const T = y < C && (y <= h / 2 || y <= h - C);
  const B = y > h - C && !T;
  if ((L || R) && (T || B)) {
    if (x < -Oc || x > w + Oc || y < -Oc || y > h + Oc) return null;
    if (x > Ic && x < w - Ic && y > Ic && y < h - Ic) return null;
    return `${T ? 'n' : 's'}${L ? 'w' : 'e'}` as Corner;
  }
  if (x < -O || x > w + O || y < -O || y > h + O) return null;
  if (x > I && x < w - I && y > I && y < h - I) return null;
  const d: Record<Side, number> = { n: Math.abs(y), s: Math.abs(y - h), w: Math.abs(x), e: Math.abs(x - w) };
  return (Object.keys(d) as Side[]).reduce((a, k) => (d[a] <= d[k] ? a : k));
}

/**
 * A zone limited to the sides the item resizes on: a corner keeps its allowed letter. An edge in `noEdges` gives
 * nothing (engine.js `zoneAt` with `noTop`, D-96), while its corners stay corners (D-122). Null when nothing is left.
 */
export function allowZone(
  zone: Side | Corner,
  sides: HitCandidate['sides'],
  noEdges?: readonly Side[],
): Side | Corner | null {
  if (!sides) return null;
  if (zone.length === 1 && noEdges?.includes(zone as Side)) return null;
  if (sides === 'all') return zone;
  const kept = zone.split('').filter((p) => sides.includes(p as Side));
  if (kept.length === 1 && noEdges?.includes(kept[0] as Side)) return null;
  return kept.length ? (kept.join('') as Side | Corner) : null;
}

const inside = (l: Point, b: Box) => l.x >= 0 && l.x <= b.w && l.y >= 0 && l.y <= b.h;

/** Body hit for a candidate whose box holds the local point: zones only on their header. */
const bodyHit = (c: HitCandidate, l: Point): boolean => !c.zone || l.y <= (c.header ?? 0);

/** Edge or corner of one candidate at local point `l` (only where it resizes, at this zoom), or null. */
function edgeOf(c: HitCandidate, l: Point, b: Bands, zoom: number): Side | Corner | null {
  if (!c.sides || !zoomAtLeast(zoom, c.minZoom)) return null;
  const z = zoneAt(l.x, l.y, c.box.w, c.box.h, b);
  return z ? allowZone(z, c.sides, c.noEdges) : null;
}

const itemHit = (id: string, zone: HitZone): CoreHit =>
  zone.length === 2 && zone !== 'body'
    ? { kind: 'item', id, zone, corner: zone as Corner }
    : { kind: 'item', id, zone };

/** Seams between linked cards near `p`, from the candidates' items (world units). */
function seamHit(p: Point, cands: readonly HitCandidate[], zoom: number): CoreHit | null {
  const items = cands.map((c) => c.item).filter((it): it is Item => !!it);
  const groups = [...new Set(items.filter((it) => it.glue).map((it) => it.glue!.g))];
  if (!groups.length) return null;
  const z = zoom > 0 ? zoom : 1;
  const tol = seamTolerance(z) / z;
  const inset = 4 / z;
  for (const g of groups) {
    for (const s of seamsOf(g, items)) {
      // `ax` 'row' is an upright seam: across is x
      const across = s.ax === 'row' ? p.x : p.y;
      const along = s.ax === 'row' ? p.y : p.x;
      if (Math.abs(across - s.at) <= tol && along > s.from + inset && along < s.to - inset)
        return { kind: 'seam', group: g, a: s.a, b: s.b, axis: s.ax, rect: s.rect };
    }
  }
  return null;
}

/**
 * What world point `p` hits among `candidates` at camera scale `zoom`. Order and geometry as the engine's
 * `findHover` plus the body: selected edges, seams, the top card under the pointer (zones only on edges and header),
 * outer bands of nearby cards.
 */
export function hitTest(
  p: Point,
  candidates: readonly HitCandidate[],
  settings: HitSettings,
  zoom: number,
): CoreHit | null {
  const b = bandsOf(settings, zoom);
  const top = [...candidates].sort((x, y) => y.z - x.z);
  // below the global minimum zoom: bodies only (no sizing zones, no seams), as nothing is drawn there
  const on = zoomAtLeast(zoom, settings.minZoom);
  const edge = (c: HitCandidate, l: Point) => (on ? edgeOf(c, l, b, zoom) : null);

  // 1. selected cards' handle zones win where they overlap others
  for (const c of top) {
    if (!c.selected) continue;
    const e = edge(c, toLocal(p, c));
    if (e) return itemHit(c.id, e);
  }

  // 2. seams between linked cards (only off every card's body, as the engine's split test runs on gaps)
  const s = on ? seamHit(p, top, zoom) : null;
  if (s) {
    const onCard = top.some((c) => !c.zone && inside(toLocal(p, c), c.box));
    if (!onCard) return s;
  }

  // 3a. the top card whose box holds the pointer takes it: its inner bands, else its body
  for (const c of top) {
    const l = toLocal(p, c);
    if (!inside(l, c.box)) continue;
    const e = edge(c, l);
    if (e) return itemHit(c.id, e);
    if (bodyHit(c, l)) return itemHit(c.id, 'body');
    // a zone's body lets the pointer through to what is under it (or to the marquee)
  }
  // 3b. off every card: the outer bands of cards nearby, top first
  for (const c of top) {
    const l = toLocal(p, c);
    if (inside(l, c.box)) continue;
    const e = edge(c, l);
    if (e) return itemHit(c.id, e);
  }
  return null;
}

/** How far around a box a hit can reach, world units (for querying a spatial index). */
export function hitReach(settings: HitSettings, zoom: number): number {
  const b = bandsOf(settings, zoom);
  return Math.max(b.O, b.Oc) + 4 / (zoom > 0 ? zoom : 1);
}

// ---------------------------------------------------------------------------------- docked windows

/** A docked window for `dockHitTest`, in screen px (board-root space). */
export interface DockHitWindow {
  id: string;
  box: Box;
  side: 'left' | 'right';
  col?: number;
  row?: number;
}

/** What a point hits on the docked windows: the side (width) handle, the seam below a window (`'s'`), or a body. */
export interface DockHit {
  id: string;
  zone: Side | 'body';
}

/** The one handle a docked window offers (D-97): its side towards the board, `e` on the left dock, `w` on the right. */
export const dockSideZone = (side: 'left' | 'right'): Side => (side === 'left' ? 'e' : 'w');

/** The window right under `w` in its column, or null (engine.js `dockBelow`). */
export function dockBelow(windows: readonly DockHitWindow[], w: DockHitWindow): DockHitWindow | null {
  return (
    windows.find((o) => o.side === w.side && (o.col ?? 0) === (w.col ?? 0) && (o.row ?? 0) === (w.row ?? 0) + 1) ?? null
  );
}

/**
 * engine.js `findDockHover`, pure: the seam between two stacked windows first (a hit on the upper window's `'s'`
 * zone, D-92), then each window's side handle, which runs the window's whole height: a corner on that side, and the gap
 * beside a seam, resolve to it (D-98). There are no corner handles, no bottom edge and no grey corners (D-97, D-99).
 * Then the body of the window under the point. Thresholds are screen px at the camera's keyframes (`hitBandsAt`);
 * docked windows are not zoomed, so no `minZoom` gate applies.
 */
export function dockHitTest(p: Point, windows: readonly DockHitWindow[], s: HitSettings): DockHit | null {
  for (const a of windows) {
    const b = dockBelow(windows, a);
    if (!b) continue;
    const A = a.box;
    const B = b.box;
    const at = (A.y + A.h + B.y) / 2;
    const l = Math.max(A.x, B.x) + 4;
    const r = Math.min(A.x + A.w, B.x + B.w) - 4;
    if (p.x > l && p.x < r && Math.abs(p.y - at) <= Math.max(7, (B.y - (A.y + A.h)) / 2 + 3))
      return { id: a.id, zone: 's' };
  }
  const bands = bandsOf(s, 1);
  for (const w of windows) {
    const z = zoneAt(p.x - w.box.x, p.y - w.box.y, w.box.w, w.box.h, bands);
    if (!z) continue;
    const side = dockSideZone(w.side);
    if (z === side || (z.length === 2 && z.includes(side))) return { id: w.id, zone: side };
  }
  for (const w of windows) if (inside(toLocal(p, w), w.box)) return { id: w.id, zone: 'body' };
  return null;
}
