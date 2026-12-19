// Docking operations shared by the board and the docked panels. Pure parts of jody-app focus/dockOps.js: the dock
// preview while dragging (`trackDock` without the store or `window`), the write on drop (`commitDock`, as ops) and the
// way back to the board (`floatOps`, D-97). The DOCKABLE type list and the DOCK_W width table are replaced by the
// registry's `dock` capability; every width goes through `dockWidthFor`.

import type { Capabilities, DockRef, Item, Op, Point } from '../types';
import { detachOne } from '../glue/unlink';
import { mergeOps } from '../layout/rect';
import { nearestFree, type PlaceBox } from '../place/place';
import {
  applyDock,
  dockLayout,
  dockTarget,
  dockWidthFor,
  mergeDock,
  previewRect,
  undock,
  type DockFold,
  type DockOpts,
  type DockPlace,
  type DockRect,
  type DockTarget,
  type DockWindows,
} from './docking';

/** The `dock` capability of an item (`caps(item).dock`). */
export type DockCapOf = (item: Item) => Capabilities['dock'] | undefined;

/** A board item as the dock layout sees it: its sidebar width (`dockWidthFor`) stands in for its board width. */
export const asDockable = <T extends Item>(o: T, cap?: Capabilities['dock']): T => ({ ...o, w: dockWidthFor(o, cap) });

/** The dock windows among `items`: docked or dockable items, keyed by id, with their dock width as `w`. */
export function dockItems(items: Item[], canDock: (item: Item) => boolean, capOf?: DockCapOf): Record<string, Item> {
  const out: Record<string, Item> = {};
  for (const o of items) if (canDock(o)) out[o.id] = asDockable(o, capOf?.(o));
  return out;
}

export interface DockPreview {
  target: DockTarget;
  /** Where the dragged window would land. */
  rect: DockRect | null;
  /** Where the window it joins sits after the drop (for the seam and the glow). */
  ref: DockRect | null;
  /** The other windows where they will be after the drop (they part to make room). */
  layout: Record<string, DockRect>;
}

/** While dragging `id` toward the dock: the target under screen point `p` and its preview, or null. */
export function trackDock(
  windows: DockWindows,
  id: string,
  p: { x: number; y: number },
  vw: number,
  vh: number,
  fold: DockFold = {},
  opts: DockOpts & { snap?: number } = {},
): DockPreview | null {
  const t = dockTarget(windows, p, vw, vh, id, fold, opts);
  if (!t) return null;
  const merged = mergeDock(windows, applyDock(windows, id, t));
  const rs = dockLayout(merged, vw, vh, { ...fold, [t.side]: false }, opts).rects;
  return {
    target: t,
    rect: previewRect(windows, id, t, vw, vh, fold, opts),
    ref: t.ref ? rs[t.ref] || null : null,
    layout: Object.fromEntries(Object.entries(rs).filter(([k]) => k !== id)),
  };
}

export interface CommitDockOpts {
  /** The item's `dock` capability (width and docked view). Preferred over `width` / `view`. */
  cap?: DockCapOf;
  /** Declared dock width (`caps.dock.width`), when `cap` is not given. Fed to `dockWidthFor`. */
  width?(item: Item): number | undefined;
  /** View to switch to while docked (`caps.dock.view`; for example Links shows 'compact'), when `cap` is not given. */
  view?(item: Item): string | undefined;
  /** The `data` key that holds the widget's view ('view'). */
  viewKey?: string;
}

const capFor = (o: Item, opts: CommitDockOpts): Capabilities['dock'] | undefined => {
  if (opts.cap) return opts.cap(o);
  const width = opts.width?.(o);
  const view = opts.view?.(o);
  return width !== undefined || view !== undefined ? { width, view } : undefined;
};

/**
 * Ops for a dock change from `applyDock` / `undock` ({ id: place, or null to float }). D-47: an item with a docked
 * view switches to it and remembers the one it had in `dock.prevView`; floating again restores it. D-97: a linked
 * card that docks leaves its link group (glue `detachOne` without the nudge; the rest of the group closes up), so
 * `items` should hold every board item, not only the dock windows.
 */
export function commitDock(
  items: Record<string, Item | undefined>,
  upd: Record<string, DockPlace | null>,
  opts: CommitDockOpts = {},
): Op[] {
  const key = opts.viewKey || 'view';
  const ops: Op[] = [];
  let list: Item[] | null = null;
  for (const [id, p] of Object.entries(upd)) {
    const o = items[id];
    if (!o) continue;
    if (p) {
      const cap = capFor(o, opts);
      const view = cap ? cap.view : undefined;
      const first = !o.dock;
      const dock: DockRef = { ...o.dock, ...p, w: dockWidthFor(o, cap) };
      const cur = o.data?.[key];
      if (first && view && cur !== view) {
        dock.prevView = typeof cur === 'string' ? cur : undefined;
        if (dock.prevView === undefined) delete dock.prevView;
        ops.push({ op: 'patch', id, set: { dock }, data: { [key]: view } });
      } else ops.push({ op: 'patch', id, set: { dock } });
      if (o.glue) {
        list ??= Object.values(items).filter((x): x is Item => !!x);
        const cut = detachOne(id, list, { nudge: false });
        ops.push(...cut);
        list = applyOps(list, cut);
      }
    } else if (o.dock) {
      const prev = o.dock.prevView;
      ops.push(
        prev !== undefined
          ? { op: 'patch', id, set: { dock: undefined }, data: { [key]: prev } }
          : { op: 'patch', id, set: { dock: undefined } },
      );
    }
  }
  return list ? mergeOps(ops) : ops;
}

const applyOps = (list: Item[], ops: Op[]): Item[] => {
  const by = new Map<string, Extract<Op, { op: 'patch' }>>();
  for (const o of ops) if (o.op === 'patch') by.set(o.id, o);
  return list.map((it) => {
    const p = by.get(it.id);
    if (!p) return it;
    const next = { ...it, ...p.set } as Item;
    if (p.set.glue === undefined && 'glue' in p.set) delete next.glue;
    return next;
  });
};

export interface FloatOpts extends CommitDockOpts {
  /** World point the window centres on (a drop point). Default: the middle of where it was on the board. */
  at?: Point | null;
  /** What is on the board (not docked, not hidden): the spot found covers none of it. */
  others?: PlaceBox[];
}

/**
 * D-97 (focus/dockOps.js `floatTo`): takes docked window `id` back to the board. The dock closes its gap (`undock`),
 * the docked view is restored (`commitDock`), and the item moves to the nearest spot to `at` (default: its own middle)
 * where it covers nothing (`nearestFree`, keeping PLACE_GAP from everything). `windows` are the dock windows
 * (`dockItems`). Empty when `id` is not docked.
 */
export function floatOps(
  items: Record<string, Item | undefined>,
  windows: DockWindows,
  id: string,
  opts: FloatOpts = {},
): Op[] {
  const o = items[id];
  if (!o?.dock) return [];
  const ops = commitDock(items, undock({ ...windows, [id]: windows[id] ?? o }, id), opts);
  const w = o.w || 320;
  const h = o.h || 240;
  const c = opts.at ?? { x: (o.x || 0) + w / 2, y: (o.y || 0) + h / 2 };
  const p = nearestFree(w, h, c, { others: opts.others, skip: id });
  ops.push({ op: 'patch', id, set: { x: p.x, y: p.y } });
  return mergeOps(ops);
}
