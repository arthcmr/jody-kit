// Small rect helpers and patch plumbing shared by glue, assist, splits, resize and intent. Kept local (not imported
// from ../geometry) so these folders do not depend on a sibling unit; names follow lab/dragAssist.js.
import type { Axis, Box, Item, Op, Point, Side } from '../types';
import { FOLD_H, FOLD_H_JODY } from './constants';

/** A partial item update. `undefined` on a relation field (glue, dock, parent, tab) clears it. */
export type ItemPatch = Partial<Omit<Item, 'id' | 'data'>> & { data?: Record<string, unknown> };
/** Patches by item id, merged before they become ops. */
export type PatchMap = Record<string, ItemPatch>;

/** jody-app glueBase.js `foldHOf`: the Jody card folds to 72, everything else to 52. */
export const foldHOf = (it: Item): number => (it.type === 'testcard' && !it.data?.variant ? FOLD_H_JODY : FOLD_H);

/** Options every glue helper accepts: how tall a folded card is. */
export interface FoldOpts {
  /** Height a folded card shows. Default `foldHOf`. */
  foldH?: (it: Item) => number;
}

/** The height a card shows (folded cards show their title bar only). glueBase.js `visH`. */
export const visH = (it: Item, o: FoldOpts = {}): number => (it.fold ? (o.foldH ?? foldHOf)(it) : it.h || 0);
/** The box a card shows. glueBase.js `boxOf`. */
export const boxOf = (it: Item, o: FoldOpts = {}): Box => ({ x: it.x, y: it.y, w: it.w || 0, h: visH(it, o) });

/** Smallest box around `bs`. Empty input gives a zero box at the origin. */
export function unionBox(bs: readonly Box[]): Box {
  if (!bs.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x = Math.min(...bs.map((b) => b.x));
  const y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
}
export const midOf = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
/** Strictly inside (dragAssist.js `inside`). */
export const insideBox = (p: Point, r: Box): boolean => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
/** Does `m` come within `gap` of `o`? (dragAssist.js `hits`). */
export const hits = (m: Box, o: Box, gap: number): boolean =>
  m.x < o.x + o.w + gap && m.x + m.w > o.x - gap && m.y < o.y + o.h + gap && m.y + m.h > o.y - gap;
/** How far apart two boxes that do not overlap are, along the axis that separates them most. */
export function gapBetween(a: Box, b: Box): number {
  const gx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
  const gy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  return Math.max(gx, gy);
}
/** Which side of `o` the box `m` is on, by how far apart their middles are for their sizes. */
export function sideOf(m: Box, o: Box): Side {
  const a = midOf(m);
  const b = midOf(o);
  const nx = (a.x - b.x) / ((m.w + o.w) / 2 || 1);
  const ny = (a.y - b.y) / ((m.h + o.h) / 2 || 1);
  return Math.abs(nx) >= Math.abs(ny) ? (nx < 0 ? 'w' : 'e') : ny < 0 ? 'n' : 's';
}
/** e and w join a row, n and s a column. */
export const axisOfSide = (side: Side): Axis => (side === 'e' || side === 'w' ? 'row' : 'col');
export const OPPOSITE: Readonly<Record<Side, Side>> = { n: 's', s: 'n', e: 'w', w: 'e' };
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Merge `b` into `a` by id (later wins per field). Returns `a`. */
export function mergePatches(a: PatchMap, b: PatchMap): PatchMap {
  for (const id in b) a[id] = { ...(a[id] || {}), ...b[id] };
  return a;
}

/** Patch map to store ops, one `patch` op per item, in insertion order. */
export function patchesToOps(map: PatchMap): Op[] {
  const out: Op[] = [];
  for (const id in map) {
    const { data, ...set } = map[id];
    out.push(data ? { op: 'patch', id, set, data } : { op: 'patch', id, set });
  }
  return out;
}
