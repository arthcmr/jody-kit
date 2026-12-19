// The glue graph: which cards are linked, in what order, and how a group is laid out. Port of jody-app
// lab/glueBase.js (members, crossOf, allOf, groupIds) and lab/glue.js (crossBox, crossPatches, groupBox, neighbour,
// layoutPatches) over an item list instead of the store.
//
// Contract note: jody-app stores the side of a card across a group (`glue.cross: 'n'|'s'|'e'|'w'`); the kit's
// `GlueRef.cross` is a boolean. The side is derived here from geometry (`crossSide`): a row only takes cards above or
// below it, a column only beside it, so the middle of the card against the middle of the group decides.
import type { Axis, Box, Item, Side } from '../types';
import { JOIN_GAP } from './constants';
import { boxOf, unionBox, visH, type FoldOpts, type PatchMap } from './box';

const alongKey = (ax: Axis) => (ax === 'row' ? 'x' : 'y');

/** The cards in group `g` (not the ones across it), in order along its axis. glueBase.js `members`. */
export function groupMembers(items: readonly Item[], g: string | undefined | null): Item[] {
  if (!g) return [];
  const all = items.filter((o) => o.glue?.g === g && !o.glue.cross);
  const ax = all[0]?.glue?.ax ?? 'row';
  const k = alongKey(ax);
  return all.sort((a, b) => a[k] - b[k]);
}
/** The cards across group `g` (one per side at most). glueBase.js `crossOf`. */
export const crossMembers = (items: readonly Item[], g: string | undefined | null): Item[] =>
  g ? items.filter((o) => o.glue?.g === g && !!o.glue.cross) : [];
/** Every card of the group: the row or column, then the cards across it. glueBase.js `allOf`. */
export const allMembers = (items: readonly Item[], g: string | undefined | null): Item[] => [
  ...groupMembers(items, g),
  ...crossMembers(items, g),
];
/** Ids of the whole group `id` belongs to, or just `[id]`. glueBase.js `groupIds`. */
export function groupIdsOf(items: readonly Item[], id: string): string[] {
  const it = items.find((o) => o.id === id);
  return it?.glue ? allMembers(items, it.glue.g).map((o) => o.id) : [id];
}
/** Distinct group ids present in `items`, in first-seen order. */
export function groupsIn(items: readonly Item[]): string[] {
  const seen = new Set<string>();
  for (const o of items) if (o.glue) seen.add(o.glue.g);
  return [...seen];
}

/** Bounding box of a list of cards (folded cards count at their bar height). glue.js `groupBox`. */
export const groupBox = (list: readonly Item[], o: FoldOpts = {}): Box => unionBox(list.map((it) => boxOf(it, o)));

/**
 * Which side of its group a card across it sits on. A row (ax 'row') takes cards above ('n') or below ('s'); a column
 * takes them beside it ('w' or 'e'). Derived from the middles because `GlueRef.cross` is a boolean in the kit.
 */
export function crossSide(card: Item, main: readonly Item[], o: FoldOpts = {}): Side {
  const ax = card.glue?.ax ?? main[0]?.glue?.ax ?? 'row';
  const gb = groupBox(main, o);
  const b = boxOf(card, o);
  if (ax === 'row') return b.y + b.h / 2 < gb.y + gb.h / 2 ? 'n' : 's';
  return b.x + b.w / 2 < gb.x + gb.w / 2 ? 'w' : 'e';
}

/** The neighbour of `id` in its group on `side` (null at the ends, across the axis, or for a cross card). */
export function neighbour(items: readonly Item[], id: string, side: Side): Item | null {
  const it = items.find((o) => o.id === id);
  if (!it?.glue) return null;
  if ((it.glue.ax === 'row') !== (side === 'e' || side === 'w')) return null;
  const list = groupMembers(items, it.glue.g);
  const i = list.findIndex((o) => o.id === id);
  if (i < 0) return null;
  const j = side === 'e' || side === 's' ? i + 1 : i - 1;
  return list[j] || null;
}

