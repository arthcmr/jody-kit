/**
 * Generic parent and children helpers (04 section 7) on top of the layouts: which spec applies, depth checks,
 * re-parenting, re-layout by layout kind, rollups, carry and cascade delete.
 */
import type { Box, Capabilities, DropCtx, Item, NestSpec, Op, ParentRef, Rollup } from '../types';
import { cellsLayoutOps, frameModelOf, type FrameModel } from '../layout/cells';
import { flowLayoutOps } from '../layout/flow';
import { OpList, boxOf, byOrder, cleanRef, insideStrict, midOf, writeRef } from '../layout/rect';
import { nestDepth, nestHeight, isAncestor, stackLayoutOps } from '../layout/stack';

/** The nest spec of an item's resolved capabilities, or null. */
export const nestSpecOf = (caps: Capabilities | undefined | null): NestSpec | null => caps?.nest ?? null;

/** Does `spec` take this child type? */
export function specAccepts(spec: NestSpec, child: Item): boolean {
  return Array.isArray(spec.accepts) ? spec.accepts.includes(child.type) : spec.accepts(child);
}

/** Effective depth limit: the spec's, capped by settings (`maxNestDepth`), default 1. */
export const maxDepthFor = (spec: NestSpec, settingsMax?: number): number =>
  Math.min(spec.maxDepth ?? 1, settingsMax ?? Infinity);

/**
 * Can `child` (and its subtree) nest under `parent`: accepted type, no cycle, and depth within the limit
 * (depth of the parent + 1 + levels under the child).
 */
export function canNest(
  child: Item,
  parent: Item,
  spec: NestSpec,
  ctx: Pick<DropCtx, 'getItem' | 'childrenOf'>,
  settingsMax?: number,
): boolean {
  if (child.id === parent.id || isAncestor(child.id, parent, ctx.getItem)) return false;
  if (!specAccepts(spec, child)) return false;
  return nestDepth(parent, ctx.getItem) + 1 + nestHeight(child, ctx.childrenOf) <= maxDepthFor(spec, settingsMax);
}

/**
 * Sets (or clears, with `parent` null) a child's parent ref. Orders are not renumbered here: follow with
 * `relayoutChildren` for the old and new parent.
 */
export function reparentOps(child: Item, parent: Item | null, slot?: string | number, order?: number): Op[] {
  const list = new OpList();
  const ref: ParentRef | null = parent
    ? cleanRef({ id: parent.id, ...(slot !== undefined ? { slot } : {}), ...(order !== undefined ? { order } : {}) })
    : null;
  writeRef(list, child, ref);
  return list.ops();
}

export interface RelayoutOpts {
  /** Box to lay out against (default: the parent's own). */
  box?: Box;
  /** Frame model for `cells` (default: read from the parent's data). */
  model?: FrameModel;
}

/** Re-lays out `children` (in order) of `parent` with the layout its spec names. `free` writes nothing. */
export function relayoutChildren(parent: Item, children: Item[], spec: NestSpec, opts: RelayoutOpts = {}): Op[] {
  const kids = children.slice().sort(byOrder);
  const box = opts.box || boxOf(parent);
  switch (spec.layout) {
    case 'stack':
      return stackLayoutOps(parent, kids, box);
    case 'flow':
      return flowLayoutOps({ ...parent, ...box }, kids, box);
    case 'cells':
      return cellsLayoutOps(box, opts.model || frameModelOf(parent), kids, boxOf(parent));
    default:
      return [];
  }
}

/** Default rollup: children with `data.done` (or `data.faded`). */
export function defaultRollup(children: Item[]): Rollup {
  const d = children.filter((c) => {
    const x = c.data as { done?: boolean; faded?: boolean };
    return x.done || x.faded;
  }).length;
  return { done: d, total: children.length };
}

/** A parent's rollup (the spec's, else the default), or undefined when it has no children. */
export function rollupOf(children: Item[], spec: NestSpec | null): Rollup | undefined {
  if (!children.length) return undefined;
  return spec?.rollup ? spec.rollup(children) : defaultRollup(children);
}

