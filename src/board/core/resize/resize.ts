// The resize solver from jody-app cursors/engine.js `dragMove` (lines ~1825-2040), as pure functions.
//
// Per move (engine.js order):
//   1. pointer delta rotated into the card's own frame, divided by the zoom;
//   2. aspect kept (caps.aspect 'keep', or Shift on a corner) through one scale factor, clamped to the minimum and to
//      the maximum (caps.max, else 20000 / longest side); otherwise each moving edge clamped to the minimum;
//   3. Option resizes from the centre (both sides move, x2), never on linked cards;
//   4. the alignment snapper (not on a turned card or from the centre; Cmd turns it off);
//   5. `contain`: a container stops at what is inside it;
//   6. stops: moving edges stop at the safe distance from other cards (not turned, not from the centre, not Cmd);
//   7. several selected cards: the first to reach a card stops them all (`multiResize`);
//   8. the opposite edge stays put in the card's turned frame: the centre is recomputed through the rotation;
//   9. rounding; a folded card keeps its height; `sized.h` marks a height set by hand.
//
// What the original read implicitly, and what these take instead:
// - `KIND[type].min` / sticky's `84 * w / h` / Credit and Flight test variants: `caps.min` (and `caps.max`).
// - `drag.aspect` (sticky, image / video / recording media): `caps.aspect === 'keep'`.
// - `itemOf(id).collapsed`: `item.fold`.
// - `drag.group` / `itemOf(id).glue` (no from-centre on linked cards): `item.glue`, or `linked`.
// - `P.shift / P.alt / P.meta` (window key state): `modifiers`.
// - `makeSnapper([id]).size`, `stopBoxes`, `contentsOf` for `contain`: injected `snapper`, `stops`, `contain`.
// - `KIND.hSet` / `wSet` / `also`: `sized.h` when `caps.autoHeight`; wSet and `also` have no kit equivalent.
// - `getCam().z` captured at drag start: `zoom`.
// - `updateItem(s)` writes: returned boxes and patch maps.
import type { Box, Item, Point, ResizeCap, Size, Zone } from '../types';
import { boxOf, type PatchMap } from '../glue/box';
import { MIN_H, MIN_W } from '../glue/constants';
import { crossPatches, crossSide } from '../glue/graph';
import { stopResize, type StopBox } from '../assist/stops';
import { groupItems, markH, type BoardModel } from '../splits/model';
import { groupPatches, groupSnapshot } from '../splits/splits';

const DEG = Math.PI / 180;
/** A resize handle zone: a side or a corner. */
export type ResizeZone = Exclude<Zone, 'body'>;
/** Largest scale for an aspect-kept resize without `caps.max`: the longest side up to 20000 (engine.js). */
export const MAX_SIDE = 20000;
/** Padding a container keeps around its contents when resized (engine.js `contain`, D-66). */
export const CONTAIN_PAD = 24;

/** Modifier keys during the gesture. */
export interface ResizeModifiers {
  shift?: boolean;
  alt?: boolean;
  /** Cmd or Ctrl. */
  meta?: boolean;
}
/** The alignment snapper's size step (board/dragExtras.js `makeSnapper().size`), injected. */
export interface ResizeSnapper {
  size(
    box: Box,
    sides: { x: 'left' | 'right' | null; y: 'top' | 'bottom' | null },
    free: boolean,
  ): { dw: number; dh: number };
}
/** Bounds a container keeps around what is inside it. */
export interface ContainBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** One resize move. */
export interface ResizeInput {
  /** The item as at gesture start. */
  item: Item;
  zone: ResizeZone;
  /** Box (and rotation) at gesture start. Default: the item's shown box and rot. */
  start?: Box & { rot?: number };
  /** Pointer delta since the press, screen px. */
  delta: Point;
  /** Camera scale at gesture start. Default 1. */
  zoom?: number;
  modifiers?: ResizeModifiers;
  caps: ResizeCap;
  snapper?: ResizeSnapper | null;
  stops?: readonly StopBox[] | null;
  contain?: ContainBox | null;
  /** Linked (no resize from the centre). Default `!!item.glue`. */
  linked?: boolean;
}

