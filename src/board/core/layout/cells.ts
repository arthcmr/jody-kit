/**
 * `cells` layout: Kanban and every template frame (templates/frameOps.js, items/Frame.jsx). Children belong to a cell
 * through `parent = { id: frameId, slot: cellIndex, order, free? }` instead of by position. Cards in a cell flow in
 * order exactly as `layoutCell` lines them up; cards placed by hand (`free`) stay put and the rest flow around them.
 */
import type { Box, DropCtx, DropPreview, DropTarget, Item, NestSpec, Op, ParentRef, Point } from '../types';
import { DEFAULT_CARD, FRAME, FRAME_MIN } from './frameConst';
import { OpList, boxOf, byOrder, cleanRef, insideIncl, midOf, writeRef } from './rect';
import { indexAt, insertionLine } from './sortable';
import type { Tone } from './templates';

export { FRAME, FRAME_MIN, FRAME_SPLIT_MIN, DEFAULT_CARD } from './frameConst';

/** Types a frame takes in jody-app (`isCard`, frameOps.js:49). */
export const CELL_CARD_TYPES: readonly string[] = [
  'sticky',
  'note',
  'link',
  'image',
  'voice',
  'media',
  'prompt',
  'result',
];

/** A frame's grid. Per-cell arrays run row by row; for one-row frames (Kanban) a cell is a column. */
export interface FrameModel {
  cols: number;
  rows: number;
  /** Column and row fractions (any scale; normalised, each at least 0.05). */
  colW?: number[];
  rowH?: number[];
  labels: string[];
  hints?: string[];
  tones?: Tone[];
  /** The Done cell(s): cards dropped there fade (`data.faded`, `data.doneBy: 'frame'`). */
  done?: boolean[];
}

const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const arr = <T>(v: unknown): T[] | undefined => (Array.isArray(v) ? (v as T[]) : undefined);

/** Reads the frame model from a frame item's `data`. */
export function frameModelOf(item: Item): FrameModel {
  const d = item.data as Record<string, unknown>;
  const cols = Math.max(1, num(d.cols, 1));
  const rows = Math.max(1, num(d.rows, 1));
  const m: FrameModel = { cols, rows, labels: arr<string>(d.labels) || [] };
  const colW = arr<number>(d.colW);
  const rowH = arr<number>(d.rowH);
  const hints = arr<string>(d.hints);
  const tones = arr<Tone>(d.tones);
  const done = arr<boolean>(d.done);
  if (colW) m.colW = colW;
  if (rowH) m.rowH = rowH;
  if (hints) m.hints = hints;
  if (tones) m.tones = tones;
  if (done) m.done = done;
  return m;
}

/** The model as `data` to write back. */
export function frameModelData(m: FrameModel): Record<string, unknown> {
  const out: Record<string, unknown> = { cols: m.cols, rows: m.rows, labels: m.labels };
  if (m.colW) out.colW = m.colW;
  if (m.rowH) out.rowH = m.rowH;
  if (m.hints) out.hints = m.hints;
  if (m.tones) out.tones = m.tones;
  if (m.done) out.done = m.done;
  return out;
}

const fr = (a: number[] | undefined, n: number): number[] => {
  const v = Array.isArray(a) && a.length === n ? a.map((x) => Math.max(0.05, +x || 1)) : Array<number>(n).fill(1);
  const s = v.reduce((x, y) => x + y, 0);
  return v.map((x) => x / s);
};
/** Normalised column fractions (frameOps.js:23). */
export const colFr = (m: FrameModel): number[] => fr(m.colW, Math.max(1, m.cols || 1));
/** Normalised row fractions (frameOps.js:24). */
export const rowFr = (m: FrameModel): number[] => fr(m.rowH, Math.max(1, m.rows || 1));

