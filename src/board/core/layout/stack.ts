/**
 * `stack` layout: sub-notes (board/steps.js, board/stepsCore.js) on `parent = { id, order }`. Steps sit in a column
 * under their parent, a little in from its left edge, and move with it. Generalised: any card can be the parent
 * (`stackNest(opts)`), and nesting depth comes from settings (`maxNestDepth`, default 1 as today).
 */
import type { Box, DropCtx, DropPreview, DropTarget, Item, NestSpec, Op, Point, Rollup } from '../types';
import { OpList, boxOf, byOrder, cleanRef, writeRef } from './rect';
import { insertionLineVertical } from './sortable';
import { mainNoteOps } from '../place/clip';

/** stepsCore.js:7-9. */
export const MAIN = { w: 160, h: 112 } as const;
export const SMALL = { w: 160, h: 44 } as const;
export const STEP = { h: 44, gap: 6, indent: 18, top: 8 } as const;
/** Smallest step width (stepsCore.js:29). */
export const STEP_MIN_W = 80;
/** Margin around a parent that still counts as "drop to nest" (stepsCore.js:53; settings.nestMargin). */
export const NEST_MARGIN = 12;

/** Where step `i` of parent box `p` goes (stepsCore.js:28-30). */
export function stackSlot(p: Box, i: number): Box {
  return {
    x: p.x + STEP.indent,
    y: p.y + p.h + STEP.top + i * (STEP.h + STEP.gap),
    w: Math.max(STEP_MIN_W, p.w - STEP.indent),
    h: STEP.h,
  };
}

/** Height of a parent's open column of `n` steps (0 when folded or empty; stepsCore.js:32-36). */
export const stackHeight = (n: number, folded = false): number =>
  folded || !n ? 0 : STEP.top + n * (STEP.h + STEP.gap) - STEP.gap;

/** Steps of a parent among `items`, in order (stepsCore.js:15-19). */
export function stepsOf(items: Iterable<Item>, id: string): Item[] {
  const out: Item[] = [];
  for (const o of items) if (o.parent?.id === id) out.push(o);
  return out.sort((a, b) => (a.parent?.order ?? 0) - (b.parent?.order ?? 0) || a.y - b.y);
}

const isDone = (o: Item) => !!(o.data as { done?: boolean }).done;

/** "done of total" (stepsCore.js:21-26 as numbers). */
export function stackRollup(children: Item[]): Rollup {
  return { done: children.filter(isDone).length, total: children.length };
}

/** "1 of 3 done" when open; "3 steps · 1 done" when folded (Sticky.jsx:166-174). */
export function rollupLabel(r: Rollup, folded = false): string {
  return folded ? `${r.total} step${r.total === 1 ? '' : 's'} · ${r.done} done` : `${r.done} of ${r.total} done`;
}

/** Number of ancestors of `item` (0 for a top-level card). Stops on cycles. */
export function nestDepth(item: Item, getItem: (id: string) => Item | undefined): number {
  let d = 0;
  const seen = new Set<string>([item.id]);
  let p = item.parent?.id;
  while (p && !seen.has(p)) {
    seen.add(p);
    d++;
    p = getItem(p)?.parent?.id;
  }
  return d;
}

/** Levels below `item` (0 when it has no children). */
export function nestHeight(item: Item, childrenOf: (id: string) => Item[], seen = new Set<string>()): number {
  if (seen.has(item.id)) return 0;
  seen.add(item.id);
  let h = 0;
  for (const c of childrenOf(item.id)) h = Math.max(h, 1 + nestHeight(c, childrenOf, seen));
  return h;
}

/** True when `a` is `b` or one of its ancestors. */
export function isAncestor(a: string, b: Item, getItem: (id: string) => Item | undefined): boolean {
  const seen = new Set<string>();
  let cur: Item | undefined = b;
  while (cur && !seen.has(cur.id)) {
    if (cur.id === a) return true;
    seen.add(cur.id);
    cur = cur.parent ? getItem(cur.parent.id) : undefined;
  }
  return false;
}