/** The new box, and the `sized` marks to write. */
export type ResizeResult = Box & { rot?: number; sized?: Item['sized'] };

interface Solved {
  k: Box & { rot: number };
  z: string;
  w: number;
  h: number;
  keep: boolean;
  fromC: boolean;
  folded: boolean;
  free: boolean;
  co: number;
  si: number;
}

/** Zone letters allowed by `caps.sides`. */
function allowedZone(zone: ResizeZone, caps: ResizeCap): string {
  if (!caps.sides || caps.sides === 'all') return zone;
  const sides = caps.sides;
  return zone
    .split('')
    .filter((p) => sides.includes(p as never))
    .join('');
}

/** Bounds from the items a container holds, with the padding. */
export function containBox(children: readonly Box[], pad = CONTAIN_PAD): ContainBox | null {
  if (!children.length) return null;
  return {
    x0: Math.min(...children.map((o) => o.x)) - pad,
    y0: Math.min(...children.map((o) => o.y)) - pad,
    x1: Math.max(...children.map((o) => o.x + o.w)) + pad,
    y1: Math.max(...children.map((o) => o.y + o.h)) + pad,
  };
}

function solveSize(input: ResizeInput): Solved {
  const { item, caps } = input;
  const mods = input.modifiers ?? {};
  const s0 = input.start ?? { ...boxOf(item), rot: item.rot ?? 0 };
  const k = { x: s0.x, y: s0.y, w: s0.w, h: s0.h, rot: s0.rot ?? 0 };
  const z = allowedZone(input.zone, caps);
  const th = k.rot * DEG;
  const co = Math.cos(th);
  const si = Math.sin(th);
  const zoom = input.zoom || 1;
  const ux = (input.delta.x * co + input.delta.y * si) / zoom;
  const uy = (-input.delta.x * si + input.delta.y * co) / zoom;
  const m: Size = caps.min;
  const folded = !!item.fold;
  const corner = z.length === 2;
  const keep = !folded && !!z && (caps.aspect === 'keep' || (!!mods.shift && corner));
  const fromC = !!mods.alt && !(input.linked ?? !!item.glue);
  const free = !!mods.meta;
  const am = fromC ? 2 : 1;
  let w = k.w;
  let h = k.h;
  if (keep) {
    const fx = z.includes('e') ? (k.w + am * ux) / k.w : z.includes('w') ? (k.w - am * ux) / k.w : 0;
    const fy = z.includes('s') ? (k.h + am * uy) / k.h : z.includes('n') ? (k.h - am * uy) / k.h : 0;
    let f = fx && fy ? Math.max(fx, fy) : fx || fy;
    const lo = Math.max(m.w / k.w, m.h / k.h);
    const hi = caps.max ? Math.min(caps.max.w / k.w, caps.max.h / k.h) : MAX_SIDE / Math.max(k.w, k.h);
    f = Math.min(hi, Math.max(lo, f));
    w = k.w * f;
    h = k.h * f;
  } else {
    const mw = caps.max?.w ?? Infinity;
    const mh = caps.max?.h ?? Infinity;
    if (z.includes('e')) w = Math.min(mw, Math.max(m.w, k.w + am * ux));
    if (z.includes('w')) w = Math.min(mw, Math.max(m.w, k.w - am * ux));
    if (z.includes('s')) h = Math.min(mh, Math.max(m.h, k.h + am * uy));
    if (z.includes('n')) h = Math.min(mh, Math.max(m.h, k.h - am * uy));
  }
  // guides: a moving edge locks onto nearby edges (not on a turned card or from the centre)
  if (input.snapper && !k.rot && !fromC) {
    const sides = {
      x: z.includes('e') ? ('right' as const) : z.includes('w') ? ('left' as const) : null,
      y: folded ? null : z.includes('s') ? ('bottom' as const) : z.includes('n') ? ('top' as const) : null,
    };
    const bx = z.includes('w') ? k.x + k.w - w : z.includes('e') ? k.x : k.x + (k.w - w) / 2;
    const by = z.includes('n') ? k.y + k.h - h : z.includes('s') ? k.y : k.y + (k.h - h) / 2;
    const out = input.snapper.size({ x: bx, y: by, w, h }, sides, free);
    if (keep) {
      const r = k.w / k.h;
      if (out.dw) {
        w += out.dw;
        h = w / r;
      } else if (out.dh) {
        h += out.dh;
        w = h * r;
      }
    } else {
      w += out.dw;
      h += out.dh;
    }
  }
  const cn = input.contain;
  if (cn && !k.rot) {
    if (z.includes('e')) w = Math.max(w, Math.min(k.w, cn.x1 - k.x));
    if (z.includes('w')) w = Math.max(w, Math.min(k.w, k.x + k.w - cn.x0));
    if (z.includes('s')) h = Math.max(h, Math.min(k.h, cn.y1 - k.y));
    if (z.includes('n')) h = Math.max(h, Math.min(k.h, k.y + k.h - cn.y0));
  }
  if (input.stops && !k.rot && !fromC && !free) ({ w, h } = stopResize(input.stops, k, z as Zone, w, h, keep));
  return { k, z, w, h, keep, fromC, folded, free, co, si };
}

