/**
 * Planning matrix quadrant math (lib/geom.js matrix part, focus/planOps.js, items/Matrix.jsx). The matrix is a zone
 * widget with its own rules: a card's quadrant is where its middle is; dropping snaps it into the first free slot.
 * Shares the identical constants and functions with core/geometry (geom.ts); this file keeps the Box-based API (a matrix
 * is a `Box` here, not a `GeomItem` record) and re-exports the shared names so `matrix.*` stays complete.
 */
import type { Box, DropPreview, DropTarget, Item, Op, Point } from '../types';
import {
  MATRIX,
  QUADRANT_KEYS,
  ZONE,
  center,
  inside,
  overlaps,
  quadrantRect,
  slotPos,
  type QuadrantKey,
} from '../geometry';
import { boxOf } from './rect';

// Identical to geometry/geom.ts: re-exported, not duplicated.
export { MATRIX, QUADRANT_KEYS, ZONE, quadrantRect, slotPos, type QuadrantKey };

/** geom.js:3-7. */
export const STICKY = { w: 160, h: 112 } as const;
export const SLOT = { w: 172, h: 124 } as const;
/** Resize minimum (ZoneHandles.jsx:214-224). */
export const MATRIX_MIN = { w: 640, h: 480, zone: 240, zoneMax: 1600 } as const;

export type ZoneKey = QuadrantKey | 'inbox' | 'jody';

/** geom.js:9-14 (colors live in the React layer). */
export const QUADRANTS: Record<QuadrantKey, { label: string; hint: string; col: 0 | 1; row: 0 | 1 }> = {
  later: { label: 'Later', hint: 'Important, not urgent', col: 0, row: 0 },
  now: { label: 'Do now', hint: 'Important and urgent', col: 1, row: 0 },
  eliminate: { label: 'Eliminate', hint: 'Neither', col: 0, row: 1 },
  delegate: { label: 'Delegate', hint: 'Urgent, not important', col: 1, row: 1 },
};
export const ZONES: Record<'inbox' | 'jody', { label: string; hint: string }> = {
  inbox: { label: 'To sort', hint: 'New cards land here' },
  jody: { label: 'Jody, figure it out', hint: 'Drop a card, Jody takes it from there' },
};

/** Matrix box plus its sized zones (`inboxW`, `jodyW` in data, D-37). */
export interface MatrixBox extends Box {
  inboxW?: number;
  jodyW?: number;
}
export const matrixBoxOf = (m: Item): MatrixBox => {
  const d = m.data as { inboxW?: number; jodyW?: number };
  return { ...boxOf(m), ...(d.inboxW ? { inboxW: d.inboxW } : {}), ...(d.jodyW ? { jodyW: d.jodyW } : {}) };
};

export const inboxW = (m: MatrixBox): number => m.inboxW || ZONE.w;
export const jodyW = (m: MatrixBox): number => m.jodyW || ZONE.w;
export const inboxRect = (m: MatrixBox): Box => ({
  x: m.x - ZONE.gap - inboxW(m),
  y: m.y,
  w: inboxW(m),
  h: m.h - MATRIX.axisB,
});
export const jodyRect = (m: MatrixBox): Box => ({
  x: m.x + m.w + ZONE.gap,
  y: m.y,
  w: jodyW(m),
  h: m.h - MATRIX.axisB,
});
export const zoneRect = (m: MatrixBox, key: ZoneKey): Box =>
  key === 'inbox' ? inboxRect(m) : key === 'jody' ? jodyRect(m) : quadrantRect(m, key);
/** The matrix with its two zones (what moves with it), or just the matrix when zones are off. */
export const planArea = (m: MatrixBox, zones = true): Box =>
  zones
    ? { x: m.x - ZONE.gap - inboxW(m), y: m.y, w: m.w + 2 * ZONE.gap + inboxW(m) + jodyW(m), h: m.h }
    : { x: m.x, y: m.y, w: m.w, h: m.h };

/** The quadrant a card's middle is in, or null. */
export function quadrantOf(m: Box, it: { x: number; y: number; w?: number; h?: number }): QuadrantKey | null {
  const c = center(it);
  for (const k of QUADRANT_KEYS) if (inside(c, quadrantRect(m, k))) return k;
  return null;
}

