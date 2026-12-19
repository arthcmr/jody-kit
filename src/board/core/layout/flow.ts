/**
 * `flow` layout: the Links card (links/links.js). Members are children `parent = { id: setId, order }`; they line up
 * in rows in order and the set grows to fit, never under the height the user set (`sized.h`). New in the kit: a drop
 * highlight with an insertion line while dragging over the set, and reorder by drop position.
 */
import type { Box, DropCtx, DropPreview, DropTarget, ExternalPayload, Item, NestSpec, Op, Point } from '../types';
import { OpList, boxOf, byOrder, cleanRef, insideIncl, midOf, writeRef } from './rect';
import { indexAt, insertionLine } from './sortable';

/** links.js:12. `minW` is unused in jody-app; the resize minimum is LINKS_MIN. */
export const SET = {
  pad: 24,
  head: 76,
  headNarrow: 124,
  gap: 20,
  gapCompact: 12,
  minW: 680,
  minH: 300,
  cardW: 300,
} as const;
export type LinkView = 'gallery' | 'summary' | 'compact';
/** Member size per view (links.js:14-16; LinkViews.jsx). */
export const VIEW_W: Record<LinkView, number> = { gallery: 300, summary: 300, compact: 260 };
export const VIEW_H: Record<LinkView, number> = { gallery: 330, summary: 124, compact: 46 };
/** Resize minimum (cursors/engine.js:45, ZoneHandles.jsx:151-162). */
export const LINKS_MIN = { w: 360, h: 200 } as const;
/** A new set: room for six gallery cards, three to a row (links.js:43-44): 988 x 780. */
export const LINKS_DEFAULT = {
  w: SET.pad * 2 + SET.cardW * 3 + SET.gap * 2,
  h: SET.head + VIEW_H.gallery * 2 + SET.gap + SET.pad,
} as const;
/** Types that never join a set (links.js:106). */
export const FLOW_SKIP: readonly string[] = ['linkset', 'frame', 'matrix', 'archive', 'edge', 'sticker'];

interface SetData {
  view?: LinkView;
  narrowHead?: boolean;
  title?: string;
}
const dataOf = (set: Item) => set.data as SetData;
export const viewOf = (set: Item): LinkView => dataOf(set).view || 'gallery';
export const gapOf = (set: Item): number => (viewOf(set) === 'compact' ? SET.gapCompact : SET.gap);
export const headOf = (set: Item): number => (dataOf(set).narrowHead ? SET.headNarrow : SET.head);
/** "Links" (sets named "Relevant links" before D-47 read as Links; links.js:21). */
export const setTitle = (set: Item): string => {
  const t = dataOf(set).title;
  return !t || t === 'Relevant links' ? 'Links' : t;
};

export interface FlowResult {
  /** Rounded top-left of each member. */
  at: Record<string, Point>;
  /** The set's height after the flow (never under `SET.minH` or the user-set height). */
  h: number;
}

/**
 * Flows `members` (in order) inside `box` (links.js `relayout`, :60-81). `userH` is the height the user set, if any.
 */
export function flowLayout(
  box: Box,
  members: Array<{ id: string; w?: number; h?: number }>,
  opts: { gap?: number; head?: number; userH?: number } = {},
): FlowResult {
  const G = opts.gap ?? SET.gap;
  const head = opts.head ?? SET.head;
  let x = box.x + SET.pad;
  let y = box.y + head;
  let row = 0;
  const at: Record<string, Point> = {};
  for (const o of members) {
    const w = o.w || SET.cardW;
    if (x + w > box.x + box.w - SET.pad + 0.5 && x > box.x + SET.pad) {
      x = box.x + SET.pad;
      y += row + G;
      row = 0;
    }
    at[o.id] = { x: Math.round(x), y: Math.round(y) };
    x += w + G;
    row = Math.max(row, o.h || 120);
  }
  return { at, h: Math.max(SET.minH, opts.userH || 0, Math.round(y + row + SET.pad - box.y)) };
}

const userH = (set: Item): number | undefined => (set.sized?.h ? set.h : undefined);
const optsOf = (set: Item) => ({ gap: gapOf(set), head: headOf(set), userH: userH(set) });

/** Slots of members in order (for the insertion index and line). */
export function flowSlots(set: Item, box: Box, members: Item[]): Box[] {
  const r = flowLayout(box, members, optsOf(set));
  return members.map((m) => ({ ...r.at[m.id]!, w: m.w || SET.cardW, h: m.h || 120 }));
}