function place(s: Solved, w: number, h: number, input: ResizeInput): ResizeResult {
  const { k, z, fromC, co, si } = s;
  // the opposite edge stays put, in the card's own turned frame
  const sx = fromC ? 0 : z.includes('e') ? (w - k.w) / 2 : z.includes('w') ? -(w - k.w) / 2 : 0;
  const sy = fromC ? 0 : z.includes('s') ? (h - k.h) / 2 : z.includes('n') ? -(h - k.h) / 2 : 0;
  const cx = k.x + k.w / 2 + sx * co - sy * si;
  const cy = k.y + k.h / 2 + sx * si + sy * co;
  // a folded card keeps its stored height (the engine wrote no `h` for it)
  const out: ResizeResult = {
    x: Math.round(cx - w / 2),
    y: Math.round(cy - h / 2),
    w: Math.round(w),
    h: s.folded ? input.item.h : Math.round(h),
  };
  if (k.rot) out.rot = k.rot;
  if (input.caps.autoHeight && !s.folded && out.h !== Math.round(k.h))
    out.sized = { ...(input.item.sized || {}), h: true };
  return out;
}

/** One resize move of one item: the new box (rounded) in world units. */
export function resizeStep(input: ResizeInput): ResizeResult {
  const s = solveSize(input);
  return place(s, s.w, s.h, input);
}

/** Another selected item that takes the same change in size. Leave out turned, linked and zone items. */
export interface MultiMember {
  item: Item;
  min: Size;
  stops?: readonly StopBox[] | null;
  autoHeight?: boolean;
}

/**
 * Resize several selected items: the lead is solved as `resizeStep`, the first item to reach another card stops them
 * all (unless turned, from the centre or Cmd), and every other item takes the same change in width and height from
 * the same side (Option: centre). Returns patches for the lead and the others.
 */
export function multiResize(input: ResizeInput, others: readonly MultiMember[]): PatchMap {
  const s = solveSize(input);
  let { w, h } = s;
  const { k, z, fromC, free } = s;
  if (others.length && !k.rot && !fromC && !free) {
    for (const o of others) {
      if (!o.stops) continue;
      const ob = boxOf(o.item);
      const dw = w - k.w;
      const dh = h - k.h;
      const r = stopResize(o.stops, ob, z as Zone, ob.w + dw, ob.h + dh, false);
      if (dw > 0) w = k.w + Math.min(dw, r.w - ob.w);
      if (dh > 0 && ob.h) h = k.h + Math.min(dh, r.h - ob.h);
    }
  }
  const lead = place(s, w, h, input);
  const out: PatchMap = { [input.item.id]: lead };
  const dw = lead.w - k.w;
  const dh = s.folded ? 0 : lead.h - k.h;
  for (const o of others) {
    const ob = boxOf(o.item);
    const ow = Math.max(o.min.w, ob.w + dw);
    const oh = Math.max(o.min.h, ob.h + dh);
    const q: PatchMap[string] = {};
    if (dw) {
      q.w = Math.round(ow);
      q.x = Math.round(fromC ? ob.x - (ow - ob.w) / 2 : z.includes('w') ? ob.x - (ow - ob.w) : ob.x);
    }
    if (dh && ob.h) {
      q.h = Math.round(oh);
      q.y = Math.round(fromC ? ob.y - (oh - ob.h) / 2 : z.includes('n') ? ob.y - (oh - ob.h) : ob.y);
      if (o.autoHeight) q.sized = { ...(o.item.sized || {}), h: true };
    }
    if (Object.keys(q).length) out[o.item.id] = q;
  }
  return out;
}

