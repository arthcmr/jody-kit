// Docked windows (D-32, D-34, D-36): drag a card to the left or right edge and it docks as a full-height column; drop
// another on a docked one to stack it above or below, or beside it as a new column. Port of jody-app lib/docking.js
// (export names kept) on the kit's `Item.dock` field: `{ side, col, row, w, h? }` (col 0 is the column at the edge).
// A window's width is `dock.w` (else its board width); its set height is `dock.h`; `fold` collapses it to its header.
// Pure and DOM-free.

import type { Capabilities, DockRef, Item } from '../types';

export const DOCK = {
  head: 64,
  pad: 8,
  gap: 8,
  snap: 44,
  minW: 260,
  maxW: 560,
  collapsedH: 58,
  minH: 120,
  /** D-94: two docked columns at most, both sides together. */
  maxCols: 2,
  /** D-97: a card with no declared dock width docks at its own width, clamped to autoMinW..autoMaxW. */
  autoMinW: 280,
  autoMaxW: 480,
};
/**
 * D-95: the room a held card keeps round itself in a slot, so it fits with room to spare. Over the dock: screen px on
 * each side of the slot (the app's DockSlot). Over a task's step slot: world px on each side (Sticky.jsx DropSlot).
 */
export const SLOT_ROOM = { dock: 24, step: 4 };
// D-36: floating sidebars between the top bar and the bottom row.
export const FLOAT = { head: 68, foot: 88, pad: 12 };

export type DockSide = 'left' | 'right';
/** A dock place without size: what the layout solver moves around. */
export type DockPlace = Pick<DockRef, 'side' | 'col' | 'row'>;

/** The fields docking reads. `Item` fits. */
export interface DockWindow {
  id: string;
  w?: number;
  fold?: boolean;
  dock?: Partial<DockRef> & { side: DockSide };
}
export type DockWindows = Record<string, DockWindow>;

export interface DockRect {
  x: number;
  y: number;
  w: number;
  h: number;
  side: DockSide;
}

export interface DockOpts {
  /** D-36 floating sidebars (jody-app `docks.floating`, on by default there). */
  floating?: boolean;
  /** D-40: room on the left for an open chat panel. */
  leftInset?: number;
}

export type DockFold = Partial<Record<DockSide, boolean>>;

/** A dock target from `dockTarget`. */
export interface DockTarget {
  side: DockSide;
  col: number;
  /** Row to insert at (not for a new column). */
  row?: number;
  /** Insert a new column at `col`; otherwise insert into column `col` at `row`. */
  newCol: boolean;
  /** The docked window the pointer is over. */
  ref?: string;
  where: 'left' | 'right' | 'above' | 'below' | 'edge';
}

const widthOf = (w: DockWindow) => w.dock?.w || w.w || 320;

/** The docked windows of a side as columns of ids, edge first, each column top to bottom. */
export function sideColumns(widgets: DockWindows, side: DockSide): string[][] {
  const list = Object.values(widgets).filter((w) => w.dock?.side === side);
  const cols = new Map<number, DockWindow[]>();
  for (const w of list) {
    const c = w.dock!.col ?? 0;
    if (!cols.has(c)) cols.set(c, []);
    cols.get(c)!.push(w);
  }
  return [...cols.keys()]
    .sort((a, b) => a - b)
    .map((c) =>
      cols
        .get(c)!
        .sort((a, b) => (a.dock!.row ?? 0) - (b.dock!.row ?? 0))
        .map((w) => w.id),
    );
}

/**
 * Screen rects for every docked window, and how much of each edge the sidebars cover (0 when the side is empty or
 * folded). `docked` says which sides have windows at all, folded or not.
 */
export function dockLayout(widgets: DockWindows, vw: number, vh: number, fold: DockFold = {}, opts: DockOpts = {}) {
  const rects: Record<string, DockRect> = {};
  const cover = { left: 0, right: 0 };
  const docked = { left: false, right: false };
  const fl = !!opts.floating;
  const pad = fl ? FLOAT.pad : DOCK.pad;
  const top = fl ? FLOAT.head : DOCK.head;
  const H = vh - top - (fl ? FLOAT.foot : DOCK.pad);
  for (const side of ['left', 'right'] as const) {
    const cols = sideColumns(widgets, side);
    docked[side] = cols.length > 0;
    if (fold[side]) continue;
    let off = pad + (side === 'left' ? opts.leftInset || 0 : 0);
    for (const ids of cols) {
      const w = Math.max(DOCK.minW, Math.min(DOCK.maxW, Math.max(...ids.map((id) => widthOf(widgets[id]!)))));
      const x = side === 'left' ? off : vw - off - w;
      const hs = columnHeights(
        ids.map((id) => widgets[id]!),
        H,
      );
      let y = top;
      ids.forEach((id, i) => {
        rects[id] = { x, y, w, h: hs[i]!, side };
        y += hs[i]! + DOCK.gap;
      });
      off += w + DOCK.gap;
    }
    cover[side] = cols.length ? off - DOCK.gap + pad : 0;
  }
  return { rects, cover, docked };
}

