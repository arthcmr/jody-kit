// Board geometry: the priority matrix, quadrant slots, hit tests and free-space search.
// Port of jody-app lib/geom.js. Export names and signatures are kept; the `plan.zones` flag the original read is an
// explicit trailing parameter with the shipped default (on). Quadrant and zone dot colors are CSS variable references
// (the kit keeps color literals in src/tokens).

import type { Box, Point } from '../types';

/** The fields these helpers read. Board items, legacy records and kit `Item`s all fit. */
export interface GeomItem {
  id: string;
  type: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  /** Matrix only: the inbox and Jody zone widths (D-37). Kit items keep them in `data`. */
  inboxW?: number;
  jodyW?: number;
  data?: Record<string, unknown>;
}
export type GeomItems = Record<string, GeomItem>;

export const STICKY = 112; // sticky height (and the width of older square stickies)
export const STICKY_W = 160; // sticky width since the card redesign (D-28)
export const SLOT = 124; // sticky height + gap
export const SLOT_W = 172; // sticky width + gap
export const MATRIX = { axisL: 38, axisB: 36, head: 46, pad: 18 };

export type QuadrantKey = 'later' | 'now' | 'eliminate' | 'delegate';
export interface QuadrantDef {
  label: string;
  hint: string;
  col: number;
  row: number;
  /** Dot color, as a CSS variable reference. */
  dot: string;
}

export const QUADRANTS: Record<QuadrantKey, QuadrantDef> = {
  later: { label: 'Later', hint: 'Important, not urgent', col: 0, row: 0, dot: 'var(--quad-later)' },
  now: { label: 'Do now', hint: 'Important and urgent', col: 1, row: 0, dot: 'var(--quad-now)' },
  eliminate: { label: 'Eliminate', hint: 'Neither', col: 0, row: 1, dot: 'var(--quad-eliminate)' },
  delegate: { label: 'Delegate', hint: 'Urgent, not important', col: 1, row: 1, dot: 'var(--quad-delegate)' },
};
export const QUADRANT_KEYS = Object.keys(QUADRANTS) as QuadrantKey[];

export function quadrantRect(m: Box, key: QuadrantKey): Box {
  const q = QUADRANTS[key];
  const w = (m.w - MATRIX.axisL) / 2;
  const h = (m.h - MATRIX.axisB) / 2;
  return { x: m.x + MATRIX.axisL + q.col * w, y: m.y + q.row * h, w, h };
}

export function slotPos(m: Box, key: QuadrantKey, col: number, row: number): Point {
  const r = quadrantRect(m, key);
  return { x: r.x + MATRIX.pad + col * SLOT_W, y: r.y + MATRIX.head + row * SLOT };
}

export function slotGrid(m: Box, key: QuadrantKey): { cols: number; rows: number } {
  const r = quadrantRect(m, key);
  const cols = Math.max(1, Math.floor((r.w - MATRIX.pad * 2 + 12) / SLOT_W));
  const rows = Math.max(1, Math.floor((r.h - MATRIX.head - 10 + 12) / SLOT));
  return { cols, rows };
}

export function center(it: { x: number; y: number; w?: number; h?: number }): Point {
  return { x: it.x + (it.w || 0) / 2, y: it.y + (it.h || 0) / 2 };
}

export function inside(p: Point, r: Box): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function overlaps(a: Box, b: { x: number; y: number; w?: number; h?: number }, pad = 0): boolean {
  const bw = b.w || 0;
  const bh = b.h || 0;
  return a.x < b.x + bw + pad && a.x + a.w + pad > b.x && a.y < b.y + bh + pad && a.y + a.h + pad > b.y;
}

const asBox = (m: GeomItem): Box => ({ x: m.x, y: m.y, w: m.w || 0, h: m.h || 0 });

export function getMatrix<T extends GeomItem>(items: Record<string, T>): T | undefined {
  return Object.values(items).find((i) => i.type === 'matrix');
}

export function quadrantOf(items: GeomItems, it: GeomItem): QuadrantKey | null {
  const m = getMatrix(items);
  if (!m) return null;
  const c = center(it);
  for (const k of QUADRANT_KEYS) if (inside(c, quadrantRect(asBox(m), k))) return k;
  return null;
}

const boardItems = (items: GeomItems) =>
  Object.values(items).filter((i) => i.type !== 'sticker' && i.type !== 'matrix');

// Planning zones beside the matrix (D-31): the inbox on the left ("To sort") and "Jody, figure it out" on the right.
export const ZONE = { w: 392, gap: 40 };
export const ZONES = {
  inbox: { label: 'To sort', hint: 'New cards land here', dot: 'var(--zone-inbox)' },
  jody: { label: 'Jody, figure it out', hint: 'Drop a card, Jody takes it from there', dot: 'var(--zone-jody)' },
};
const num = (v: unknown): number | undefined => (typeof v === 'number' && v ? v : undefined);
// D-37: the zones can be sized (`inboxW`, `jodyW` on the matrix); the default is ZONE.w
export const inboxW = (m: GeomItem): number => num(m.inboxW) || num(m.data?.inboxW) || ZONE.w;
export const jodyW = (m: GeomItem): number => num(m.jodyW) || num(m.data?.jodyW) || ZONE.w;
export const inboxRect = (m: GeomItem): Box => ({
  x: m.x - ZONE.gap - inboxW(m),
  y: m.y,
  w: inboxW(m),
  h: (m.h || 0) - MATRIX.axisB,
});
export const jodyRect = (m: GeomItem): Box => ({
  x: m.x + (m.w || 0) + ZONE.gap,
  y: m.y,
  w: jodyW(m),
  h: (m.h || 0) - MATRIX.axisB,
});
export const zoneRect = (m: GeomItem, key: QuadrantKey | 'inbox' | 'jody'): Box =>
  key === 'inbox' ? inboxRect(m) : key === 'jody' ? jodyRect(m) : quadrantRect(asBox(m), key);
