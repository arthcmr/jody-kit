// Handles that sit between two things. Port of jody-app lab/splits.js.
// - the seam between two linked cards (`seamSplit`): one grows, the other gives; with `lock` the second card keeps its
//   size and is pushed along with the rest (D-123: on a seam the caller passes `lock = !meta`, so this is the default
//   and Cmd held unlocks it);
// - the seam between a row or column and the card across it (`crossSplit`);
// - the lines between a template's sections (`frameSplit`);
// - the line between two stacked docked windows (`dockSplit`, screen px);
// - the outer-edge rule for linked cards (`groupPatches`: a row shares its height, a column its width).
//
// What the original read implicitly, and what these take instead:
// - `getState()` / `rec()` / `members()` / `crossOf()`: a `BoardModel` (see model.ts), captured by each factory.
// - the engine's `MIN[KIND[type]] || {200,120}` passed to `begin(min)`: `model.minOf(item)`.
// - `getCam()` and `toScr` (locate returned screen px): `locate()` returns world units; `findSplit` and `seamAt` take
//   the pointer in world units plus the zoom, and convert the screen tolerances (8 px, max(7, gap*z/2+3) px, 4 px
//   inset) to world units.
// - `updateItems(upd, {record:false})` on every apply: `apply()` returns the patch map; the gesture previews it and
//   commits the last one as one transaction.
// - `templates/frameOps.js` colFractions / rowFractions / HEAD and `resizeFlow` / `layoutCell`: fractions read from the frame's
//   `data.cols`, `data.rows`, `data.colW`, `data.rowH`; re-flowing the cells is the frame widget's `reflow` cap.
// - docked window rects (`getBoundingClientRect` on `[data-docked]`): a `rectOf(id)` callback in screen px.
// - `hSet` on conn / slack: `sized.h` through `model.autoHeight`.
// - `lab('seam')` / `lab('splitHandles')` switches (both on in TUNED): always on; the caller decides whether to offer
//   splits at all.
import type { Box, Item, Size, Zone } from '../types';
import { clamp, visH, type PatchMap } from '../glue/box';
import { JOIN_GAP, MIN_H, MIN_W } from '../glue/constants';
import { crossPatches, crossSide, groupBox, neighbour } from '../glue/graph';
import { groupItems, markH, type BoardModel } from './model';

/** 'x': an upright line dragged along x; 'y': a level line dragged along y. */
export type SplitAx = 'x' | 'y';
/** Where a split's line is: `at` across, from `a` to `b` along. World units (dock splits: screen px). */
export interface SplitLoc {
  at: number;
  a: number;
  b: number;
}
/** A drag in progress on a split. `apply` is pure: same deltas, same patches. */
export interface SplitSession {
  /**
   * Deltas in world units (dock splits: world units, converted back with the zoom). `lock`: the second card keeps its
   * size and is pushed (the caller decides when; D-123: on a seam, `lock = !meta`).
   */
  apply(dx: number, dy: number, lock?: boolean): PatchMap;
}
/** A split handle. */
export interface Split {
  kind: 'seam' | 'frame';
  ax: SplitAx;
  /** The first card (left or top), the frame, or the cross card. */
  id: string;
  /** The card that keeps its size when `lock` is on. */
  other?: string;
  cross?: boolean;
  dock?: boolean;
  locate(): SplitLoc | null;
  begin(): SplitSession | null;
}

/** Template frame padding, gap between sections, header (templates/frameOps.js). */
export const FRAME_PAD = 12;
export const FRAME_GAP = 12;
export const FRAME_HEAD = 64;
/** Smallest docked window height, screen px (lib/docking.js DOCK.minH). */
export const DOCK_MIN_H = 120;

/** D-92: the smallest share of a template's width (ax 'x') or height a section can have: room for a card, 6%..45%. */
export const sectionMin = (ax: SplitAx, total: number): number =>
  Math.min(0.45, Math.max(0.06, (ax === 'x' ? MIN_W + FRAME_PAD : MIN_H + FRAME_PAD) / Math.max(1, total)));

/** Normalised fractions (frameOps.js `fr`): a stored array of the right length, each at least 0.05, else equal. */
export function fractions(arr: unknown, n: number): number[] {
  const a = Array.isArray(arr) && arr.length === n ? arr.map((x) => Math.max(0.05, +x || 1)) : Array<number>(n).fill(1);
  const s = a.reduce((x, y) => x + y, 0);
  return a.map((x) => x / s);
}
const num = (v: unknown, d: number) => (typeof v === 'number' && v > 0 ? v : d);
export const colFractions = (f: Item): number[] => fractions(f.data?.colW, Math.max(1, num(f.data?.cols, 1)));
export const rowFractions = (f: Item): number[] => fractions(f.data?.rowH, Math.max(1, num(f.data?.rows, 1)));

