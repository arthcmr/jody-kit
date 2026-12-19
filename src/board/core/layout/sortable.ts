/**
 * The shared sortable primitive (04 section 6): insertion index from a point over slots laid out in reading order, and
 * the insertion line drawn at that index. Used by cells, flow and stack.
 */
import type { Box, Point } from '../types';

export interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Index at which a card released at `p` goes among `slots` (in reading order, rows wrap left to right).
 * A point above a slot's row, or left of its middle within that row, goes before it.
 */
export function indexAt(slots: Box[], p: Point): number {
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i]!;
    if (p.y < s.y) return i;
    if (p.y <= s.y + s.h && p.x < s.x + s.w / 2) return i;
  }
  return slots.length;
}

/** Index in a vertical list (one slot per row): before the first slot whose middle is below `p`. */
export function indexAtVertical(slots: Box[], p: Point): number {
  for (let i = 0; i < slots.length; i++) if (p.y < slots[i]!.y + slots[i]!.h / 2) return i;
  return slots.length;
}

/**
 * The insertion line for `index` among `slots` laid out in rows: a vertical line in the gap before slot `index`, or
 * after the last one. `start` is where the first slot goes when there are none (line spans `startH`).
 */
export function insertionLine(slots: Box[], index: number, gap: number, start: Point, startH: number): Line {
  if (!slots.length) return { x1: start.x - gap / 2, y1: start.y, x2: start.x - gap / 2, y2: start.y + startH };
  if (index < slots.length) {
    const s = slots[index]!;
    return { x1: s.x - gap / 2, y1: s.y, x2: s.x - gap / 2, y2: s.y + s.h };
  }
  const s = slots[slots.length - 1]!;
  return { x1: s.x + s.w + gap / 2, y1: s.y, x2: s.x + s.w + gap / 2, y2: s.y + s.h };
}

/** A horizontal insertion line for vertical lists (stack): above slot `index`, or under the last. */
export function insertionLineVertical(slots: Box[], index: number, gap: number, start: Box): Line {
  if (!slots.length) return { x1: start.x, y1: start.y - gap / 2, x2: start.x + start.w, y2: start.y - gap / 2 };
  if (index < slots.length) {
    const s = slots[index]!;
    return { x1: s.x, y1: s.y - gap / 2, x2: s.x + s.w, y2: s.y - gap / 2 };
  }
  const s = slots[slots.length - 1]!;
  return { x1: s.x, y1: s.y + s.h + gap / 2, x2: s.x + s.w, y2: s.y + s.h + gap / 2 };
}
