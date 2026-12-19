/**
 * Small local rect and op helpers for the container layouts. Kept here (not in `core/geometry`) so the drop, nest,
 * layout and edges folders stay independent of their siblings.
 */
import type { Box, Item, Op, ParentRef, Point } from '../types';

/** Middle of a box. */
export const midOf = (b: { x: number; y: number; w?: number; h?: number }): Point => ({
  x: b.x + (b.w || 0) / 2,
  y: b.y + (b.h || 0) / 2,
});

/** Point inside a box, edges included (frameOps.js and links.js `inside`). */
export const insideIncl = (p: Point, r: Box): boolean =>
  p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

/** Point strictly inside a box (areas.js `within`, itemActions.js archive, calendar.js). */
export const insideStrict = (p: Point, r: Box): boolean => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;

export const boxOf = (o: { x: number; y: number; w?: number; h?: number }): Box => ({
  x: o.x,
  y: o.y,
  w: o.w || 0,
  h: o.h || 0,
});

/** True when two boxes overlap (positive area). */
export const overlapArea = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Order of a child among its siblings (missing order sorts last, then by position). */
export const byOrder = (a: Item, b: Item): number =>
  (a.parent?.order ?? Number.MAX_SAFE_INTEGER) - (b.parent?.order ?? Number.MAX_SAFE_INTEGER) || a.y - b.y || a.x - b.x;

/** Children of `parentId` among `items`, in order. */
export function childrenIn(items: Iterable<Item>, parentId: string, slot?: string | number): Item[] {
  const out: Item[] = [];
  for (const o of items) if (o.parent?.id === parentId && (slot === undefined || o.parent.slot === slot)) out.push(o);
  return out.sort(byOrder);
}

// ------------------------------------------------------------------------------------ ops

export type Patch = { set?: Partial<Omit<Item, 'id' | 'data'>>; data?: Record<string, unknown> };

/**
 * Collects patches by id and folds several writes to the same item into one `patch` op. Adds and removes keep their
 * position. Pure: build one, `add` to it, then read `ops()`.
 */
export class OpList {
  private list: Op[] = [];
  private byId = new Map<string, Extract<Op, { op: 'patch' }>>();

  patch(id: string, set?: Patch['set'], data?: Patch['data']): this {
    let op = this.byId.get(id);
    if (!op) {
      op = { op: 'patch', id, set: {} };
      this.byId.set(id, op);
      this.list.push(op);
    }
    if (set) op.set = { ...op.set, ...set };
    if (data) op.data = { ...(op.data || {}), ...data };
    return this;
  }

  push(...ops: Op[]): this {
    for (const o of ops) {
      if (o.op === 'patch') this.patch(o.id, o.set, o.data);
      else this.list.push(o);
    }
    return this;
  }

  ops(): Op[] {
    // drop empty patches
    return this.list.filter(
      (o) => o.op !== 'patch' || Object.keys(o.set).length > 0 || (o.data && Object.keys(o.data).length > 0),
    );
  }
}

/** Merges patch ops for the same id (keeps the first position). */
export const mergeOps = (ops: Op[]): Op[] => new OpList().push(...ops).ops();

/** A patch that writes a parent ref (or clears it with `null`). */
export const parentPatch = (id: string, parent: ParentRef | null): Op => ({
  op: 'patch',
  id,
  set: { parent: parent ?? undefined },
});

/** A parent ref without empty fields (`slot` undefined, `free` false and `order` undefined are dropped). */
export function cleanRef(r: ParentRef): ParentRef {
  const out: ParentRef = { id: r.id };
  if (r.slot !== undefined) out.slot = r.slot;
  if (r.order !== undefined) out.order = r.order;
  if (r.free) out.free = true;
  return out;
}

/** Two parent refs say the same thing. */
export function sameRef(a: ParentRef | undefined, b: ParentRef | undefined): boolean {
  if (!a || !b) return !a && !b;
  return a.id === b.id && a.slot === b.slot && a.order === b.order && !!a.free === !!b.free;
}

/** Writes `ref` on `item` into `list` when it differs from what the item has. */
export function writeRef(list: OpList, item: Item, ref: ParentRef | null): void {
  const next = ref ? cleanRef(ref) : undefined;
  if (!sameRef(item.parent, next)) list.patch(item.id, { parent: next });
}

/**
 * Dense order ops: `ids` in their new order get `parent.order` 0..n-1 (only where it changes). The rest of each
 * item's ref (slot, free) is kept unless `base` sets it.
 */
export function orderOps(ids: string[], getItem: (id: string) => Item | undefined, base: ParentRef): Op[] {
  const list = new OpList();
  ids.forEach((id, i) => {
    const it = getItem(id);
    if (!it) return;
    const cur = it.parent && it.parent.id === base.id ? it.parent : undefined;
    writeRef(list, it, { ...(cur || {}), ...stripUndef(base), order: i });
  });
  return list.ops();
}

const stripUndef = (r: ParentRef): ParentRef => {
  const o: ParentRef = { id: r.id };
  if (r.slot !== undefined) o.slot = r.slot;
  if (r.free !== undefined) o.free = r.free;
  return o;
};

/** Moves `id` to `index` in `ids` (inserting it if absent). Returns a new array. */
export function moveTo(ids: string[], id: string, index: number): string[] {
  const rest = ids.filter((x) => x !== id);
  const at = Math.max(0, Math.min(index, rest.length));
  rest.splice(at, 0, id);
  return rest;
}
