// The small read-only view of the board the split solvers need, instead of jody-app's `getState()`, the engine's
// `MIN[KIND[type]]` table and the camera.
import type { Item, Size } from '../types';
import type { FoldOpts } from '../glue/box';
import { crossMembers, groupMembers } from '../glue/graph';
import { MIN_H, MIN_W } from '../glue/constants';

/** What a split reads. */
export interface BoardModel extends FoldOpts {
  getItem(id: string): Item | undefined;
  /** Cards of group `g` (not the ones across it), ordered along its axis. */
  members(g: string): Item[];
  /** Cards across group `g`. Default: none. */
  crossOf?(g: string): Item[];
  /** Smallest size of an item (caps.resize.min). */
  minOf(item: Item): Size;
  /** Height follows content until set by hand (caps.resize.autoHeight): a resize marks `sized.h`. */
  autoHeight?(item: Item): boolean;
}

/** Options for `boardModel`. */
export interface BoardModelOpts extends FoldOpts {
  /** Default: the seam minimum, 160 x 72. */
  minOf?: (item: Item) => Size;
  autoHeight?: (item: Item) => boolean;
}

/** A `BoardModel` over a plain item list (tests, the reference store). */
export function boardModel(items: readonly Item[], o: BoardModelOpts = {}): BoardModel {
  const byId = new Map(items.map((it) => [it.id, it]));
  return {
    getItem: (id) => byId.get(id),
    members: (g) => groupMembers(items, g),
    crossOf: (g) => crossMembers(items, g),
    minOf: o.minOf ?? (() => ({ w: MIN_W, h: MIN_H })),
    ...(o.autoHeight ? { autoHeight: o.autoHeight } : {}),
    ...(o.foldH ? { foldH: o.foldH } : {}),
  };
}

/** The group's cards as a list (members, then cross cards), for the glue helpers that take items. */
export const groupItems = (m: BoardModel, g: string): Item[] => [...m.members(g), ...(m.crossOf?.(g) ?? [])];

/** `sized.h` marked when the item's height follows content (jody-app `hSet` on conn and slack). */
export const markH = (m: BoardModel, o: Item): { sized?: Item['sized'] } =>
  m.autoHeight?.(o) ? { sized: { ...(o.sized || {}), h: true } } : {};
