// Copy, cut, paste and Option-drag copies as a pure codec (D-61, D-37). Port of jody-app board/clip.js and the copy part
// of board/dragExtras.js: no clipboard API, no store, no ids from a global. The app reads and writes the system
// clipboard with `MIME` and `encodeClip`/`decodeClip`, and applies the returned ops in one transaction.
// A copy takes what sits inside it: its descendants (steps, Links members, stickers, cell cards) and, for geometric
// containers (template frames), the items whose middle is inside. Copies drop what belongs to where a thing was: dock,
// tabs, links to tasks, archive state.

import type { Item, Op, Point } from '../types';
import { MAIN } from '../layout/stack';
import { nearestFree, type FreeSpot, type PlaceBox } from './place';

export const MIME = 'application/x-jody-items';
/** Types never copied on their own (board/clip.js `NO_CLIP`). Stickers come along with their card. */
export const NO_CLIP: ReadonlySet<string> = new Set(['matrix', 'archive', 'section', 'result', 'edge', 'sticker']);
/** Types Option-drag cannot copy (board/dragExtras.js `NO_COPY`). */
export const NO_COPY: ReadonlySet<string> = new Set(['matrix', 'archive', 'section', 'result', 'edge']);
/** `data` keys that belong to where a thing was, not to the thing (board/clip.js and dragExtras.js `DROP`). */
export const DROP_DATA = [
  'task',
  'dying',
  'archived',
  'archivedIn',
  'archivedAt',
  'pdock',
  'dockH',
  'dockW',
  'tabs',
  'tab',
  'inTab',
  'pinned',
  'updated',
  'page',
  'board',
  'q',
  'zone',
  'editing',
  'cellFree',
  'anim',
  'tabg',
  'tabi',
  'tabOn',
  'labAnim',
];
/** Big things: pasted keeping clear of everything rather than at the card distance. */
export const BIG_TYPES: ReadonlySet<string> = new Set(['widget', 'frame', 'linkset', 'web']);

export interface ClipPayload {
  v: 1;
  items: Item[];
}

export interface GatherOpts {
  /** Can this item be copied on its own (default: not in NO_CLIP, not dying). */
  canClip?: (item: Item) => boolean;
  /** Containers whose contents are geometric (middle inside). Default: template frames. */
  geometric?: (item: Item) => boolean;
}

const mid = (o: Item) => ({ x: o.x + (o.w || 0) / 2, y: o.y + (o.h || 0) / 2 });
const insideOf = (o: Item, a: Item) => {
  const m = mid(o);
  return m.x > a.x && m.x < a.x + a.w && m.y > a.y && m.y < a.y + a.h;
};
const isDying = (o: Item) => !!o.data?.dying;

/** What a copy of `selection` takes, in z-order. */
export function gather(
  items: Item[] | Record<string, Item>,
  selection: string[],
  { canClip = (o) => !NO_CLIP.has(o.type) && !isDying(o), geometric = (o) => o.type === 'frame' }: GatherOpts = {},
): ClipPayload {
  const list = Array.isArray(items) ? items : Object.values(items);
  const byId = new Map(list.map((o) => [o.id, o]));
  const kids = new Map<string, Item[]>();
  for (const o of list) {
    if (!o.parent) continue;
    const k = kids.get(o.parent.id) || [];
    k.push(o);
    kids.set(o.parent.id, k);
  }
  const take = new Set<string>();
  const addTree = (id: string) => {
    for (const k of kids.get(id) || []) {
      if (take.has(k.id) || isDying(k)) continue;
      take.add(k.id);
      addTree(k.id);
    }
  };
  for (const id of selection) {
    const it = byId.get(id);
    if (!it || !canClip(it)) continue;
    take.add(id);
    addTree(id);
    if (geometric(it))
      for (const o of list)
        if (o.id !== id && !take.has(o.id) && !isDying(o) && canClip(o) && !geometric(o) && insideOf(o, it)) {
          take.add(o.id);
          addTree(o.id);
        }
  }
  return { v: 1, items: list.filter((o) => take.has(o.id)) };
}

/** Plain text for other apps: links, then titles and text, one per line. */
export function plainText(items: Item[]): string {
  return items
    .map((o) => {
      const d = o.data || {};
      const v = d.url || d.text || d.title || d.name || '';
      return typeof v === 'string' ? v : '';
    })
    .filter(Boolean)
    .join('\n')
    .slice(0, 20000);
}

/** The text/plain fallback: plain text, or "N Jody cards". */
export const clipText = (p: ClipPayload): string =>
  plainText(p.items) || `${p.items.length} Jody card${p.items.length > 1 ? 's' : ''}`;

export const encodeClip = (p: ClipPayload): string => JSON.stringify(p);