/**
 * Resizing a linked card from an outer edge: the rest of its group follows (a row shares its height and top, a
 * column its width and left, through `groupPatches`); a card across a group keeps the group's length, so sizing its
 * ends moves the row's (column's) end cards with it; the cards across follow the row or column live.
 * `model` is the board as at gesture start. Returns the (possibly adjusted) lead box and the other patches.
 */
export function groupResize(
  model: BoardModel,
  id: string,
  start: Box,
  upd: ResizeResult,
): { lead: ResizeResult; more: PatchMap | null } {
  const it = model.getItem(id);
  if (!it?.glue) return { lead: upd, more: null };
  const g = it.glue.g;
  const k = start;
  const lead: ResizeResult = { ...upd };
  const snap = groupSnapshot(model, id);
  let more: PatchMap | null = snap ? groupPatches(model, id, lead, k, snap) : null;
  const group = groupItems(model, g);
  const M = model.members(g);
  if (it.glue.cross && M.length) {
    const level = (() => {
      const sd = crossSide(it, M, model);
      return sd === 'n' || sd === 's';
    })();
    const first = M.reduce((a, o) => (level ? (o.x < a.x ? o : a) : o.y < a.y ? o : a));
    const lastC = M.reduce((a, o) => (level ? (o.x + o.w > a.x + a.w ? o : a) : o.y + o.h > a.y + a.h ? o : a));
    const m: PatchMap = {};
    if (level) {
      const d0 = Math.min(lead.x - k.x, first.w - MIN_W);
      const d1 = Math.max(lead.x + lead.w - (k.x + k.w), MIN_W - lastC.w);
      lead.x = k.x + d0;
      lead.w = k.w - d0 + d1;
      if (d0) m[first.id] = { x: Math.round(first.x + d0), w: Math.round(first.w - d0) };
      if (d1) m[lastC.id] = { ...(m[lastC.id] || {}), w: Math.round((m[lastC.id]?.w ?? lastC.w) + d1) };
    } else {
      const d0 = Math.min(lead.y - k.y, first.h - MIN_H);
      const d1 = Math.max(lead.y + lead.h - (k.y + k.h), MIN_H - lastC.h);
      lead.y = k.y + d0;
      lead.h = k.h - d0 + d1;
      if (d0) m[first.id] = { y: Math.round(first.y + d0), h: Math.round(first.h - d0), ...markH(model, first) };
      if (d1) {
        const h1 = Math.round((m[lastC.id]?.h ?? lastC.h) + d1);
        m[lastC.id] = { ...(m[lastC.id] || {}), h: h1, ...markH(model, lastC) };
      }
    }
    // a column re-stacks below a card that grew; the other cards across follow
    Object.assign(m, crossPatches(group, g, m, model));
    delete m[id];
    more = m;
  }
  if (!it.glue.cross) {
    const cp = crossPatches(group, g, { ...(more || {}), [id]: lead }, model);
    if (Object.keys(cp).length) more = { ...(more || {}), ...cp };
  }
  return { lead, more };
}

/** Everything one resize move writes: the lead, the group or the other selected items. */
export function resizePatches(
  input: ResizeInput,
  opts: { model?: BoardModel; others?: readonly MultiMember[] } = {},
): PatchMap {
  if (opts.others?.length) return multiResize(input, opts.others);
  const r = resizeStep(input);
  if (!opts.model || !input.item.glue) return { [input.item.id]: r };
  const start = input.start ?? boxOf(input.item);
  const { lead, more } = groupResize(opts.model, input.item.id, start, r);
  return { ...(more || {}), [input.item.id]: lead };
}
