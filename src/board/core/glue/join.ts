// Joining cards: who may join whom, where everything lands, the preview geometry and the ops. Port of jody-app
// lab/glue.js (`joinable`, `joinPatches`, `join`), lab/glueBase.js (`canJoin`), lab/dragAssist.js (`preview`) and the
// slot and seam geometry of lab/LabLayers.jsx (`JoinFigma`).
//
// What the original read implicitly, and what these functions take instead:
// - `getState()` items and widgets: an `items` list (every board item, widgets included).
// - `canJoin` type list (CONNECTABLE) and legacy fields (`dying`, `pdock`, `archived`, `inSet`, `stepOf`): the field
//   rules live in `canJoinBase` (locked, docked, child of a parent, audio media); the type rule is the injected
//   `canLink(item)` predicate (normally "caps.link is on" from the registry).
// - `boardOf` / `pageOf` (same board and page): the injected `sameSpace(a, b)` predicate, default true.
// - `newId('glu')`: `newGroupId`, default a deterministic id unique among `items`.
// - `labAnim` / `bumpAnim` (the glide): not written; the React layer animates any committed position change.
// - `checkpoint()`: the caller applies the returned ops as one undo step.
import type { Axis, Box, Item, Op, Side } from '../types';
import {
  axisOfSide,
  boxOf,
  hits,
  gapBetween,
  sideOf,
  unionBox,
  patchesToOps,
  type FoldOpts,
  type PatchMap,
} from './box';
import { JOIN_FAR, JOIN_NEAR } from './constants';
import {
  allMembers,
  crossBox,
  crossMembers,
  crossPatches,
  crossSide,
  groupBox,
  groupMembers,
  layoutPatches,
  neighbour,
} from './graph';

/** Injected rules for joining. */
export interface JoinOpts extends FoldOpts {
  /** Type-level rule (caps.link). ANDed with `canJoinBase`. Default: every type may link. */
  canLink?: (item: Item) => boolean;
  /** Same board and page. Default: always. */
  sameSpace?: (a: Item, b: Item) => boolean;
  /** Id for a new group. Default `uniqueGroupId(items, targetId)`. */
  newGroupId?: () => string;
}

/** Field rules that keep a card out of any group: locked, docked, inside a parent, in a tab, audio media. */
export function canJoinBase(it: Item | undefined | null): it is Item {
  if (!it) return false;
  if (it.locked || it.dock || it.parent || it.tab || it.hidden) return false;
  if (it.type === 'media' && it.data?.kind === 'audio') return false;
  return true;
}
const canJoinWith =
  (o: JoinOpts) =>
  (it: Item | undefined | null): it is Item =>
    canJoinBase(it) && (o.canLink ? o.canLink(it) : true);

/** A group id not used by any item: `glu-<seed>`, then `glu-<seed>-2`, ... */
export function uniqueGroupId(items: readonly Item[], seed: string): string {
  const used = new Set(items.map((o) => o.glue?.g).filter(Boolean));
  let id = `glu-${seed}`;
  for (let n = 2; used.has(id); n++) id = `glu-${seed}-${n}`;
  return id;
}

const find = (items: readonly Item[], id: string) => items.find((o) => o.id === id);

/** Can the cards `ids` (one card, or one whole same-axis group) join `targetId` on `side`? glue.js `joinable`. */
export function joinable(
  ids: readonly string[],
  targetId: string,
  side: Side,
  items: readonly Item[],
  o: JoinOpts = {},
) {
  const ok = canJoinWith(o);
  const same = o.sameSpace ?? (() => true);
  const t = find(items, targetId);
  if (!ok(t) || ids.includes(targetId)) return false;
  const ax = axisOfSide(side);
  const movers = ids.map((id) => find(items, id)).filter((m): m is Item => !!m);
  if (t.glue?.cross) return false; // a card across a group takes no more cards
  if (t.glue && t.glue.ax !== ax) {
    // one card joins a whole row or column across it (beside a column, above or below a row)
    if (movers.length !== 1 || movers[0].glue || !ok(movers[0])) return false;
    if (!same(movers[0], t)) return false;
    const main = groupMembers(items, t.glue.g);
    return !crossMembers(items, t.glue.g).some((c) => crossSide(c, main, o) === side);
  }
  if (!movers.length || !movers.every(ok)) return false;
  if (!same(movers[0], t)) return false;
  const gs = new Set(movers.map((m) => m.glue?.g ?? null));
  if (gs.size > 1) return false;
  const g = [...gs][0];
  if (g && movers[0].glue!.ax !== ax) return false;
  if (g && groupMembers(items, g).length !== movers.length) return false;
  if (t.glue && g && t.glue.g === g) return false;
  return true;
}