/** The payload in a clipboard string, or null. Also reads jody-app's `{ v: 1, recs, stickers }` shape as is. */
export function decodeClip(raw: string | null | undefined): ClipPayload | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { items?: unknown; recs?: unknown; stickers?: unknown };
    const list = Array.isArray(v?.items)
      ? v.items
      : Array.isArray(v?.recs)
        ? [...(v.recs as unknown[]), ...(Array.isArray(v.stickers) ? v.stickers : [])]
        : null;
    if (!list || !list.length) return null;
    const ok = list.filter(
      (o): o is Item =>
        !!o &&
        typeof (o as Item).id === 'string' &&
        typeof (o as Item).type === 'string' &&
        Number.isFinite((o as Item).x) &&
        Number.isFinite((o as Item).y),
    );
    return ok.length ? { v: 1, items: ok.map((o) => ({ ...o, data: o.data || {} })) } : null;
  } catch {
    return null;
  }
}

/** A copy of `it` with a new id: relations remapped through `map` (or dropped), place-bound fields removed. */
function copyOf(
  it: Item,
  nid: string,
  map: Map<string, string>,
  groups: Map<string, string>,
  dx: number,
  dy: number,
  born: number,
): Item {
  const { dock: _d, tab: _t, glue, parent, data, ...rest } = it;
  const out: Item = {
    ...rest,
    id: nid,
    x: Math.round(it.x + dx),
    y: Math.round(it.y + dy),
    born,
    by: it.by || 'you',
    data: { ...data },
  };
  for (const k of DROP_DATA) delete out.data[k];
  if (parent && map.has(parent.id)) out.parent = { ...parent, id: map.get(parent.id)! };
  if (glue && groups.has(glue.g)) out.glue = { ...glue, g: groups.get(glue.g)! };
  return out;
}

/** New group ids for link groups copied whole (a copy of part of a group starts unlinked). */
function groupMap(items: Item[], all: Item[] | null, newId: () => string): Map<string, string> {
  const copied = new Map<string, number>();
  for (const o of items) if (o.glue) copied.set(o.glue.g, (copied.get(o.glue.g) || 0) + 1);
  const out = new Map<string, string>();
  for (const [g, n] of copied) {
    const total = all ? all.filter((o) => o.glue?.g === g).length : n;
    if (n === total && n > 1) out.set(g, newId());
  }
  return out;
}

/**
 * Is `o` a step (a sub-note in a task's thread)? Default: it has a parent and carries the step marker the stack layout
 * writes (`data.size: 'small'`). Pass the session's own rule when its stack parents write something else.
 */
export type IsStep = (o: Item) => boolean;
const defaultIsStep: IsStep = (o) => !!o.parent && (o.data as { size?: unknown })?.size === 'small';

/**
 * D-94: a step that leaves its thread (copied without its task when the thread is gone, Option-drag copied, dragged
 * out) becomes a normal note: main sticky size, not small, not folded, no parent. Returns the changed copy.
 */
export function asMainNote(o: Item): Item {
  const { parent: _p, ...rest } = o;
  const data = { ...o.data };
  delete data.size;
  return { ...rest, w: MAIN.w, h: MAIN.h, fold: false, data };
}

/** The patch `asMainNote` makes on an item already on the board (a step dragged out of its thread). */
export function mainNoteOps(o: Item): Op[] {
  const had = !!o.data && 'size' in o.data;
  return [
    {
      op: 'patch',
      id: o.id,
      set: { parent: undefined, w: MAIN.w, h: MAIN.h, fold: false },
      ...(had ? { data: { size: undefined } } : {}),
    },
  ];
}

/**
 * D-95: paste memory for steps pasted back into their thread. `after[copiedId]` is the copy pasted last, so the next
 * paste of the same step goes under it (Cmd+V Cmd+V Cmd+V stacks down). The session keeps one and passes it to every
 * `pasteClip`, storing the `state` it returns. Never module state.
 */
export interface PasteState {
  after: Readonly<Record<string, string>>;
}
export const emptyPasteState = (): PasteState => ({ after: {} });

export interface PasteOpts {
  newId: () => string;
  /** What is on the board now (for the free spot). */
  others?: PlaceBox[];
  /** Creation time for the copies (each gets now + index). Default Date.now(). */
  now?: number;
  /** Safe distance for cards (24). */
  safe?: number;
  /** Final touch per pasted item (for example the board or page it lands on). */
  decorate?: (item: Item) => Item;
  /** Is this a step? (default: parent plus `data.size === 'small'`). */
  isStep?: IsStep;
  /**
   * D-94: the item with this id when it is on the board and page being pasted into and not being removed; else
   * undefined. Finds a copied step's thread (its task) and the copy pasted last (`PasteState`). Omitted: no thread is
   * ever found, so a step copied without its task becomes a normal note.
   */
  here?: (id: string) => Item | undefined;
  /** D-95 paste memory from the last paste (default empty). */
  state?: PasteState;
}

export interface PasteResult {
  ops: Op[];
  /** Ids of every pasted item, in payload order. */
  ids: string[];
  /** The copies of what was copied (not what came along inside them): what to select. */
  top: string[];
  /** Where the block landed; `moved` when it had to move off `at` to a clear spot. */
  spot: FreeSpot;
  /** D-95 paste memory to keep for the next paste. */
  state: PasteState;
  /** Tasks that got a step back into their thread: lay them out (`stackLayoutOps`) after applying `ops`. */
  threads: string[];
}