/** Where a card across the group sits: along its side, as long as the whole row or column. glue.js `crossBox`. */
export function crossBox(main: readonly Item[], side: Side, card: Item, o: FoldOpts = {}): Box {
  const gb = groupBox(main, o);
  const ch = visH(card, o);
  if (side === 'e') return { x: gb.x + gb.w + JOIN_GAP, y: gb.y, w: card.w, h: gb.h };
  if (side === 'w') return { x: gb.x - JOIN_GAP - card.w, y: gb.y, w: card.w, h: gb.h };
  if (side === 's') return { x: gb.x, y: gb.y + gb.h + JOIN_GAP, w: gb.w, h: ch };
  return { x: gb.x, y: gb.y - JOIN_GAP - ch, w: gb.w, h: ch };
}

/**
 * Patches that put the cards across group `g` in place, with `upd` (the row's or column's new places) applied first.
 * glue.js `crossPatches`. The side of each cross card is read from the group before `upd`. `joining`: cards not yet in
 * the group that will be (a join), counted in the row's or column's new extent.
 */
export function crossPatches(
  items: readonly Item[],
  g: string,
  upd: PatchMap = {},
  o: FoldOpts = {},
  joining: readonly Item[] = [],
): PatchMap {
  const out: PatchMap = {};
  const cross = crossMembers(items, g);
  if (!cross.length) return out;
  const before = groupMembers(items, g);
  const main = [...before, ...joining].map((m) => ({ ...m, ...(upd[m.id] || {}) }) as Item);
  if (!main.length) return out;
  for (const c of cross) {
    const side = crossSide(c, before, o);
    const b = crossBox(main, side, c, o);
    const p: PatchMap[string] = { x: Math.round(b.x), y: Math.round(b.y) };
    if (side === 'e' || side === 'w') {
      if (!c.fold) p.h = Math.round(b.h);
    } else p.w = Math.round(b.w);
    out[c.id] = p;
  }
  return out;
}

/**
 * Lay a group out along its axis around one card that stays put (`anchorId`, default the first), every card at the
 * common height (row) or width (column), JOIN_GAP apart. glue.js `layoutPatches`.
 */
export function layoutPatches(
  list: readonly Item[],
  ax: Axis,
  anchorId?: string | null,
  common?: number,
  o: FoldOpts = {},
): PatchMap {
  const upd: PatchMap = {};
  if (!list.length) return upd;
  const ai = Math.max(
    0,
    list.findIndex((it) => it.id === anchorId),
  );
  const a = list[ai];
  const size = common ?? (ax === 'row' ? visH(a, o) : a.w);
  const put = (it: Item, x: number, y: number) => {
    const p: PatchMap[string] = { x: Math.round(x), y: Math.round(y) };
    if (ax === 'row' && !it.fold) p.h = Math.round(size);
    if (ax === 'col') p.w = Math.round(size);
    upd[it.id] = p;
  };
  put(a, a.x, a.y);
  let pos = ax === 'row' ? a.x + a.w + JOIN_GAP : a.y + visH(a, o) + JOIN_GAP;
  for (let i = ai + 1; i < list.length; i++) {
    const it = list[i];
    if (ax === 'row') {
      put(it, pos, a.y);
      pos += it.w + JOIN_GAP;
    } else {
      put(it, a.x, pos);
      pos += visH(it, o) + JOIN_GAP;
    }
  }
  pos = ax === 'row' ? a.x - JOIN_GAP : a.y - JOIN_GAP;
  for (let i = ai - 1; i >= 0; i--) {
    const it = list[i];
    if (ax === 'row') {
      put(it, pos - it.w, a.y);
      pos -= it.w + JOIN_GAP;
    } else {
      put(it, a.x, pos - visH(it, o));
      pos -= visH(it, o) + JOIN_GAP;
    }
  }
  return upd;
}

/** Rows and columns: group ids with their ordered members, axis and cross cards (for drawing one ring per group). */
export interface GroupInfo {
  g: string;
  ax: Axis;
  members: Item[];
  cross: { item: Item; side: Side }[];
  box: Box;
}
/** Describe every group in `items`. */
export function groupsOf(items: readonly Item[], o: FoldOpts = {}): GroupInfo[] {
  return groupsIn(items).map((g) => {
    const members = groupMembers(items, g);
    const cross = crossMembers(items, g).map((item) => ({ item, side: crossSide(item, members, o) }));
    return {
      g,
      ax: members[0]?.glue?.ax ?? cross[0]?.item.glue?.ax ?? 'row',
      members,
      cross,
      box: groupBox([...members, ...cross.map((c) => c.item)], o),
    };
  });
}
