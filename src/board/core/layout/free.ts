/**
 * `free` layout: Section (board/areas.js, items/Area.jsx) and the Archive zone (focus/itemActions.js).
 * Section membership is geometric by default (JK-16): what has its middle inside belongs; children keep their
 * positions and move with the section. Calendar and Matrix live in calendar.ts and matrix.ts.
 */
import type { Box, DropCtx, DropPreview, DropTarget, Item, NestSpec, Op, Point } from '../types';
import { TIDY, pack, placeIn, shelf, type PackResult, type TidyBox } from '../place/pack';
import { OpList, boxOf, byOrder, cleanRef, insideStrict, midOf, writeRef } from './rect';

/** areas.js:12: padding around wrapped content, default size. */
export const AREA = { head: 0, pad: 48, w: 960, h: 640 } as const;
/** Resize minimum (ZoneHandles.jsx:181-182; the engine's 160x120 is the drawn minimum, areas.js:74). */
export const AREA_MIN = { w: 240, h: 160 } as const;
export const AREA_DRAW_MIN = { w: 160, h: 120 } as const;
/** Smallest section made around a selection, or by Tidy (areas.js:89-90, :207). */
export const AREA_WRAP_MIN = { w: 380, h: 280 } as const;
/** Types that are never section contents (areas.js:30). */
export const AREA_SKIP: readonly string[] = ['sticker', 'section', 'edge', 'area', 'matrix', 'archive'];
/** Containers that carry what sits on them when tidied (areas.js:164 `HOLDS`). */
export const HOLDS: readonly string[] = ['calendar', 'frame', 'linkset'];

/** Things in a section: middle strictly inside, not a skipped type, not the section itself (areas.js:42-49). */
export function freeMembers(
  area: Box & { id?: string },
  items: Iterable<Item>,
  skip: readonly string[] = AREA_SKIP,
): Item[] {
  const out: Item[] = [];
  for (const o of items)
    if (o.id !== area.id && !skip.includes(o.type) && !o.dock && insideStrict(midOf(o), area)) out.push(o);
  return out;
}

/** The innermost (smallest) section under `p` (Board.jsx:394-401 `areaAt`), skipping `skip` ids. */
export function areaAt(p: Point, areas: Item[], skip: readonly string[] = []): Item | null {
  let best: Item | null = null;
  for (const a of areas)
    if (!skip.includes(a.id) && insideStrict(p, boxOf(a)) && (!best || a.w * a.h < best.w * best.h)) best = a;
  return best;
}

/** Moves `members` by (dx, dy): what a moved container carries. */
export function carryOps(members: Item[], dx: number, dy: number): Op[] {
  if (!dx && !dy) return [];
  return members.map((m) => ({ op: 'patch', id: m.id, set: { x: m.x + dx, y: m.y + dy } }));
}