/** The cells of a frame at `box`, row by row, in world units (frameOps.js:27-45). */
export function cellRects(box: Box, m: FrameModel): Box[] {
  const cols = colFr(m);
  const rows = rowFr(m);
  const W = box.w - FRAME.pad * 2 - FRAME.gap * (cols.length - 1);
  const H = box.h - FRAME.head - FRAME.pad * 2 - FRAME.gap * (rows.length - 1);
  const out: Box[] = [];
  let y = box.y + FRAME.head + FRAME.pad;
  for (const rh of rows) {
    let x = box.x + FRAME.pad;
    const h = rh * H;
    for (const cw of cols) {
      const w = cw * W;
      out.push({ x, y, w, h });
      x += w + FRAME.gap;
    }
    y += h + FRAME.gap;
  }
  return out;
}

/** Rect of cell `i`, or null. */
export const cellRect = (box: Box, m: FrameModel, i: number): Box | null => cellRects(box, m)[i] ?? null;

/** Index of the cell under `p` (edges count), or -1 (frameOps.js:52-60). */
export const cellAt = (box: Box, m: FrameModel, p: Point): number =>
  cellRects(box, m).findIndex((r) => insideIncl(p, r));

export const isDoneCell = (m: FrameModel, i: number): boolean => !!m.done?.[i];
/** The first Done cell, or -1. */
export const doneCellIndex = (m: FrameModel): number => (m.done || []).findIndex(Boolean);
export const cellLabel = (m: FrameModel, i: number): string => m.labels[i] ?? '';

export interface CellsLabels {
  /** Pill over a hot cell. Default: `Drop in ${label}`. */
  dropIn?: (label: string) => string;
  /** Pill over the Done cell. Default "Drop to mark it done". */
  markDone?: string;
}

/** Pill text for a hot cell (Frame.jsx:97). */
export function dropLabel(m: FrameModel, i: number, labels: CellsLabels = {}): string {
  if (isDoneCell(m, i)) return labels.markDone ?? 'Drop to mark it done';
  return (labels.dropIn ?? ((l: string) => `Drop in ${l}`))(cellLabel(m, i));
}

/** Cards per cell, by stored slot. */
export function cellCounts(m: FrameModel, children: Item[]): number[] {
  const n = Array<number>(m.cols * m.rows).fill(0);
  for (const c of children)
    if (typeof c.parent?.slot === 'number' && c.parent.slot < n.length) n[c.parent.slot] = (n[c.parent.slot] ?? 0) + 1;
  return n;
}

// ------------------------------------------------------------------------------- layout

const cardW = (o: { w?: number }) => o.w || DEFAULT_CARD.w;
const cardH = (o: { h?: number }) => o.h || DEFAULT_CARD.h;
const hits = (a: Box, b: Box) =>
  a.x < b.x + b.w + FRAME.cardGap / 2 &&
  b.x < a.x + a.w + FRAME.cardGap / 2 &&
  a.y < b.y + b.h + FRAME.cardGap / 2 &&
  b.y < a.y + a.h + FRAME.cardGap / 2;

/** Keeps a card's corner inside a cell, under its label (frameOps.js:76-79). */
export function clampInCell(p: { x: number; y: number; w?: number; h?: number }, r: Box): Point {
  return {
    x: Math.round(
      Math.min(Math.max(p.x, r.x + FRAME.pad), Math.max(r.x + FRAME.pad, r.x + r.w - FRAME.pad - cardW(p))),
    ),
    y: Math.round(
      Math.min(Math.max(p.y, r.y + FRAME.label), Math.max(r.y + FRAME.label, r.y + r.h - FRAME.pad - cardH(p))),
    ),
  };
}

/**
 * Where each card of a cell goes (frameOps.js:86-129). `members` in order; members with `parent.free` are clamped
 * inside and become obstacles, the rest flow from the top left, wrapping rows, stepping past placed cards.
 */