/** True when a set takes this item now: not docked, not a container, its middle inside the set (links.js:98-107). */
export function absorbs(set: Item, item: Item): boolean {
  if (set.dock || item.dock || item.id === set.id || FLOW_SKIP.includes(item.type)) return false;
  return insideIncl(midOf(item), boxOf(set));
}

/**
 * Positions for the members (in order) and the set's height at `box` (default: the set's own). `force` ids are
 * always written. Children may carry pending refs.
 */
export function flowLayoutOps(
  set: Item,
  members: Item[],
  box: Box = boxOf(set),
  orig?: Map<string, Item>,
  force: Set<string> = new Set(),
): Op[] {
  const list = new OpList();
  const r = flowLayout(box, members, optsOf(set));
  for (const m of members) {
    const p = r.at[m.id]!;
    const was = orig?.get(m.id) || m;
    if (force.has(m.id) || p.x !== was.x || p.y !== was.y || was.rot) list.patch(m.id, { x: p.x, y: p.y, rot: 0 });
  }
  if (r.h !== set.h) list.patch(set.id, { h: r.h });
  return list.ops();
}

/** `ResizeCap.reflow` for sets: members follow the new width live. */
export function flowReflow(item: Item, next: Box, ctx: Pick<DropCtx, 'childrenOf'>): Op[] {
  const set = { ...item, ...next };
  return flowLayoutOps(set, ctx.childrenOf(item.id).slice().sort(byOrder), next);
}

/** Ops for `dragged` joining (or moving inside) a set at `index` (default: last). Orders stay dense. */
export function flowDropOps(
  set: Item,
  dragged: Item[],
  index: number | undefined,
  ctx: Pick<DropCtx, 'childrenOf'>,
): Op[] {
  const ids = new Set(dragged.map((d) => d.id));
  const kids = ctx.childrenOf(set.id).slice().sort(byOrder);
  const keep = kids.filter((k) => !ids.has(k.id));
  const at = Math.max(0, Math.min(index ?? keep.length, keep.length));
  const next = [...keep.slice(0, at), ...dragged, ...keep.slice(at)];
  const list = new OpList();
  next.forEach((o, k) => writeRef(list, o, cleanRef({ id: set.id, order: k })));
  list.push(...flowLayoutOps(set, next, boxOf(set), new Map(kids.map((k) => [k.id, k])), ids));
  return list.ops();
}

/** Ops for a member dragged out: it leaves, the rest close up. */
export function flowOutOps(set: Item, item: Item, ctx: Pick<DropCtx, 'childrenOf'>): Op[] {
  const list = new OpList();
  writeRef(list, item, null);
  const rest = ctx
    .childrenOf(set.id)
    .filter((k) => k.id !== item.id)
    .sort(byOrder);
  rest.forEach((o, k) => writeRef(list, o, cleanRef({ ...o.parent!, id: set.id, order: k })));
  list.push(...flowLayoutOps(set, rest));
  return list.ops();
}

/** Moves a member to `index` (reorder by drag inside the set). */
export const flowReorderOps = (set: Item, item: Item, index: number, ctx: Pick<DropCtx, 'childrenOf'>): Op[] =>
  flowDropOps(set, [item], index, ctx);

/** Shows the set as Gallery, Summary or Compact: link members take that view's size, and the set lines up (links.js:185-194). */
export function flowViewOps(set: Item, view: LinkView, members: Item[], linkTypes: readonly string[] = ['link']): Op[] {
  if (viewOf(set) === view) return [];
  const list = new OpList();
  list.patch(set.id, undefined, { view });
  const next = { ...set, data: { ...set.data, view } };
  const sized = members
    .slice()
    .sort(byOrder)
    .map((m) => (linkTypes.includes(m.type) ? { ...m, w: VIEW_W[view], h: VIEW_H[view] } : m));
  for (const m of sized) if (linkTypes.includes(m.type)) list.patch(m.id, { w: m.w, h: m.h });
  list.push(...flowLayoutOps(next, sized, boxOf(set), new Map(members.map((m) => [m.id, m]))));
  return list.ops();
}

/** Normalises a typed or pasted URL (links.js:30-39): adds https:// when missing; '' when it is not a URL. */
export function normalizeUrl(raw: unknown): string {
  let u = String(raw ?? '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    return new URL(u).href;
  } catch {
    return '';
  }
}

export interface FlowSpec {
  /** Pill text. Default `Drop in ${title}` ("Drop in Links"). */
  label?: (set: Item) => string;
  /** Kinds the set takes. Default: anything that is not a container. */
  accepts?: string[];
  /** Makes a new link item for an external URL (external drops and pastes). Without it, URLs are refused. */
  makeItem?: (type: string, data: Record<string, unknown>) => Item;
}

