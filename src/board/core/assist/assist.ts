// The drag constraint pipeline. Port of jody-app lab/dragAssist.js `makeAssist` / `adjust` / `end` as a pure step
// function: `createAssist(setup)` once at drag start, `assistStep(state, input)` per pointer move (returns the next
// state), `assistCommit(state, moved)` on release.
//
// Pipeline per move (dragAssist.js:52-123):
//   1. grid snap (settings.grid, only with `gridSnap`; TUNED snap is 'free') or the alignment snapper (guides);
//   2. Cmd = free move, skipping every assist (except when carrying a group into a link preview);
//   3. over a container that lays out its cards (`standBack`), the assist stands back;
//   4. join reach: past the safe room, an area `reach` wide links without pushing (TUNED joinReach 0: off);
//   5. once through a card's room: free until pulled back out; the side of contact gives the join (or tabs in the
//      middle `joinMid`% when `tabsOk`);
//   6. otherwise push out of the safe room (24) around every card within reach 900, up to 4 passes, keeping a closer
//      starting gap; a push deeper than friction / zoom (40 / z) breaks through.
//
// What the original read implicitly, and what this takes instead:
// - store items and widgets, `boardOf` / `pageOf`, the ZONES and SKIP type lists, `dying` / `archived` / `pdock` /
//   `inTab` / `inSet` / `stepOf` / `calAway`: an `items` list plus `isZone` (caps.zone) and `isObstacle` predicates;
//   docked, hidden and inactive-tab items, and children of carried cards, are never obstacles.
// - frames, linksets and calendars found by type: `standBack` boxes from the caller.
// - `getCam().z`: `zoom` in each step input.
// - `lab('safe' | 'friction' | 'connect' | 'joinReach' | 'joinCard*' | 'joinZoom*' | 'joinMid' | 'tabsOn' | 'snap')`:
//   `settings` plus the explicit options below.
// - D-105 `SOLID` (frame, linkset, calendar by type) and `solidAt`: the `solid` predicate (caps.solid). Moving a solid
//   zone runs the assist in zone mode: the zone keeps the safe distance from cards and other solid zones like a card
//   does, never links, never makes tabs and never breaks through; the cards on it move with it and take no part; a
//   card sitting on another (unmoved) solid zone is covered by that zone's room.
// - `joinPreview.set` (a store the overlay read) and `showAreas` (DOM): the step returns the preview instead.
// - `makeTabs` on drop: `assistCommit` reports a tab target; the intent layer commits it.
// - the settle animation (`settleFrom`, getComputedStyle): React layer, using SETTLE_MS.
import type { Box, InteractionSettings, Item, Op, Point, Side } from '../types';
import { boxOf, gapBetween, hits, insideBox, midOf, sideOf, unionBox } from '../glue/box';
import { JOIN_MID } from '../glue/constants';
import { joinable, joinOps, joinPreview, type JoinOpts, type JoinPreview } from '../glue/join';
import { partedBoxes } from './parting';
import { isSolid } from './stops';

/** Obstacles further than this from the dragged box at drag start are ignored (dragAssist.js `reach`). */
export const ASSIST_REACH = 900;
/** Push-out passes per move. */
export const PUSH_PASSES = 4;

/** Connect area per card size and zoom (lab joinReach, joinCard*, joinZoom*). TUNED: size 0 (off). */
export interface ReachOpts {
  /** World units past the safe room that link without pushing (0: push through). */
  size: number;
  cardK?: number;
  cardRef?: number;
  cardMin?: number;
  cardMax?: number;
  zoomK?: number;
  /** Zoom (%) at which the area is as set. */
  zoomRef?: number;
}

/** Card-size factor for the reach. dragAssist.js `reachCardF`. */
export function reachCardF(o: Box, r: Partial<ReachOpts> = {}): number {
  const k = Math.max(0, r.cardK ?? 0);
  if (!k) return 1;
  const ref = Math.max(20, r.cardRef ?? 300);
  const f = Math.pow(Math.max(1, Math.min(o.w, o.h)) / ref, k);
  return Math.max(r.cardMin ?? 0.5, Math.min(r.cardMax ?? 2, f));
}
/** Zoom factor for the reach. dragAssist.js `reachZoomF`. */
export function reachZoomF(z: number, r: Partial<ReachOpts> = {}): number {
  const k = r.zoomK ?? 0;
  if (!k) return 1;
  const ref = Math.max(0.05, (r.zoomRef ?? 100) / 100);
  return Math.pow(ref / Math.max(0.05, z), k);
}