/** The fields `columnHeights` reads: folded (collapsed) and a set height. */
export interface ColumnWindow {
  fold?: boolean;
  dock?: { h?: number };
}

/**
 * Heights for one column of windows in H px (D-36). A folded window is its header; a window with a set height
 * (`dock.h`) keeps it; the rest share what is left. When every open window has a set height they keep their
 * proportions and stretch or shrink together to fill the column (D-97); when they would not fit, the sized ones shrink
 * together, never under DOCK.minH.
 */
export function columnHeights(list: ColumnWindow[], H: number): number[] {
  const gaps = DOCK.gap * (list.length - 1);
  const setOf = (w: ColumnWindow) => w.dock?.h;
  const isSet = (w: ColumnWindow) => !w.fold && typeof setOf(w) === 'number' && setOf(w)! > 0;
  const fixed = list.filter((w) => w.fold).length * DOCK.collapsedH;
  const flex = list.filter((w) => !w.fold && !isSet(w)).length;
  const room = H - gaps - fixed - flex * DOCK.minH;
  const want = list.filter(isSet).reduce((a, w) => a + Math.max(DOCK.minH, setOf(w)!), 0);
  // D-97: a column always fills the height (with no flexible window the set ones scale to fill it)
  const k = want > 0 && (want > room || !flex) ? Math.max(0, room) / want : 1;
  const setH = (w: ColumnWindow) => Math.max(DOCK.minH, Math.round(Math.max(DOCK.minH, setOf(w)!) * k));
  const used = list.reduce((a, w) => a + (w.fold ? DOCK.collapsedH : isSet(w) ? setH(w) : 0), 0);
  const free = flex ? Math.max(DOCK.minH, (H - gaps - used) / flex) : 0;
  return list.map((w) => (w.fold ? DOCK.collapsedH : isSet(w) ? setH(w) : free));
}

/** Writes columns back as dock places: { id: { side, col, row } } for every window on that side. */
export function columnsToDock(side: DockSide, cols: string[][]): Record<string, DockPlace> {
  const out: Record<string, DockPlace> = {};
  cols.filter((c) => c.length).forEach((ids, col) => ids.forEach((id, row) => (out[id] = { side, col, row })));
  return out;
}

/**
 * Where a window dragged to screen point `p` would dock: null, or a target (see DockTarget). `skip` is the window
 * being dragged. `snap` is the edge distance that docks (DOCK.snap, 44).
 * D-94: once there are DOCK.maxCols columns (both sides together) no new column is offered: the outer quarters of a
 * window stack like its middle, and the screen edges give null. D-99: the gap between two windows is one drop place:
 * the lower half of a window and the upper half of the one below it both give the slot joining the upper window
 * (`where: 'below'`, `ref` the upper one); only the top window of a column offers 'above'.
 */
export function dockTarget(
  widgets: DockWindows,
  p: { x: number; y: number },
  vw: number,
  vh: number,
  skip?: string,
  fold: DockFold = {},
  opts: DockOpts & { snap?: number } = {},
): DockTarget | null {
  const rest = Object.fromEntries(Object.entries(widgets).filter(([id]) => id !== skip));
  const { rects } = dockLayout(rest, vw, vh, fold, opts);
  const full = dockColumnCount(rest) >= DOCK.maxCols;
  for (const [id, r] of Object.entries(rects)) {
    if (p.x < r.x || p.x > r.x + r.w || p.y < r.y || p.y > r.y + r.h) continue;
    const d = rest[id]!.dock!;
    const side = d.side;
    const col = d.col ?? 0;
    const row = d.row ?? 0;
    const fx = (p.x - r.x) / r.w;
    const fy = (p.y - r.y) / r.h;
    // beside: the outer quarters make a new column next to this one
    if (!full && (fx < 0.25 || fx > 0.75)) {
      const towardEdge = side === 'left' ? fx < 0.25 : fx > 0.75;
      return { side, col: towardEdge ? col : col + 1, newCol: true, ref: id, where: fx < 0.25 ? 'left' : 'right' };
    }
    const list = sideColumns(rest, side)[col] || [];
    const i = list.indexOf(id);
    const at = i < 0 ? (fy < 0.5 ? row : row + 1) : fy < 0.5 ? i : i + 1;
    if (fy < 0.5 && i > 0) return { side, col, row: at, newCol: false, ref: list[i - 1], where: 'below' };
    return { side, col, row: at, newCol: false, ref: id, where: fy < 0.5 ? 'above' : 'below' };
  }
  if (full) return null;
  const snap = opts.snap ?? DOCK.snap;
  if (p.x <= snap) return { side: 'left', col: 0, newCol: true, where: 'edge' };
  if (p.x >= vw - snap) return { side: 'right', col: 0, newCol: true, where: 'edge' };
  return null;
}