/** Where every card of the joined group lands. `cross` is set when the mover joins across a whole row or column. */
export interface JoinPlan {
  list: Item[];
  ax: Axis;
  cross?: Side;
  upd: PatchMap;
}

/** Where the moving cards would sit once joined. glue.js `joinPatches`. Assumes `joinable`. */
export function joinPlan(
  ids: readonly string[],
  targetId: string,
  side: Side,
  items: readonly Item[],
  o: FoldOpts = {},
): JoinPlan {
  const t = find(items, targetId)!;
  const ax = axisOfSide(side);
  if (t.glue && t.glue.ax !== ax) {
    const m = find(items, ids[0])!;
    const b = crossBox(groupMembers(items, t.glue.g), side, m, o);
    const p: PatchMap[string] = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w) };
    if (!m.fold) p.h = Math.round(b.h);
    return { list: [m], ax: t.glue.ax, cross: side, upd: { [m.id]: p } };
  }
  const tList = t.glue ? groupMembers(items, t.glue.g) : [t];
  const k = ax === 'row' ? 'x' : 'y';
  const movers = ids
    .map((id) => find(items, id))
    .filter((m): m is Item => !!m)
    .sort((a, b) => a[k] - b[k]);
  const ti = tList.findIndex((m) => m.id === targetId);
  const after = side === 'e' || side === 's';
  const list = [...tList.slice(0, after ? ti + 1 : ti), ...movers, ...tList.slice(after ? ti + 1 : ti)];
  // the target stays; the newcomers take its height (row) or width (column)
  const common = ax === 'row' ? boxOf(t, o).h : t.w;
  // the group's first card stays put, unless the newcomer goes first (then the target does)
  const anchorId = movers.some((m) => m.id === list[0].id) ? targetId : list[0].id;
  const upd = layoutPatches(list, ax, anchorId, common, o);
  // the cards across the group follow it (jody-app left the newcomers' extent to watchGroups a frame later)
  if (t.glue) Object.assign(upd, crossPatches(items, t.glue.g, upd, o, movers));
  return { list, ax, upd };
}

/**
 * The ops that join `ids` to `targetId` on `side`: `glue` on every member (rotation reset to 0) and the re-laid
 * group (JOIN_GAP 8, the target's height in a row or width in a column). Null when the join is not allowed.
 */
export function joinOps(
  ids: readonly string[],
  targetId: string,
  side: Side,
  items: readonly Item[],
  o: JoinOpts = {},
): Op[] | null {
  if (!joinable(ids, targetId, side, items, o)) return null;
  const t = find(items, targetId)!;
  const { list, ax, upd, cross } = joinPlan(ids, targetId, side, items, o);
  const g = t.glue?.g ?? (o.newGroupId ? o.newGroupId() : uniqueGroupId(items, targetId));
  for (const m of list) {
    upd[m.id] = { ...upd[m.id], glue: cross ? { g, ax, cross: true } : { g, ax }, ...(m.rot ? { rot: 0 } : {}) };
  }
  return patchesToOps(upd);
}

// ------------------------------------------------------------------ preview

/** The seam the joined cards will share: its middle, its length, and whether it stands upright. */
export interface SeamLine {
  x: number;
  y: number;
  len: number;
  vertical: boolean;
}
/** Everything the join preview draws. World units. */
export interface JoinPreview {
  targetId: string;
  side: Side;
  /** The dashed slot: where the carried cards land (union of `boxes`). */
  slot: Box;
  /** Landing box of every carried card. */
  boxes: Box[];
  /** Target box (the whole row or column when joining across it). */
  tbox: Box;
  /** Where the held card lands. */
  dbox: Box | null;
  /** True when dropping between two linked cards (neighbours part). */
  insert: boolean;
  /** Offsets of the cards that slide apart for an insert, world units. */
  others: Record<string, { dx: number; dy: number }>;
  /** Cards that would fade under a wash (TUNED joinWash 0: unused, kept for parity). */
  wash: string[];
  cross?: Side;
  seam: SeamLine;
  /** Slot corner radii [top-left, top-right, bottom-right, bottom-left]: 12 on the seam side, 28 away from it. */
  radii: [number, number, number, number];
}

/** Slot radii per side (LabLayers.jsx JoinFigma `rad`). */
export function slotRadii(side: Side, near = JOIN_NEAR, far = JOIN_FAR): [number, number, number, number] {
  const r: Record<Side, [number, number, number, number]> = {
    e: [near, far, far, near],
    w: [far, near, near, far],
    s: [near, near, far, far],
    n: [far, far, near, near],
  };
  return r[side];
}