/** A line between two sections of a frame, relative to the frame. */
export interface FrameLine {
  ax: SplitAx;
  i: number;
  at: number;
  a: number;
  b: number;
  total: number;
}
/** The lines between a frame's sections, in world units relative to the frame. splits.js `frameLines`. */
export function frameLines(fr: Item): FrameLine[] {
  const cols = colFractions(fr);
  const rows = rowFractions(fr);
  const W = fr.w - FRAME_PAD * 2 - FRAME_GAP * (cols.length - 1);
  const H = fr.h - FRAME_HEAD - FRAME_PAD * 2 - FRAME_GAP * (rows.length - 1);
  const out: FrameLine[] = [];
  let x = FRAME_PAD;
  cols.slice(0, -1).forEach((c, i) => {
    x += c * W;
    out.push({ ax: 'x', i, at: x + FRAME_GAP / 2, a: FRAME_HEAD + FRAME_PAD, b: fr.h - FRAME_PAD, total: W });
    x += FRAME_GAP;
  });
  let y = FRAME_HEAD + FRAME_PAD;
  rows.slice(0, -1).forEach((r, i) => {
    y += r * H;
    out.push({ ax: 'y', i, at: y + FRAME_GAP / 2, a: FRAME_PAD, b: fr.w - FRAME_PAD, total: H });
    y += FRAME_GAP;
  });
  return out;
}
/** D-92: whether a template has lines between its sections. */
export const hasLines = (fr: Item | undefined | null): boolean => !!fr && frameLines(fr).length > 0;

/** The line between sections `i` and `i + 1` of frame `frId`. Writes `data.colW` or `data.rowH` (4 decimals). */
export function frameSplit(model: BoardModel, frId: string, ax: SplitAx, i: number): Split {
  const line = () => {
    const fr = model.getItem(frId);
    const l = fr && frameLines(fr).find((o) => o.ax === ax && o.i === i);
    return fr && l ? { fr, l } : null;
  };
  return {
    kind: 'frame',
    ax,
    id: frId,
    locate() {
      const f = line();
      if (!f) return null;
      const { fr, l } = f;
      return ax === 'x'
        ? { at: fr.x + l.at, a: fr.y + l.a, b: fr.y + l.b }
        : { at: fr.y + l.at, a: fr.x + l.a, b: fr.x + l.b };
    },
    begin() {
      const f = line();
      if (!f) return null;
      const arr = ax === 'x' ? colFractions(f.fr) : rowFractions(f.fr);
      const total = f.l.total || 1;
      return {
        apply(dx, dy) {
          const a = [...arr];
          const d = (ax === 'x' ? dx : dy) / total;
          const lo = sectionMin(ax, total);
          const nd = clamp(d, lo - a[i], a[i + 1] - lo);
          a[i] += nd;
          a[i + 1] -= nd;
          return { [frId]: { data: { [ax === 'x' ? 'colW' : 'rowH']: a.map((v) => +v.toFixed(4)) } } };
        },
      };
    },
  };
}

/**
 * D-92: the line between two docked windows stacked in a column: one grows, the one under it gives, neither under
 * 120 screen px. `rectOf(id)` gives a docked window's screen rect (relative to the board root). Writes `dock.h`.
 */
export function dockSplit(
  model: BoardModel,
  aId: string,
  bId: string,
  rectOf: (id: string) => Box | null,
  zoom: number,
): Split {
  return {
    kind: 'seam',
    dock: true,
    ax: 'y',
    id: aId,
    other: bId,
    locate() {
      const A = rectOf(aId);
      const B = rectOf(bId);
      if (!A || !B) return null;
      return { at: (A.y + A.h + B.y) / 2, a: Math.max(A.x, B.x), b: Math.min(A.x + A.w, B.x + B.w) };
    },
    begin() {
      const A = rectOf(aId);
      const B = rectOf(bId);
      const a = model.getItem(aId);
      const b = model.getItem(bId);
      if (!A || !B || !a?.dock || !b?.dock) return null;
      return {
        apply(_dx, dy) {
          if (a.fold || b.fold) return {};
          const d = clamp(dy * zoom, DOCK_MIN_H - A.h, B.h - DOCK_MIN_H); // world deltas back to screen px
          return {
            [aId]: { dock: { ...a.dock!, h: Math.round(A.h + d) } },
            [bId]: { dock: { ...b.dock!, h: Math.round(B.h - d) } },
          };
        },
      };
    },
  };
}

