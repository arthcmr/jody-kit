// Tabs (D-33): drop a card on another card's header and they share one window, with a tab for each. Port of jody-app
// lib/tabs.js (export names kept) and the pure parts of widgets/tabOps.js, on the kit's `Item.tab` field:
// every member of a group, the host included, carries `tab: { host, index, active? }`; an item on its own has no `tab`.
// The host keeps the window's place, size, dock and fold. Functions return patches ({ id: fields }, a field set to
// undefined is removed) or null; `patchOps` turns patches into store ops.

import type { Box, Item, Op, Point } from '../types';

/** The fields tabs read. `Item` fits. */
export type TabItem = Pick<Item, 'id' | 'tab' | 'x' | 'y' | 'w' | 'h' | 'dock' | 'fold'>;
export type TabItems = Record<string, TabItem>;
export type TabPatch = Partial<Omit<Item, 'id' | 'data'>>;
export type TabPatches = Record<string, TabPatch>;

/** The host of the group an item belongs to (itself when it is on its own). */
export const hostOf = (ws: TabItems, id: string): string => {
  const h = ws[id]?.tab?.host;
  return h && ws[h] ? h : id;
};

/** True for an item that lives inside another item's tabs (not drawn by itself). */
export const isTabMember = (w: TabItem | undefined, ws?: TabItems): boolean =>
  !!(w?.tab && ws?.[w.tab.host] && w.tab.host !== w.id);

/** The group's items in tab order; just [host] when it has no tabs; [] for an unknown host. */
export function tabsOf(ws: TabItems, host: string): string[] {
  if (!ws[host]) return [];
  const t = Object.values(ws)
    .filter((o) => o.tab?.host === host)
    .sort((a, b) => a.tab!.index - b.tab!.index || (a.id === host ? -1 : b.id === host ? 1 : 0))
    .map((o) => o.id);
  if (!t.includes(host)) t.unshift(host);
  return t.length > 1 ? t : [host];
}

/** The item showing in a group's window. */
export function activeTab(ws: TabItems, host: string): string {
  const t = tabsOf(ws, host);
  return t.find((id) => ws[id]?.tab?.active) ?? host;
}

/** Tab fields for a group in this order with `active` open. */
const groupPatch = (list: string[], host: string, active: string): TabPatches =>
  Object.fromEntries(list.map((id, index) => [id, { tab: { host, index, active: id === active } }]));

/** Drop `dragId` (and its own tabs, if any) onto `targetId`'s window: one window, the dropped one open. */
export function mergeTabs(ws: TabItems, targetId: string, dragId: string): TabPatches | null {
  const host = hostOf(ws, targetId);
  const from = hostOf(ws, dragId);
  if (!ws[host] || !ws[from] || host === from) return null;
  const add = tabsOf(ws, from);
  const out = groupPatch([...tabsOf(ws, host), ...add], host, ws[dragId] ? dragId : from);
  for (const id of add) out[id] = { ...out[id], dock: undefined };
  return out;
}

/** Take `id` out of its group so it stands alone again. The caller places it. */
export function splitTab(ws: TabItems, id: string): TabPatches | null {
  const host = hostOf(ws, id);
  const tabs = tabsOf(ws, host);
  if (tabs.length < 2 || !tabs.includes(id)) return null;
  const rest = tabs.filter((t) => t !== id);
  const cur = activeTab(ws, host);
  const H = ws[host]!;
  if (id !== host) {
    const out: TabPatches =
      rest.length > 1
        ? groupPatch(rest, host, rest.includes(cur) ? cur : rest[rest.length - 1]!)
        : { [host]: { tab: undefined } };
    out[id] = { tab: undefined };
    return out;
  }
  // the host leaves: the next tab takes over the window where it is
  const nh = rest[0]!;
  const out: TabPatches =
    rest.length > 1 ? groupPatch(rest, nh, rest.includes(cur) ? cur : nh) : { [nh]: { tab: undefined } };
  out[nh] = { ...out[nh], x: H.x, y: H.y, w: H.w, h: H.h, dock: H.dock, fold: !!H.fold };
  out[host] = { tab: undefined, dock: undefined };
  return out;
}