/** The seam between the target box and the slot: halfway across the gap, along the edge they share (min 20 long). */
export function seamLine(tbox: Box, slot: Box, side: Side): SeamLine {
  const t = tbox;
  if (side === 'e' || side === 'w') {
    const x = side === 'e' ? (t.x + t.w + slot.x) / 2 : (slot.x + slot.w + t.x) / 2;
    const a = Math.max(t.y, slot.y);
    const b = Math.min(t.y + t.h, slot.y + slot.h);
    return { x, y: (a + b) / 2, len: Math.max(20, b - a), vertical: true };
  }
  const y = side === 's' ? (t.y + t.h + slot.y) / 2 : (slot.y + slot.h + t.y) / 2;
  const a = Math.max(t.x, slot.x);
  const b = Math.min(t.x + t.w, slot.x + slot.w);
  return { x: (a + b) / 2, y, len: Math.max(20, b - a), vertical: false };
}

/** The preview of joining `ids` to `targetId` on `side`. dragAssist.js `preview`. Assumes `joinable`. */
export function joinPreview(
  ids: readonly string[],
  targetId: string,
  side: Side,
  items: readonly Item[],
  o: FoldOpts = {},
): JoinPreview {
  const { upd, cross } = joinPlan(ids, targetId, side, items, o);
  const t = find(items, targetId)!;
  const land = (id: string): Box | null => {
    const it = find(items, id);
    const u = upd[id];
    if (!it || !u) return null;
    return { x: u.x ?? it.x, y: u.y ?? it.y, w: u.w ?? it.w, h: u.h ?? boxOf(it, o).h };
  };
  const boxes = ids.map(land).filter((b): b is Box => !!b);
  const tb0 = boxOf(t, o);
  const tu = upd[targetId] || {};
  const tbox: Box =
    cross && t.glue
      ? groupBox(groupMembers(items, t.glue.g), o)
      : { x: tu.x ?? tb0.x, y: tu.y ?? tb0.y, w: tu.w ?? tb0.w, h: tu.h ?? tb0.h };
  const others: Record<string, { dx: number; dy: number }> = {};
  for (const id in upd) {
    if (ids.includes(id)) continue;
    const it = find(items, id);
    if (!it) continue;
    const dx = (upd[id].x ?? it.x) - it.x;
    const dy = (upd[id].y ?? it.y) - it.y;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) others[id] = { dx, dy };
  }
  const insert = !cross && !!neighbour(items, targetId, side);
  const wash =
    insert && t.glue
      ? allMembers(items, t.glue.g)
          .map((m) => m.id)
          .filter((id) => !ids.includes(id))
      : [];
  const slot = unionBox(boxes);
  return {
    targetId,
    side,
    slot,
    boxes,
    tbox,
    dbox: ids.length ? land(ids[0]) : null,
    insert,
    others: insert ? others : {},
    wash,
    ...(cross ? { cross } : {}),
    seam: seamLine(tbox, slot, side),
    radii: slotRadii(side),
  };
}

/** Input for `joinTarget`. */
export interface JoinTargetInput extends JoinOpts {
  /** Carried card ids (the held card first). */
  ids: readonly string[];
  /** The carried cards' union box as currently dragged, world units. */
  box: Box;
  /** Every board item (positions before the drag). */
  items: readonly Item[];
  /** Cards that may be joined. Default: every item not carried. */
  candidates?: readonly Item[];
  /** Safe gap (settings.safeGap, 24). */
  safeGap: number;
  /** Extra reach past the safe gap that still links, world units (TUNED joinReach 0). */
  reach?: number;
}

/**
 * Which card and side the dragged box would join right now, and the preview: the joinable candidate within
 * `safeGap + reach` of `box`, closest first, with the side of contact from `sideOf`. Null when none.
 * (dragAssist.js runs this test after the friction break-through; `assistStep` does that, this is the bare query.)
 */
export function joinTarget(input: JoinTargetInput): JoinPreview | null {
  const { ids, box, items, safeGap, reach = 0 } = input;
  const skip = new Set(ids);
  const cands = input.candidates ?? items.filter((o) => !skip.has(o.id));
  let best: { id: string; side: Side; d: number } | null = null;
  for (const c of cands) {
    if (skip.has(c.id)) continue;
    const cb = boxOf(c, input);
    if (!hits(box, cb, safeGap + reach)) continue;
    const side = sideOf(box, cb);
    if (!joinable(ids, c.id, side, items, input)) continue;
    const d = gapBetween(box, cb);
    if (!best || d < best.d) best = { id: c.id, side, d };
  }
  return best ? joinPreview(ids, best.id, best.side, items, input) : null;
}