/** The box a new section around `items` takes (areas.js:80-96): 48 around them, at least 380 x 280. Null when empty. */
export function wrapBox(items: Item[]): Box | null {
  const list = items.filter((o) => o.type !== 'sticker' && o.type !== 'edge');
  if (!list.length) return null;
  const x0 = Math.min(...list.map((o) => o.x)) - AREA.pad;
  const y0 = Math.min(...list.map((o) => o.y)) - AREA.pad - AREA.head;
  let x1 = Math.max(...list.map((o) => o.x + (o.w || 0))) + AREA.pad;
  let y1 = Math.max(...list.map((o) => o.y + (o.h || 0))) + AREA.pad;
  if (x1 - x0 < AREA_WRAP_MIN.w) x1 = x0 + AREA_WRAP_MIN.w;
  if (y1 - y0 < AREA_WRAP_MIN.h) y1 = y0 + AREA_WRAP_MIN.h;
  return { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
}

/** Adds a section around `items` (made by `makeItem('area', data)`), or nothing when there is nothing to wrap. */
export function wrapInAreaOps(
  items: Item[],
  makeItem: (type: string, data: Record<string, unknown>) => Item,
  data: Record<string, unknown> = {},
): Op[] {
  const b = wrapBox(items);
  if (!b) return [];
  return [{ op: 'add', item: { ...makeItem('area', { stroke: 'grey', ...data }), ...b } }];
}

/** "Section N": the first free number among `taken` titles (areas.js:52-57). */
export function nextAreaName(taken: Iterable<string>, base = 'Section'): string {
  const used = new Set(taken);
  let n = 1;
  while (used.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/** Bounds of what a section holds, for the resize stop (`contain` in items/resize.js), or null. */
export function containOf(members: Item[]): { x0: number; y0: number; x1: number; y1: number } | null {
  if (!members.length) return null;
  return {
    x0: Math.min(...members.map((o) => o.x)),
    y0: Math.min(...members.map((o) => o.y)),
    x1: Math.max(...members.map((o) => o.x + (o.w || 0))),
    y1: Math.max(...members.map((o) => o.y + (o.h || 0))),
  };
}

/** Smallest size of a section at its position that still contains what it holds (and its minimum). */
export function minSizeToContain(
  area: Box,
  members: Item[],
  min: { w: number; h: number } = AREA_MIN,
): { w: number; h: number } {
  const c = containOf(members);
  if (!c) return { ...min };
  return { w: Math.max(min.w, Math.ceil(c.x1 - area.x)), h: Math.max(min.h, Math.ceil(c.y1 - area.y)) };
}

// ---------------------------------------------------------------- Tidy (board/pack.js, areas.js:171-210)

/** The Kanban-shaped target of Tidy. Same values as `TIDY` in core/place/pack.ts, which owns the packing code. */
export const TIDY_SHAPE = TIDY;

/** A box to pack. */
export type PackBox = TidyBox;

/** Shelf-packs boxes at row width `W` (pack.js:7-25). Re-export of `shelf` from core/place. */
export const shelfPack: (boxes: PackBox[], W: number, gap?: number) => PackResult = shelf;

/** The tidiest packing: tallest first, at the row width whose shape is nearest the Kanban board's (pack.js:31-46). Re-export of `pack` from core/place. */
export const packTidy: (boxes: PackBox[], opts?: { gap?: number; ratio?: number; pad?: number }) => PackResult = pack;

/**
 * Tidy (D-66): packs a section's contents into a block near its top left, shaped like the Kanban board, and fits the
 * section around it. Linked cards (same `glue.g`) pack as one block; things on a calendar, frame or Links set move with
 * it. Locked sections are left alone.
 */
export function tidyAreaOps(area: Item, members: Item[]): Op[] {
  if (area.locked || !members.length) return [];
  const holders = members.filter((o) => HOLDS.includes(o.type));
  const on = (o: Item, h: Item) => insideStrict(midOf(o), boxOf(h));
  const top = members.filter((o) => !holders.some((h) => h !== o && on(o, h)));
  if (!top.length) return [];
  const P = AREA.pad;
  const units: Array<{ id: string; list: Item[] }> = [];
  const byGroup = new Map<string, { id: string; list: Item[] }>();
  for (const o of top) {
    const g = o.glue?.g;
    if (!g) {
      units.push({ id: o.id, list: [o] });
      continue;
    }
    if (!byGroup.has(g)) {
      const u = { id: `g:${g}`, list: [] as Item[] };
      byGroup.set(g, u);
      units.push(u);
    }
    byGroup.get(g)!.list.push(o);
  }
  const boxes = units.map((u) => {
    const l = Math.min(...u.list.map((o) => o.x));
    const t = Math.min(...u.list.map((o) => o.y));
    return {
      id: u.id,
      x: l,
      y: t,
      w: Math.max(...u.list.map((o) => o.x + (o.w || 0))) - l,
      h: Math.max(...u.list.map((o) => o.y + (o.h || 0))) - t,
    };
  });
  const r = packTidy(boxes, { pad: P });
  const list = new OpList();
  units.forEach((u, i) => {
    const to = r.at[u.id]!;
    const dx = Math.round(area.x + P + to.x - boxes[i]!.x);
    const dy = Math.round(area.y + P + to.y - boxes[i]!.y);
    for (const o of u.list) {
      list.patch(o.id, { x: o.x + dx, y: o.y + dy });
      if (HOLDS.includes(o.type))
        for (const c of members) if (c !== o && on(c, o)) list.patch(c.id, { x: c.x + dx, y: c.y + dy });
    }
  });
  list.patch(area.id, {
    w: Math.max(AREA_WRAP_MIN.w, Math.round(r.w + 2 * P)),
    h: Math.max(AREA_WRAP_MIN.h, Math.round(r.h + 2 * P)),
  });
  return list.ops();
}

// ---------------------------------------------------------------- Organize on drop (areas.js `organizeArea`, D-96, D-99, D-100)

/** Options for `organizeOps`. */
export interface OrganizeOpts {
  /** Room kept inside the section's edges (AREA.pad, 48). */
  pad?: number;
  /** Room kept between things (TIDY.gap, 24). */
  gap?: number;
  /**
   * Things that carry what sits on them (pass `(o) => !!caps(o).solid`: templates, Links, the calendar). What sits on
   * one is not placed on its own; it moves with it. Default: nothing carries.
   */
  holds?: (o: Item) => boolean;
}

/**
 * Organize on drop (D-96, D-99, D-100): what was dropped into `section` from outside it (`newItems`) takes the first
 * free place that lines up with what is there (`placeIn`), `pad` in from its edges and `gap` clear of everything.
 * `existing` is what the section already holds (geometric membership, JK-16: `freeMembers`), steps and things on
 * holders included; none of it moves. Linked cards (same `glue.g`) are placed as one block; a card's stored children
 * (steps under a task, members of a set) and what sits on a holder move with it, and an open task's steps count in
 * its height. The section grows when the new things need room and never shrinks. A locked section is left alone.
 */
export function organizeOps(section: Item, newItems: Item[], existing: Item[], opts: OrganizeOpts = {}): Op[] {
  if (section.locked || !newItems.length) return [];
  const P = opts.pad ?? AREA.pad;
  const G = opts.gap ?? TIDY.gap;
  const holds = opts.holds ?? (() => false);
  const fresh = new Set(newItems.map((o) => o.id));
  const pool = new Map<string, Item>();
  for (const o of [...existing, ...newItems]) if (o.id !== section.id) pool.set(o.id, o);
  const all = [...pool.values()];
  const holders = all.filter(holds);
  const isChild = (o: Item) => !!o.parent && o.parent.id !== section.id && pool.has(o.parent.id);
  const onHolder = (o: Item) => holders.some((h) => h !== o && insideStrict(midOf(o), boxOf(h)));
  const top = all.filter((o) => !isChild(o) && !onHolder(o));
  // what moves with `o`: its stored children (recursively) and, for a holder, what sits on it
  const carried = (o: Item, seen = new Set<string>([o.id])): Item[] => {
    const out: Item[] = [];
    for (const c of all) {
      if (seen.has(c.id)) continue;
      if (c.parent?.id === o.id || (holds(o) && !isChild(c) && insideStrict(midOf(c), boxOf(o)))) {
        seen.add(c.id);
        out.push(c, ...carried(c, seen));
      }
    }
    return out;
  };
  // a block's box: its cards, and the open steps hanging under them
  const extent = (list: Item[]) => {
    const boxes = list.flatMap((o) => [o, ...(o.fold ? [] : all.filter((c) => c.parent?.id === o.id && !c.fold))]);
    const l = Math.min(...boxes.map((o) => o.x));
    const t = Math.min(...boxes.map((o) => o.y));
    return {
      x: l,
      y: t,
      w: Math.max(...boxes.map((o) => o.x + (o.w || 0))) - l,
      h: Math.max(...boxes.map((o) => o.y + (o.h || 0))) - t,
    };
  };
  const units: Item[][] = [];
  const byGroup = new Map<string, Item[]>();
  for (const o of top) {
    if (!fresh.has(o.id)) continue;
    const g = o.glue?.g;
    if (!g) {
      units.push([o]);
      continue;
    }
    if (!byGroup.has(g)) {
      const u: Item[] = [];
      byGroup.set(g, u);
      units.push(u);
    }
    byGroup.get(g)!.push(o);
  }
  if (!units.length) return [];
  const blocks = units.map((list) => ({ ...extent(list), list })).sort((p, q) => p.y - q.y || p.x - q.x);
  const placed = top.filter((o) => !fresh.has(o.id)).map((o) => extent([o]));
  const ops = new OpList();
  let right = section.x + section.w;
  let bottom = section.y + section.h;
  for (const b of blocks) {
    const spot = placeIn(section, placed, b.w, b.h, { pad: P, gap: G });
    const dx = Math.round(spot.x - b.x);
    const dy = Math.round(spot.y - b.y);
    if (dx || dy) {
      const moved = new Set<string>();
      for (const o of b.list)
        for (const m of [o, ...carried(o)])
          if (!moved.has(m.id)) {
            moved.add(m.id);
            ops.patch(m.id, { x: m.x + dx, y: m.y + dy });
          }
    }
    placed.push({ x: spot.x, y: spot.y, w: b.w, h: b.h });
    right = Math.max(right, spot.x + b.w + P);
    bottom = Math.max(bottom, spot.y + b.h + P);
  }
  const w = Math.round(right - section.x);
  const h = Math.round(bottom - section.y);
  if (w > section.w || h > section.h) ops.patch(section.id, { w: Math.max(w, section.w), h: Math.max(h, section.h) });
  return ops.ops();
}

export interface FreeSpec {
  /** Store membership as `parent = { id, free: true }` instead of geometry (default false, JK-16). */
  stored?: boolean;
  /** Pill text; sections show none by default (Area.jsx: highlight only). */
  label?: (area: Item) => string | undefined;
  skip?: readonly string[];
}

/** Section drop target: middle inside, highlight; dropping leaves the card where it is let go. */
export function freeDropTarget(spec: FreeSpec = {}): DropTarget {
  const skip = spec.skip || AREA_SKIP;
  return {
    accepts: (dragged, ctx) =>
      dragged.length > 0 && dragged.every((d) => d.id !== ctx.target.id && !skip.includes(d.type)),
    over(_d, at, ctx): DropPreview | null {
      const box = boxOf(ctx.target);
      if (!insideStrict(at, box)) return null;
      const label = spec.label?.(ctx.target);
      return { rect: box, tone: 'accept', ...(label ? { label } : {}) };
    },
    drop(dragged, _at, ctx) {
      if (!spec.stored) return [];
      const list = new OpList();
      for (const d of dragged) writeRef(list, d, { id: ctx.target.id, free: true });
      return list.ops();
    },
    out(item) {
      if (!spec.stored) return [];
      const list = new OpList();
      writeRef(list, item, null);
      return list.ops();
    },
  };
}

/** Nest spec for sections: geometric, children keep positions and move with the section. */
export const freeNest: NestSpec = {
  accepts: (c) => !AREA_SKIP.includes(c.type),
  layout: 'free',
  carry: true,
  geometric: true,
  maxDepth: 1,
  fold: true,
};

// ---------------------------------------------------------------- Archive (focus/itemActions.js:68-180)

/** itemActions.js:69 and the five-to-a-row rule (:106). */
export const ARCH = { pad: 24, head: 56, gap: 20, minW: 1200, minH: 260, perRow: 5, minWAuto: 600 } as const;
/** Resize minimum (ZoneHandles.jsx:191-201). */
export const ARCHIVE_MIN = { w: 600, h: 200 } as const;
/** Types that are never archived (itemActions.js:135, :172). */
export const ARCHIVE_SKIP: readonly string[] = ['matrix', 'archive', 'sticker'];

/**
 * Lays out what is in the Archive in rows, in order (oldest first), at most five to a row; grows the area to fit,
 * never under the height the user set; unless the user set its width, the area is as wide as its widest row.
 */
export function archiveLayoutOps(
  archive: Item,
  members: Item[],
  orig?: Map<string, Item>,
  force: Set<string> = new Set(),
): Op[] {
  const wSet = !!archive.sized?.w;
  const maxW = wSet ? archive.w : Infinity;
  let x = archive.x + ARCH.pad;
  let y = archive.y + ARCH.head;
  let row = 0;
  let n = 0;
  let widest = 0;
  const list = new OpList();
  for (const o of members) {
    const w = o.w || 160;
    if ((n >= ARCH.perRow || x + w > archive.x + maxW - ARCH.pad) && x > archive.x + ARCH.pad) {
      x = archive.x + ARCH.pad;
      y += row + ARCH.gap;
      row = 0;
      n = 0;
    }
    const was = orig?.get(o.id) || o;
    if (force.has(o.id) || was.x !== x || was.y !== y) list.patch(o.id, { x, y });
    x += w + ARCH.gap;
    widest = Math.max(widest, x - ARCH.gap - archive.x);
    row = Math.max(row, o.h || 120);
    n++;
  }
  const h = Math.max(ARCH.minH, archive.sized?.h ? archive.h : 0, y + row + ARCH.pad - archive.y);
  const set: { h?: number; w?: number } = {};
  if (h !== archive.h) set.h = h;
  if (!wSet && members.length) {
    const w = Math.max(ARCH.minWAuto, Math.round(widest + ARCH.pad));
    if (w !== archive.w) set.w = w;
  }
  if (Object.keys(set).length) list.patch(archive.id, set);
  return list.ops();
}

/** `ResizeCap.reflow` for the Archive. */
export const archiveReflow = (item: Item, next: Box, ctx: Pick<DropCtx, 'childrenOf'>): Op[] =>
  archiveLayoutOps({ ...item, ...next }, ctx.childrenOf(item.id).slice().sort(byOrder));

/** Puts `items` in the Archive, after what is there; they fade (`data.archived`) and line up. */
export function archiveOps(archive: Item, items: Item[], members: Item[]): Op[] {
  const list = new OpList();
  const ids = new Set(items.map((i) => i.id));
  const keep = members.filter((m) => !ids.has(m.id)).sort(byOrder);
  const add = items.filter((o) => !ARCHIVE_SKIP.includes(o.type) && o.id !== archive.id);
  const next = [...keep, ...add];
  next.forEach((o, k) => writeRef(list, o, cleanRef({ id: archive.id, order: k })));
  for (const o of add) {
    if (!(o.data as { archived?: boolean }).archived) list.patch(o.id, undefined, { archived: true });
    if (o.dock) list.patch(o.id, { dock: undefined });
  }
  list.push(...archiveLayoutOps(archive, next, new Map(members.map((m) => [m.id, m])), new Set(add.map((a) => a.id))));
  return list.ops();
}

/** Takes `items` out of the Archive, in a row just above it (itemActions.js:150-163). */
export function unarchiveOps(archive: Item, items: Item[], members: Item[]): Op[] {
  const list = new OpList();
  const ids = new Set(items.map((i) => i.id));
  let x = archive.x;
  for (const o of items) {
    writeRef(list, o, null);
    list.patch(o.id, { x, y: archive.y - (o.h || 120) - 60 }, { archived: false });
    x += (o.w || 160) + 24;
  }
  const rest = members.filter((m) => !ids.has(m.id)).sort(byOrder);
  rest.forEach((o, k) => writeRef(list, o, cleanRef({ id: archive.id, order: k })));
  list.push(...archiveLayoutOps(archive, rest));
  return list.ops();
}

/** The Archive drop target: middle strictly inside, highlight; things go in and line up. */
export function archiveDropTarget(spec: { label?: string } = {}): DropTarget {
  return {
    accepts: (dragged, ctx) =>
      dragged.length > 0 && dragged.every((d) => d.id !== ctx.target.id && !ARCHIVE_SKIP.includes(d.type)),
    over: (_d, at, ctx) =>
      insideStrict(at, boxOf(ctx.target))
        ? { rect: boxOf(ctx.target), tone: 'accept', ...(spec.label ? { label: spec.label } : {}) }
        : null,
    drop: (dragged, _at, ctx) => archiveOps(ctx.target, dragged, ctx.childrenOf(ctx.target.id)),
    out(item, ctx) {
      // dragged out (not "unarchive"): it stays where it was let go
      const list = new OpList();
      writeRef(list, item, null);
      list.patch(item.id, undefined, { archived: false });
      const rest = ctx
        .childrenOf(ctx.target.id)
        .filter((m) => m.id !== item.id)
        .sort(byOrder);
      rest.forEach((o, k) => writeRef(list, o, cleanRef({ id: ctx.target.id, order: k })));
      list.push(...archiveLayoutOps(ctx.target, rest));
      return list.ops();
    },
  };
}

export const archiveNest: NestSpec = {
  accepts: (c) => !ARCHIVE_SKIP.includes(c.type),
  layout: 'free',
  carry: true,
  maxDepth: 1,
  fold: true,
};