export interface StackOpts {
  /** Can this item hold steps (besides the depth rule)? Default: any card. */
  holds?: (item: Item) => boolean;
  /** Can this item become a step? Default: anything. */
  accepts?: (child: Item) => boolean;
  /** Overrides `settings.maxNestDepth`. */
  maxDepth?: number;
  /** Data written on a card when it becomes a step (sticky parity: `{ size: 'small' }`). */
  adoptData?: (child: Item) => Record<string, unknown> | null;
  /** Pill texts on the drop slot (Sticky.jsx:287-297). */
  labels?: { first?: string; next?: string };
}

/** jody-app's rule (stepsCore.js:38-40): a main sticky that is not a step and not Jody's task card. */
export const stickyHolds = (o: Item): boolean => {
  const d = o.data as { size?: string; task?: unknown };
  return o.type === 'sticky' && !o.parent && d.size !== 'small' && !d.task;
};

const maxDepthOf = (opts: StackOpts, ctx?: Pick<DropCtx, 'settings'>) =>
  opts.maxDepth ?? ctx?.settings?.maxNestDepth ?? 1;

/**
 * Can `parent` hold steps under these options: allowed by `holds` and not already at the depth limit.
 * `getItem` resolves ancestors.
 */
export function canHold(
  parent: Item | undefined,
  getItem: (id: string) => Item | undefined,
  opts: StackOpts = {},
  maxDepth = opts.maxDepth ?? 1,
): boolean {
  if (!parent) return false;
  if (opts.holds && !opts.holds(parent)) return false;
  return nestDepth(parent, getItem) < maxDepth;
}

/**
 * Can `child` (with its own steps) become a step of `parent`: not itself or an ancestor, accepted, and the whole
 * subtree fits under the depth limit. At depth 1 a card that has steps does not become a step (stepsCore.js:46).
 */
export function canAdopt(
  parent: Item,
  child: Item,
  ctx: Pick<DropCtx, 'getItem' | 'childrenOf'>,
  opts: StackOpts = {},
  maxDepth = opts.maxDepth ?? 1,
): boolean {
  if (child.id === parent.id || isAncestor(child.id, parent, ctx.getItem)) return false;
  if (opts.accepts && !opts.accepts(child)) return false;
  if (!canHold(parent, ctx.getItem, opts, maxDepth)) return false;
  return nestDepth(parent, ctx.getItem) + 1 + nestHeight(child, ctx.childrenOf) <= maxDepth;
}

/** The point read for a dragged step: its middle across, the middle of its top `STEP.h` down (stepsCore.js:47). */
export const stepPoint = (o: { x: number; y: number; w?: number; h?: number }): Point => ({
  x: o.x + (o.w || 0) / 2,
  y: o.y + Math.min(o.h || 0, STEP.h) / 2,
});

/** The area over which a parent takes a drop: its box ±margin plus a column with one more slot (stepsCore.js:52-53). */
export function stackDropBox(p: Item, siblings: number, margin = NEST_MARGIN): Box {
  const colH = p.fold ? 0 : STEP.top + (siblings + 1) * (STEP.h + STEP.gap);
  return { x: p.x - margin, y: p.y - margin, w: p.w + margin * 2, h: p.h + colH + margin * 2 };
}

/**
 * Insertion index for a point over parent `p` with `n` steps (not counting the dragged one), or -1 when the point is
 * outside the drop box (stepsCore.js:54-56). Over the parent's own body: first (or last when folded).
 */
export function stackIndexAt(p: Item, n: number, mid: Point, margin = NEST_MARGIN): number {
  const b = stackDropBox(p, n, margin);
  if (mid.x < b.x || mid.x > b.x + b.w || mid.y < b.y || mid.y > b.y + b.h) return -1;
  const i =
    mid.y <= p.y + p.h
      ? p.fold
        ? n
        : 0
      : Math.round((mid.y - (p.y + p.h + STEP.top + STEP.h / 2)) / (STEP.h + STEP.gap));
  return Math.max(0, Math.min(n, i));
}