/** The seam between linked cards `aId` (left or top) and `bId`. */
export function seamSplit(model: BoardModel, aId: string, bId: string, ax: SplitAx): Split {
  return {
    kind: 'seam',
    ax,
    id: aId,
    other: bId,
    locate() {
      const A = model.getItem(aId);
      const B = model.getItem(bId);
      if (!A || !B) return null;
      if (ax === 'x')
        return {
          at: (A.x + A.w + B.x) / 2,
          a: Math.max(A.y, B.y),
          b: Math.min(A.y + visH(A, model), B.y + visH(B, model)),
        };
      return { at: (A.y + visH(A, model) + B.y) / 2, a: Math.max(A.x, B.x), b: Math.min(A.x + A.w, B.x + B.w) };
    },
    begin() {
      const A = model.getItem(aId);
      const B = model.getItem(bId);
      if (!A || !B) return null;
      const g = A.glue?.g;
      const group = g ? groupItems(model, g) : [];
      // the cards past B, which `lock` (B keeps its size) pushes along
      const past = g
        ? model
            .members(g)
            .filter(
              (o) =>
                o.id !== aId && o.id !== bId && (ax === 'x' ? o.x >= B.x + B.w - 1 : o.y >= B.y + visH(B, model) - 1),
            )
            .map((o) => ({ ...o }))
        : [];
      const minA = model.minOf(A);
      const minB = model.minOf(B);
      const withCross = (upd: PatchMap): PatchMap => (g ? Object.assign(upd, crossPatches(group, g, upd, model)) : upd);
      return {
        apply(dx, dy, lock = false) {
          const upd: PatchMap = {};
          for (const o of past) upd[o.id] = { x: o.x, y: o.y };
          if (lock) {
            if (ax === 'x') {
              const d = Math.max(dx, minA.w - A.w);
              upd[aId] = { w: Math.round(A.w + d) };
              upd[bId] = { x: Math.round(B.x + d), w: B.w };
              for (const o of past) upd[o.id] = { x: Math.round(o.x + d), y: o.y };
            } else {
              if (A.fold) return {};
              const d = Math.max(dy, minA.h - A.h);
              upd[aId] = { h: Math.round(A.h + d), ...markH(model, A) };
              upd[bId] = { y: Math.round(B.y + d), h: B.h, ...markH(model, B) };
              for (const o of past) upd[o.id] = { x: o.x, y: Math.round(o.y + d) };
            }
            return withCross(upd);
          }
          if (ax === 'x') {
            const d = clamp(dx, minA.w - A.w, B.w - minB.w);
            upd[aId] = { w: Math.round(A.w + d) };
            upd[bId] = { x: Math.round(B.x + d), w: Math.round(B.w - d) };
          } else {
            if (A.fold || B.fold) return {};
            const d = clamp(dy, minA.h - A.h, B.h - minB.h);
            upd[aId] = { h: Math.round(A.h + d), ...markH(model, A) };
            upd[bId] = { y: Math.round(B.y + d), h: Math.round(B.h - d), ...markH(model, B) };
          }
          return withCross(upd);
        },
      };
    },
  };
}

const level = (sd: string) => sd === 'n' || sd === 's';

/**
 * The seam between a row or column and the card across it. Dragging it sizes the whole row's height (column's width)
 * one way and the cross card the other; with `lock` the cross card keeps its size and is pushed along.
 */
