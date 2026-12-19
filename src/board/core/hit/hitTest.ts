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

/** One thing that can be hit. */
export interface HitCandidate {
  id: string;
  /** Shown box, world units (folded height already applied). */
  box: Box;
  /** Sides that resize (`caps.resize.sides`); false when the item does not resize. */
  sides?: false | 'all' | readonly Side[];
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

/** Screen-px thresholds (cursors/settings.js DEF: out 16, inn 10, corner 44, cout 16, cinn 10). */
export interface HitSettings {
  edgeOut: number;
  edgeIn: number;
  cornerZone: number;
  /** Corner bands outside and inside (default edgeOut, edgeIn). */
  cornerOut?: number;
  cornerIn?: number;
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

/** A zone limited to the sides the item resizes on: a corner keeps its allowed letter. Null when nothing is left. */
export function allowZone(zone: Side | Corner, sides: HitCandidate['sides']): Side | Corner | null {
  if (!sides) return null;
  if (sides === 'all') return zone;
  const kept = zone.split('').filter((p) => sides.includes(p as Side));
  return kept.length ? (kept.join('') as Side | Corner) : null;
}

const inside = (l: Point, b: Box) => l.x >= 0 && l.x <= b.w && l.y >= 0 && l.y <= b.h;

/** Body hit for a candidate whose box holds the local point: zones only on their header. */
const bodyHit = (c: HitCandidate, l: Point): boolean => !c.zone || l.y <= (c.header ?? 0);

/** Edge or corner of one candidate at local point `l` (only where it resizes), or null. */
function edgeOf(c: HitCandidate, l: Point, b: Bands): Side | Corner | null {
  if (!c.sides) return null;
  const z = zoneAt(l.x, l.y, c.box.w, c.box.h, b);
  return z ? allowZone(z, c.sides) : null;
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

  // 1. selected cards' handle zones win where they overlap others
  for (const c of top) {
    if (!c.selected) continue;
    const e = edgeOf(c, toLocal(p, c), b);
    if (e) return itemHit(c.id, e);
  }

  // 2. seams between linked cards (only off every card's body, as the engine's split test runs on gaps)
  const s = seamHit(p, top, zoom);
  if (s) {
    const onCard = top.some((c) => !c.zone && inside(toLocal(p, c), c.box));
    if (!onCard) return s;
  }

  // 3a. the top card whose box holds the pointer takes it: its inner bands, else its body
  for (const c of top) {
    const l = toLocal(p, c);
    if (!inside(l, c.box)) continue;
    const e = edgeOf(c, l, b);
    if (e) return itemHit(c.id, e);
    if (bodyHit(c, l)) return itemHit(c.id, 'body');
    // a zone's body lets the pointer through to what is under it (or to the marquee)
  }
  // 3b. off every card: the outer bands of cards nearby, top first
  for (const c of top) {
    const l = toLocal(p, c);
    if (inside(l, c.box)) continue;
    const e = edgeOf(c, l, b);
    if (e) return itemHit(c.id, e);
  }
  return null;
}

/** How far around a box a hit can reach, world units (for querying a spatial index). */
export function hitReach(settings: HitSettings, zoom: number): number {
  const b = bandsOf(settings, zoom);
  return Math.max(b.O, b.Oc) + 4 / (zoom > 0 ? zoom : 1);
}