/** Quadrant, 'jody' or 'inbox' (when zones are on), or null when loose. */
export function zoneOf(
  m: MatrixBox,
  it: { x: number; y: number; w?: number; h?: number },
  zones = true,
): ZoneKey | null {
  const q = quadrantOf(m, it);
  if (q || !zones) return q;
  const c = center(it);
  if (inside(c, jodyRect(m))) return 'jody';
  if (inside(c, inboxRect(m))) return 'inbox';
  return null;
}

export function slotGrid(r: Box): { cols: number; rows: number } {
  return {
    cols: Math.max(1, Math.floor((r.w - MATRIX.pad * 2 + 12) / SLOT.w)),
    rows: Math.max(1, Math.floor((r.h - MATRIX.head - 10 + 12) / SLOT.h)),
  };
}

/** First free slot in a quadrant or zone, reading order; the last slot (nudged) when all are taken (geom.js:91-118). */
export function freeSlot(m: MatrixBox, key: ZoneKey, others: Box[]): Point {
  const r = zoneRect(m, key);
  const { cols, rows } = slotGrid(r);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const p = { x: r.x + MATRIX.pad + col * SLOT.w, y: r.y + MATRIX.head + row * SLOT.h };
      if (!others.some((o) => overlaps({ ...p, w: STICKY.w, h: STICKY.h }, o, -14))) return p;
    }
  return { x: r.x + MATRIX.pad + (cols - 1) * SLOT.w + 10, y: r.y + MATRIX.head + (rows - 1) * SLOT.h + 10 };
}

/** Jody's first guess for a new plan card's quadrant (planOps.js:23-29). */
export function guessQ(text: string): QuadrantKey {
  const t = String(text || '').toLowerCase();
  if (/renew|book|order|ask|licen|invoice|delegate/.test(t)) return 'delegate';
  if (/today|urgent|answer|reply|asap|call|now/.test(t)) return 'now';
  if (/someday|maybe|read|newsletter/.test(t)) return 'eliminate';
  return 'later';
}

/** Pill over a hot zone (Matrix.jsx:41-44). */
export const matrixDropLabel = (key: ZoneKey): string =>
  key === 'jody'
    ? 'Drop and Jody takes it'
    : `Drop to move to ${key === 'inbox' ? ZONES.inbox.label : QUADRANTS[key].label}`;

/** Moves a card into a zone: snaps to the first free slot, straightens, records `data.q` (planOps.js:55-66). */
export function moveToZoneOps(m: MatrixBox, card: Item, key: ZoneKey, others: Box[]): Op[] {
  const p = freeSlot(m, key, others);
  return [{ op: 'patch', id: card.id, set: { x: p.x, y: p.y, rot: 0 }, data: { q: key } }];
}

/** The matrix drop target: the zone under the card lights up; on drop the card snaps into it. */
export function matrixDropTarget(spec: { zones?: boolean; accepts?: string[] } = {}): DropTarget {
  const zones = spec.zones ?? true;
  const types = spec.accepts || ['sticky'];
  return {
    accepts: (dragged, ctx) =>
      dragged.length > 0 && dragged.every((d) => d.id !== ctx.target.id && types.includes(d.type) && !d.parent),
    over(_d, at, ctx): DropPreview | null {
      const m = matrixBoxOf(ctx.target);
      const k = zoneOf(m, { x: at.x, y: at.y }, zones);
      if (!k) return null;
      return { rect: zoneRect(m, k), slot: k, label: matrixDropLabel(k), tone: 'accept' };
    },
    drop(dragged, at, ctx) {
      const m = matrixBoxOf(ctx.target);
      const ids = new Set(dragged.map((d) => d.id));
      const others = ctx
        .childrenOf(ctx.target.id)
        .filter((o) => !ids.has(o.id))
        .map(boxOf);
      const out: Op[] = [];
      for (const d of dragged) {
        const k = zoneOf(m, d, zones) || zoneOf(m, { x: at.x, y: at.y }, zones);
        if (!k) continue;
        const ops = moveToZoneOps(m, d, k, others);
        const p = (ops[0] as Extract<Op, { op: 'patch' }>).set as Box;
        others.push({ x: p.x, y: p.y, w: d.w, h: d.h });
        out.push(...ops);
      }
      return out;
    },
  };
}