/** Ops that put a payload's copies at the nearest clear spot to `at` (world point, the block's centre). */
export function pasteClip(clip: ClipPayload, at: Point, opts: PasteOpts): PasteResult {
  const inClip = new Set(clip.items.map((o) => o.id));
  const recs = clip.items.filter(
    (o) =>
      o &&
      typeof o.id === 'string' &&
      Number.isFinite(o.x) &&
      Number.isFinite(o.y) &&
      (o.parent && inClip.has(o.parent.id) ? true : !NO_CLIP.has(o.type)),
  );
  const state0 = opts.state ?? emptyPasteState();
  const empty: PasteResult = {
    ops: [],
    ids: [],
    top: [],
    spot: { x: at.x, y: at.y, w: 0, h: 0, moved: false },
    state: state0,
    threads: [],
  };
  if (!recs.length) return empty;
  const x0 = Math.min(...recs.map((o) => o.x));
  const y0 = Math.min(...recs.map((o) => o.y));
  const w = Math.max(...recs.map((o) => o.x + (o.w || 0))) - x0;
  const h = Math.max(...recs.map((o) => o.y + (o.h || 0))) - y0;
  const big = recs.some((o) => BIG_TYPES.has(o.type) && !(o.parent && inClip.has(o.parent.id)));
  const spot = nearestFree(w, h, at, { others: opts.others, card: !big, safe: opts.safe });
  const dx = spot.x - x0;
  const dy = spot.y - y0;
  const map = new Map<string, string>();
  for (const o of recs) map.set(o.id, opts.newId());
  const groups = groupMap(recs, null, opts.newId);
  const now = opts.now ?? Date.now();
  const deco = opts.decorate || ((i: Item) => i);
  const isStep = opts.isStep ?? defaultIsStep;
  const after: Record<string, string> = { ...state0.after };
  const threads = new Set<string>();
  const out = recs.map((o, i) => {
    let c = copyOf(o, map.get(o.id)!, map, groups, dx, dy, now + i);
    // D-94: a step copied with its task stays its step; without it, it goes back into its thread right under the one
    // copied (D-95: or under the copy pasted last) while that thread is here; otherwise a normal note
    if (o.parent && !map.has(o.parent.id) && isStep(o)) {
      const home = opts.here?.(o.parent.id);
      if (home) {
        const prev = after[o.id] ? opts.here?.(after[o.id]!) : undefined;
        const base = prev && prev.parent?.id === home.id ? (prev.parent.order ?? 0) : (o.parent.order ?? 0);
        c = { ...c, parent: { ...o.parent, id: home.id, order: base + 0.5 } };
        after[o.id] = c.id;
        threads.add(home.id);
      } else c = asMainNote(c);
    }
    return deco(c);
  });
  // a step or sticker whose parent did not come along: a step stands alone, a sticker is dropped
  const kept = out.filter((o, i) => !(recs[i]!.type === 'sticker' && !o.parent));
  return {
    ops: kept.map((item) => ({ op: 'add', item })),
    ids: kept.map((o) => o.id),
    top: recs
      .filter((o) => !o.parent || !map.has(o.parent.id))
      .map((o) => map.get(o.id)!)
      .filter((id) => kept.some((k) => k.id === id)),
    spot,
    state: { after },
    threads: [...threads],
  };
}

/** Whether Option-drag can copy these. */
export const canCopy = (items: Record<string, Item | undefined>, ids: string[]): boolean =>
  ids.length > 0 && ids.every((id) => !!items[id] && !NO_COPY.has(items[id]!.type));

/**
 * Option-drag: copies of `ids` in place (with what sits inside them), as ops. The copies get the new ids and move;
 * the originals stay. Returns the copies' ids in the order of `ids`. Copies start unlinked unless a whole group is copied.
 */
export function copyInPlace(
  items: Record<string, Item>,
  ids: string[],
  newId: () => string,
  now = Date.now(),
  isStep: IsStep = defaultIsStep,
): { ops: Op[]; ids: string[] } {
  const all = Object.values(items);
  const payload = gather(all, ids, { canClip: (o) => !NO_COPY.has(o.type) && !isDying(o), geometric: () => false });
  const map = new Map<string, string>();
  for (const o of payload.items) map.set(o.id, newId());
  const groups = groupMap(payload.items, all, newId);
  // D-94: a step copied without its task becomes a normal note
  const copies = payload.items.map((o) => {
    const c = copyOf(o, map.get(o.id)!, map, groups, 0, 0, now);
    return o.parent && !map.has(o.parent.id) && isStep(o) ? asMainNote(c) : c;
  });
  return {
    ops: copies.map((item) => ({ op: 'add', item })),
    ids: ids.filter((id) => map.has(id)).map((id) => map.get(id)!),
  };
}
