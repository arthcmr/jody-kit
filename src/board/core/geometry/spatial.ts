// A simple uniform grid of buckets for hit testing and culling (new in the kit: jody-app scans every item).
// Each id is stored in every cell its box touches. Queries return ids whose boxes really intersect, in no set order.

import type { Box, Point } from '../types';

export interface SpatialIndex {
  insert(id: string, box: Box): void;
  /** Same as insert; moves the id when it is already there. */
  update(id: string, box: Box): void;
  remove(id: string): void;
  /** Ids whose boxes intersect `box` (touching edges count). */
  query(box: Box): string[];
  /** Ids whose boxes contain the point (edges included). */
  queryPoint(p: Point): string[];
  has(id: string): boolean;
  get(id: string): Box | undefined;
  clear(): void;
  readonly size: number;
}

const DEFAULT_CELL = 256;

export function createSpatialIndex(cell = DEFAULT_CELL): SpatialIndex {
  const size = cell > 0 ? cell : DEFAULT_CELL;
  const boxes = new Map<string, Box>();
  const cells = new Map<string, Set<string>>();
  const keysOf = new Map<string, string[]>();

  const range = (b: Box) => {
    const x0 = Math.floor(Math.min(b.x, b.x + b.w) / size);
    const x1 = Math.floor(Math.max(b.x, b.x + b.w) / size);
    const y0 = Math.floor(Math.min(b.y, b.y + b.h) / size);
    const y1 = Math.floor(Math.max(b.y, b.y + b.h) / size);
    return { x0, x1, y0, y1 };
  };
  const cellKeys = (b: Box) => {
    const { x0, x1, y0, y1 } = range(b);
    const out: string[] = [];
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) out.push(`${i},${j}`);
    return out;
  };
  const norm = (b: Box): Box => ({
    x: Math.min(b.x, b.x + b.w),
    y: Math.min(b.y, b.y + b.h),
    w: Math.abs(b.w),
    h: Math.abs(b.h),
  });
  const hit = (a: Box, b: Box) => a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;

  function remove(id: string) {
    const ks = keysOf.get(id);
    if (!ks) return;
    for (const k of ks) {
      const s = cells.get(k);
      if (!s) continue;
      s.delete(id);
      if (!s.size) cells.delete(k);
    }
    keysOf.delete(id);
    boxes.delete(id);
  }

  function insert(id: string, box: Box) {
    if (boxes.has(id)) remove(id);
    const b = norm(box);
    const ks = cellKeys(b);
    for (const k of ks) {
      let s = cells.get(k);
      if (!s) cells.set(k, (s = new Set()));
      s.add(id);
    }
    keysOf.set(id, ks);
    boxes.set(id, b);
  }

  function query(box: Box): string[] {
    const b = norm(box);
    const out: string[] = [];
    const { x0, x1, y0, y1 } = range(b);
    // a query wider than the index: test every box instead of walking empty cells
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > cells.size) {
      for (const [id, ib] of boxes) if (hit(ib, b)) out.push(id);
      return out;
    }
    const seen = new Set<string>();
    for (let i = x0; i <= x1; i++)
      for (let j = y0; j <= y1; j++) {
        const s = cells.get(`${i},${j}`);
        if (!s) continue;
        for (const id of s) {
          if (seen.has(id)) continue;
          seen.add(id);
          if (hit(boxes.get(id)!, b)) out.push(id);
        }
      }
    return out;
  }

  return {
    insert,
    update: insert,
    remove,
    query,
    queryPoint: (p) => query({ x: p.x, y: p.y, w: 0, h: 0 }),
    has: (id) => boxes.has(id),
    get: (id) => boxes.get(id),
    clear() {
      boxes.clear();
      cells.clear();
      keysOf.clear();
    },
    get size() {
      return boxes.size;
    },
  };
}
