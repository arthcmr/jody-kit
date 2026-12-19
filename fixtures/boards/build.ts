// Small helpers shared by the board fixtures: translate a group of items, measure them, wrap them in a labelled region.
// Pure functions over plain Item records; nothing here touches the DOM or a clock.
import type { Item } from 'jody-kit/board';

/** A board fixture: plain, serializable, same output for the same seed. */
export interface BoardFixture {
  /** Stable id of the fixture ('master', 'empty', 'dense'...). */
  id: string;
  /** Human title. */
  title: string;
  /** One line on what it shows. */
  blurb: string;
  /** Items, bottom first (the store's z-order). */
  items: Item[];
  /** Labelled regions (each is also an `area` item on the board), for "jump to region". */
  regions: RegionInfo[];
  /** Where the camera starts (world units, top-left of the view), optional. */
  start?: { x: number; y: number; z: number };
}

export interface RegionInfo {
  /** Id of the `area` item that labels the region. */
  id: string;
  title: string;
  /** World box of the region. */
  box: { x: number; y: number; w: number; h: number };
}

/** Moves items (and the relative bits that are absolute: none) by dx, dy. Docked items keep their place. */
export function shift<T extends Item>(items: readonly T[], dx: number, dy: number): T[] {
  return items.map((it) => (it.dock ? it : { ...it, x: it.x + dx, y: it.y + dy }));
}

/** Bounding box of the undocked, unhidden items with a size. */
export function bounds(items: readonly Item[]): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const it of items) {
    if (it.dock || it.hidden || (!it.w && !it.h)) continue;
    // tab members sit under their host
    if (it.tab && it.tab.host !== it.id) continue;
    x0 = Math.min(x0, it.x);
    y0 = Math.min(y0, it.y);
    x1 = Math.max(x1, it.x + it.w);
    y1 = Math.max(y1, it.y + it.h);
  }
  if (!Number.isFinite(x0)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Overrides `born` (samples sometimes stamp Date.now()) so a fixture is deterministic. */
export function unborn<T extends Item>(items: readonly T[]): T[] {
  return items.map((it) => ({ ...it, born: 0 }));
}

/** Rounds geometry to whole units (layout helpers can leave fractions). */
export function rounded<T extends Item>(items: readonly T[]): T[] {
  return items.map((it) => ({
    ...it,
    x: Math.round(it.x),
    y: Math.round(it.y),
    w: Math.round(it.w),
    h: Math.round(it.h),
  }));
}

/** A labelled region: an `area` (Section) item drawn behind `content`, sized to it plus padding. */
export function region(
  id: string,
  title: string,
  content: Item[],
  opts: { pad?: number; head?: number; stroke?: string; minW?: number; minH?: number; padRight?: number } = {},
): { area: Item; items: Item[]; info: RegionInfo } {
  const pad = opts.pad ?? 80;
  const head = opts.head ?? 40;
  const b = bounds(content);
  const box = {
    x: b.x - pad,
    y: b.y - pad - head,
    w: Math.max(opts.minW ?? 0, b.w + pad * 2 + (opts.padRight ?? 0)),
    h: Math.max(opts.minH ?? 0, b.h + pad * 2 + head),
  };
  const area: Item = {
    id,
    type: 'area',
    ...box,
    by: 'you',
    born: 0,
    data: { title, stroke: opts.stroke ?? 'grey', fill: 'none', chips: 'outside' },
  };
  return { area, items: content, info: { id, title, box } };
}
