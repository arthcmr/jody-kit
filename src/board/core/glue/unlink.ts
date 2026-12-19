// Taking cards out of groups and keeping groups tidy. Port of jody-app lab/glue.js `regroup`, `detach`, `relayout`,
// `watchGroups` and `unlinkAll`, as pure functions returning ops.
//
// What the original read implicitly, and what these take instead:
// - `getState()`: an `items` list.
// - `lab('safe')` (unlinkAll's step-apart distance): `safeGap` (settings.safeGap, 24).
// - `watchGroups` ran in requestAnimationFrame after every store change and skipped while `body.dragging`: the
//   caller runs `tidyGroups(items)` when it wants (after a commit, on a size change) and never during a gesture.
// - The original detach / unlinkAll left the rest of the group to watchGroups on the next frame; here the returned
//   ops already include that cleanup, so one transaction holds the final state.
import type { Axis, Item, Op, Side } from '../types';
import { axisOfSide, mergePatches, patchesToOps, visH, type FoldOpts, type PatchMap } from './box';
import { UNLINK_PULL } from './constants';
import { crossMembers, crossPatches, crossSide, groupMembers, groupsIn, layoutPatches } from './graph';
import { uniqueGroupId } from './join';

/** Options for unlinking. */
export interface UnlinkOpts extends FoldOpts {
  /** Id for a group formed from what is left. Default `uniqueGroupId`. */
  newGroupId?: () => string;
}

type CrossSided = { item: Item; side: Side };

/** Apply a patch map to a list of items (pure; used to chain steps). */
export function applyPatches(items: readonly Item[], map: PatchMap): Item[] {
  return items.map((o) => {
    const p = map[o.id];
    if (!p) return o;
    const { data, ...set } = p;
    const next = { ...o, ...set } as Item;
    const rec = next as unknown as Record<string, unknown>;
    for (const k of Object.keys(set)) if (rec[k] === undefined) delete rec[k];
    if (data) next.data = { ...o.data, ...data };
    return next;
  });
}

/**
 * A row or column down to one card while cards still sit across it: that card and the cards across it on one axis
 * become a plain group along the other axis; the rest stop being linked. glue.js `regroup`.
 */
function regroup(last: Item, cross: readonly CrossSided[], items: readonly Item[], o: UnlinkOpts): PatchMap {
  const upd: PatchMap = {};
  if (!cross.length) return { [last.id]: { glue: undefined } };
  const ax: Axis = axisOfSide(cross[0].side);
  const g = o.newGroupId ? o.newGroupId() : uniqueGroupId(items, last.id);
  const keep = cross.filter((c) => axisOfSide(c.side) === ax).map((c) => c.item);
  for (const c of cross) if (!keep.includes(c.item)) upd[c.item.id] = { glue: undefined };
  const k = ax === 'row' ? 'x' : 'y';
  const list = [last, ...keep].sort((a, b) => a[k] - b[k]);
  const lay = layoutPatches(list, ax, last.id, ax === 'row' ? visH(last, o) : last.w, o);
  for (const it of list) upd[it.id] = { ...lay[it.id], glue: { g, ax } };
  return upd;
}

const sidedCross = (items: readonly Item[], g: string, o: FoldOpts): CrossSided[] => {
  const main = groupMembers(items, g);
  return crossMembers(items, g).map((item) => ({ item, side: crossSide(item, main, o) }));
};

/** The patches that lay group `g` out again, or dissolve it when fewer than two cards are left. */
function relayoutPatches(g: string, items: readonly Item[], anchorId: string | null, o: UnlinkOpts): PatchMap {
  const list = groupMembers(items, g);
  if (list.length < 2) {
    if (list.length === 1) return regroup(list[0], sidedCross(items, g, o), items, o);
    return Object.fromEntries(crossMembers(items, g).map((c) => [c.id, { glue: undefined }]));
  }
  const ax = list[0].glue!.ax;
  const a = list.find((m) => m.id === anchorId) || list[0];
  const common = ax === 'row' ? (a.fold ? (list.find((m) => !m.fold)?.h ?? a.h) : a.h) : a.w;
  const upd = layoutPatches(list, ax, a.id, common, o);
  Object.assign(upd, crossPatches(items, g, upd, o));
  return upd;
}

/** Lay group `g` out again around `anchorId` (default its first card): after a fold, a size change, a removal. */
export function relayoutGroup(
  g: string,
  items: readonly Item[],
  anchorId: string | null = null,
  o: UnlinkOpts = {},
): Op[] {
  return patchesToOps(relayoutPatches(g, items, anchorId, o));
}

const off = (want: PatchMap[string], m: Item) =>
  (want.x != null && Math.abs(want.x - m.x) > 1) ||
  (want.y != null && Math.abs(want.y - m.y) > 1) ||
  (want.w != null && Math.abs(want.w - m.w) > 1) ||
  (want.h != null && Math.abs(want.h - m.h) > 1) ||
  'glue' in want;

/**
 * What `watchGroups` does after a change: every group re-laid from its first card (only cards more than 1 unit off
 * get a patch), a group of one dissolved, a card across an empty group unlinked.
 */
export function tidyPatches(items: readonly Item[], o: UnlinkOpts = {}): PatchMap {
  const upd: PatchMap = {};
  for (const g of groupsIn(items)) {
    const want = relayoutPatches(g, items, null, o);
    for (const id in want) {
      const m = items.find((it) => it.id === id);
      if (m && off(want[id], m)) upd[id] = want[id];
    }
  }
  return upd;
}
/** `tidyPatches` as ops. */
export const tidyGroups = (items: readonly Item[], o: UnlinkOpts = {}): Op[] => patchesToOps(tidyPatches(items, o));