/** Dense order ops for children after a remove or reorder: 0..n-1 in their current order, per slot. */
export function densifyOps(parentId: string, children: Item[]): Op[] {
  const list = new OpList();
  const bySlot = new Map<string | number | undefined, Item[]>();
  for (const c of children) bySlot.set(c.parent?.slot, [...(bySlot.get(c.parent?.slot) || []), c]);
  for (const [, l] of bySlot)
    l.sort(byOrder).forEach((c, k) => writeRef(list, c, cleanRef({ ...c.parent!, id: parentId, order: k })));
  return list.ops();
}

/**
 * Ids that move with `roots`: every descendant whose parent's spec carries (stored membership), plus geometric
 * members of `free` parents found by `geometric(parent)`.
 */
export function carryIds(
  roots: readonly string[],
  ctx: Pick<DropCtx, 'childrenOf' | 'getItem'>,
  specOf: (item: Item) => NestSpec | null,
  geometric?: (parent: Item) => Item[],
): string[] {
  const out = new Set<string>();
  const walk = (id: string) => {
    if (out.has(id)) return;
    out.add(id);
    const it = ctx.getItem(id);
    if (!it) return;
    const spec = specOf(it);
    if (!spec?.carry) return;
    for (const c of ctx.childrenOf(id)) walk(c.id);
    if (spec.geometric && geometric) for (const c of geometric(it)) walk(c.id);
  };
  roots.forEach(walk);
  return [...out];
}

/** Ids removed with `ids`: descendants of parents whose spec cascades. */
export function cascadeIds(
  ids: readonly string[],
  ctx: Pick<DropCtx, 'childrenOf' | 'getItem'>,
  specOf: (item: Item) => NestSpec | null,
): string[] {
  const out = new Set<string>();
  const walk = (id: string) => {
    if (out.has(id)) return;
    out.add(id);
    const it = ctx.getItem(id);
    if (it && specOf(it)?.cascadeDelete) for (const c of ctx.childrenOf(id)) walk(c.id);
  };
  ids.forEach(walk);
  return [...out];
}

/**
 * Removing items: remove ops for the cascade, refs cleared on children that stay (non-cascading parents, such as a
 * Links set whose links stay on the board), and the remaining siblings re-laid out.
 */
export function nestRemoveOps(
  ids: readonly string[],
  ctx: Pick<DropCtx, 'childrenOf' | 'getItem'>,
  specOf: (item: Item) => NestSpec | null,
): Op[] {
  const gone = new Set(cascadeIds(ids, ctx, specOf));
  const list = new OpList();
  for (const id of gone) list.push({ op: 'remove', id });
  for (const id of gone) for (const c of ctx.childrenOf(id)) if (!gone.has(c.id)) writeRef(list, c, null);
  const parents = new Set<string>();
  for (const id of gone) {
    const p = ctx.getItem(id)?.parent?.id;
    if (p && !gone.has(p)) parents.add(p);
  }
  for (const pid of parents) {
    const p = ctx.getItem(pid);
    const spec = p && specOf(p);
    if (!p || !spec) continue;
    const rest = ctx.childrenOf(pid).filter((c) => !gone.has(c.id));
    list.push(...densifyOps(pid, rest));
    const dense = rest.sort(byOrder).map((c, k) => ({ ...c, parent: { ...c.parent!, order: k } }));
    list.push(...relayoutChildren(p, dense, spec));
  }
  return list.ops();
}

/** Geometric members of a container: middle strictly inside its box (Section rule). */
export const geometricMembers = (container: Item, items: Iterable<Item>, skip: readonly string[] = []): Item[] =>
  [...items].filter((o) => o.id !== container.id && !skip.includes(o.type) && insideStrict(midOf(o), boxOf(container)));

/** True when an ancestor of `item` is folded and its spec allows folding. */
export function foldedAway(
  item: Item,
  getItem: (id: string) => Item | undefined,
  specOf: (item: Item) => NestSpec | null,
): boolean {
  const seen = new Set<string>();
  let p = item.parent ? getItem(item.parent.id) : undefined;
  while (p && !seen.has(p.id)) {
    if (p.fold && specOf(p)?.fold) return true;
    seen.add(p.id);
    p = p.parent ? getItem(p.parent.id) : undefined;
  }
  return false;
}
