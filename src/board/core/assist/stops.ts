// Resizing stops at the next card. Port of jody-app lab/dragAssist.js `stopBoxes` and `stopResize`.
//
// The original read the store (`getState`), the board and page of the card (`boardOf`, `pageOf`), lab switches
// (`resizeStop`, `safeArea`, `safe`) and type lists (ZONES, SKIP). Here: an `items` list, an `isObstacle` predicate
// (same board and page, not a sticker or a line), an `isZone` predicate (caps.zone) and the `room` to keep.
import type { Box, Item, Zone } from '../types';
import { boxOf, gapBetween, hits, type FoldOpts } from '../glue/box';

/** A box a resize edge stops at, with the room `g` kept from it. */
export interface StopBox extends Box {
  g: number;
}

/** Options for `stopBoxes`. */
export interface StopOpts extends FoldOpts {
  /** Ids that never stop the resize (the card's own group). */
  skipIds?: readonly string[];
  /** Room kept from each card: settings.safeGap (24) with the safe area on, 8 with it off. */
  room?: number;
  /** Containers (caps.zone): never obstacles, and a zone being resized gets no stops. */
  isZone?: (it: Item) => boolean;
  /** Extra rule: same board and page, not a sticker or line. Default: every item. */
  isObstacle?: (it: Item) => boolean;
}

/** Whether an item takes part in the safe area at all (dragAssist.js filters, on kit fields). */
export function isSolid(o: Item): boolean {
  if (o.dock || o.hidden) return false;
  if (o.tab && !o.tab.active) return false;
  return !!o.w && !!o.h && Number.isFinite(o.x);
}

/**
 * The cards a resize of `me` could run into, with the room to keep from each (the safe distance, or less if it starts
 * closer). Cards it already overlaps, its own group (`skipIds`), and children of skipped cards are left out. Null for
 * a zone (it holds cards).
 */
export function stopBoxes(me: Item, items: readonly Item[], o: StopOpts = {}): StopBox[] | null {
  const isZone = o.isZone ?? (() => false);
  if (isZone(me)) return null;
  const skip = new Set([me.id, ...(o.skipIds ?? [])]);
  const room = o.room ?? 24;
  const k = boxOf(me, o);
  return items
    .filter((it) => !skip.has(it.id) && isSolid(it) && !isZone(it) && (o.isObstacle ? o.isObstacle(it) : true))
    .filter((it) => !(it.parent && skip.has(it.parent.id)))
    .map((it) => boxOf(it, o))
    .filter((b) => !hits(k, b, 0))
    .map((b) => ({ ...b, g: Math.max(0, Math.min(room, gapBetween(k, b))) }));
}

/**
 * Clamp a resize of box `k` from `zone` to the size `w` x `h` so its moving edges stop at `boxes` (never below the
 * starting size). With `keep`, the proportions are kept by scaling both down.
 */
export function stopResize(
  boxes: readonly StopBox[] | null | undefined,
  k: Box,
  zone: Zone,
  w: number,
  h: number,
  keep = false,
) {
  if (!boxes?.length) return { w, h };
  const z = zone as string;
  const w0 = w;
  const h0 = h;
  const yr = (hh: number): [number, number] =>
    z.includes('n') ? [k.y + k.h - hh, k.y + k.h] : z.includes('s') ? [k.y, k.y + hh] : [k.y, k.y + k.h];
  const xr = (ww: number): [number, number] =>
    z.includes('w') ? [k.x + k.w - ww, k.x + k.w] : z.includes('e') ? [k.x, k.x + ww] : [k.x, k.x + k.w];
  const across = (b: Box, [a0, a1]: [number, number], ax: 'x' | 'y') =>
    ax === 'y' ? b.y < a1 && b.y + b.h > a0 : b.x < a1 && b.x + b.w > a0;
  if (z.includes('e') || z.includes('w')) {
    const r = yr(h);
    let lim = Infinity;
    for (const b of boxes) {
      if (!across(b, r, 'y')) continue;
      if (z.includes('e') && b.x >= k.x + k.w - 0.5) lim = Math.min(lim, b.x - b.g - k.x);
      if (z.includes('w') && b.x + b.w <= k.x + 0.5) lim = Math.min(lim, k.x + k.w - (b.x + b.w + b.g));
    }
    w = Math.min(w, Math.max(lim, k.w));
  }
  if (z.includes('n') || z.includes('s')) {
    const r = xr(w);
    let lim = Infinity;
    for (const b of boxes) {
      if (!across(b, r, 'x')) continue;
      if (z.includes('s') && b.y >= k.y + k.h - 0.5) lim = Math.min(lim, b.y - b.g - k.y);
      if (z.includes('n') && b.y + b.h <= k.y + 0.5) lim = Math.min(lim, k.y + k.h - (b.y + b.h + b.g));
    }
    h = Math.min(h, Math.max(lim, k.h));
  }
  if (keep && (w !== w0 || h !== h0)) {
    const f = Math.min(w / w0, h / h0);
    return { w: w0 * f, h: h0 * f };
  }
  return { w, h };
}
