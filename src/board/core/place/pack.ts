// D-66: Tidy for sections. Packs boxes into rows (shelves), trying row widths until the block's shape is closest to the
// default Kanban board's (about 1242 x 540). Port of jody-app board/pack.js.

export const TIDY = { gap: 24, ratio: 1242 / 540 };

export interface TidyBox {
  id: string;
  w: number;
  h: number;
  /** Reading order for ties. */
  x?: number;
  y?: number;
}
export interface PackResult {
  at: Record<string, { x: number; y: number }>;
  w: number;
  h: number;
}

/** Shelf-packs boxes at row width `W`, relative to (0, 0). */
export function shelf(boxes: TidyBox[], W: number, gap = TIDY.gap): PackResult {
  const at: PackResult['at'] = {};
  let x = 0;
  let y = 0;
  let row = 0;
  let w = 0;
  for (const b of boxes) {
    if (x > 0 && x + b.w > W) {
      y += row + gap;
      x = 0;
      row = 0;
    }
    at[b.id] = { x, y };
    x += b.w + gap;
    row = Math.max(row, b.h);
    w = Math.max(w, x - gap);
  }
  return { at, w, h: y + row };
}

/**
 * The tidiest packing: tallest first (ties keep their reading order), at the row width whose block (with `pad` around
 * it) is nearest the target shape, then the smallest.
 */
export function pack(
  boxes: TidyBox[],
  { gap = TIDY.gap, ratio = TIDY.ratio, pad = 0 }: { gap?: number; ratio?: number; pad?: number } = {},
): PackResult {
  if (!boxes.length) return { at: {}, w: 0, h: 0 };
  const list = [...boxes].sort((a, b) => b.h - a.h || (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0));
  const widest = Math.max(...list.map((b) => b.w));
  const sum = list.reduce((n, b) => n + b.w + gap, -gap);
  let best: (PackResult & { score: number }) | null = null;
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const W = widest + ((sum - widest) * i) / steps;
    const r = shelf(list, W, gap);
    const shape = Math.abs(Math.log((r.w + 2 * pad) / (r.h + 2 * pad) / ratio));
    const score = shape + (r.w * r.h) / 1e9;
    if (!best || score < best.score - 1e-9) best = { ...r, score };
  }
  return { at: best!.at, w: best!.w, h: best!.h };
}

/** Options for `placeIn`. */
export interface PlaceInOpts {
  /** Room kept inside the section's edges (AREA.pad, 48). */
  pad?: number;
  /** Room kept from every placed box (TIDY.gap, 24). */
  gap?: number;
}

/**
 * D-100 (pack.js `placeIn`): where a `w` x `h` thing goes in section `a` that already holds `placed` boxes, which never
 * move. The places tried line up with what is there: the section's top-left corner (`pad` in), beside each box (its
 * top, `gap` past its right edge) and under each box (its left edge, `gap` under it), in reading order (top to bottom,
 * then left to right). The first one inside the section's width that touches nothing (with `gap` round it) wins; when
 * none is free, a new row under everything. The section's height does not limit it (the caller grows the section).
 */
export function placeIn(
  a: { x: number; y: number; w: number },
  placed: readonly { x: number; y: number; w: number; h: number }[],
  w: number,
  h: number,
  { pad = 48, gap = TIDY.gap }: PlaceInOpts = {},
): { x: number; y: number } {
  const x0 = a.x + pad;
  const y0 = a.y + pad;
  const xMax = Math.max(x0, a.x + a.w - pad - w);
  const free = (x: number, y: number) =>
    !placed.some((o) => x < o.x + o.w + gap && x + w + gap > o.x && y < o.y + o.h + gap && y + h + gap > o.y);
  const cand = [{ x: x0, y: y0 }];
  for (const o of placed) cand.push({ x: o.x + o.w + gap, y: o.y }, { x: o.x, y: o.y + o.h + gap });
  cand.sort((p, q) => p.y - q.y || p.x - q.x);
  for (const c of cand) if (c.x >= x0 && c.x <= xMax && c.y >= y0 && free(c.x, c.y)) return { x: c.x, y: c.y };
  const bottom = placed.reduce((m, o) => Math.max(m, o.y + o.h + gap), y0);
  return { x: x0, y: bottom };
}