/** The matrix with its two zones: what moves with it. `zones` is jody-app's `plan.zones` flag (default on). */
export const planArea = (m: GeomItem, zones = true): Box =>
  zones
    ? { x: m.x - ZONE.gap - inboxW(m), y: m.y, w: (m.w || 0) + 2 * ZONE.gap + inboxW(m) + jodyW(m), h: m.h || 0 }
    : { x: m.x, y: m.y, w: m.w || 0, h: m.h || 0 };

/** Where a plan card sits: a quadrant key, 'inbox', 'jody', or null when it is loose on the canvas. */
export function zoneOf(items: GeomItems, it: GeomItem, zones = true): QuadrantKey | 'inbox' | 'jody' | null {
  const m = getMatrix(items);
  if (!m) return null;
  const c = center(it);
  for (const k of QUADRANT_KEYS) if (inside(c, quadrantRect(asBox(m), k))) return k;
  if (!zones) return null;
  if (inside(c, jodyRect(m))) return 'jody';
  if (inside(c, inboxRect(m))) return 'inbox';
  return null;
}

// First free slot in a quadrant or zone (left-to-right, top-to-bottom). Falls back to the last slot.
export function freeSlot(items: GeomItems, key: QuadrantKey | 'inbox' | 'jody', ignoreId?: string): Point {
  const m = getMatrix(items);
  if (!m) return { x: 200, y: 200 };
  const others = boardItems(items).filter((i) => i.id !== ignoreId);
  if (key === 'inbox' || key === 'jody') {
    const r = zoneRect(m, key);
    const cols = Math.max(1, Math.floor((r.w - MATRIX.pad * 2 + 12) / SLOT_W));
    const rows = Math.max(1, Math.floor((r.h - MATRIX.head - 10 + 12) / SLOT));
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const p = { x: r.x + MATRIX.pad + col * SLOT_W, y: r.y + MATRIX.head + row * SLOT };
        if (!others.some((o) => overlaps({ x: p.x, y: p.y, w: STICKY_W, h: STICKY }, o, -14))) return p;
      }
    return { x: r.x + MATRIX.pad + 10, y: r.y + MATRIX.head + (rows - 1) * SLOT + 10 };
  }
  const mb = asBox(m);
  const { cols, rows } = slotGrid(mb, key);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = slotPos(mb, key, c, r);
      const box = { x: p.x, y: p.y, w: STICKY_W, h: STICKY };
      if (!others.some((o) => overlaps(box, o, -14))) return p;
    }
  }
  const p = slotPos(mb, key, cols - 1, rows - 1);
  return { x: p.x + 10, y: p.y + 10 };
}

// Tidy: every sticky inside the matrix snaps to its quadrant grid, straightened, keeping reading order.
export function tidyPositions(items: GeomItems): Record<string, { x: number; y: number; rot: number }> {
  const m = getMatrix(items);
  if (!m) return {};
  const mb = asBox(m);
  const out: Record<string, { x: number; y: number; rot: number }> = {};
  for (const k of QUADRANT_KEYS) {
    const { cols } = slotGrid(mb, k);
    // reading order: group into rows (y within 50px), then left to right
    const raw = boardItems(items)
      .filter((i) => i.type === 'sticky' && quadrantOf(items, i) === k)
      .sort((a, b) => a.y - b.y);
    const rows: GeomItem[][] = [];
    for (const it of raw) {
      const row = rows.find((r) => Math.abs(r[0]!.y - it.y) < 50);
      if (row) row.push(it);
      else rows.push([it]);
    }
    const list = rows.flatMap((r) => r.sort((a, b) => a.x - b.x));
    list.forEach((it, idx) => {
      const p = slotPos(mb, k, idx % cols, Math.floor(idx / cols));
      out[it.id] = { x: p.x, y: p.y, rot: 0 };
    });
  }
  return out;
}

// Empty area to the right/below existing content for a new widget of size w×h.
export function freeArea(items: GeomItems, w: number, h: number, near?: Point): Point {
  const all = boardItems(items).concat(Object.values(items).filter((i) => i.type === 'matrix'));
  const tryAt = (x: number, y: number) => {
    const box = { x, y, w, h };
    return !all.some((o) => overlaps(box, o, 22));
  };
  const start = near || { x: 900, y: 120 };
  for (let dy = 0; dy < 1400; dy += 20) {
    for (let dx = 0; dx < 480; dx += 20) {
      if (tryAt(start.x + dx, start.y + dy)) return { x: start.x + dx, y: start.y + dy };
    }
  }
  return { x: start.x, y: start.y + 900 };
}

export function contentBounds(items: GeomItems): Box {
  const list = Object.values(items).filter((i) => i.type !== 'sticker');
  if (!list.length) return { x: 0, y: 0, w: 1200, h: 800 };
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const i of list) {
    x0 = Math.min(x0, i.x);
    y0 = Math.min(y0, i.y);
    x1 = Math.max(x1, i.x + (i.w || 0));
    y1 = Math.max(y1, i.y + (i.h || 0));
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