/** Alignment snapper (board/dragExtras.js `makeSnapper().snap`), injected. Returns the adjustment and guides. */
export interface DragSnapper {
  snap(box: Box, free: boolean): { dx: number; dy: number; guides?: readonly unknown[] };
}

/** Everything the assist needs at drag start. */
export interface AssistSetup extends JoinOpts {
  /** Carried ids (selection plus group members), before any Option-copy. */
  carry: readonly string[];
  /** The card under the pointer. */
  leadId: string;
  /** Every board item at drag start. */
  items: readonly Item[];
  settings: Pick<InteractionSettings, 'safeGap' | 'friction' | 'grid'>;
  /** Grid snap on (TUNED snap 'free': off). */
  gridSnap?: boolean;
  /** Safe area on (TUNED true). */
  safeArea?: boolean;
  /** Linking on (TUNED true; settings `enable.link`). */
  connect?: boolean;
  /** Containers (caps.zone): never obstacles; carrying one turns the assist off unless it is `solid`. */
  isZone?: (it: Item) => boolean;
  /**
   * D-105: zones that keep the safe area like cards (caps.solid: templates, Links, the calendar). Carrying one turns
   * on zone mode (see the file header); other solid zones are then obstacles. Default: none.
   */
  solid?: (it: Item) => boolean;
  /** Extra obstacle rule (same board and page, not a sticker, line or section). */
  isObstacle?: (it: Item) => boolean;
  /** Items that are carried but take no part (stickers, lines). */
  ignore?: (it: Item) => boolean;
  /** Containers that lay out their own cards (frames, Links, calendar): over one, the assist stands back. */
  standBack?: readonly Box[];
  reach?: ReachOpts;
  /** Can the carried cards become tabs of `targetId`? (TUNED tabsOn false: omit.) */
  tabsOk?: (carry: readonly string[], targetId: string) => boolean;
  /** Middle area for tabs, % of the card (64). */
  joinMid?: number;
  snapper?: DragSnapper;
}

interface Obstacle extends Box {
  id: string;
  gap0: number;
}
type Cand = { target: string; side: Side | 'mid' };

/** Assist state carried between steps. Treat as opaque. */
export interface AssistState {
  setup: AssistSetup;
  lead: Item;
  movers: Item[];
  start: Box;
  obstacles: Obstacle[];
  through: { id: string } | null;
  cand: Cand | null;
  /** D-105: a solid zone is being moved (no links, no tabs, no break-through). */
  zoneMode: boolean;
}

/** One pointer move. */
export interface AssistInput {
  /** Offset the pointer asks for, world units, from the drag start. */
  raw: Point;
  /** Cmd or Ctrl held. */
  meta?: boolean;
  /** Camera scale. */
  zoom: number;
}

/** Pushing against a card's safe room: drives the strip and glow. `k` is 0..1 of the way to breaking through. */
export interface Pressing {
  id: string;
  k: number;
  side: Side;
  m: Box;
}

/** What one step decided. */
export interface AssistResult {
  /** Offset to apply to every carried card, world units. */
  offset: Point;
  /** The carried cards' union box after the offset. */
  box: Box;
  /** Boxes of cards that part for an insert (neighbours pushed aside), world units. */
  pushed: Record<string, Box>;
  /** True once through a card's safe room. */
  breakThrough: boolean;
  /** Guides from the snapper. */
  guides: readonly unknown[];
  join: JoinPreview | null;
  /** Dropping in the middle of a card would make tabs. */
  tab: { targetId: string } | null;
  pressing: Pressing | null;
  state: AssistState;
}

/**
 * Set up one drag. Null when the assist has nothing to do (carrying a zone that is not `solid`, or grid and safe area
 * both off).
 */