export function layoutCell(r: Box, members: Item[]): Record<string, Point> {
  const out: Record<string, Point> = {};
  const taken: Box[] = [];
  for (const o of members) {
    if (!o.parent?.free) continue;
    const at = clampInCell(o, r);
    out[o.id] = at;
    taken.push({ ...at, w: cardW(o), h: cardH(o) });
  }
  let x = r.x + FRAME.pad;
  let y = r.y + FRAME.label;
  let rowH = 0;
  for (const o of members) {
    if (o.parent?.free) continue;
    const w = cardW(o);
    const h = cardH(o);
    for (let guard = 0; guard < 400; guard++) {
      if (x + w > r.x + r.w - FRAME.pad + 0.5 && x > r.x + FRAME.pad) {
        x = r.x + FRAME.pad;
        y += Math.max(rowH, 24) + FRAME.cardGap;
        rowH = 0;
      }
      const block = taken.find((t) => hits({ x, y, w, h }, t));
      if (!block) break;
      x = block.x + block.w + FRAME.cardGap;
    }
    out[o.id] = { x: Math.round(x), y: Math.round(y) };
    taken.push({ x, y, w, h });
    x += w + FRAME.cardGap;
    rowH = Math.max(rowH, h);
  }
  return out;
}

/** Flowed (non-free) slots of a cell's members, in order: what the insertion index is read against. */
export function cellSlots(r: Box, members: Item[]): Box[] {
  const pos = layoutCell(r, members);
  return members.filter((o) => !o.parent?.free).map((o) => ({ ...pos[o.id]!, w: cardW(o), h: cardH(o) }));
}

/**
 * Writes positions for `members` of cell `r` into `list`. `orig` gives each member's stored box (to skip no-op
 * writes); ids in `force` are always written (dragged cards: the store still has their pre-drag box).
 */
function writeCell(list: OpList, r: Box, members: Item[], orig: Map<string, Item>, force: Set<string>): void {
  const pos = layoutCell(r, members);
  for (const o of members) {
    const p = pos[o.id]!;
    const was = orig.get(o.id) || o;
    const flowed = !o.parent?.free;
    if (force.has(o.id) || p.x !== was.x || p.y !== was.y || (flowed && was.rot))
      list.patch(o.id, flowed ? { x: p.x, y: p.y, rot: 0 } : { x: p.x, y: p.y });
  }
}

/** Done look on entering or leaving a Done cell (frameOps.js:156-160, 166-170). */
function doneData(o: Item, inDone: boolean): Record<string, unknown> | null {
  const d = o.data as { faded?: boolean; doneBy?: string | null };
  if (inDone && !d.faded) return { faded: true, doneBy: 'frame' };
  if (!inDone && d.faded && d.doneBy === 'frame') return { faded: false, doneBy: null };
  return null;
}

/** Cell members (children with that slot) in order. */
const membersOf = (children: Item[], i: number) => children.filter((c) => c.parent?.slot === i).sort(byOrder);

/** Builds the new member list of a cell: `keep` (in order) with `ins` inserted before the `index`-th flowed card. */
function insertFlowed(keep: Item[], ins: Item[], index: number): Item[] {
  const flowed = keep.filter((o) => !o.parent?.free);
  const before = flowed[index];
  const at = before ? keep.indexOf(before) : keep.length;
  return [...keep.slice(0, at), ...ins, ...keep.slice(at)];
}

export interface CellsDropOpts {
  /** Every card is placed by hand where it was let go (Option-drag copies, D-48). */
  free?: boolean;
  /** What a drop inside the card's own cell does: keep it where it is let go (jody-app) or reorder. */
  sameCell?: 'free' | 'reorder';
}

/**
 * Ops for cards let go over a frame (frameOps.js `settle`, generalised to stored membership):
 * - a card moved inside its own cell stays where it is let go (`free`), or is reordered with `sameCell: 'reorder'`;
 * - cards let go in another cell join it at the insertion index under `at`, and both cells line up again;
 * - a Done cell fades what enters it; a card leaving Done that the frame faded opens again.
 * `dragged` carry their released boxes.
 */