export function crossSplit(model: BoardModel, g: string, crossId: string): Split {
  const sideNow = () => {
    const c = model.getItem(crossId);
    const main = model.members(g);
    return c && main.length ? crossSide(c, main, model) : null;
  };
  const sd0 = sideNow();
  return {
    kind: 'seam',
    cross: true,
    ax: sd0 && level(sd0) ? 'y' : 'x',
    id: crossId,
    other: crossId,
    locate() {
      const c = model.getItem(crossId);
      const sd = sideNow();
      const main = model.members(g);
      if (!c || !sd || !main.length) return null;
      const gb = groupBox(main, model);
      if (level(sd)) {
        const at = sd === 's' ? (gb.y + gb.h + c.y) / 2 : (c.y + visH(c, model) + gb.y) / 2;
        return { at, a: Math.max(gb.x, c.x), b: Math.min(gb.x + gb.w, c.x + c.w) };
      }
      const at = sd === 'e' ? (gb.x + gb.w + c.x) / 2 : (c.x + c.w + gb.x) / 2;
      return { at, a: Math.max(gb.y, c.y), b: Math.min(gb.y + gb.h, c.y + visH(c, model)) };
    },
    begin() {
      const c = model.getItem(crossId);
      const sd = sideNow();
      const main = model.members(g).map((o) => ({ ...o }));
      if (!c || !sd || !main.length) return null;
      const group = groupItems(model, g);
      const minC = model.minOf(c);
      const mins = main.map((o) => model.minOf(o));
      const minMain: Size = { w: Math.max(...mins.map((m) => m.w)), h: Math.max(...mins.map((m) => m.h)) };
      return {
        apply(dx, dy, lock = false) {
          const upd: PatchMap = {};
          if (sd === 's' || sd === 'n') {
            if (c.fold || main.some((o) => o.fold)) return {};
            const mh = Math.min(...main.map((o) => o.h));
            if (sd === 's') {
              // the row's bottom edge moves by d: every card in it grows, the card below gives (or, locked, moves)
              const d = lock ? Math.max(dy, minMain.h - mh) : clamp(dy, minMain.h - mh, c.h - minC.h);
              for (const o of main) upd[o.id] = { h: Math.round(o.h + d), ...markH(model, o) };
              upd[c.id] = lock
                ? { y: Math.round(c.y + d) }
                : { y: Math.round(c.y + d), h: Math.round(c.h - d), ...markH(model, c) };
            } else {
              // the row's top edge moves by d: the card above grows (or, locked, moves), every card in the row gives
              const d = lock ? Math.min(dy, mh - minMain.h) : clamp(dy, minC.h - c.h, mh - minMain.h);
              for (const o of main) upd[o.id] = { y: Math.round(o.y + d), h: Math.round(o.h - d), ...markH(model, o) };
              upd[c.id] = lock ? { y: Math.round(c.y + d) } : { h: Math.round(c.h + d), ...markH(model, c) };
            }
          } else {
            const mw = Math.min(...main.map((o) => o.w));
            if (sd === 'e') {
              const d = lock ? Math.max(dx, minMain.w - mw) : clamp(dx, minMain.w - mw, c.w - minC.w);
              for (const o of main) upd[o.id] = { w: Math.round(o.w + d) };
              upd[c.id] = lock ? { x: Math.round(c.x + d) } : { x: Math.round(c.x + d), w: Math.round(c.w - d) };
            } else {
              const d = lock ? Math.min(dx, mw - minMain.w) : clamp(dx, minC.w - c.w, mw - minMain.w);
              for (const o of main) upd[o.id] = { x: Math.round(o.x + d), w: Math.round(o.w - d) };
              upd[c.id] = lock ? { x: Math.round(c.x + d) } : { w: Math.round(c.w + d) };
            }
          }
          // any other card across the group (the opposite side) follows the row or column
          const rest = crossPatches(group, g, upd, model);
          for (const id in rest) if (id !== crossId) upd[id] = rest[id];
          return upd;
        },
      };
    },
  };
}

/** A split under the pointer, with the zone to show (e for an upright line, s for a level one). */
export interface SplitHit {
  split: Split;
  zone: 'e' | 's';
  ownerId: string;
}

function near(loc: SplitLoc, ax: SplitAx, p: { x: number; y: number }, tol: number, inset: number) {
  const along = ax === 'x' ? p.y : p.x;
  const across = ax === 'x' ? p.x : p.y;
  return Math.abs(across - loc.at) <= tol && along > loc.a + inset && along < loc.b - inset;
}

/** The template line under world point `p` (tolerance 8 screen px). `frames`: frame ids on screen. */
export function findSplit(
  model: BoardModel,
  p: { x: number; y: number },
  zoom: number,
  frames: readonly string[],
): SplitHit | null {
  const z = zoom || 1;
  for (const id of frames) {
    const fr = model.getItem(id);
    if (!fr || fr.locked) continue;
    for (const l of frameLines(fr)) {
      const sp = frameSplit(model, id, l.ax, l.i);
      const loc = sp.locate();
      if (loc && near(loc, l.ax, p, 8 / z, 4 / z)) return { split: sp, zone: l.ax === 'x' ? 'e' : 's', ownerId: id };
    }
  }
  return null;
}

/** Screen tolerance around a seam: half the seam and 3 px more, at least 7 px. */
export const seamTolerance = (zoom: number): number => Math.max(7, (JOIN_GAP * zoom) / 2 + 3);