export function createAssist(setup: AssistSetup): AssistState | null {
  const { items, carry } = setup;
  const isZone = setup.isZone ?? (() => false);
  const solid = setup.solid ?? (() => false);
  const lead = items.find((o) => o.id === setup.leadId);
  if (!lead) return null;
  const all = carry
    .map((id) => items.find((o) => o.id === id))
    .filter((o): o is Item => !!o && !(setup.ignore && setup.ignore(o)));
  // a section, the matrix or the Archive carries its own cards: no assist
  if (!all.length || all.some((o) => isZone(o) && !solid(o))) return null;
  const solids = all.filter(solid);
  const zoneMode = solids.length > 0;
  // D-105: the cards a moving solid zone carries move with it and are not what keeps the distance
  const movers = zoneMode
    ? [...solids, ...all.filter((o) => !solid(o) && !solids.some((z) => insideBox(midOf(boxOf(o)), boxOf(z))))]
    : all;
  const safeOn = setup.safeArea ?? true;
  if (!setup.gridSnap && !safeOn) return null;
  const skip = new Set(carry);
  const start = unionBox(movers.map((o) => boxOf(o, setup)));
  const R = ASSIST_REACH;
  const inPlace = (o: Item) => !(setup.isObstacle && !setup.isObstacle(o));
  // D-105 `solidAt`: solid zones that stay put; a card on one is covered by that zone's own room
  const still = zoneMode ? items.filter((z) => !skip.has(z.id) && solid(z) && isSolid(z) && inPlace(z)) : [];
  const onStill = (o: Item) =>
    (!!o.parent && still.some((z) => z.id === o.parent!.id)) ||
    still.some((z) => z.id !== o.id && insideBox(midOf(boxOf(o)), boxOf(z)));
  const obstacles: Obstacle[] = safeOn
    ? items
        .filter(
          (o) =>
            !skip.has(o.id) &&
            isSolid(o) &&
            (zoneMode ? !isZone(o) || solid(o) : !isZone(o)) &&
            !(setup.ignore && setup.ignore(o)),
        )
        .filter(inPlace)
        .filter((o) => !(o.parent && skip.has(o.parent.id)))
        .filter((o) => !zoneMode || solid(o) || !onStill(o))
        .map((o) => ({ id: o.id, ...boxOf(o, setup) }))
        .filter(
          (b) =>
            b.x < start.x + start.w + R &&
            b.x + b.w > start.x - R &&
            b.y < start.y + start.h + R &&
            b.y + b.h > start.y - R,
        )
        // a card that starts closer than the safe distance keeps that gap (no jump); one it overlaps is left alone
        .filter((b) => !hits(start, b, 0))
        .map((b) => ({ ...b, gap0: gapBetween(start, b) }))
    : [];
  return { setup, lead, movers, start, obstacles, through: null, cand: null, zoneMode };
}

/** The smallest move that puts `m` back at `gap` from `o`, along the side it came from, and how deep it was. */
export function pushOut(m: Box, o: Box, gap: number): { dx: number; dy: number; depth: number; side: Side } {
  const side = sideOf(m, o);
  if (side === 'w') return { dx: o.x - gap - (m.x + m.w), dy: 0, depth: m.x + m.w - (o.x - gap), side };
  if (side === 'e') return { dx: o.x + o.w + gap - m.x, dy: 0, depth: o.x + o.w + gap - m.x, side };
  if (side === 'n') return { dx: 0, dy: o.y - gap - (m.y + m.h), depth: m.y + m.h - (o.y - gap), side };
  return { dx: 0, dy: o.y + o.h + gap - m.y, depth: o.y + o.h + gap - m.y, side };
}

/** Is the middle of `m` within the middle `pct`% of `o`? dragAssist.js `midHit`. */
export function midHit(m: Box, o: Box, pct: number): boolean {
  const p = Math.max(0, Math.min(100, pct)) / 100;
  if (!p) return false;
  const c = midOf(m);
  return Math.abs(c.x - (o.x + o.w / 2)) <= (o.w * p) / 2 && Math.abs(c.y - (o.y + o.h / 2)) <= (o.h * p) / 2;
}