export function cellsDropOps(
  frame: Item,
  m: FrameModel,
  dragged: Item[],
  at: Point,
  ctx: Pick<DropCtx, 'childrenOf'>,
  opts: CellsDropOpts = {},
): Op[] {
  const box = boxOf(frame);
  const rects = cellRects(box, m);
  const kids = ctx.childrenOf(frame.id);
  const dragIds = new Set(dragged.map((d) => d.id));
  const orig = new Map(kids.map((k) => [k.id, k]));
  const list = new OpList();
  const landing = new Map<number, Item[]>(); // cell -> flowed arrivals, in drag order
  const placed = new Map<number, Item[]>(); // cell -> hand-placed arrivals
  const touched = new Set<number>();
  for (const d of dragged) {
    let i = rects.findIndex((r) => insideIncl(midOf(d), r));
    if (i < 0) i = rects.findIndex((r) => insideIncl(at, r));
    if (i < 0) continue;
    const was = d.parent?.id === frame.id && typeof d.parent.slot === 'number' ? d.parent.slot : -1;
    if (was >= 0) touched.add(was);
    touched.add(i);
    const same = was === i;
    const dd = doneData(d, isDoneCell(m, i));
    if (dd) list.patch(d.id, undefined, dd);
    if (opts.free || (same && (opts.sameCell ?? 'free') === 'free')) {
      const p = clampInCell(d, rects[i]!);
      placed.set(i, [
        ...(placed.get(i) || []),
        { ...d, ...p, parent: { id: frame.id, slot: i, free: true, ...(same ? { order: d.parent?.order } : {}) } },
      ]);
    } else landing.set(i, [...(landing.get(i) || []), { ...d, parent: { id: frame.id, slot: i } }]);
  }
  for (const i of [...touched].sort((a, b) => a - b)) {
    const r = rects[i]!;
    const keep = membersOf(kids, i).filter((k) => !dragIds.has(k.id));
    const handIn = placed.get(i) || [];
    // hand-placed cards keep their order when they stay; new ones go last
    let next = keep.slice();
    for (const h of handIn) {
      const o = h.parent?.order;
      const k = o === undefined ? next.length : next.findIndex((x) => (x.parent?.order ?? Infinity) > o);
      next.splice(k < 0 ? next.length : k, 0, h);
    }
    const flowIn = landing.get(i) || [];
    if (flowIn.length) {
      const slots = cellSlots(r, next);
      next = insertFlowed(next, flowIn, indexAt(slots, at));
    }
    next = next.map((o, k) => ({
      ...o,
      parent: cleanRef({ ...(o.parent as ParentRef), id: frame.id, slot: i, order: k }),
    }));
    for (const o of next) writeRef(list, orig.get(o.id) || dragged.find((d) => d.id === o.id)!, o.parent!);
    writeCell(list, r, next, orig, dragIds);
  }
  return list.ops();
}

/** Cleanup when a card leaves a frame (frameOps.js:163-170): its ref goes, Done look goes, the cell closes up. */
export function cellsOutOps(frame: Item, m: FrameModel, item: Item, ctx: Pick<DropCtx, 'childrenOf'>): Op[] {
  const list = new OpList();
  writeRef(list, item, null);
  const i = typeof item.parent?.slot === 'number' ? item.parent.slot : -1;
  if (i < 0) return list.ops();
  const dd = doneData(item, false);
  if (dd) list.patch(item.id, undefined, dd);
  const kids = ctx.childrenOf(frame.id).filter((k) => k.id !== item.id);
  const r = cellRect(boxOf(frame), m, i);
  if (r) {
    const next = membersOf(kids, i).map((o, k) => ({ ...o, parent: cleanRef({ ...o.parent!, order: k }) }));
    const orig = new Map(kids.map((k) => [k.id, k]));
    for (const o of next) writeRef(list, orig.get(o.id)!, o.parent!);
    writeCell(list, r, next, orig, new Set());
  }
  return list.ops();
}

/**
 * Lines every cell up at frame box `next` (ResizeCap.reflow; frameOps.js `resizeFlow`). Hand-placed cards keep their
 * offset in their cell and stay inside it. `children` may carry pending ref changes; `orig` the stored items.
 */
