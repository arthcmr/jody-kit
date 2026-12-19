// Where new things go (D-41, D-51). Port of jody-app board/place.js without the store, the selection or `window`:
// the caller passes what is on the board (`others`), the view and the item it was working with.

import type { Box, Camera, Point } from '../types';
import { fitCamera } from '../geometry/cameraMath';

/** A thing on the board that new things keep clear of. */
export interface PlaceBox {
  id?: string;
  type?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Room between things. */
export const PLACE_GAP = 60;
/** Areas cards can sit inside (a card may go in them, never on another card). board/place.js `AREAS`. */
export const AREAS: ReadonlySet<string> = new Set(['frame', 'linkset', 'archive', 'matrix', 'area', 'calendar']);

const hit = (a: Box, b: Box) =>
  a.x < b.x + b.w + PLACE_GAP &&
  a.x + a.w + PLACE_GAP > b.x &&
  a.y < b.y + b.h + PLACE_GAP &&
  a.y + a.h + PLACE_GAP > b.y;

export interface NearestFreeOpts {
  /** What is on the board. */
  others?: PlaceBox[];
  /** A small thing (note, text box, link card): may go inside areas, keeps the safe distance from cards. */
  card?: boolean;
  /** Id to ignore (the thing being placed). */
  skip?: string | null;
  /** Safe distance for cards (Board lab `safe`, 24; at least 16). */
  safe?: number;
  /** Types a card may sit inside (AREAS). */
  isArea?: (o: PlaceBox) => boolean;
}

export interface FreeSpot extends Box {
  /** False when the spot centred on `at` was already clear. */
  moved: boolean;
}

/**
 * The free spot closest to `at` for a w x h thing: centred there if nothing is in the way, else the nearest place that
 * overlaps nothing, searched in widening rings (24 px steps for cards, 40 otherwise, up to 80 rings).
 */
export function nearestFree(
  w: number,
  h: number,
  at: Point,
  { others = [], card = false, skip = null, safe = 24, isArea = (o) => AREAS.has(o.type || '') }: NearestFreeOpts = {},
): FreeSpot {
  const pad = card ? Math.max(16, +safe || 24) : PLACE_GAP;
  const all = others.filter((o) => (skip == null || o.id !== skip) && (!card || !isArea(o)));
  const clear = (r: Point) =>
    !all.some((o) => r.x < o.x + o.w + pad && r.x + w + pad > o.x && r.y < o.y + o.h + pad && r.y + h + pad > o.y);
  const x0 = Math.round(at.x - w / 2);
  const y0 = Math.round(at.y - h / 2);
  if (clear({ x: x0, y: y0 })) return { x: x0, y: y0, w, h, moved: false };
  const step = card ? 24 : 40;
  for (let ring = 1; ring <= 80; ring++) {
    const cand: { x: number; y: number; d: number }[] = [];
    for (let i = -ring; i <= ring; i++)
      for (const [dx, dy] of [
        [i, -ring],
        [i, ring],
        [-ring, i],
        [ring, i],
      ] as const)
        cand.push({ x: x0 + dx * step, y: y0 + dy * step, d: Math.hypot(dx, dy) });
    cand.sort((a, b) => a.d - b.d);
    const ok = cand.find(clear);
    if (ok) return { x: ok.x, y: ok.y, w, h, moved: true };
  }
  return { x: x0, y: y0, w, h, moved: false };
}

export interface SmartSpotOpts {
  others?: PlaceBox[];
  /** The thing you were last working with (last selected on this board in the last 15 minutes). */
  anchor?: PlaceBox | null;
  /** The world rect on screen. */
  view: Box;
  skip?: string | null;
}

/** A free spot for a w x h thing, beside what you were last working with (to its right, else below), else beside what is on screen. */
export function smartSpot(w: number, h: number, { others = [], anchor = null, view, skip = null }: SmartSpotOpts): Box {
  const all = others.filter((o) => skip == null || o.id !== skip);
  const free = (r: Box) => !all.some((o) => hit(r, o));
  const onScreen = all.filter(
    (o) => o.x < view.x + view.w && o.x + o.w > view.x && o.y < view.y + view.h && o.y + o.h > view.y,
  );
  const tries: Point[] = [];
  if (anchor) {
    tries.push(
      { x: anchor.x + anchor.w + PLACE_GAP, y: anchor.y },
      { x: anchor.x, y: anchor.y + anchor.h + PLACE_GAP },
    );
    for (let k = 1; k < 8; k++)
      tries.push({ x: anchor.x + anchor.w + PLACE_GAP + k * (w / 2 + PLACE_GAP), y: anchor.y });
  }
  if (onScreen.length) {
    const right = Math.max(...onScreen.map((o) => o.x + o.w));
    const top = Math.min(...onScreen.map((o) => o.y));
    const bottom = Math.max(...onScreen.map((o) => o.y + o.h));
    const left = Math.min(...onScreen.map((o) => o.x));
    tries.push({ x: right + PLACE_GAP, y: top }, { x: left, y: bottom + PLACE_GAP });
  }
  // the middle of the view, a little above centre (45% down)
  tries.push({ x: view.x + view.w / 2 - w / 2, y: view.y + view.h * 0.45 - h / 2 });
  for (const t of tries) {
    const r = { x: Math.round(t.x), y: Math.round(t.y), w, h };
    if (free(r)) return r;
  }
  const t0 = tries[0]!;
  for (let dy = 0; dy < 4000; dy += 120)
    for (let dx = 0; dx < 4000; dx += 120) {
      const r = { x: Math.round(t0.x + dx), y: Math.round(t0.y + dy), w, h };
      if (free(r)) return r;
    }
  return { x: Math.round(t0.x), y: Math.round(t0.y), w, h };
}

/**
 * Where the view glides to show a new thing (board/place.js `reveal`): centred at the current zoom when it fits
 * (520 ms), else zoomed out just enough to show all of it (900 ms).
 */
export function reveal(r: Box, cam: Camera, vw: number, vh: number): { camera: Camera; ms: number } {
  const fits = r.w * cam.z < vw - 240 && r.h * cam.z < vh - 260;
  if (!fits)
    return {
      camera: fitCamera({ x: r.x - 60, y: r.y - 60, w: r.w + 120, h: r.h + 120 }, vw, vh, {
        pad: { t: 100, r: 80, b: 120, l: 80 },
      }),
      ms: 900,
    };
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  return { camera: { z: cam.z, x: vw / 2 - cx * cam.z, y: vh * 0.47 - cy * cam.z }, ms: 520 };
}