/** One pointer move through the pipeline. Pure: returns the next state in `result.state`. */
export function assistStep(state: AssistState, input: AssistInput): AssistResult {
  const st: AssistState = { ...state };
  const { setup, lead, movers, start, obstacles } = st;
  const { items, carry } = setup;
  // D-105: a moving zone has nothing to connect to
  const connect = (setup.connect ?? true) && !st.zoneMode;
  const safeOn = setup.safeArea ?? true;
  const tabsOk = (tid: string) => connect && !!setup.tabsOk && setup.tabsOk(carry, tid);
  const mid = setup.joinMid ?? JOIN_MID;
  let guides: readonly unknown[] = [];

  const grp = movers.length > 1 && movers.some((o) => o.glue);
  const free = !!input.meta && !(grp && st.cand);
  let off: Point = { ...input.raw };
  if (setup.gridSnap && !free) {
    const G = setup.settings.grid || 8;
    off = { x: Math.round((lead.x + off.x) / G) * G - lead.x, y: Math.round((lead.y + off.y) / G) * G - lead.y };
  } else if (setup.snapper) {
    const s = setup.snapper.snap({ ...start, x: start.x + off.x, y: start.y + off.y }, !!input.meta);
    off = { x: off.x + s.dx, y: off.y + s.dy };
    guides = s.guides ?? [];
  }

  const finish = (o: Point, pv: { join?: JoinPreview; tab?: string; pressing?: Pressing } | null): AssistResult => {
    if (!pv || (!pv.join && !pv.tab)) st.cand = st.cand && st.through ? st.cand : null;
    const join = pv?.join ?? null;
    return {
      offset: o,
      box: { ...start, x: start.x + o.x, y: start.y + o.y },
      pushed: join && join.insert ? partedBoxes(join, items, setup) : {},
      breakThrough: !!st.through,
      guides,
      join,
      tab: pv?.tab ? { targetId: pv.tab } : null,
      pressing: pv?.pressing ?? null,
      state: st,
    };
  };

  if (!safeOn || free || !obstacles.length) return finish(off, null);
  const z = input.zoom || 1;
  const SAFE = Math.max(0, setup.settings.safeGap);
  const FR = Math.max(0, setup.settings.friction) / z;
  const M: Box = { x: start.x + off.x, y: start.y + off.y, w: start.w, h: start.h };
  if (!st.zoneMode && (setup.standBack ?? []).some((f) => insideBox(midOf(M), f))) return finish(off, null);

  const r = setup.reach;
  const REACH = connect && r ? Math.max(0, r.size) : 0;
  const zf = reachZoomF(z, r);
  const rOf = (o: Box) => REACH * zf * reachCardF(o, r);

  // at most two rounds: breaking through re-runs the move as "through" (dragAssist.js recursion)
  for (let round = 0; round < 2; round++) {
    if (!st.through && REACH > 0) {
      let best: { id: string; d: number } | null = null;
      for (const o of obstacles) {
        if (!hits(M, o, SAFE + rOf(o))) continue;
        const side = sideOf(M, o);
        if (!joinable(carry, o.id, side, items, setup) && !(midHit(M, o, mid) && tabsOk(o.id))) continue;
        const d = gapBetween(M, o);
        if (!best || d < best.d) best = { id: o.id, d };
      }
      if (best) st.through = { id: best.id };
    }
    if (st.through) {
      const o = obstacles.find((b) => b.id === st.through!.id);
      if (o && hits(M, o, SAFE + rOf(o))) {
        if (midHit(M, o, mid) && tabsOk(o.id)) {
          st.cand = { target: o.id, side: 'mid' };
          return finish(off, { tab: o.id });
        }
        const side = sideOf(M, o);
        st.cand = connect && joinable(carry, o.id, side, items, setup) ? { target: o.id, side } : null;
        return finish(off, st.cand ? { join: joinPreview(carry, o.id, side, items, setup) } : null);
      }
      st.through = null;
      st.cand = null;
    }
    // push out of the safe room around every card in reach; the deepest push decides a break-through
    let push: (ReturnType<typeof pushOut> & { id: string }) | null = null;
    for (let pass = 0; pass < PUSH_PASSES; pass++) {
      let moved = false;
      for (const o of obstacles) {
        const gap = Math.min(SAFE, o.gap0);
        if (!hits(M, o, gap - 0.01)) continue;
        const p = pushOut(M, o, gap);
        if (!push || p.depth > push.depth) push = { ...p, id: o.id };
        M.x += p.dx;
        M.y += p.dy;
        moved = true;
      }
      if (!moved) break;
    }
    if (push && push.depth > FR && round === 0 && !st.zoneMode) {
      st.through = { id: push.id };
      M.x = start.x + off.x;
      M.y = start.y + off.y;
      continue;
    }
    // the held card stays at the safe distance while you push (the strip shows how hard)
    const pressing: Pressing | null = push
      ? { id: push.id, k: Math.min(1, push.depth / Math.max(1, FR)), side: push.side, m: { ...M } }
      : null;
    return finish({ x: M.x - start.x, y: M.y - start.y }, pressing ? { pressing } : null);
  }
  /* c8 ignore next */
  return finish(off, null);
}

/** What releasing would commit. */
export type AssistCommit =
  { kind: 'join'; targetId: string; side: Side; ops: Op[] } | { kind: 'tab'; targetId: string } | null;

/** The drag ended: the join (or tab merge) the last step showed, or null. dragAssist.js `end`. */
export function assistCommit(state: AssistState | null, moved = true): AssistCommit {
  if (!state || !moved || !state.cand) return null;
  const { cand, setup } = state;
  if (cand.side === 'mid') return { kind: 'tab', targetId: cand.target };
  const ops = joinOps(setup.carry, cand.target, cand.side, setup.items, setup);
  return ops ? { kind: 'join', targetId: cand.target, side: cand.side, ops } : null;
}
