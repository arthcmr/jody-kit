/**
 * The drop-into runner (04 section 6). Containers declare a `DropTarget`; this finds the one under the dragged card,
 * asks it for a preview while hovering, and builds the single transaction on release: the old parent's `out` for each
 * card that leaves, then the new target's `drop`. Pure: no store writes, no DOM.
 */
import type { Box, DropCtx, DropPreview, DropTarget, ExternalPayload, Intent, Item, Op, Point } from '../types';
import { boxOf, insideIncl, mergeOps, midOf } from '../layout/rect';

/** A container that can take drops, with its current item. */
export interface DropCandidate {
  item: Item;
  target: DropTarget;
}

/** The container a drop would go into, and what it shows. */
export interface DropHit {
  item: Item;
  target: DropTarget;
  ctx: DropCtx;
  preview: DropPreview;
}

/** The middle of the card being dragged (the point every container hit-tests against). */
export const dragMiddle = (item: { x: number; y: number; w?: number; h?: number }): Point => midOf(item);

/**
 * The cards that are dropped on their own: drops skip cards whose parent is also being dragged (they are carried
 * with it, Board.jsx `loose`).
 */
export function looseOf(dragged: Item[]): Item[] {
  const ids = new Set(dragged.map((d) => d.id));
  return dragged.filter((d) => !d.parent || !ids.has(d.parent.id));
}

/** True when `id` is `item` or one of its ancestors (no dropping a card into its own child). */
function isAncestorOf(id: string, item: Item, getItem: (id: string) => Item | undefined): boolean {
  const seen = new Set<string>();
  let cur: Item | undefined = item;
  while (cur && !seen.has(cur.id)) {
    if (cur.id === id) return true;
    seen.add(cur.id);
    cur = cur.parent ? getItem(cur.parent.id) : undefined;
  }
  return false;
}

/**
 * The topmost container under `at` (the dragged card's middle) that accepts the dragged cards.
 * `candidates` are in z-order, bottom first. A target with `over` is hit-tested by it (null refuses, which lets a
 * target have a larger area than its box, as sub-notes do); one without is hit-tested by its box.
 * Dragged cards, and containers inside a dragged card, are skipped.
 */
export function findDropTarget(
  dragged: Item[],
  at: Point,
  candidates: readonly DropCandidate[],
  ctxFor: (target: Item) => DropCtx,
): DropHit | null {
  const loose = looseOf(dragged);
  if (!loose.length) return null;
  const ids = new Set(dragged.map((d) => d.id));
  for (let k = candidates.length - 1; k >= 0; k--) {
    const c = candidates[k]!;
    if (ids.has(c.item.id)) continue;
    const ctx = ctxFor(c.item);
    if (dragged.some((d) => isAncestorOf(d.id, c.item, ctx.getItem))) continue;
    if (!c.target.accepts(loose, ctx)) continue;
    let preview: DropPreview | null;
    if (c.target.over) preview = c.target.over(loose, at, ctx);
    else preview = insideIncl(at, boxOf(c.item)) ? {} : null;
    if (!preview) continue;
    return { item: c.item, target: c.target, ctx, preview: { rect: boxOf(c.item), ...preview } };
  }
  return null;
}

/** What releasing now would do, as a gesture intent (or null). */
export function previewDrop(
  dragged: Item[],
  at: Point,
  candidates: readonly DropCandidate[],
  ctxFor: (target: Item) => DropCtx,
): Extract<Intent, { kind: 'drop' }> | null {
  const hit = findDropTarget(dragged, at, candidates, ctxFor);
  return hit ? { kind: 'drop', targetId: hit.item.id, preview: hit.preview } : null;
}

export interface CommitOpts {
  getItem: (id: string) => Item | undefined;
  ctxFor: (target: Item) => DropCtx;
  /** The drop target of a container by id (to call its `out`), if it has one. */
  targetFor: (id: string) => DropTarget | undefined;
  /**
   * Extra cleanup for each loose card, after `out` (for relations not stored in `parent`, such as a calendar date).
   * `next` is the container it lands in, or null.
   */
  leave?: (item: Item, next: Item | null) => Op[];
}