export function cellsLayoutOps(
  next: Box,
  m: FrameModel,
  children: Item[],
  prev?: Box,
  orig?: Map<string, Item>,
  force: Set<string> = new Set(),
): Op[] {
  const list = new OpList();
  const rects = cellRects(next, m);
  const old = prev ? cellRects(prev, m) : rects;
  const o0 = orig || new Map(children.map((c) => [c.id, c]));
  rects.forEach((r, i) => {
    const o = old[i] || r;
    const members = membersOf(children, i).map((c) =>
      c.parent?.free ? { ...c, x: c.x + r.x - o.x, y: c.y + r.y - o.y } : c,
    );
    writeCell(list, r, members, o0, force);
  });
  return list.ops();
}

/** `ResizeCap.reflow` for frames. */
export function cellsReflow(
  item: Item,
  next: Box,
  ctx: Pick<DropCtx, 'childrenOf'>,
  modelOf: (it: Item) => FrameModel = frameModelOf,
): Op[] {
  return cellsLayoutOps(next, modelOf(item), ctx.childrenOf(item.id), boxOf(item));
}

/** Reorders `child` to `index` among the cards of its cell (index counts every card of the cell). */
export function reorderInCell(
  frame: Item,
  m: FrameModel,
  child: Item,
  index: number,
  ctx: Pick<DropCtx, 'childrenOf'>,
): Op[] {
  const i = child.parent?.id === frame.id && typeof child.parent.slot === 'number' ? child.parent.slot : -1;
  if (i < 0) return [];
  const kids = ctx.childrenOf(frame.id);
  const cur = membersOf(kids, i);
  const rest = cur.filter((c) => c.id !== child.id);
  const self = cur.find((c) => c.id === child.id) || child;
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, { ...self, parent: { ...self.parent!, free: false } });
  const list = new OpList();
  const orig = new Map(kids.map((k) => [k.id, k]));
  const next = rest.map((o, k) => ({ ...o, parent: cleanRef({ ...o.parent!, order: k }) }));
  for (const o of next) writeRef(list, orig.get(o.id) || o, o.parent!);
  writeCell(list, cellRect(boxOf(frame), m, i)!, next, orig, new Set());
  return list.ops();
}

// ------------------------------------------------------------------------------- columns

export interface ColumnDef {
  label: string;
  hint?: string;
  tone?: Tone;
  done?: boolean;
}

const cellW = (box: Box, m: FrameModel, c: number) => colFr(m)[c]! * (box.w - FRAME.pad * 2 - FRAME.gap * (m.cols - 1));

function remapChildren(children: Item[], map: (slot: number) => number): Item[] {
  return children.map((c) =>
    typeof c.parent?.slot === 'number' ? { ...c, parent: { ...c.parent, slot: map(c.parent.slot) } } : c,
  );
}

/** Writes the new model, size, refs and positions after a column change. */
function columnOps(
  frame: Item,
  next: FrameModel,
  w: number,
  children: Item[],
  orig: Item[],
  extra?: (list: OpList) => void,
): Op[] {
  const list = new OpList();
  list.patch(frame.id, w !== frame.w ? { w } : undefined, frameModelData(next));
  extra?.(list);
  const byId = new Map(orig.map((o) => [o.id, o]));
  // dense order per cell
  const cells = new Map<number, Item[]>();
  for (const c of children)
    if (typeof c.parent?.slot === 'number') cells.set(c.parent.slot, [...(cells.get(c.parent.slot) || []), c]);
  const view: Item[] = [];
  for (const [, l] of cells)
    l.sort(byOrder).forEach((c, k) => view.push({ ...c, parent: cleanRef({ ...c.parent!, order: k }) }));
  for (const c of view) writeRef(list, byId.get(c.id)!, c.parent!);
  list.push(...cellsLayoutOps({ ...boxOf(frame), w }, next, view, undefined, byId));
  return list.ops();
}