/** The seam under world point `p` (the pointer is on neither card), or null. `groups`: group ids to test. */
export function seamAt(
  model: BoardModel,
  p: { x: number; y: number },
  zoom: number,
  groups: readonly string[],
): SplitHit | null {
  const z = zoom || 1;
  const tol = seamTolerance(z) / z;
  const inset = 4 / z;
  for (const g of groups) {
    for (const c of model.crossOf?.(g) ?? []) {
      const sp = crossSplit(model, g, c.id);
      const loc = sp.locate();
      if (loc && near(loc, sp.ax, p, tol, inset)) return { split: sp, zone: sp.ax === 'x' ? 'e' : 's', ownerId: c.id };
    }
    const list = model.members(g);
    const ax: SplitAx = list[0]?.glue?.ax === 'col' ? 'y' : 'x';
    for (let i = 0; i < list.length - 1; i++) {
      const sp = seamSplit(model, list[i].id, list[i + 1].id, ax);
      const loc = sp.locate();
      if (loc && near(loc, ax, p, tol, inset)) return { split: sp, zone: ax === 'x' ? 'e' : 's', ownerId: list[i].id };
    }
  }
  return null;
}

/**
 * A zone found on a linked card: where it has a neighbour on that side it becomes their seam; a corner keeps only the
 * part that is not the seam. Returns `{ zone, split? }`, or null when nothing is left.
 */
export function seamOf(model: BoardModel, id: string, zone: Zone): { zone: Zone; split?: Split } | null {
  const it = model.getItem(id);
  if (!it?.glue || zone === 'body') return { zone };
  const g = it.glue.g;
  const items = groupItems(model, g);
  const main = model.members(g);
  const parts = zone.split('') as ('n' | 's' | 'e' | 'w')[];
  const OPP = { n: 's', s: 'n', e: 'w', w: 'e' } as const;
  // the edge a cross card shares with its group (its inner edge, or the row's or column's edge it sits on)
  const crossEdge = (p: 'n' | 's' | 'e' | 'w'): string | null =>
    it.glue!.cross
      ? p === OPP[crossSide(it, main, model)]
        ? it.id
        : null
      : (model.crossOf?.(g) ?? []).find((c) => crossSide(c, main, model) === p)?.id || null;
  const cp = parts.find((p) => crossEdge(p));
  if (cp) {
    if (zone.length === 1)
      return { zone: cp === 'n' || cp === 's' ? 's' : 'e', split: crossSplit(model, g, crossEdge(cp)!) };
    const rest = parts.filter((p) => p !== cp).join('');
    return rest ? { zone: rest as Zone } : null;
  }
  const seamSide = parts.find((p) => neighbour(items, id, p));
  if (!seamSide) return { zone };
  if (zone.length === 1) {
    const n = neighbour(items, id, seamSide)!;
    const [a, b] = seamSide === 'e' || seamSide === 's' ? [id, n.id] : [n.id, id];
    const ax: SplitAx = it.glue.ax === 'row' ? 'x' : 'y';
    return { zone: ax === 'x' ? 'e' : 's', split: seamSplit(model, a, b, ax) };
  }
  const rest = parts.filter((p) => p !== seamSide).join('');
  return rest ? { zone: rest as Zone } : null;
}

/** Group members as they were when an outer-edge resize started (splits.js `groupSnapshot`). Null for a cross card. */
export function groupSnapshot(model: BoardModel, id: string): Record<string, Item> | null {
  const it = model.getItem(id);
  if (!it?.glue || it.glue.cross) return null;
  return Object.fromEntries(model.members(it.glue.g).map((o) => [o.id, { ...o }]));
}

/**
 * Resizing one linked card from an outer edge: patches for the rest of its group. In a row every card takes the new
 * height and top; in a column every card takes the new width and left. Null for a card across a group.
 */
export function groupPatches(
  model: BoardModel,
  id: string,
  upd: { x: number; y: number; w: number; h?: number; sized?: Item['sized'] },
  k0: { x: number; y: number },
  ks: Record<string, Item>,
): PatchMap | null {
  const it = model.getItem(id);
  if (!it?.glue || it.glue.cross) return null;
  const out: PatchMap = {};
  for (const [mid, km] of Object.entries(ks)) {
    if (mid === id) continue;
    if (it.glue.ax === 'row' && upd.h != null) {
      const mark = upd.sized?.h || model.autoHeight?.(km) ? { sized: { ...(km.sized || {}), h: true } } : {};
      out[mid] = { y: Math.round(km.y + (upd.y - k0.y)), h: upd.h, ...mark };
    }
    if (it.glue.ax === 'col') out[mid] = { x: Math.round(km.x + (upd.x - k0.x)), w: upd.w };
  }
  return out;
}