/**
 * The operations of one drop: for each loose card leaving its parent, the old parent's `out` (or just clearing the
 * ref when it has none), then the new target's `drop`. Patches to the same item merge.
 * Cards that stay in the same parent are not `out`-ed: the target's `drop` reorders them.
 */
export function commitDrop(dragged: Item[], at: Point, hit: DropHit | null, opts: CommitOpts): Op[] {
  const loose = looseOf(dragged);
  const ops: Op[] = [];
  const after: Item[] = [];
  for (const d of loose) {
    const mine: Op[] = [];
    const pid = d.parent?.id;
    if (pid && pid !== hit?.item.id) mine.push(...outOps(d, opts));
    if (opts.leave) mine.push(...opts.leave(d, hit?.item ?? null));
    ops.push(...mine);
    after.push(withPatches(d, mine));
  }
  // the target sees each card as it is after leaving (no parent, Done look cleared...), at its released box
  if (hit) ops.push(...hit.target.drop(after, at, hit.ctx));
  return mergeOps(ops);
}

/** `item` with the patches in `ops` that target it applied (`undefined` in `set` removes the field). */
function withPatches(item: Item, ops: Op[]): Item {
  let out = item;
  for (const o of ops) {
    if (o.op !== 'patch' || o.id !== item.id) continue;
    const next: Item = {
      ...out,
      ...o.set,
      x: out.x,
      y: out.y,
      w: out.w,
      h: out.h,
      data: { ...out.data, ...(o.data || {}) },
    };
    for (const k of Object.keys(o.set) as Array<keyof typeof o.set>)
      if (o.set[k] === undefined) delete (next as unknown as Record<string, unknown>)[k];
    out = next;
  }
  return out;
}

/** The old parent's cleanup for `item` leaving it. */
function outOps(item: Item, opts: CommitOpts): Op[] {
  const pid = item.parent!.id;
  const p = opts.getItem(pid);
  const t = opts.targetFor(pid);
  if (p && t?.out) return t.out(item, opts.ctxFor(p));
  return [{ op: 'patch', id: item.id, set: { parent: undefined } }];
}

/** Dragging a child out onto the open board: only its old parent's cleanup (and `leave`). */
export function dragOutOps(item: Item, opts: CommitOpts): Op[] {
  return commitDrop([item], dragMiddle(item), null, opts);
}

// ------------------------------------------------------------------------------ external payloads

/** The topmost container under `at` that takes this external payload, with its ops. */
export function findExternalTarget(
  payload: ExternalPayload,
  at: Point,
  candidates: readonly DropCandidate[],
  ctxFor: (target: Item) => DropCtx,
): { item: Item; ops: Op[] } | null {
  for (let k = candidates.length - 1; k >= 0; k--) {
    const c = candidates[k]!;
    if (!c.target.external || !insideIncl(at, boxOf(c.item))) continue;
    const ops = c.target.external(payload, at, ctxFor(c.item));
    if (ops && ops.length) return { item: c.item, ops: mergeOps(ops) };
  }
  return null;
}

// ------------------------------------------------------------------------------ helpers for widgets

export interface KindsTargetOpts {
  /** Pill text while hovering. */
  label?: string | ((target: Item) => string);
  /** Area to highlight (default: the whole target). */
  rect?: (target: Item) => Box;
  /** Cleanup when a child leaves. */
  out?: DropTarget['out'];
  /** External content. */
  external?: DropTarget['external'];
}

/**
 * The helper most widgets use: accept cards of these kinds over the whole target, highlight it, and hand the drop to
 * `drop`.
 */
export function kindsTarget(kinds: string[], drop: DropTarget['drop'], opts: KindsTargetOpts = {}): DropTarget {
  return {
    accepts: (dragged, ctx) =>
      dragged.length > 0 &&
      dragged.every((d) => d.id !== ctx.target.id && ctx.kindsOf(d).some((k) => kinds.includes(k))),
    over(_dragged, at, ctx) {
      const rect = opts.rect ? opts.rect(ctx.target) : boxOf(ctx.target);
      if (!insideIncl(at, rect)) return null;
      const label = typeof opts.label === 'function' ? opts.label(ctx.target) : opts.label;
      return { rect, tone: 'accept', ...(label ? { label } : {}) };
    },
    drop,
    ...(opts.out ? { out: opts.out } : {}),
    ...(opts.external ? { external: opts.external } : {}),
  };
}