/** Adds a column at `at` (default: last). One-row frames add one cell; grids add one per row. The frame grows by a column. */
export function addColumnOps(
  frame: Item,
  m: FrameModel,
  children: Item[],
  col: ColumnDef,
  at = m.cols,
  opts: { grow?: boolean } = {},
): Op[] {
  const c0 = Math.max(0, Math.min(at, m.cols));
  const cols = m.cols + 1;
  const ins = <T>(a: T[] | undefined, v: T, fill: T): T[] => {
    const out: T[] = [];
    for (let r = 0; r < m.rows; r++) {
      const row = Array.from({ length: m.cols }, (_, c) => (a ? (a[r * m.cols + c] ?? fill) : fill));
      row.splice(c0, 0, v);
      out.push(...row);
    }
    return out;
  };
  const next: FrameModel = {
    ...m,
    cols,
    labels: ins(m.labels, col.label, ''),
    ...(m.hints || col.hint ? { hints: ins(m.hints, col.hint || '', '') } : {}),
    ...(m.tones || col.tone ? { tones: ins<Tone>(m.tones, col.tone || 'grey', 'grey') } : {}),
    ...(m.done || col.done ? { done: ins(m.done, !!col.done, false) } : {}),
  };
  if (m.colW && m.colW.length === m.cols) {
    const cw = m.colW.slice();
    cw.splice(c0, 0, cw.reduce((x, y) => x + y, 0) / cw.length);
    next.colW = cw;
  }
  const box = boxOf(frame);
  const avg = (box.w - FRAME.pad * 2 - FRAME.gap * (m.cols - 1)) / m.cols;
  const w = opts.grow === false ? box.w : Math.round(box.w + avg + FRAME.gap);
  const moved = remapChildren(children, (s) => {
    const r = Math.floor(s / m.cols);
    const c = s % m.cols;
    return r * cols + (c >= c0 ? c + 1 : c);
  });
  return columnOps(frame, next, w, moved, children);
}

/**
 * Removes column `c`. Its cards move to the previous column (the next one when it is the first), after the cards
 * already there. Does nothing on a one-column frame. The frame shrinks by the column (not under the minimum width).
 */
export function removeColumnOps(
  frame: Item,
  m: FrameModel,
  children: Item[],
  c: number,
  opts: { shrink?: boolean } = {},
): Op[] {
  if (m.cols <= 1 || c < 0 || c >= m.cols) return [];
  const cols = m.cols - 1;
  const into = c > 0 ? c - 1 : 0; // in the new numbering
  const drop = <T>(a: T[] | undefined): T[] | undefined => a && a.filter((_, k) => k % m.cols !== c);
  const next: FrameModel = { ...m, cols, labels: drop(m.labels)! };
  for (const k of ['hints', 'tones', 'done'] as const) {
    const v = drop(m[k] as unknown[] | undefined);
    if (v) (next as unknown as Record<string, unknown>)[k] = v;
  }
  if (m.colW && m.colW.length === m.cols) next.colW = m.colW.filter((_, k) => k !== c);
  const box = boxOf(frame);
  const w = opts.shrink === false ? box.w : Math.max(FRAME_MIN.w, Math.round(box.w - cellW(box, m, c) - FRAME.gap));
  const base = 1e6; // orders for arrivals, after everything already in the target cell
  const moved = children.map((ch, k) => {
    const s = ch.parent?.slot;
    if (typeof s !== 'number') return ch;
    const r = Math.floor(s / m.cols);
    const col = s % m.cols;
    if (col === c)
      return {
        ...ch,
        parent: { ...ch.parent!, slot: r * cols + into, free: false, order: base + (ch.parent!.order ?? k) },
      };
    return { ...ch, parent: { ...ch.parent!, slot: r * cols + (col > c ? col - 1 : col) } };
  });
  return columnOps(frame, next, w, moved, children, (list) => {
    for (const ch of moved) {
      const s = ch.parent?.slot;
      const was = children.find((o) => o.id === ch.id)!;
      if (typeof s !== 'number' || typeof was.parent?.slot !== 'number' || was.parent.slot % m.cols !== c) continue;
      const dd = doneData(was, !!next.done?.[s]);
      if (dd) list.patch(ch.id, undefined, dd);
    }
  });
}

