// The seams of a group: the gaps between linked cards, as rects in world units. The engine located them one by one
// (lab/splits.js `seamSplit().locate()`, `crossSplit().locate()`) in screen px; this lists them all in world units so
// the overlay and the hit test can share one answer.
import type { Axis, Box, Item, Side } from '../types';
import { visH, type FoldOpts } from './box';
import { crossMembers, crossSide, groupBox, groupMembers } from './graph';

/** One seam: between `a` (left or top) and `b`, or between a group and the card across it (`cross`). */
export interface Seam {
  a: string;
  b: string;
  /** 'row': an upright seam (cards side by side); 'col': a level seam. */
  ax: Axis;
  /** The gap between the two, spanning the length they share. */
  rect: Box;
  /** Middle line of the seam: `at` across, from `from` to `to` along. */
  at: number;
  from: number;
  to: number;
  /** Set for the seam between a group and a card across it; the side of the group it is on. */
  cross?: Side;
}

/** Every seam of group `g`: between neighbours in order, then between the group and each card across it. */
export function seamsOf(g: string, items: readonly Item[], o: FoldOpts = {}): Seam[] {
  const out: Seam[] = [];
  const list = groupMembers(items, g);
  const ax = list[0]?.glue?.ax ?? 'row';
  for (let i = 0; i < list.length - 1; i++) {
    const A = list[i];
    const B = list[i + 1];
    if (ax === 'row') {
      const x0 = A.x + A.w;
      const y0 = Math.max(A.y, B.y);
      const y1 = Math.min(A.y + visH(A, o), B.y + visH(B, o));
      out.push({
        a: A.id,
        b: B.id,
        ax,
        rect: { x: x0, y: y0, w: B.x - x0, h: y1 - y0 },
        at: (x0 + B.x) / 2,
        from: y0,
        to: y1,
      });
    } else {
      const y0 = A.y + visH(A, o);
      const x0 = Math.max(A.x, B.x);
      const x1 = Math.min(A.x + A.w, B.x + B.w);
      out.push({
        a: A.id,
        b: B.id,
        ax,
        rect: { x: x0, y: y0, w: x1 - x0, h: B.y - y0 },
        at: (y0 + B.y) / 2,
        from: x0,
        to: x1,
      });
    }
  }
  if (!list.length) return out;
  const gb = groupBox(list, o);
  for (const c of crossMembers(items, g)) {
    const sd = crossSide(c, list, o);
    const ch = visH(c, o);
    if (sd === 'n' || sd === 's') {
      const y0 = sd === 's' ? gb.y + gb.h : c.y + ch;
      const y1 = sd === 's' ? c.y : gb.y;
      const x0 = Math.max(gb.x, c.x);
      const x1 = Math.min(gb.x + gb.w, c.x + c.w);
      const [a, b] = sd === 's' ? [list[0].id, c.id] : [c.id, list[0].id];
      out.push({
        a,
        b,
        ax: 'col',
        rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
        at: (y0 + y1) / 2,
        from: x0,
        to: x1,
        cross: sd,
      });
    } else {
      const x0 = sd === 'e' ? gb.x + gb.w : c.x + c.w;
      const x1 = sd === 'e' ? c.x : gb.x;
      const y0 = Math.max(gb.y, c.y);
      const y1 = Math.min(gb.y + gb.h, c.y + ch);
      const [a, b] = sd === 'e' ? [list[0].id, c.id] : [c.id, list[0].id];
      out.push({
        a,
        b,
        ax: 'row',
        rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
        at: (x0 + x1) / 2,
        from: y0,
        to: y1,
        cross: sd,
      });
    }
  }
  return out;
}