/**
 * Ops adding `urls` to a set as new link items (links.js `addLinks`): normalised, no doubles with what is already
 * there, sized for the set's view, appended in order.
 */
export function flowAddLinksOps(
  set: Item,
  urls: Array<string | { url: string; title?: string }>,
  members: Item[],
  makeItem: NonNullable<FlowSpec['makeItem']>,
): Op[] {
  const have = new Set(members.map((m) => (m.data as { url?: string }).url).filter(Boolean));
  const view = viewOf(set);
  const added: Item[] = [];
  for (const l of urls) {
    const src = typeof l === 'string' ? { url: l } : l;
    const url = normalizeUrl(src.url);
    if (!url || have.has(url)) continue;
    have.add(url);
    const it = makeItem('link', { url, ...(src.title ? { title: src.title } : {}) });
    added.push({ ...it, x: set.x + SET.pad, y: set.y + headOf(set), w: VIEW_W[view], h: VIEW_H[view] });
  }
  if (!added.length) return [];
  const ordered = [...members.slice().sort(byOrder), ...added];
  const out: Op[] = added.map((it, k) => ({
    op: 'add',
    item: { ...it, parent: { id: set.id, order: members.length + k } },
  }));
  const list = new OpList();
  ordered
    .slice(0, members.length)
    .forEach((o, k) => writeRef(list, o, cleanRef({ ...o.parent!, id: set.id, order: k })));
  // positions of new items go into their add ops
  const lay = flowLayout(boxOf(set), ordered, optsOf(set));
  for (const op of out) if (op.op === 'add') Object.assign(op.item, lay.at[op.item.id], { rot: 0 });
  list.push(...flowLayoutOps(set, ordered.slice(0, members.length)).filter((o) => o.op !== 'patch' || o.id !== set.id));
  if (lay.h !== set.h) list.patch(set.id, { h: lay.h });
  return [...out, ...list.ops()];
}

/** The Links drop target: absorb by middle, highlight with an insertion line and "Drop in Links". */
export function flowDropTarget(spec: FlowSpec = {}): DropTarget {
  const label = spec.label || ((s: Item) => `Drop in ${setTitle(s)}`);
  return {
    accepts: (dragged, ctx) =>
      !ctx.target.dock &&
      dragged.length > 0 &&
      dragged.every(
        (d) =>
          d.id !== ctx.target.id &&
          !d.dock &&
          !FLOW_SKIP.includes(d.type) &&
          (!spec.accepts || ctx.kindsOf(d).some((k) => spec.accepts!.includes(k))),
      ),
    over(dragged, at, ctx): DropPreview | null {
      const set = ctx.target;
      const box = boxOf(set);
      if (set.dock || !insideIncl(at, box)) return null;
      const ids = new Set(dragged.map((d) => d.id));
      const keep = ctx
        .childrenOf(set.id)
        .filter((k) => !ids.has(k.id))
        .sort(byOrder);
      const slots = flowSlots(set, box, keep);
      const index = indexAt(slots, at);
      const lead = dragged[0];
      return {
        rect: box,
        label: label(set),
        tone: 'accept',
        index,
        line: insertionLine(
          slots,
          index,
          gapOf(set),
          { x: box.x + SET.pad, y: box.y + headOf(set) },
          lead?.h || VIEW_H[viewOf(set)],
        ),
      };
    },
    drop(dragged, at, ctx) {
      const set = ctx.target;
      const ids = new Set(dragged.map((d) => d.id));
      const keep = ctx
        .childrenOf(set.id)
        .filter((k) => !ids.has(k.id))
        .sort(byOrder);
      return flowDropOps(set, dragged, indexAt(flowSlots(set, boxOf(set), keep), at), ctx);
    },
    out: (item, ctx) => flowOutOps(ctx.target, item, ctx),
    external(payload: ExternalPayload, at, ctx) {
      if (!spec.makeItem || ctx.target.dock || !payload.urls?.length || !insideIncl(at, boxOf(ctx.target))) return null;
      const ops = flowAddLinksOps(ctx.target, payload.urls, ctx.childrenOf(ctx.target.id), spec.makeItem);
      return ops.length ? ops : null;
    },
  };
}

/** Nest spec for sets: members flow in order, move with the set, and stay on the board when it is deleted. */
export const flowNest: NestSpec = {
  accepts: (c) => !FLOW_SKIP.includes(c.type),
  layout: 'flow',
  maxDepth: 1,
  carry: true,
  cascadeDelete: false,
};
