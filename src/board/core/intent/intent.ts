// What releasing a drag would do, resolved in one fixed order, and the ops that commit it.
//
// FIXED ORDER (docs/04, docs/research/06 C.4): dock > drop-into / nest > tab > join > unlink (tear-off) > none.
//
// jody-app had no order: board/Board.jsx's pointer-up handler (`up`, lines ~1071-1146) ran a sequence of side effects,
// several of them async imports, and the first to `return` won. How each maps to one kit intent:
//
// | Board.jsx step (line)                                             | Effect in jody-app                      | Kit intent |
// | :---------------------------------------------------------------- | :-------------------------------------- | :--------- |
// | `assist.end` (1085)                                               | join committed at once, before the rest | join       |
// | steps `dock(id, ds.parent, ds.index)` (1090-1091)                 | sticky docked as a step (ran even after a join) | nest |
// | `settleCalendar` (1093)                                           | note dated by the day under it (async)  | drop       |
// | files `addCards` (1098)                                           | link/media cards become file rows; returns, even after a join | drop |
// | `if (joined) return` (1100)                                       | stops the rest                          | (join)     |
// | frames `settle` (1106)                                            | card laid out in a Kanban cell (async)  | drop       |
// | links `settleSets` (1108)                                         | card absorbed into Relevant links (async) | drop     |
// | tabs `commitMerge` (1120)                                         | widget merged as a tab; card put back   | tab        |
// | `commitDock(applyDock(...))` (1130)                               | widget docked; card put back            | dock       |
// | archive `settleArchive` (1134)                                    | put away in the Archive (async)         | drop       |
// | `movedToQuadrant` / `giveToJody` (1140)                           | planning matrix quadrant                | drop       |
// | tear-off `detach(id, {nudge:false})` at drag start (899, 1003)    | card leaves its group                   | unlink     |
//
// So the steps, calendar and frame or links settles could all fire for one drop; the kit picks exactly one.
//
// The original read the DOM (`elementsFromPoint` for the files widget, header hit tests for tabs, viewport size for
// docking) and module stores (`dropStep`, `dropDay`, `frameHover`, `dockPreview`); here every target is found by an
// injected resolver, so this module stays pure.
import type { Box, Capabilities, DockRef, InteractionSettings, Intent, Item, Op, Point, Side } from '../types';
import { dockWidthFor } from '../dock/docking';
import { insideBox, midOf, patchesToOps, type FoldOpts } from '../glue/box';
import type { JoinOpts, JoinPreview } from '../glue/join';
import { joinOps } from '../glue/join';
import { applyPatches, detachOne } from '../glue/unlink';

type DockIntent = Extract<Intent, { kind: 'dock' }>;
type DropIntent = Extract<Intent, { kind: 'drop' }>;
type NestIntent = Extract<Intent, { kind: 'nest' }>;
type TabIntent = Extract<Intent, { kind: 'tab' }>;

/** What the resolver sees on a pointer move or release. */
export interface IntentCtx {
  /** The card under the pointer. */
  leadId: string;
  /** Carried ids (selection plus group members). */
  carry: readonly string[];
  /** Every board item. */
  items: readonly Item[];
  settings: Pick<InteractionSettings, 'dockEdge' | 'dockWidth' | 'nestMargin' | 'safeGap'>;
  /** The lead's box as dragged now, world units. Its middle is the drop point. */
  box: Box;
  /** Pointer, screen px (docking is decided in screen space). */
  pointer: Point;
  /** Viewport size, screen px (for the default edge dock). */
  viewport?: { w: number; h: number };
  /** Every carried card may dock (caps.dock). */
  canDock?: boolean;
  /** Dock solver (lib/docking.js `dockTarget` + `previewRect`). Default: `edgeDock` at settings.dockEdge. */
  dock?: (pointer: Point) => DockIntent | null;
  /**
   * The `dock` capability of an item (`caps(item).dock`), for its sidebar width (`dockWidthFor`). Omitted: every card
   * declares `settings.dockWidth`.
   */
  dockCap?: (item: Item) => Capabilities['dock'] | undefined;
  /** Container resolver: a drop target or nesting parent under `middle` (the dragged card's middle point). */
  container?: (middle: Point) => DropIntent | NestIntent | null;
  /** Tab resolver: another card's header under the pointer. */
  tab?: (pointer: Point) => TabIntent | null;
  /** The join the drag assist shows now (`assistStep().join`). */
  join?: JoinPreview | null;
  /** The lead was torn off its group (Cmd-drag, or the only selected card of a group). */
  tearOff?: boolean;
}

