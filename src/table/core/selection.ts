// Selection model for the grid: an active cell (`focus`) and the other corner of a range (`anchor`). Pure. Rows and
// columns are view indexes (after filtering); the grid maps them to data rows.

import { clamp, type CellRange } from './model';

/** A cell position. */
export interface CellPos {
  r: number;
  c: number;
}

/** Active cell plus optional range anchor. `focus` null means nothing is selected. */
export interface GridSelection {
  focus: CellPos | null;
  anchor: CellPos | null;
}

/** Grid size in view rows and columns. */
export interface GridBounds {
  rows: number;
  cols: number;
}

/** Nothing selected. */
export const EMPTY_SELECTION: GridSelection = Object.freeze({ focus: null, anchor: null }) as GridSelection;

/** The selected rectangle, or null. A lone active cell is a 1x1 range. */
export function selectionRange(s: GridSelection): CellRange | null {
  const { focus: f, anchor: a } = s;
  if (!f) return null;
  if (!a) return { r0: f.r, r1: f.r, c0: f.c, c1: f.c };
  return { r0: Math.min(f.r, a.r), r1: Math.max(f.r, a.r), c0: Math.min(f.c, a.c), c1: Math.max(f.c, a.c) };
}

/** True when (r, c) is inside the range. */
export const inRange = (range: CellRange | null, r: number, c: number): boolean =>
  !!range && r >= range.r0 && r <= range.r1 && c >= range.c0 && c <= range.c1;

/** True when the range covers more than one cell. */
export const isMultiCell = (range: CellRange | null): boolean =>
  !!range && (range.r1 > range.r0 || range.c1 > range.c0);

const clampPos = (p: CellPos, b: GridBounds): CellPos => ({
  r: clamp(p.r, 0, Math.max(0, b.rows - 1)),
  c: clamp(p.c, 0, Math.max(0, b.cols - 1)),
});

/** Selects one cell (clamped). */
export const selectCell = (p: CellPos, b: GridBounds): GridSelection => ({ focus: clampPos(p, b), anchor: null });

/**
 * Moves the active cell to `to` (clamped, no wrap). With `extend` the range grows from the current anchor (or from the
 * old active cell when there was none); without, the range collapses.
 */
export function moveTo(s: GridSelection, to: CellPos, b: GridBounds, extend = false): GridSelection {
  const next = clampPos(to, b);
  if (!extend || !s.focus) return { focus: next, anchor: null };
  const anchor = s.anchor ?? s.focus;
  return { focus: next, anchor: anchor.r === next.r && anchor.c === next.c ? null : anchor };
}

/** Moves by (dr, dc). With nothing selected, any move selects A1 (as jody-app does). */
export function moveBy(s: GridSelection, dr: number, dc: number, b: GridBounds, extend = false): GridSelection {
  if (!s.focus) return selectCell({ r: 0, c: 0 }, b);
  return moveTo(s, { r: s.focus.r + dr, c: s.focus.c + dc }, b, extend);
}

/** Ctrl/Cmd+arrow: jumps to the edge of the table in that direction. */
export function jump(s: GridSelection, dr: number, dc: number, b: GridBounds, extend = false): GridSelection {
  const f = s.focus ?? { r: 0, c: 0 };
  const to = {
    r: dr < 0 ? 0 : dr > 0 ? b.rows - 1 : f.r,
    c: dc < 0 ? 0 : dc > 0 ? b.cols - 1 : f.c,
  };
  return moveTo(s.focus ? s : { focus: f, anchor: null }, to, b, extend);
}

/** Extends the range to (r, c) keeping the active cell where it is (Shift+click, drag). */
export function extendTo(s: GridSelection, p: CellPos, b: GridBounds): GridSelection {
  if (!s.focus) return selectCell(p, b);
  const a = clampPos(p, b);
  return { focus: s.focus, anchor: a.r === s.focus.r && a.c === s.focus.c ? null : a };
}

/** Selects whole row r (active cell at its first column). */
export const selectRow = (r: number, b: GridBounds): GridSelection => ({
  focus: clampPos({ r, c: 0 }, b),
  anchor: b.cols > 1 ? clampPos({ r, c: b.cols - 1 }, b) : null,
});

/** Selects the rows spanned by the current range (Shift+Space), keeping the active row. */
export function selectRows(s: GridSelection, b: GridBounds): GridSelection {
  const range = selectionRange(s);
  if (!range || !s.focus) return s;
  return { focus: { r: s.focus.r, c: 0 }, anchor: { r: s.focus.r === range.r0 ? range.r1 : range.r0, c: b.cols - 1 } };
}

/** Selects whole column c (active cell at its first row). */
export const selectColumn = (c: number, b: GridBounds): GridSelection => ({
  focus: clampPos({ r: 0, c }, b),
  anchor: b.rows > 1 ? clampPos({ r: b.rows - 1, c }, b) : null,
});

/** Selects the columns spanned by the current range (Ctrl+Space), keeping the active column. */
export function selectColumns(s: GridSelection, b: GridBounds): GridSelection {
  const range = selectionRange(s);
  if (!range || !s.focus) return s;
  return { focus: { r: 0, c: s.focus.c }, anchor: { r: b.rows - 1, c: s.focus.c === range.c0 ? range.c1 : range.c0 } };
}

/** Selects every cell. */
export const selectAll = (b: GridBounds): GridSelection =>
  b.rows && b.cols ? { focus: { r: 0, c: 0 }, anchor: { r: b.rows - 1, c: b.cols - 1 } } : EMPTY_SELECTION;

/** Selects a range with its top-left as the active cell (after a paste). */
export const selectRange = (range: CellRange, b: GridBounds): GridSelection =>
  extendTo(selectCell({ r: range.r0, c: range.c0 }, b), { r: range.r1, c: range.c1 }, b);

/** Keeps a selection inside new bounds (after rows or columns are removed). */
export function clampSelection(s: GridSelection, b: GridBounds): GridSelection {
  if (!s.focus) return s;
  if (!b.rows || !b.cols) return EMPTY_SELECTION;
  return { focus: clampPos(s.focus, b), anchor: s.anchor ? clampPos(s.anchor, b) : null };
}