/** Renames cell `i` (a column in one-row frames). */
export function renameColumnOps(frame: Item, m: FrameModel, i: number, label: string): Op[] {
  const v = label.trim();
  if (!v || i < 0 || i >= m.cols * m.rows || m.labels[i] === v) return [];
  const labels = Array.from({ length: m.cols * m.rows }, (_, k) => m.labels[k] ?? '');
  labels[i] = v;
  return [{ op: 'patch', id: frame.id, set: {}, data: { labels } }];
}

/** Marks cell `i` as the Done cell (or not). Its cards take or lose the Done look. */
export function setDoneColumnOps(frame: Item, m: FrameModel, i: number, done: boolean, children: Item[]): Op[] {
  const n = m.cols * m.rows;
  if (i < 0 || i >= n) return [];
  const list = new OpList();
  const flags = Array.from({ length: n }, (_, k) => !!m.done?.[k]);
  flags[i] = done;
  list.patch(frame.id, undefined, { done: flags });
  for (const c of children) {
    if (c.parent?.slot !== i) continue;
    const dd = doneData(c, done);
    if (dd) list.patch(c.id, undefined, dd);
  }
  return list.ops();
}

// ------------------------------------------------------------------------------- protocol

export interface CellsSpec {
  /** Kinds the frame takes (default ['card']). */
  accepts?: string[];
  modelOf?: (frame: Item) => FrameModel;
  /** Drop inside a card's own cell. Default: 'free' under the parity profile, 'reorder' otherwise. */
  sameCell?: 'free' | 'reorder';
  labels?: CellsLabels;
}

const sameCellMode = (spec: CellsSpec, ctx: DropCtx) =>
  spec.sameCell ?? (ctx.settings?.profile === 'parity' ? 'free' : 'reorder');

/** The frame's drop target: cell hit test under the dragged card's middle, tint and "Drop in X" pill, insertion line. */
export function cellsDropTarget(spec: CellsSpec = {}): DropTarget {
  const modelOf = spec.modelOf || frameModelOf;
  const kinds = spec.accepts || ['card'];
  return {
    accepts: (dragged, ctx) =>
      dragged.length > 0 &&
      dragged.every((d) => d.id !== ctx.target.id && ctx.kindsOf(d).some((k) => kinds.includes(k))),
    over(dragged, at, ctx): DropPreview | null {
      const m = modelOf(ctx.target);
      const box = boxOf(ctx.target);
      const i = cellAt(box, m, at);
      if (i < 0) return null;
      const r = cellRect(box, m, i)!;
      const pv: DropPreview = {
        rect: r,
        slot: i,
        label: dropLabel(m, i, spec.labels),
        tone: isDoneCell(m, i) ? 'done' : 'accept',
      };
      const lead = dragged[0];
      const same = !!lead && lead.parent?.id === ctx.target.id && lead.parent.slot === i;
      if (same && sameCellMode(spec, ctx) === 'free') return pv;
      const ids = new Set(dragged.map((d) => d.id));
      const keep = membersOf(ctx.childrenOf(ctx.target.id), i).filter((k) => !ids.has(k.id));
      const slots = cellSlots(r, keep);
      pv.index = indexAt(slots, at);
      pv.line = insertionLine(
        slots,
        pv.index,
        FRAME.cardGap,
        { x: r.x + FRAME.pad, y: r.y + FRAME.label },
        cardH(lead || {}),
      );
      return pv;
    },
    drop: (dragged, at, ctx) =>
      cellsDropOps(ctx.target, modelOf(ctx.target), dragged, at, ctx, { sameCell: sameCellMode(spec, ctx) }),
    out: (item, ctx) => cellsOutOps(ctx.target, modelOf(ctx.target), item, ctx),
  };
}

/** Nest spec for frames: cards belong to a cell and move with the frame. */
export const cellsNest: NestSpec = {
  accepts: [...CELL_CARD_TYPES],
  layout: 'cells',
  maxDepth: 1,
  carry: true,
  rollup: (children) => ({
    done: children.filter(
      (c) => (c.data as { faded?: boolean; done?: boolean }).faded || (c.data as { done?: boolean }).done,
    ).length,
    total: children.length,
  }),
};
