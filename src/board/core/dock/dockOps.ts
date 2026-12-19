// Docking operations shared by the board and the docked panels. Pure parts of jody-app focus/dockOps.js: the dock
// preview while dragging (`trackDock` without the store or `window`) and the write on drop (`commitDock`, as ops).
// The DOCKABLE type list is replaced by the registry's `dock` capability.

import type { DockRef, Item, Op } from '../types';
import {
  applyDock,
  dockLayout,
  dockTarget,
  mergeDock,
  previewRect,
  type DockFold,
  type DockOpts,
  type DockPlace,
  type DockRect,
  type DockTarget,
  type DockWindows,
} from './docking';

/** Sidebar widths jody-app uses until the user sizes a window (focus/dockOps.js `DOCK_W`, 360 otherwise). */
export const DOCK_W: Readonly<Record<string, number>> = { linkset: 420, slack: 360 };
export const DOCK_W_DEFAULT = 360;

/** A board item as the dock layout sees it: its sidebar width stands in for its board width. */
export const asDockable = <T extends Item>(o: T, width?: number): T => ({
  ...o,
  w: o.dock?.w || width || DOCK_W[o.type] || DOCK_W_DEFAULT,
});

/** The dock windows among `items`: docked or dockable items, keyed by id, with their dock width as `w`. */
export function dockItems(
  items: Item[],
  canDock: (item: Item) => boolean,
  width?: (item: Item) => number | undefined,
): Record<string, Item> {
  const out: Record<string, Item> = {};
  for (const o of items) if (canDock(o)) out[o.id] = asDockable(o, width?.(o));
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
  /** Dock width for an item docking for the first time (default: DOCK_W by type, else 360). */
  width?(item: Item): number | undefined;
  /** View to switch to while docked (the `dock.view` capability, for example Links shows 'compact'). */
  view?(item: Item): string | undefined;
  /** The `data` key that holds the widget's view ('view'). */
  viewKey?: string;
}

/**
 * Ops for a dock change from `applyDock` / `undock` ({ id: place, or null to float }). D-47: an item with a docked
 * view switches to it and remembers the one it had in `dock.prevView`; floating again restores it.
 */
export function commitDock(
  items: Record<string, Item | undefined>,
  upd: Record<string, DockPlace | null>,
  opts: CommitDockOpts = {},
): Op[] {
  const key = opts.viewKey || 'view';
  const ops: Op[] = [];
  for (const [id, p] of Object.entries(upd)) {
    const o = items[id];
    if (!o) continue;
    if (p) {
      const view = opts.view?.(o);
      const first = !o.dock;
      const dock: DockRef = {
        ...o.dock,
        ...p,
        w: o.dock?.w || opts.width?.(o) || DOCK_W[o.type] || DOCK_W_DEFAULT,
      };
      const cur = o.data?.[key];
      if (first && view && cur !== view) {
        dock.prevView = typeof cur === 'string' ? cur : undefined;
        if (dock.prevView === undefined) delete dock.prevView;
        ops.push({ op: 'patch', id, set: { dock }, data: { [key]: view } });
      } else ops.push({ op: 'patch', id, set: { dock } });
    } else if (o.dock) {
      const prev = o.dock.prevView;
      ops.push(
        prev !== undefined
          ? { op: 'patch', id, set: { dock: undefined }, data: { [key]: prev } }
          : { op: 'patch', id, set: { dock: undefined } },
      );
    }
  }
  return ops;
}