/**
 * Default dock solver: within `dockEdge` px of the left or right screen edge, a new first column of `dockWidth`.
 * The full solver (existing columns, outer quarters make a new column) is lib/docking.js `dockTarget`.
 */
export function edgeDock(
  pointer: Point,
  viewport: { w: number; h: number },
  s: Pick<InteractionSettings, 'dockEdge' | 'dockWidth'>,
  width: number = s.dockWidth,
): DockIntent | null {
  if (pointer.x <= s.dockEdge)
    return { kind: 'dock', side: 'left', col: 0, row: 0, rect: { x: 0, y: 0, w: width, h: viewport.h } };
  if (pointer.x >= viewport.w - s.dockEdge)
    return {
      kind: 'dock',
      side: 'right',
      col: 0,
      row: 0,
      rect: { x: viewport.w - width, y: 0, w: width, h: viewport.h },
    };
  return null;
}

/** The sidebar width of `item` (`dockWidthFor`); without a `dockCap` the settings' width stands in as declared. */
const widthOf = (
  item: Item | undefined,
  s: Pick<InteractionSettings, 'dockWidth'>,
  dockCap?: (item: Item) => Capabilities['dock'] | undefined,
): number => (item ? dockWidthFor(item, dockCap ? dockCap(item) : { width: s.dockWidth }) : s.dockWidth);

/**
 * The topmost container whose box (grown by `margin`) holds `middle` and that `accepts` it. `candidates` are ordered
 * topmost first. Carried items are skipped. Helper for a `container` resolver.
 */
export function findContainer(
  middle: Point,
  candidates: readonly Item[],
  accepts: (container: Item) => boolean,
  carry: readonly string[] = [],
  margin = 0,
): Item | null {
  for (const c of candidates) {
    if (carry.includes(c.id) || c.hidden) continue;
    const r = { x: c.x - margin, y: c.y - margin, w: c.w + 2 * margin, h: c.h + 2 * margin };
    if (insideBox(middle, r) && accepts(c)) return c;
  }
  return null;
}

/** What releasing would do right now, in the fixed order. Null: a plain move. */
export function resolveIntent(ctx: IntentCtx): Intent | null {
  // 1. dock: screen edge (or an existing dock column)
  if (ctx.canDock) {
    const d = ctx.dock
      ? ctx.dock(ctx.pointer)
      : ctx.viewport
        ? edgeDock(
            ctx.pointer,
            ctx.viewport,
            ctx.settings,
            widthOf(
              ctx.items.find((o) => o.id === ctx.leadId),
              ctx.settings,
              ctx.dockCap,
            ),
          )
        : null;
    if (d) return d;
  }
  // 2. drop into, or nest under, the container under the dragged card's middle
  if (ctx.container) {
    const c = ctx.container(midOf(ctx.box));
    if (c) return c;
  }
  // 3. tab: onto another card's header
  if (ctx.tab) {
    const t = ctx.tab(ctx.pointer);
    if (t) return t;
  }
  // 4. join: the contact side the assist found after breaking through
  if (ctx.join) return { kind: 'join', targetId: ctx.join.targetId, side: ctx.join.side, slot: ctx.join.slot };
  // 5. torn off its group: leaves it
  if (ctx.tearOff) return { kind: 'unlink', ids: [ctx.leadId] };
  return null;
}

