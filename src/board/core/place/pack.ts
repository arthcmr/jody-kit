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