/** Take one card out of its group; it steps 40 out (down from a row, right of a column) and the rest close up. */
export function detachOne(id: string, items: readonly Item[], opts: UnlinkOpts & { nudge?: boolean } = {}): Op[] {
  const { nudge = true } = opts;
  const it = items.find((o) => o.id === id);
  if (!it?.glue) return [];
  const { g, ax, cross } = it.glue;
  const upd: PatchMap = {};
  if (cross) {
    const side = crossSide(it, groupMembers(items, g), opts);
    const d: Record<Side, PatchMap[string]> = {
      e: { x: it.x + UNLINK_PULL },
      w: { x: it.x - UNLINK_PULL },
      s: { y: it.y + UNLINK_PULL },
      n: { y: it.y - UNLINK_PULL },
    };
    upd[id] = { glue: undefined, ...(nudge ? d[side] : {}) };
    return patchesToOps(upd);
  }
  const step = ax === 'row' ? { y: it.y + visH(it, opts) + UNLINK_PULL } : { x: it.x + it.w + UNLINK_PULL };
  upd[id] = { glue: undefined, ...(nudge ? step : {}) };
  // the rest, as if the card had already left (the original let watchGroups finish the job a frame later)
  const without = items.filter((o) => o.id !== id);
  const rest = groupMembers(without, g);
  if (rest.length === 1) {
    const cross = sidedCross(items, g, opts); // sides as they were with the card still in
    Object.assign(upd, regroup(rest[0], cross, items, opts));
  } else if (rest.length > 1) {
    const anchor = rest[0];
    const lay = layoutPatches(rest, ax, anchor.id, ax === 'row' ? visH(anchor, opts) : anchor.w, opts);
    Object.assign(lay, crossPatches(without, g, lay, opts));
    Object.assign(upd, lay);
  }
  return patchesToOps(upd);
}

/**
 * Unlink every card in `ids`: they step apart to the safe distance along the row or column (the first card stays, the
 * ones after slide on), then what is left of each group closes up. glue.js `unlinkAll` plus the `watchGroups` pass.
 */
export function unlinkOps(ids: readonly string[], items: readonly Item[], safeGap = 24, o: UnlinkOpts = {}): Op[] {
  const SAFE = Math.max(0, safeGap);
  const upd: PatchMap = {};
  const gone = new Set<string>();
  for (const id of ids) {
    const it = items.find((m) => m.id === id);
    if (it?.glue) {
      upd[id] = { glue: undefined };
      gone.add(id);
    }
  }
  if (!gone.size) return [];
  const done = new Set<string>();
  for (const id of ids) {
    const it = items.find((m) => m.id === id);
    const g = it?.glue?.g;
    if (!g || done.has(g) || it!.glue!.cross) continue;
    done.add(g);
    const list = groupMembers(items, g);
    const ax = list[0]?.glue?.ax ?? 'row';
    let shift = 0;
    for (let i = 0; i < list.length; i++) {
      const cur = list[i];
      if (i > 0) {
        const prev = list[i - 1];
        if (gone.has(prev.id) || gone.has(cur.id)) {
          const gap = ax === 'row' ? cur.x - (prev.x + (prev.w || 0)) : cur.y - (prev.y + visH(prev, o));
          if (gap < SAFE) shift += SAFE - gap;
        }
      }
      if (shift)
        upd[cur.id] = { ...(upd[cur.id] || {}), ...(ax === 'row' ? { x: cur.x + shift } : { y: cur.y + shift }) };
    }
  }
  const after = applyPatches(items, upd);
  return patchesToOps(mergePatches(upd, tidyPatches(after, o)));
}

/**
 * Break a group at the seam between `aId` and the card after it, `bId` (Cmd-click on a seam, docs/04 section 8). The
 * cards before the seam keep the group, the ones after form a new one (or stop being linked when alone), and the
 * second part steps away to the safe distance. Cards across the group are unlinked. New in the kit.
 */
export function splitAtSeamOps(
  aId: string,
  bId: string,
  items: readonly Item[],
  safeGap = 24,
  o: UnlinkOpts = {},
): Op[] {
  const a = items.find((m) => m.id === aId);
  if (!a?.glue || a.glue.cross) return [];
  const { g, ax } = a.glue;
  const list = groupMembers(items, g);
  const i = list.findIndex((m) => m.id === bId);
  if (i <= 0 || list[i - 1].id !== aId) return [];
  const left = list.slice(0, i);
  const right = list.slice(i);
  const upd: PatchMap = {};
  for (const c of crossMembers(items, g)) upd[c.id] = { glue: undefined };
  if (left.length < 2) upd[left[0].id] = { glue: undefined };
  const g2 = right.length >= 2 ? (o.newGroupId ? o.newGroupId() : uniqueGroupId(items, right[0].id)) : null;
  const prev = left[left.length - 1];
  const first = right[0];
  const gap = ax === 'row' ? first.x - (prev.x + prev.w) : first.y - (prev.y + visH(prev, o));
  const shift = Math.max(0, safeGap - gap);
  for (const m of right) {
    upd[m.id] = {
      ...(g2 ? { glue: { g: g2, ax } } : { glue: undefined }),
      ...(shift ? (ax === 'row' ? { x: m.x + shift } : { y: m.y + shift }) : {}),
    };
  }
  return patchesToOps(upd);
}