/**
 * Puts the steps of a parent in their slots (steps.js `layout`): box and dense order. `children` in order
 * (may carry pending refs); `force` ids are always written; `box` overrides the parent's box (move, resize).
 */
export function stackLayoutOps(
  parent: Item,
  children: Item[],
  box: Box = boxOf(parent),
  orig?: Map<string, Item>,
  force: Set<string> = new Set(),
): Op[] {
  const list = new OpList();
  children.forEach((s, i) => {
    const b = stackSlot(box, i);
    const was = orig?.get(s.id) || s;
    writeRef(list, was, cleanRef({ id: parent.id, order: i }));
    if (force.has(s.id) || was.x !== b.x || was.y !== b.y || was.w !== b.w || was.h !== b.h) list.patch(s.id, { ...b });
  });
  return list.ops();
}

/** `ResizeCap.reflow` (and move) for a stack parent: steps follow its new box. */
export const stackReflow = (item: Item, next: Box, ctx: Pick<DropCtx, 'childrenOf'>): Op[] =>
  stackLayoutOps(item, ctx.childrenOf(item.id).slice().sort(byOrder), next);

/**
 * Makes `child` a step of `parent` at `index` (steps.js `dock`), or moves it within its column. Its own steps come
 * along as steps of the new parent when depth allows only one level (the source's behavior). The parent unfolds.
 */
export function stackAdoptOps(
  parent: Item,
  child: Item,
  index: number | undefined,
  ctx: Pick<DropCtx, 'childrenOf' | 'getItem'>,
  opts: StackOpts = {},
): Op[] {
  const list = new OpList();
  const kids = ctx.childrenOf(parent.id).slice().sort(byOrder);
  const rest = kids.filter((s) => s.id !== child.id);
  const at = Math.max(0, Math.min(index ?? rest.length, rest.length));
  const next = [...rest.slice(0, at), child, ...rest.slice(at)];
  const own = ctx.childrenOf(child.id).slice().sort(byOrder);
  const flatten = (opts.maxDepth ?? 1) <= 1 && own.length > 0;
  if (flatten) next.push(...own);
  const adopt = opts.adoptData?.(child);
  if (adopt) list.patch(child.id, undefined, adopt);
  if (child.fold) list.patch(child.id, { fold: false });
  if (parent.fold) list.patch(parent.id, { fold: false });
  const old = child.parent?.id && child.parent.id !== parent.id ? ctx.getItem(child.parent.id) : undefined;
  list.push(
    ...stackLayoutOps(
      parent,
      next,
      boxOf(parent),
      new Map([...kids, ...own].map((k) => [k.id, k])),
      new Set([child.id]),
    ),
  );
  if (old)
    list.push(
      ...stackLayoutOps(
        old,
        ctx
          .childrenOf(old.id)
          .filter((s) => s.id !== child.id)
          .sort(byOrder),
      ),
    );
  return list.ops();
}

/**
 * A step dragged away becomes a card of its own (steps.js `undock`): ref cleared, the column closes up. D-94: it is a
 * normal note again (`mainNoteOps`: main sticky size, not small, not folded).
 */
export function stackOutOps(parent: Item, item: Item, ctx: Pick<DropCtx, 'childrenOf'>): Op[] {
  const list = new OpList();
  writeRef(list, item, null);
  for (const op of mainNoteOps(item)) if (op.op === 'patch') list.patch(op.id, op.set, op.data);
  list.push(
    ...stackLayoutOps(
      parent,
      ctx
        .childrenOf(parent.id)
        .filter((s) => s.id !== item.id)
        .sort(byOrder),
    ),
  );
  return list.ops();
}

/** Same as `stackOutOps`: take a child out of its parent onto the board. */
export const breakOutOps = stackOutOps;

/** Reorders a step to `index` in its column. */
export const stackReorderOps = (
  parent: Item,
  child: Item,
  index: number,
  ctx: Pick<DropCtx, 'childrenOf' | 'getItem'>,
): Op[] => stackAdoptOps(parent, child, index, ctx);