/** Opens a tab in its window. */
export function openTab(ws: TabItems, host: string, id: string): TabPatches | null {
  const tabs = tabsOf(ws, host);
  if (tabs.length < 2 || !tabs.includes(id)) return null;
  return groupPatch(tabs, host, id);
}

/** Moves `id` along its own group's tabs to position `at`, and opens it. */
export function reorderTab(ws: TabItems, host: string, id: string, at: number): TabPatches | null {
  const tabs = tabsOf(ws, host);
  if (tabs.length < 2 || !tabs.includes(id)) return null;
  const list = tabs.filter((t) => t !== id);
  list.splice(Math.max(0, Math.min(at, list.length)), 0, id);
  return groupPatch(list, host, id);
}

/** Applies patches to a copy of the items map (fields set to undefined are removed). */
export function withPatches<T extends TabItem>(ws: Record<string, T>, patches: TabPatches | null): Record<string, T> {
  if (!patches) return ws;
  const out = { ...ws };
  for (const [id, p] of Object.entries(patches)) {
    const cur = out[id];
    if (!cur) continue;
    const next = { ...cur, ...p } as Record<string, unknown>;
    for (const [k, v] of Object.entries(p)) if (v === undefined) delete next[k];
    out[id] = next as T;
  }
  return out;
}

/** Patches as store ops (one patch op per item). */
export const patchOps = (patches: TabPatches | null): Op[] =>
  patches ? Object.entries(patches).map(([id, set]) => ({ op: 'patch', id, set })) : [];

// ---------------------------------------------------------------------------------- dragging tabs (widgets/tabOps.js)

/** Pointer travel before a tab press becomes a drag, px. */
export const TAB_DRAG_START = 5;

/**
 * The window whose header is under the pointer, if it is not the dragged item's own: `{ host, rect }`. `headers` are
 * the tab strips' rects by host id (screen space), topmost last.
 */
export function tabTarget(
  ws: TabItems,
  pt: Point,
  dragId: string,
  headers: Record<string, Box>,
): { host: string; rect: Box } | null {
  const entries = Object.entries(headers).reverse();
  for (const [host, r] of entries) {
    if (pt.x < r.x || pt.x > r.x + r.w || pt.y < r.y || pt.y > r.y + r.h) continue;
    if (!ws[host] || hostOf(ws, host) === hostOf(ws, dragId)) continue;
    return { host, rect: r };
  }
  return null;
}

export type TabDrop =
  /** Back on its own strip: move along the tabs to index `at`. */
  | { kind: 'reorder'; at: number }
  /** On another window's header: join that window. */
  | { kind: 'merge'; target: string }
  /** Anywhere else: float on its own, centred under world point `at` (24 below the top). */
  | { kind: 'float'; at: Point; width?: number };

/** Patches for letting go of tab `id` (of group `host`). */
export function dropTab(ws: TabItems, host: string, id: string, drop: TabDrop): TabPatches | null {
  if (drop.kind === 'reorder') return reorderTab(ws, host, id, drop.at);
  const split = splitTab(ws, id);
  if (!split) return null;
  if (drop.kind === 'merge') {
    const merged = mergeTabs(withPatches(ws, split), drop.target, id);
    if (!merged) return split;
    const out: TabPatches = { ...split };
    for (const [k, p] of Object.entries(merged)) out[k] = { ...out[k], ...p };
    return out;
  }
  const w = ws[id]!;
  const width = drop.width ?? (w.w || 320);
  split[id] = {
    ...split[id],
    x: Math.round(drop.at.x - width / 2),
    y: Math.round(drop.at.y - 24),
    dock: undefined,
    fold: false,
  };
  return split;
}
