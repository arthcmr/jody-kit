// Row windowing for virtualization: which rows to draw for a scroll position. Pure, fixed row height.

/** Input to computeWindow. */
export interface WindowInput {
  /** Number of rows. */
  count: number;
  /** Row height in pixels. */
  rowHeight: number;
  /** Scroll offset of the viewport, measured from the top of the first row. */
  scrollTop: number;
  /** Visible height of the viewport in pixels. */
  viewportHeight: number;
  /** Extra rows drawn above and below. Default 8. */
  overscan?: number;
}

/** Rows start..end (end exclusive) and the spacer heights above and below them. */
export interface RowWindow {
  start: number;
  end: number;
  padTop: number;
  padBottom: number;
  total: number;
}

/** The rows to draw. A zero or unknown viewport height draws the first screenful (20 rows) plus overscan. */
export function computeWindow({ count, rowHeight, scrollTop, viewportHeight, overscan = 8 }: WindowInput): RowWindow {
  const total = count * rowHeight;
  if (count <= 0 || rowHeight <= 0) return { start: 0, end: 0, padTop: 0, padBottom: 0, total: 0 };
  const view = viewportHeight > 0 ? viewportHeight : rowHeight * 20;
  const top = Math.max(0, Math.min(scrollTop, Math.max(0, total - view)));
  const first = Math.floor(top / rowHeight);
  const last = Math.ceil((top + view) / rowHeight);
  const start = Math.max(0, first - overscan);
  const end = Math.min(count, last + overscan);
  return { start, end, padTop: start * rowHeight, padBottom: (count - end) * rowHeight, total };
}

/** Every row, no windowing. */
export const fullWindow = (count: number, rowHeight: number): RowWindow => ({
  start: 0,
  end: count,
  padTop: 0,
  padBottom: 0,
  total: count * rowHeight,
});

/** Rows per page for PageUp / PageDown: the whole rows that fit, at least 1. */
export const pageRows = (viewportHeight: number, rowHeight: number): number =>
  Math.max(1, Math.floor(viewportHeight / rowHeight) - 1);
