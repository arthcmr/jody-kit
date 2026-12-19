// Column sizing and offsets. Pure.

import { TBL, clamp, type TableColumn } from './model';

/** A column's width in pixels (default 160). */
export const columnWidth = (c: Pick<TableColumn, 'w'>): number => c.w || TBL.colW;

/** Clamps a width to the grid's limits (64..900). */
export const clampWidth = (w: number, min: number = TBL.minColW, max: number = TBL.maxColW): number =>
  Math.round(clamp(w, min, max));

/**
 * The width after dragging a resize handle by `dx` screen pixels from `w0`, divided by the zoom the grid is drawn at
 * (a board scales its cards: rect width / offset width), then clamped.
 */
export const resizeWidth = (w0: number, dx: number, zoom = 1): number => clampWidth(w0 + dx / (zoom || 1));

/** Left offset of each column (after the row-number gutter) and the total width. */
export function columnOffsets(
  cols: readonly Pick<TableColumn, 'w'>[],
  gutter: number = TBL.num,
): { lefts: number[]; total: number } {
  const lefts: number[] = [];
  let x = gutter;
  for (const c of cols) {
    lefts.push(x);
    x += columnWidth(c);
  }
  return { lefts, total: x };
}

/**
 * Where a dragged column header would land: the index it ends up at, given the pointer's x in grid coordinates.
 * Returns the insertion slot (0..n) and the x of the drop line.
 */
export function dropSlot(
  cols: readonly Pick<TableColumn, 'w'>[],
  x: number,
  gutter: number = TBL.num,
): { slot: number; lineX: number } {
  const { lefts, total } = columnOffsets(cols, gutter);
  for (let i = 0; i < cols.length; i++) {
    const mid = lefts[i]! + columnWidth(cols[i]!) / 2;
    if (x < mid) return { slot: i, lineX: lefts[i]! };
  }
  return { slot: cols.length, lineX: total };
}

/** The final index of a column moved from `from` into insertion slot `slot`. */
export const slotToIndex = (from: number, slot: number): number => (slot > from ? slot - 1 : slot);

/** The scroll position that brings [start, start+size) into a viewport of `view` px at `scroll`, minus sticky `inset`. */
export function scrollIntoRange(scroll: number, view: number, start: number, size: number, inset = 0): number {
  if (start - inset < scroll) return Math.max(0, start - inset);
  if (start + size > scroll + view) return start + size - view;
  return scroll;
}