export interface AddStepOpts {
  /** Position (default: last). */
  index?: number;
  /** Data of the new step (text and so on). */
  data?: Record<string, unknown>;
  type?: string;
}

/**
 * A new step under `parent` (steps.js `addStep`): made with `makeItem`, placed in its slot, later steps move down,
 * the parent unfolds. The new item is the first op ('add').
 */
export function addStepOps(
  parent: Item,
  children: Item[],
  makeItem: (type: string, data: Record<string, unknown>) => Item,
  opts: AddStepOpts = {},
): Op[] {
  const kids = children.slice().sort(byOrder);
  const at = Math.max(0, Math.min(opts.index ?? kids.length, kids.length));
  const base = makeItem(opts.type || parent.type, opts.data || {});
  const item: Item = { ...base, ...stackSlot(boxOf(parent), at), parent: { id: parent.id, order: at } };
  const list = new OpList();
  if (parent.fold) list.patch(parent.id, { fold: false });
  const next = [...kids.slice(0, at), item, ...kids.slice(at)];
  list.push(...stackLayoutOps(parent, next).filter((o) => o.op !== 'patch' || o.id !== item.id));
  return [{ op: 'add', item }, ...list.ops()];
}

/** Several steps at once, appended (steps.js `addSteps`, Jody's breakdown). */
export function addStepsOps(
  parent: Item,
  children: Item[],
  texts: string[],
  makeItem: (type: string, data: Record<string, unknown>) => Item,
  type = parent.type,
): Op[] {
  const out: Op[] = [];
  let kids = children.slice().sort(byOrder);
  for (const t of texts) {
    const ops = addStepOps(parent, kids, makeItem, { data: { text: t }, type });
    const add = ops[0] as Extract<Op, { op: 'add' }>;
    out.push(add);
    kids = [...kids, add.item];
  }
  if (parent.fold && texts.length) out.push({ op: 'patch', id: parent.id, set: { fold: false } });
  return out;
}

/** Enter in a step adds the next one right after it (D-70). */
export function nextStepOps(
  step: Item,
  ctx: Pick<DropCtx, 'getItem' | 'childrenOf'>,
  makeItem: (type: string, data: Record<string, unknown>) => Item,
  data: Record<string, unknown> = {},
): Op[] {
  const p = step.parent ? ctx.getItem(step.parent.id) : undefined;
  if (!p) return [];
  const kids = ctx.childrenOf(p.id).slice().sort(byOrder);
  const i = kids.findIndex((k) => k.id === step.id);
  return addStepOps(p, kids, makeItem, { index: i + 1, data, type: step.type });
}

/** Folds the steps away or opens them (steps.js `setFold`); opening lines them up again. */
export function foldOps(parent: Item, fold: boolean, children: Item[]): Op[] {
  const out: Op[] = [{ op: 'patch', id: parent.id, set: { fold } }];
  if (!fold) out.push(...stackLayoutOps(parent, children.slice().sort(byOrder)));
  return out;
}

/** True when an ancestor of `item` is folded (its steps are hidden, the rollup stays). */
export function hiddenByFold(item: Item, getItem: (id: string) => Item | undefined): boolean {
  const seen = new Set<string>();
  let p = item.parent ? getItem(item.parent.id) : undefined;
  while (p && !seen.has(p.id)) {
    if (p.fold) return true;
    seen.add(p.id);
    p = p.parent ? getItem(p.parent.id) : undefined;
  }
  return false;
}

/**
 * Deleting cards deletes their steps too (steps.js `removeWithSteps`), and the columns they leave close up.
 * Returns remove ops for every id and descendant, then the parents' re-layout.
 */