const without = (widgets: DockWindows, id: string): DockWindows =>
  Object.fromEntries(Object.entries(widgets).map(([k, w]) => [k, k === id ? { ...w, dock: undefined } : w]));

/** New dock places for every docked window after docking `id` at `t` (from dockTarget). */
export function applyDock(
  widgets: DockWindows,
  id: string,
  t: Pick<DockTarget, 'side' | 'col' | 'row' | 'newCol'>,
): Record<string, DockPlace> {
  const rest = without(widgets, id);
  const cols = sideColumns(rest, t.side);
  if (t.newCol) cols.splice(Math.min(t.col, cols.length), 0, [id]);
  else {
    const c = cols[t.col] || (cols[t.col] = []);
    c.splice(Math.min(t.row ?? 0, c.length), 0, id);
  }
  const out = columnsToDock(t.side, cols);
  // the side it left (if another) closes its gap
  const was = widgets[id]?.dock?.side;
  if (was && was !== t.side) Object.assign(out, columnsToDock(was, sideColumns(rest, was)));
  return out;
}

/** New dock places after taking `id` out of the dock (null for it). */
export function undock(widgets: DockWindows, id: string): Record<string, DockPlace | null> {
  const side = widgets[id]?.dock?.side;
  if (!side) return {};
  return { ...columnsToDock(side, sideColumns(without(widgets, id), side)), [id]: null };
}

/** Windows with dock places from `applyDock`/`undock` merged in (keeping each window's dock width and height). */
export function mergeDock(widgets: DockWindows, next: Record<string, DockPlace | null>): DockWindows {
  return Object.fromEntries(
    Object.entries(widgets).map(([k, w]) => {
      if (!(k in next)) return [k, w];
      const p = next[k];
      return [k, { ...w, dock: p ? { ...w.dock, ...p } : undefined }];
    }),
  );
}

/** The rect a window would take if docked at `t` (for the drop preview). */
export function previewRect(
  widgets: DockWindows,
  id: string,
  t: DockTarget,
  vw: number,
  vh: number,
  fold: DockFold = {},
  opts: DockOpts = {},
): DockRect | null {
  const merged = mergeDock(widgets, applyDock(widgets, id, t));
  return dockLayout(merged, vw, vh, { ...fold, [t.side]: false }, opts).rects[id] || null;
}

/**
 * The width a card takes in a sidebar (focus/dockOps.js `asDockable`, D-97): the width the user gave it there
 * (`item.dock.w`, kept within DOCK.minW..DOCK.maxW), else the type's declared dock width (`caps.dock.width`), else its
 * own width clamped to DOCK.autoMinW..DOCK.autoMaxW. The one place a dock width is decided.
 */
export function dockWidthFor(
  item: Pick<Item, 'w'> & { dock?: Partial<DockRef> },
  cap: Capabilities['dock'] | undefined,
): number {
  if (item.dock?.w) return Math.max(DOCK.minW, Math.min(DOCK.maxW, item.dock.w));
  if (cap && cap.width) return cap.width;
  return Math.max(DOCK.autoMinW, Math.min(DOCK.autoMaxW, Math.round(item.w || 360)));
}

/** D-94: how many docked columns there are, both sides together. */
export function dockColumnCount(widgets: DockWindows): number {
  return sideColumns(widgets, 'left').length + sideColumns(widgets, 'right').length;
}

/** Items (or windows) keyed by id. */
export const byId = <T extends { id: string }>(list: T[]): Record<string, T> =>
  Object.fromEntries(list.map((it) => [it.id, it]));

/** Convenience: true when the item is docked. */
export const isDocked = (it: Pick<Item, 'dock'> | undefined): boolean => !!it?.dock;
