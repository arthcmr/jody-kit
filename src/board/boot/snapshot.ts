// The boot snapshot (jody-app lib/bootSnapshot.js, reduced to silhouettes): what the boot painter needs to draw the
// first frame, built from the store when the app saves (it is not on the boot path itself). The app stores the string
// wherever it likes (through its own storage adapter) and passes it to `paintBoot` on the next start.
import type { BoardStore, Camera, Item } from '../core/types';
import { stickyColor } from '../../tokens/colors';
import type { BootShape, BootSnapshot } from './paint';

export interface SnapshotOptions {
  /** The camera to start from next time (the board's current one). */
  camera?: Camera | null;
  /** Viewport size, px: when there are more items than `maxItems`, those nearest its middle are kept. */
  viewport?: { w: number; h: number };
  /** Most shapes kept (default 300). */
  maxItems?: number;
  /** Types painted as zones (containers under the cards). */
  zoneTypes?: readonly string[];
  /** Types painted as notes in their paper colour. */
  noteTypes?: readonly string[];
  /** Types left out (lines, ink, stickers). */
  skipTypes?: readonly string[];
  /** Height of a folded item (default 72, the folded bar). */
  foldHeight?: number;
  /** Your own shape for an item: return null to leave it out, or fields that override the default shape. */
  describe?: (item: Item) => Partial<BootShape> | null | undefined;
}

const ZONES = ['section', 'frame', 'linkset', 'calendar', 'matrix', 'archive', 'area'];
const NOTES = ['sticky'];
const SKIP = ['edge', 'stroke', 'sticker'];
const LABEL_KEYS = ['title', 'name', 'text', 'label', 'url'];

const labelOf = (it: Item): string | undefined => {
  const d = it.data as Record<string, unknown>;
  for (const k of LABEL_KEYS) {
    const v = d?.[k];
    if (typeof v === 'string' && v.trim()) return v.trim().replace(/\s+/g, ' ').slice(0, 80);
  }
  return undefined;
};

/** The snapshot object for `store` (pure apart from reading the store). */
export function buildBootSnapshot(store: BoardStore, opts: SnapshotOptions = {}): BootSnapshot {
  const zones = opts.zoneTypes ?? ZONES;
  const notes = opts.noteTypes ?? NOTES;
  const skip = opts.skipTypes ?? SKIP;
  const get = (id: string) => store.getItem(id);
  const under: BootShape[] = [];
  const over: BootShape[] = [];
  for (const id of store.getOrder()) {
    const it = get(id);
    if (!it || it.hidden || it.dock || skip.includes(it.type)) continue;
    if (it.tab && it.tab.host !== it.id && !it.tab.active) continue;
    if (it.parent && get(it.parent.id)?.fold) continue;
    if (![it.x, it.y, it.w, it.h].every((n) => typeof n === 'number' && isFinite(n)) || it.w <= 0 || it.h <= 0)
      continue;
    const base: BootShape = {
      id: it.id,
      k: zones.includes(it.type) ? 'z' : notes.includes(it.type) ? 'n' : it.type === 'text' ? 't' : 'c',
      x: Math.round(it.x),
      y: Math.round(it.y),
      w: Math.round(it.w),
      h: Math.round(it.fold ? Math.min(it.h, opts.foldHeight ?? 72) : it.h),
    };
    if (it.rot) base.r = Math.round(it.rot * 10) / 10;
    if (base.k === 'n') {
      const d = it.data as { color?: string; colorSet?: boolean };
      const c = stickyColor({ color: d.color, colorSet: d.colorSet, by: it.by });
      base.f = c.bg;
      base.i = c.ink;
    }
    const l = labelOf(it);
    if (l) base.l = l;
    const own = opts.describe ? opts.describe(it) : undefined;
    if (own === null) continue;
    const shape = own ? { ...base, ...own } : base;
    (shape.k === 'z' ? under : over).push(shape);
  }
  let items = [...under, ...over];
  const max = opts.maxItems ?? 300;
  if (items.length > max) {
    const cam = opts.camera ?? { x: 0, y: 0, z: 1 };
    const v = opts.viewport ?? { w: 1440, h: 900 };
    const cx = (v.w / 2 - cam.x) / cam.z;
    const cy = (v.h / 2 - cam.y) / cam.z;
    const d = (s: BootShape) => Math.hypot(s.x + s.w / 2 - cx, s.y + s.h / 2 - cy);
    const keep = new Set([...items].sort((a, b) => d(a) - d(b)).slice(0, max));
    items = items.filter((s) => keep.has(s));
  }
  return { v: 1, cam: opts.camera ?? null, items };
}

/** The snapshot as a compact JSON string, ready to store and to hand to `paintBoot` on the next start. */
export function serializeBootSnapshot(store: BoardStore, opts: SnapshotOptions = {}): string {
  return JSON.stringify(buildBootSnapshot(store, opts));
}