export function removeWithStepsOps(ids: string[], ctx: Pick<DropCtx, 'getItem' | 'childrenOf'>): Op[] {
  const all = new Set<string>();
  const walk = (id: string) => {
    if (all.has(id)) return;
    all.add(id);
    for (const c of ctx.childrenOf(id)) walk(c.id);
  };
  ids.forEach(walk);
  const out: Op[] = [...all].map((id) => ({ op: 'remove', id }));
  const parents = new Set<string>();
  for (const id of all) {
    const p = ctx.getItem(id)?.parent?.id;
    if (p && !all.has(p)) parents.add(p);
  }
  for (const pid of parents) {
    const p = ctx.getItem(pid);
    if (p)
      out.push(
        ...stackLayoutOps(
          p,
          ctx
            .childrenOf(pid)
            .filter((c) => !all.has(c.id))
            .sort(byOrder),
        ),
      );
  }
  return out;
}

/** Done toggle on a step. */
export const toggleDoneOps = (step: Item): Op[] => [
  { op: 'patch', id: step.id, set: {}, data: { done: !isDone(step) } },
];

/**
 * Which parent (and slot) a dragged card is over (stepsCore.js `dropTarget`), among `parents`. `dragged` carries its
 * released box. Returns null when none takes it.
 */
export function stackTargetAt(
  parents: Item[],
  dragged: Item,
  ctx: Pick<DropCtx, 'getItem' | 'childrenOf' | 'settings'>,
  opts: StackOpts = {},
  carry: string[] = [dragged.id],
): { parent: string; index: number } | null {
  const max = maxDepthOf(opts, ctx);
  const skip = new Set(carry);
  const mid = stepPoint(dragged);
  for (const p of parents) {
    if (skip.has(p.id) || !canAdopt(p, dragged, ctx, opts, max)) continue;
    const n = ctx.childrenOf(p.id).filter((s) => s.id !== dragged.id).length;
    const i = stackIndexAt(p, n, mid, ctx.settings?.nestMargin ?? NEST_MARGIN);
    if (i >= 0) return { parent: p.id, index: i };
  }
  return null;
}

/** The sub-note drop target for a parent: parent box + margin, dashed slot at the insertion index. */
export function stackDropTarget(opts: StackOpts = {}): DropTarget {
  const lead = (dragged: Item[]) => (dragged.length === 1 ? dragged[0] : undefined);
  const indexFor = (dragged: Item[], ctx: DropCtx) => {
    const d = lead(dragged)!;
    const n = ctx.childrenOf(ctx.target.id).filter((s) => s.id !== d.id).length;
    return { n, i: stackIndexAt(ctx.target, n, stepPoint(d), ctx.settings?.nestMargin ?? NEST_MARGIN) };
  };
  return {
    accepts(dragged, ctx) {
      const d = lead(dragged);
      return !!d && canAdopt(ctx.target, d, ctx, opts, maxDepthOf(opts, ctx));
    },
    over(dragged, _at, ctx): DropPreview | null {
      const { n, i } = indexFor(dragged, ctx);
      if (i < 0) return null;
      const box = boxOf(ctx.target);
      const slots = Array.from({ length: n }, (_, k) => stackSlot(box, k));
      return {
        rect: stackSlot(box, i),
        index: i,
        tone: 'accept',
        label: n ? (opts.labels?.next ?? 'Drop to add a step') : (opts.labels?.first ?? 'Drop to make it a step'),
        line: insertionLineVertical(slots, i, STEP.gap, stackSlot(box, 0)),
      };
    },
    drop(dragged, _at, ctx) {
      const { i } = indexFor(dragged, ctx);
      return stackAdoptOps(ctx.target, lead(dragged)!, i < 0 ? undefined : i, ctx, {
        ...opts,
        maxDepth: maxDepthOf(opts, ctx),
      });
    },
    out: (item, ctx) => stackOutOps(ctx.target, item, ctx),
  };
}

/** Nest spec for any card holding sub-notes. */
export function stackNest(opts: StackOpts = {}): NestSpec {
  return {
    accepts: opts.accepts || (() => true),
    layout: 'stack',
    maxDepth: opts.maxDepth ?? 1,
    rollup: stackRollup,
    carry: true,
    cascadeDelete: true,
    fold: true,
  };
}