/** Commit context: the items as they are now, plus injected writers for intents the core cannot write alone. */
export interface CommitCtx extends JoinOpts, FoldOpts {
  leadId: string;
  carry: readonly string[];
  items: readonly Item[];
  settings: Pick<InteractionSettings, 'dockWidth' | 'safeGap'>;
  /** The lead was torn off its group: it leaves the group first (no nudge). */
  tearOff?: boolean;
  /** Writes a dock (lib/docking.js `applyDock` re-numbers the other windows). Default: the lead's `dock` only. */
  dockOps?: (intent: DockIntent, items: readonly Item[]) => Op[];
  /** The `dock` capability of an item, for the default dock write's width (`dockWidthFor`). */
  dockCap?: (item: Item) => Capabilities['dock'] | undefined;
  /** Writes a drop: the target's `DropTarget.drop(dragged, at, ctx)`. Required for drop intents. */
  dropOps?: (intent: DropIntent, items: readonly Item[]) => Op[];
  /** Writes a nest (the parent's NestSpec layout). Default: the lead's `parent`. */
  nestOps?: (intent: NestIntent, items: readonly Item[]) => Op[];
  /** Writes a tab merge (lib/tabs.js). Default: the lead's `tab`. */
  tabOps?: (intent: TabIntent, items: readonly Item[]) => Op[];
}

/**
 * Whether the drag's own move should be committed with the intent. Docking and tab merges put the card back where it
 * was (Board.jsx: "it keeps its place on the board").
 */
export const intentKeepsMove = (intent: Intent | null): boolean =>
  !intent || (intent.kind !== 'dock' && intent.kind !== 'tab');

/** The ops that commit `intent` (relations, and the join layout). The caller adds the move itself. */
export function commitIntent(intent: Intent | null, ctx: CommitCtx): Op[] {
  let items = ctx.items;
  const pre: Op[] = [];
  if (ctx.tearOff && intent?.kind !== 'unlink') {
    const d = detachOne(ctx.leadId, items, { ...ctx, nudge: false });
    pre.push(...d);
    items = applyPatchOps(items, d);
  }
  if (!intent) return pre;
  switch (intent.kind) {
    case 'join': {
      const ids = ctx.tearOff ? [ctx.leadId] : ctx.carry;
      return [...pre, ...(joinOps(ids, intent.targetId, intent.side as Side, items, ctx) ?? [])];
    }
    case 'dock': {
      if (ctx.dockOps) return [...pre, ...ctx.dockOps(intent, items)];
      const lead = items.find((o) => o.id === ctx.leadId);
      const dock: DockRef = {
        side: intent.side,
        col: intent.col,
        row: intent.row,
        w: widthOf(lead, ctx.settings, ctx.dockCap),
      };
      return lead ? [...pre, ...patchesToOps({ [lead.id]: { dock } })] : pre;
    }
    case 'drop':
      return [...pre, ...(ctx.dropOps ? ctx.dropOps(intent, items) : [])];
    case 'nest':
      if (ctx.nestOps) return [...pre, ...ctx.nestOps(intent, items)];
      return [...pre, ...patchesToOps({ [ctx.leadId]: { parent: { id: intent.parentId, order: intent.index } } })];
    case 'tab':
      if (ctx.tabOps) return [...pre, ...ctx.tabOps(intent, items)];
      return [
        ...pre,
        ...patchesToOps({ [ctx.leadId]: { tab: { host: intent.hostId, index: intent.index, active: true } } }),
      ];
    case 'unlink': {
      const out: Op[] = [];
      for (const id of intent.ids) {
        const d = detachOne(id, items, { ...ctx, nudge: false });
        out.push(...d);
        items = applyPatchOps(items, d);
      }
      return out;
    }
  }
}

/** Apply patch ops to an item list (pure; other ops are ignored). */
export function applyPatchOps(items: readonly Item[], ops: readonly Op[]): Item[] {
  let out = items as Item[];
  for (const op of ops)
    if (op.op === 'patch') out = applyPatches(out, { [op.id]: op.data ? { ...op.set, data: op.data } : op.set });
  return out;
}
