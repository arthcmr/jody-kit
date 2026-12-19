// Fitting the view to what is on the board (D-31). Pure parts of jody-app focus/fit.js: the camera is computed, the app
// animates it. Off-canvas items (docked, inside another item's tabs, hidden, stickers, Jody's task sections) are left
// out; a planning matrix counts with its zones.

import type { Box, Camera, Item } from '../types';
import { contentBounds, planArea } from '../geometry/geom';
import { fitCamera, type FitOpts } from '../geometry/cameraMath';

export interface BoundsOpts {
  /** Extra filter: return false to leave an item out. */
  include?: (item: Item) => boolean;
  /** jody-app `plan.zones` (on): the matrix counts with its inbox and Jody zones. */
  zones?: boolean;
}

const offCanvas = (it: Item, ids: Set<string>) =>
  !!it.dock || (!!it.tab && it.tab.host !== it.id && ids.has(it.tab.host)) || !!it.hidden;

/** The world box around what the board shows, or null when it shows nothing. */
export function boardBounds(items: Item[], { include = () => true, zones = true }: BoundsOpts = {}): Box | null {
  const ids = new Set(items.map((i) => i.id));
  const vis: Record<string, { id: string; type: string; x: number; y: number; w: number; h: number }> = {};
  for (const it of items) {
    if (it.type === 'sticker' || it.type === 'section' || offCanvas(it, ids) || !include(it)) continue;
    vis[it.id] = it;
    if (it.type === 'matrix') vis[`${it.id}:zones`] = { id: `${it.id}:zones`, type: 'zone', ...planArea(it, zones) };
  }
  return Object.keys(vis).length ? contentBounds(vis) : null;
}

export interface FitBoardOpts extends BoundsOpts {
  /** Screen px covered by the docked sidebars and the details panel. */
  dockLeft?: number;
  dockRight?: number;
  inspector?: number;
  fit?: Omit<FitOpts, 'pad'>;
}

/** The camera that shows the whole board in a vw x vh viewport, leaving room for the sidebars. Null when empty. */
export function fitBoard(
  items: Item[],
  vw: number,
  vh: number,
  { dockLeft = 0, dockRight = 0, inspector = 0, fit, ...bounds }: FitBoardOpts = {},
): Camera | null {
  const b = boardBounds(items, bounds);
  if (!b) return null;
  return fitCamera(b, vw, vh, { ...fit, pad: { t: 120, r: 60 + dockRight + inspector, b: 130, l: 60 + dockLeft } });
}
