// Read helpers over any BoardStore: children, link groups, ancestry, top-level order, cascading removes.

import type { BoardStore, Item, Op } from '../types';

export type StoreLike = Pick<BoardStore, 'getItem' | 'getOrder'>;

/** Every item, in z-order (bottom first). */
export function itemsOf(store: StoreLike): Item[] {
  const out: Item[] = [];
  for (const id of store.getOrder()) {
    const it = store.getItem(id);
    if (it) out.push(it);
  }
  return out;
}

const slotKey = (s: string | number | undefined): [number, number | string] =>
  s === undefined ? [0, 0] : typeof s === 'number' ? [1, s] : [2, s];

/** Compares two children: by slot (none, then numbers, then names), then order, then z-order rank. */
export function compareChildren(a: Item, b: Item, rank: (id: string) => number): number {
  const [ka, va] = slotKey(a.parent?.slot);
  const [kb, vb] = slotKey(b.parent?.slot);
  if (ka !== kb) return ka - kb;
  if (va !== vb) return va < vb ? -1 : 1;
  const oa = a.parent?.order ?? Infinity;
  const ob = b.parent?.order ?? Infinity;
  if (oa !== ob) return oa < ob ? -1 : 1;
  return rank(a.id) - rank(b.id);
}

/** Direct children of `id`, ordered by slot, then order, then z-order. */
export function childrenOf(store: StoreLike, id: string): Item[] {
  const order = store.getOrder();
  const rank = new Map(order.map((k, i) => [k, i]));
  return itemsOf(store)
    .filter((it) => it.parent?.id === id)
    .sort((a, b) => compareChildren(a, b, (k) => rank.get(k) ?? 0));
}

/** Children of `id` in one slot, in order. */
export const childrenInSlot = (store: StoreLike, id: string, slot: string | number | undefined): Item[] =>
  childrenOf(store, id).filter((c) => c.parent?.slot === slot);

/**
 * Members of the link group `id` belongs to: the row or column sorted along its axis, then the cross cards.
 * Just [item] when it is not linked; [] when the id is unknown.
 */
export function groupOf(store: StoreLike, id: string): Item[] {
  const it = store.getItem(id);
  if (!it) return [];
  if (!it.glue) return [it];
  const g = it.glue.g;
  const all = itemsOf(store).filter((o) => o.glue?.g === g);
  const line = all.filter((o) => !o.glue!.cross);
  const ax = line[0]?.glue!.ax ?? it.glue.ax;
  line.sort((a, b) => (ax === 'row' ? a.x - b.x : a.y - b.y));
  return [...line, ...all.filter((o) => o.glue!.cross)];
}

/** Ids in the link group (see groupOf). */
export const groupIds = (store: StoreLike, id: string): string[] => groupOf(store, id).map((o) => o.id);

/** Every item under `id` (children, their children, ...), depth first, in child order. Cycle-safe. */
export function descendants(store: StoreLike, id: string): Item[] {
  const byParent = new Map<string, Item[]>();
  const order = store.getOrder();
  const rank = new Map(order.map((k, i) => [k, i]));
  for (const it of itemsOf(store)) {
    const p = it.parent?.id;
    if (!p) continue;
    let list = byParent.get(p);
    if (!list) byParent.set(p, (list = []));
    list.push(it);
  }
  const out: Item[] = [];
  const seen = new Set<string>([id]);
  const walk = (pid: string) => {
    const kids = (byParent.get(pid) || []).sort((a, b) => compareChildren(a, b, (k) => rank.get(k) ?? 0));
    for (const k of kids) {
      if (seen.has(k.id)) continue;
      seen.add(k.id);
      out.push(k);
      walk(k.id);
    }
  };
  walk(id);
  return out;
}

/** The parent chain of `id`, nearest first. Stops at a missing parent or a cycle. */
export function ancestors(store: StoreLike, id: string): Item[] {
  const out: Item[] = [];
  const seen = new Set<string>([id]);
  let cur = store.getItem(id);
  while (cur?.parent) {
    const p = store.getItem(cur.parent.id);
    if (!p || seen.has(p.id)) break;
    seen.add(p.id);
    out.push(p);
    cur = p;
  }
  return out;
}

/** Nesting depth: 0 for a top-level item. */
export const depthOf = (store: StoreLike, id: string): number => ancestors(store, id).length;

/** Z-order of items with no parent (or whose parent is missing), bottom first. */
export function topLevelOrder(store: StoreLike): string[] {
  return store.getOrder().filter((id) => {
    const it = store.getItem(id);
    return !!it && (!it.parent || !store.getItem(it.parent.id));
  });
}

/** Remove ops for `ids` and, when `cascade` says so for an item, its descendants (children first). */
export function removeOps(store: StoreLike, ids: string[], cascade: (item: Item) => boolean = () => true): Op[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const it = store.getItem(id);
    if (!it || seen.has(id)) continue;
    if (cascade(it))
      for (const d of descendants(store, id).reverse())
        if (!seen.has(d.id)) {
          seen.add(d.id);
          out.push(d.id);
        }
    seen.add(id);
    out.push(id);
  }
  return out.map((id) => ({ op: 'remove', id }));
}
