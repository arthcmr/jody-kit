// The board runtime: one per <Board>. Holds the session state, the widget registry, the camera and the derived views
// of the store (canvas order, spatial index, capabilities), and implements every BoardRuntime action as one
// transaction. The pointer session (session.ts) and the keyboard (keys.ts) drive it. No module-level state: two
// boards on a page each have their own.
import type {
  Box,
  BoardStore,
  Camera,
  Capabilities,
  DropCtx,
  GestureFrame,
  InteractionSettings,
  Item,
  ItemApi,
  MenuEntry,
  NestSpec,
  Op,
  Point,
  Txn,
} from '../core/types';
import { createRegistry, type Registry } from '../core/model/registry';
import { childrenOf as childrenOfStore, itemsOf } from '../core/model/selectors';
import { createSpatialIndex, screenToWorld, viewRect, type WheelMode } from '../core/geometry';
import { hitBandsAt, hitReach, hitTest as coreHitTest, type HitCandidate } from '../core/hit';
import { cursorSettings, type CursorSettings } from '../core/model/settings';
import { tidyGroups, unlinkOps } from '../core/glue/unlink';
import { joinOps } from '../core/glue/join';
import { groupIdsOf } from '../core/glue/graph';
import { applyPatchOps } from '../core/intent';
import { activeTab, hostOf, type TabItems } from '../core/tabs';
import {
  applyDock,
  commitDock,
  DOCK,
  dockColumnCount,
  dockLayout,
  dockWidthFor,
  floatOps,
  type CommitDockOpts,
  type DockWindows,
} from '../core/dock';
import { dockHitTest, type DockHit, type DockHitWindow } from '../core/hit';
import { stackLayoutOps } from '../core/layout/stack';
import {
  MIME,
  clipText,
  decodeClip,
  emptyPasteState,
  encodeClip,
  gather,
  pasteClip,
  type IsStep,
  type PasteState,
} from '../core/place';
import { PORTS, portAt, portsVisible, type PortSpot } from '../core/edges/ports';
import {
  carryIds,
  foldedAway,
  geometricMembers,
  nestRemoveOps,
  relayoutChildren,
  rollupOf,
  specAccepts,
} from '../core/nest';
import type { AnyWidgetDef } from './defs';
import type { BoardCallbacks, BoardRuntime, Hit, SessionState, Tool } from './runtime';
import { createCamera, type CameraController } from './camera';
import { hintFor, type KeyBinding } from './keymap';
import type { BoardLabels } from './labels';

/** Which widget type each creation tool makes. */
export type ToolTypes = Partial<Record<'sticky' | 'section' | 'text' | 'draw', string>>;

export interface RuntimeOptions {
  store: BoardStore;
  widgets: readonly AnyWidgetDef[];
  settings: InteractionSettings;
  callbacks: BoardCallbacks;
  toolTypes: ToolTypes;
  readOnly: boolean;
  keymap: readonly KeyBinding[];
  labels: BoardLabels;
  onToolChange?: (tool: Tool) => void;
  /** What a drag on the empty board does (the `Board` prop, D-96). Default 'select'. */
  dragMode?: DragMode;
  /** What the mouse wheel does (the `Board` prop, D-101). Default 'scroll'. */
  wheelMode?: WheelMode;
}

/** Click and drag on the empty board: a selection band, or a pan (Shift or Cmd then selects). */
export type DragMode = 'select' | 'pan';

/** The full runtime: the contract plus the optional members this board implements. */
export type FullRuntime = BoardRuntime &
  Required<
    Pick<
      BoardRuntime,
      'registerOverlay' | 'run' | 'openMenu' | 'closeMenu' | 'focusItem' | 'addChild' | 'wrapInSection' | 'dockRects'
    >
  >;

/** What the session, the keyboard and the React layer share. Internal. */
export interface Internals {
  rt: FullRuntime;
  cam: CameraController;
  opts(): RuntimeOptions;
  state(): SessionState;
  setState(patch: Partial<SessionState>): void;
  items(): Item[];
  item(id: string): Item | undefined;
  caps(item: Item): Capabilities;
  specOf(item: Item): NestSpec | null;
  childrenOf(id: string): Item[];
  dropCtx(target: Item): DropCtx;
  /** Stored box (tab members take their host's place; folded items their fold height). */
  restBox(id: string): Box | null;
  /** Previewed boxes during a gesture. */
  transient: Map<string, Box>;
  canvasOrder(): readonly string[];
  zOf(id: string): number;
  isZone(item: Item): boolean;
  newId(type: string): string;
  commit(ops: Op[], label: string, undo?: Txn['undo']): void;
  /** True while the runtime's own commit is being applied to the store. */
  committing(): boolean;
  emitGesture(frame: GestureFrame | null): void;
  hitAt(p: Point, opts?: { touch?: boolean }): Hit | null;
  /** The docked windows (and `extra`, a card about to dock) for the dock solver, each at its `dockWidthFor` width. */
  dockWindows(extra?: string): DockWindows;
  /** Ops options for `commitDock` / `floatOps`: the `dock` capability of each item. */
  dockOpts: CommitDockOpts;
  /** The docked windows in screen px (board-root space), for `dockHitTest`. */
  dockHitWindows(): DockHitWindow[];
  /** What screen point `p` hits on the docked windows (side handle, seam, body), or null. Not on touch. */
  dockHitAt(p: Point): DockHit | null;
  /** Whether `o` is a step: its parent lays its children out as a stack (`nest.layout === 'stack'`). */
  isStep: IsStep;
  /**
   * D-96: the innermost zone (caps.zone: section, template, Links, calendar, matrix) under world point `w`, the
   * smallest when several overlap, or null. Docked and hidden items do not count.
   */
  zoneAt(w: Point): Item | null;
  /**
   * Port layers mounted (the edges layer's dots). While one is, a port spot on a card's side takes the place of that
   * side's resize edge, as in the app (cursors/engine.js: a sticky's sides pull arrows, its corners still resize).
   */
  portsOn: number;
  /** The port spot under world point `w` (topmost card with `ports`, ports visible at this zoom), or null. */
  portSpotAt(w: Point): PortSpot | null;
  /** Ids that take part when `ids` move: link group members (unless torn off) and carried children. */
  carrySet(ids: readonly string[], opts?: { tearOff?: string | null }): string[];
  /** Ids to render (culled to the view). */
  renderIds(): readonly string[];
  subscribeRender(l: () => void): () => void;
  registerEl(id: string, el: HTMLElement | null): void;
  /** Called by the session to cancel a gesture; set by the session. */
  cancelGesture: () => void;
  /** Session hook for store changes during a gesture; set by the session. */
  onStoreChange: () => void;
  guidesAlways: boolean;
  pointerWorld(): Point;
  dispose(): void;
}

const EMPTY: readonly string[] = [];

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

const initialState = (tool: Tool = 'select'): SessionState => ({
  phase: 'idle',
  tool,
  hover: null,
  pressed: null,
  selection: EMPTY,
  editing: null,
  focused: null,
  boxes: {},
  intent: null,
  guides: [],
  band: null,
  pointer: { x: 0, y: 0 },
  modifiers: { shift: false, alt: false, meta: false, space: false },
  touch: false,
  held: 0,
  overlay: false,
  draft: null,
  creating: null,
  menu: null,
  dockLayout: null,
  parted: null,
  active: EMPTY,
});

/** Header height of a zone container, world units: that strip takes the pointer, the rest lets it through. */
export const ZONE_HEADER = 56;

export interface CreateRuntimeInput extends RuntimeOptions {
  camera?: Camera;
  tool?: Tool;
}

/** Create a board runtime. The <Board> component does this once per instance. */
/** Internals plus what the Board component drives. */
export interface BoardController extends Internals {
  /** Run a keymap action; replaced by the keyboard module. */
  runAction: (action: string) => boolean;
  setPointerWorld(p: Point): void;
  attach(root: HTMLElement | null): void;
  update(next: Partial<CreateRuntimeInput>): void;
}

export function createBoardRuntime(input: CreateRuntimeInput): BoardController {
  let o: RuntimeOptions = { ...input };
  let registry: Registry = createRegistry(o.widgets as AnyWidgetDef[]);
  let capsCache = new WeakMap<Item, Capabilities>();
  let state = initialState(input.tool);
  const listeners = new Set<() => void>();
  const gestureLs = new Set<(f: GestureFrame | null) => void>();
  const renderLs = new Set<() => void>();
  const els = new Map<string, HTMLElement>();
  const radii = new Map<string, number>();
  const transient = new Map<string, Box>();
  let root: HTMLElement | null = null;
  let overlays = 0;
  let committing = false;
  let idSeq = 0;
  const idBase = Math.random().toString(36).slice(2, 7);
  let clip: string | null = null;

  // ------------------------------------------------------------------ derived views of the store
  let version = 0;
  let cache: {
    v: number;
    items?: Item[];
    map?: Record<string, Item>;
    canvas?: string[];
    z?: Map<string, number>;
    index?: ReturnType<typeof createSpatialIndex>;
    kids?: Map<string, Item[]>;
  } = { v: -1 };
  const fresh = () => {
    if (cache.v !== version) cache = { v: version };
    return cache;
  };

  const items = (): Item[] => {
    const c = fresh();
    return (c.items ??= itemsOf(o.store));
  };
  const itemMap = (): Record<string, Item> => {
    const c = fresh();
    return (c.map ??= Object.fromEntries(items().map((it) => [it.id, it])));
  };
  const item = (id: string) => o.store.getItem(id);

  const childrenOf = (id: string): Item[] => {
    const c = fresh();
    if (!c.kids) {
      const m = new Map<string, Item[]>();
      for (const it of items()) {
        const p = it.parent?.id;
        if (!p) continue;
        if (!m.has(p)) m.set(p, []);
      }
      for (const p of m.keys()) m.set(p, childrenOfStore(o.store, p));
      c.kids = m;
    }
    return c.kids.get(id) ?? [];
  };

  const caps = (it: Item): Capabilities => {
    const hit = capsCache.get(it);
    if (hit) return hit;
    const parent = it.parent ? item(it.parent.id) : undefined;
    const parentCaps = parent && parent !== it ? caps(parent) : undefined;
    const c = registry.caps(it, o.settings, { parent, parentCaps, depth: it.parent ? 1 : 0 });
    capsCache.set(it, c);
    return c;
  };
  const specOf = (it: Item): NestSpec | null => caps(it).nest ?? null;
  const isZone = (it: Item) => !!caps(it).zone;

  const foldH = (it: Item): number | null => {
    if (!it.fold) return null;
    const f = caps(it).fold;
    return f ? f.height : null;
  };

  const restBox = (id: string): Box | null => {
    const it = item(id);
    if (!it) return null;
    const host = it.tab && it.tab.host !== it.id ? item(it.tab.host) : undefined;
    const b = host ?? it;
    const fh = foldH(b);
    return { x: b.x, y: b.y, w: b.w, h: fh ?? b.h };
  };

  const canvasOrder = (): string[] => {
    const c = fresh();
    if (c.canvas) return c.canvas;
    const all = items();
    const ws = itemMap() as TabItems;
    const getItem = (id: string) => item(id);
    const zones: string[] = [];
    const cards: string[] = [];
    for (const it of all) {
      if (it.hidden || it.dock) continue;
      if (it.tab && activeTab(ws, hostOf(ws, it.id)) !== it.id) continue;
      if (it.parent && foldedAway(it, getItem, specOf)) continue;
      (isZone(it) ? zones : cards).push(it.id);
    }
    c.canvas = [...zones, ...cards];
    c.z = new Map(c.canvas.map((id, i) => [id, i]));
    return c.canvas;
  };
  const zOf = (id: string) => {
    canvasOrder();
    return fresh().z?.get(id) ?? 0;
  };

  const spatial = () => {
    const c = fresh();
    if (c.index) return c.index;
    const idx = createSpatialIndex();
    for (const id of canvasOrder()) {
      const b = restBox(id);
      if (b) idx.insert(id, b);
    }
    c.index = idx;
    return idx;
  };

  // ------------------------------------------------------------------ session state
  const notify = () => listeners.forEach((l) => l());
  const setState = (patch: Partial<SessionState>) => {
    const prevSel = state.selection;
    state = { ...state, ...patch };
    if (patch.selection && !sameList(prevSel, patch.selection)) o.callbacks.onSelectionChange?.(patch.selection);
    notify();
    if (patch.selection || patch.editing !== undefined || patch.active) scheduleRender();
  };

  // ------------------------------------------------------------------ render list (culling)
  let renderIds: readonly string[] = EMPTY;
  let renderPending = 0;
  const computeRender = (): readonly string[] => {
    const order = canvasOrder();
    const s = o.settings;
    const v = cam.viewport();
    if (!s.cull || !v.w || !v.h) return order;
    const c = cam.get();
    const margin = 240 / c.z;
    const r = viewRect(c, v.w, v.h);
    const near = new Set(
      spatial().query({ x: r.x - margin, y: r.y - margin, w: r.w + 2 * margin, h: r.h + 2 * margin }),
    );
    for (const id of state.selection) near.add(id);
    for (const id of state.active ?? EMPTY) near.add(id);
    if (state.editing) near.add(state.editing);
    if (state.focused) near.add(state.focused);
    return order.filter((id) => near.has(id));
  };
  const refreshRender = () => {
    renderPending = 0;
    const next = computeRender();
    if (!sameList(next, renderIds)) {
      renderIds = next;
      renderLs.forEach((l) => l());
    }
  };
  function scheduleRender() {
    if (renderPending) return;
    if (typeof requestAnimationFrame !== 'function') return refreshRender();
    renderPending = requestAnimationFrame(refreshRender);
  }

  // ------------------------------------------------------------------ camera
  const cam: CameraController = createCamera(input.camera ?? { x: 0, y: 0, z: o.settings.fullZoom }, {
    limits: () => ({ min: o.settings.minZoom, max: o.settings.maxZoom, full: o.settings.fullZoom }),
    boxOf: (id) => rt.boxOf(id),
    bounds: () => {
      const bs = canvasOrder()
        .map((id) => restBox(id))
        .filter((b): b is Box => !!b);
      if (!bs.length) return null;
      const x = Math.min(...bs.map((b) => b.x));
      const y = Math.min(...bs.map((b) => b.y));
      return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
    },
    onChange: (c) => o.callbacks.onCameraChange?.(c),
  });
  const offCam = cam.subscribe(scheduleRender);

  // ------------------------------------------------------------------ store subscription
  const offStore = o.store.subscribe(() => {
    version++;
    capsCache = new WeakMap();
    radii.clear();
    // drop selection of items that are gone
    const gone = state.selection.filter((id) => !item(id));
    if (gone.length) setState({ selection: state.selection.filter((id) => !!item(id)) });
    if (state.editing && !item(state.editing)) setState({ editing: null });
    if (!committing) internals.onStoreChange();
    refreshRender();
  });

  // ------------------------------------------------------------------ helpers
  const newId = (type: string) => `${type}-${idBase}${(++idSeq).toString(36)}`;
  const userTxn = (ops: Op[], label: string, undo: Txn['undo'] = 'step'): void => {
    if (!ops.length) return;
    committing = true;
    try {
      o.store.apply({ ops, label, undo, source: 'user' });
    } finally {
      committing = false;
    }
  };
  const writable = () => !o.readOnly;

  const dropCtx = (target: Item): DropCtx => ({
    target,
    getItem: item,
    childrenOf,
    kindsOf: (it) => registry.kindsOf(it),
    camera: cam.get(),
    settings: o.settings,
  });

  const carrySet = (ids: readonly string[], opts: { tearOff?: string | null } = {}): string[] => {
    const all = items();
    const out = new Set<string>();
    for (const id of ids) {
      const it = item(id);
      if (!it) continue;
      if (it.glue && opts.tearOff !== id) for (const g of groupIdsOf(all, id)) out.add(g);
      else out.add(id);
    }
    const ctx = { getItem: item, childrenOf };
    // members by position (sections, the calendar, the matrix): what the parent's spec accepts, middle inside it
    const geometric = (p: Item) => {
      const spec = specOf(p);
      return geometricMembers(
        p,
        all.filter((x) => !x.dock && !x.parent && x.id !== p.id && !isZone(x) && (!spec || specAccepts(spec, x))),
      );
    };
    return carryIds([...out], ctx, specOf, geometric);
  };

  const selectionBox = (ids: readonly string[]): Box | null => {
    const bs = ids.map((id) => restBox(id)).filter((b): b is Box => !!b);
    if (!bs.length) return null;
    const x = Math.min(...bs.map((b) => b.x));
    const y = Math.min(...bs.map((b) => b.y));
    return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
  };

  const viewCenter = (): Point => {
    const v = cam.viewport();
    return cam.screenToWorld({ x: (v.w || 800) / 2, y: (v.h || 600) / 2 });
  };

  const dockCap = (it: Item) => caps(it).dock || undefined;
  const docWindows = (extra?: string): DockWindows => {
    const out: DockWindows = {};
    for (const it of items()) {
      if (!it.dock && it.id !== extra) continue;
      out[it.id] = { id: it.id, w: dockWidthFor(it, dockCap(it)), fold: it.fold, dock: it.dock };
    }
    return out;
  };
  const dockOpts: CommitDockOpts = { cap: dockCap };
  /** What is on the board for a float's free spot: not docked, not hidden, not `skip`. */
  const boardBoxes = (skip?: string) =>
    items().filter((x) => !x.dock && !x.hidden && x.id !== skip && canvasOrder().includes(x.id));

  const isStep: IsStep = (x) => {
    if (!x.parent) return false;
    const p = item(x.parent.id);
    return !!p && specOf(p)?.layout === 'stack';
  };

  // D-95: paste memory for steps pasted back into their thread, one per board (never module state)
  let pasteState: PasteState = emptyPasteState();

  let pointerWorld: Point | null = null;

  /**
   * The docked windows a dock layer draws as sidebars, in screen px relative to the board root: the window's own
   * element where it has a size, else the dock layout's rect. Windows not drawn as sidebars (none mounted, or bottom
   * sheets) take no pointer.
   */
  const dockHitWindows = (): DockHitWindow[] => {
    if (!root) return [];
    const docked = items().filter((x) => x.dock);
    if (!docked.length) return [];
    const v = cam.viewport();
    const { rects } = dockLayout(docWindows(), v.w, v.h);
    const rr = root.getBoundingClientRect();
    const out: DockHitWindow[] = [];
    for (const it of docked) {
      const esc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(it.id) : it.id.replace(/["\\]/g, '\\$&');
      const el = root.querySelector<HTMLElement>(
        `[data-jk="dock-layer"][data-mode="sidebars"] [data-jk="docked"][data-id="${esc}"]`,
      );
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const box =
        r.width && r.height ? { x: r.left - rr.left, y: r.top - rr.top, w: r.width, h: r.height } : rects[it.id];
      if (!box) continue;
      out.push({ id: it.id, box, side: it.dock!.side, col: it.dock!.col, row: it.dock!.row });
    }
    return out;
  };

  // ------------------------------------------------------------------ hit test
  // The hit bands come from the zoom keyframes, as the overlay's drawing does (engine.js `TA()`): resolved once per look.
  let bandsFor: unknown = null;
  let bandsCs: CursorSettings | null = null;
  const cursorLook = (): CursorSettings => {
    if (bandsFor !== o.settings.look || !bandsCs) {
      bandsFor = o.settings.look;
      bandsCs = cursorSettings(o.settings.look);
    }
    return bandsCs;
  };
  const hitAt = (p: Point, opt: { touch?: boolean } = {}): Hit | null => {
    const c = cam.get();
    const w = screenToWorld(p, c);
    const s = o.settings;
    const touch = !!opt.touch;
    // touch: fixed 44 px targets on the selection, no global zoom gate (the overlay draws them at any zoom)
    const hs = touch
      ? { edgeOut: 22, edgeIn: 22, cornerZone: 44 }
      : hitBandsAt(c.z, cursorLook(), Number(s.look.minz ?? 35));
    const reach = hitReach(hs, c.z);
    const ids = spatial().query({ x: w.x - reach, y: w.y - reach, w: 2 * reach, h: 2 * reach });
    const sel = new Set(state.selection);
    const cands: HitCandidate[] = [];
    for (const id of ids) {
      if (id === state.editing) continue;
      const it = item(id);
      const b = rt.boxOf(id);
      if (!it || !b) continue;
      const cp = caps(it);
      const resizable = cp.resize && !o.readOnly && (!touch || sel.has(id));
      cands.push({
        id,
        box: { x: b.x, y: b.y, w: b.w, h: b.h },
        sides: resizable && cp.resize ? (cp.resize.sides ?? 'all') : false,
        noEdges: cp.resize ? cp.resize.noEdges : undefined,
        minZoom: cp.handles?.minZoom,
        zone: !!cp.zone,
        header: Number(s.look.zoneHeader ?? ZONE_HEADER),
        selected: sel.has(id),
        z: zOf(id),
        item: it.glue ? { ...it, ...b } : undefined,
      });
    }
    const h = coreHitTest(w, cands, hs, c.z);
    if (!h) return null;
    if (h.kind === 'seam') return h;
    // a port spot owns the middle of its side: no resize edge there (the dot pulls an arrow); inside the box the
    // card is still grabbed, outside it the dot takes the press (EdgesLayer stops it before the session)
    if (!touch && internals.portsOn > 0 && h.zone.length === 1 && h.zone !== 'body') {
      const spot = portSpotAt(w);
      if (spot && spot.id === h.id && spot.side === h.zone) {
        const b = rt.boxOf(h.id);
        const inside = !!b && w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h;
        return inside ? { kind: 'item', id: h.id, zone: 'body' } : null;
      }
    }
    return h.corner
      ? { kind: 'item', id: h.id, zone: h.zone, corner: h.corner }
      : { kind: 'item', id: h.id, zone: h.zone };
  };

  const zoneAt = (w: Point): Item | null => {
    let best: Item | null = null;
    let area = Infinity;
    for (const id of spatial().query({ x: w.x, y: w.y, w: 0, h: 0 })) {
      const it = item(id);
      const b = restBox(id);
      if (!it || !b || !isZone(it)) continue;
      if (!(w.x > b.x && w.x < b.x + b.w && w.y > b.y && w.y < b.y + b.h)) continue;
      if (b.w * b.h < area) {
        area = b.w * b.h;
        best = it;
      }
    }
    return best;
  };

  const portSpotAt = (w: Point): PortSpot | null => {
    const c = cam.get();
    if (!portsVisible(cam.label())) return null;
    const reach = (PORTS.reach + PORTS.hit) / (c.z || 1);
    let best: PortSpot | null = null;
    let bestZ = -Infinity;
    for (const id of spatial().query({ x: w.x - reach, y: w.y - reach, w: 2 * reach, h: 2 * reach })) {
      const it = item(id);
      if (!it || it.dock || id === state.editing) continue;
      const pc = caps(it).ports;
      const b = rt.boxOf(id);
      if (!pc || !b) continue;
      const spot = portAt({ ...it, ...b }, w, c.z, pc.sides);
      if (spot && zOf(id) > bestZ) {
        best = spot;
        bestZ = zOf(id);
      }
    }
    return best;
  };

  // ------------------------------------------------------------------ actions
  const select: BoardRuntime['select'] = (ids, opts = {}) => {
    const valid = ids.filter((id) => !!item(id));
    let next: string[];
    if (opts.toggle) {
      const cur = new Set(state.selection);
      const allIn = valid.every((id) => cur.has(id));
      for (const id of valid) allIn ? cur.delete(id) : cur.add(id);
      next = [...cur];
    } else if (opts.add) next = [...new Set([...state.selection, ...valid])];
    else next = [...new Set(valid)];
    if (sameList(next, state.selection)) return;
    setState({ selection: next });
  };

  const remove = (ids: readonly string[]) => {
    if (!writable() || !ids.length) return;
    const ctx = { getItem: item, childrenOf };
    const ops = nestRemoveOps(ids, ctx, specOf);
    const gone = new Set(ops.filter((x) => x.op === 'remove').map((x) => (x as { id: string }).id));
    const left = applyPatchOps(
      items().filter((it) => !gone.has(it.id)),
      ops,
    );
    userTxn([...ops, ...tidyGroups(left)], o.labels.delete);
    setState({ selection: state.selection.filter((id) => !gone.has(id)) });
  };

  const add = (type: string, at?: Point, init: Partial<Item> = {}): string => {
    const def = registry.get(type);
    const p = at ?? viewCenter();
    const made = (def?.create?.(p) ?? {}) as Partial<Item>;
    const r = def && typeof def.caps === 'object' && def.caps.resize ? def.caps.resize.min : undefined;
    const w = init.w ?? made.w ?? Math.max(r?.w ?? 0, 200);
    const h = init.h ?? made.h ?? Math.max(r?.h ?? 0, 120);
    const id = init.id ?? newId(type);
    const it: Item = {
      x: Math.round(p.x - w / 2),
      y: Math.round(p.y - h / 2),
      by: 'you',
      born: Date.now(),
      ...made,
      ...init,
      id,
      type,
      w,
      h,
      data: { ...(made.data ?? {}), ...(init.data ?? {}) },
    };
    userTxn([{ op: 'add', item: it }], `${o.labels.add} ${def?.title ?? type}`.trim());
    return id;
  };

  const duplicate = (ids: readonly string[]): string[] => {
    if (!writable() || !ids.length) return [];
    const b = selectionBox(ids);
    if (!b) return [];
    const payload = gather(itemMap(), [...ids], { geometric: (x) => !!specOf(x)?.geometric });
    const res = pasteClip(
      payload,
      { x: b.x + b.w / 2 + 32, y: b.y + b.h / 2 + 32 },
      {
        newId: () => newId('copy'),
        others: items().filter((x) => !x.dock),
        safe: o.settings.safeGap,
      },
    );
    userTxn(res.ops, o.labels.duplicate);
    select(res.top);
    return res.top;
  };

  const nudge = (ids: readonly string[], dx: number, dy: number) => {
    if (!writable() || !ids.length) return;
    const move = carrySet(ids);
    const ops: Op[] = [];
    for (const id of move) {
      const it = item(id);
      if (!it || it.dock || caps(it).move === false) continue;
      ops.push({ op: 'patch', id, set: { x: it.x + dx, y: it.y + dy } });
    }
    userTxn(ops, o.labels.nudge);
  };

  const bringToFront = (ids: readonly string[]) => {
    if (!writable() || !ids.length) return;
    const all = carrySet(ids);
    const order = o.store.getOrder();
    const ranked = [...all].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    userTxn([{ op: 'reorder', ids: ranked, to: 'top' }], o.labels.bringToFront);
  };

  const canLink = (it: Item) => !!caps(it).link;
  const link = (ids: readonly string[]) => {
    if (!writable()) return;
    const list = ids
      .map((id) => item(id))
      .filter((it): it is Item => !!it && canLink(it))
      .sort((a, b) => a.x - b.x || a.y - b.y);
    if (list.length < 2) return;
    let all = items();
    const ops: Op[] = [];
    for (let i = 1; i < list.length; i++) {
      const add = joinOps([list[i]!.id], list[i - 1]!.id, 'e', all, { canLink });
      if (!add) continue;
      ops.push(...add);
      all = applyPatchOps(all, add);
    }
    userTxn(ops, o.labels.linkCards);
  };

  const unlink = (ids: readonly string[]) => {
    if (!writable()) return;
    userTxn(unlinkOps([...ids], items(), o.settings.safeGap), o.labels.unlinkCards);
  };

  const dock = (id: string, side: 'left' | 'right') => {
    const it = item(id);
    if (!writable() || !it || !caps(it).dock) return;
    const ws = docWindows(id);
    const others = Object.fromEntries(Object.entries(ws).filter(([k]) => k !== id));
    const cols = Object.values(others).filter((w) => w.dock?.side === side);
    const col0 = cols.filter((w) => (w.dock?.col ?? 0) === 0);
    // D-94: no new column once there are DOCK.maxCols (both sides together)
    if (!col0.length && dockColumnCount(others) >= DOCK.maxCols) return;
    const t = col0.length ? { side, col: 0, row: col0.length, newCol: false } : { side, col: 0, newCol: true };
    userTxn(commitDock(itemMap(), applyDock(ws, id, t), dockOpts), o.labels.dock);
  };

  /**
   * D-97: a docked window back on the board (the Float action, or a window dragged out and dropped at world point `at`):
   * the dock closes its gap and the card lands at the nearest spot to `at` where it covers nothing (`floatOps`).
   */
  const undock = (id: string, at?: Point) => {
    const it = item(id);
    if (!writable() || !it?.dock) return;
    const ops = floatOps(itemMap(), docWindows(), id, { ...dockOpts, at: at ?? null, others: boardBoxes(id) });
    userTxn(ops, o.labels.float);
  };

  const toggleFold = (id: string) => {
    const it = item(id);
    if (!writable() || !it) return;
    // only items that fold (caps.fold) fold; one already folded (old data, a switched-off cap) can still open
    if (!caps(it).fold && !it.fold) return;
    const on = !it.fold;
    const all = items();
    const ids =
      it.glue && it.glue.ax === 'row' && !it.glue.cross
        ? groupIdsOf(all, id).filter((g) => !item(g)?.glue?.cross)
        : [id];
    const ops: Op[] = ids.map((g) => ({ op: 'patch', id: g, set: { fold: on ? true : undefined } }));
    const next = applyPatchOps(all, ops);
    userTxn(
      [
        ...ops,
        ...tidyGroups(next, { foldH: (x) => (caps(x).fold ? (caps(x).fold as { height: number }).height : 52) }),
      ],
      on ? o.labels.fold : o.labels.unfold,
    );
  };

  const copy = () => {
    const ids = state.selection;
    if (!ids.length) return;
    const payload = gather(itemMap(), [...ids], { geometric: (x) => !!specOf(x)?.geometric });
    if (!payload.items.length) return;
    const data = encodeClip(payload);
    clip = data;
    void o.callbacks.writeClipboard?.({ text: clipText(payload), data, mime: MIME });
  };

  /** D-95: after a paste put steps back into their threads, the stack layout re-numbers and places each thread. */
  const threadOps = (ops: readonly Op[], threads: readonly string[]): Op[] => {
    if (!threads.length) return [];
    const added = ops.flatMap((x) => (x.op === 'add' ? [x.item] : []));
    const all = [...items(), ...added];
    const out: Op[] = [];
    for (const id of threads) {
      const parent = all.find((x) => x.id === id);
      if (!parent) continue;
      const kids = all
        .filter((x) => x.parent?.id === id)
        .sort((a, b) => (a.parent!.order ?? 0) - (b.parent!.order ?? 0));
      const layout = stackLayoutOps(parent, kids);
      // a pasted step's own add carries its slot: fold its layout patch into the add
      for (const op of layout) {
        if (op.op !== 'patch') continue;
        const add = added.find((a) => a.id === op.id);
        if (add) Object.assign(add, op.set);
        else out.push(op);
      }
    }
    return out;
  };

  const paste = (at?: Point) => {
    if (!writable()) return;
    const place = (raw: string | null | undefined) => {
      const payload = decodeClip(raw ?? null);
      if (!payload) return;
      const p = at ?? pointerWorld ?? viewCenter();
      const res = pasteClip(payload, p, {
        newId: () => newId('paste'),
        others: items().filter((x) => !x.dock),
        safe: o.settings.safeGap,
        isStep,
        // D-94: a copied step goes back into its thread while that thread is here (on the board, not docked)
        here: (id) => {
          const x = item(id);
          return x && !x.hidden && !x.dock ? x : undefined;
        },
        state: pasteState,
      });
      pasteState = res.state;
      userTxn([...res.ops, ...threadOps(res.ops, res.threads)], o.labels.paste);
      select(res.top);
    };
    const read = o.callbacks.readClipboard?.();
    if (!read) return place(clip);
    if (typeof (read as Promise<unknown>).then === 'function')
      void (read as Promise<{ text?: string; data?: string } | null>).then((r) => place(r?.data ?? clip));
    else place((read as { data?: string }).data ?? clip);
  };

  const addChild = (parentId: string): string | null => {
    const p = item(parentId);
    if (!writable() || !p) return null;
    const spec = specOf(p);
    if (!spec) return null;
    const type = Array.isArray(spec.accepts) ? (spec.accepts[0] ?? p.type) : p.type;
    const def = registry.get(type);
    const kids = childrenOf(parentId);
    const made = (def?.create?.({ x: p.x, y: p.y + p.h }) ?? {}) as Partial<Item>;
    const id = newId(type);
    const child: Item = {
      w: made.w ?? 160,
      h: made.h ?? 44,
      ...made,
      id,
      type,
      x: p.x,
      y: p.y + p.h,
      data: { ...(made.data ?? {}) },
      parent: { id: parentId, order: kids.length },
      by: 'you',
      born: Date.now(),
    };
    const lay = relayoutChildren(p, [...kids, child], spec);
    // the layout patches the new child too: fold them into the add
    const laid = applyPatchOps([child], lay)[0] ?? child;
    userTxn([{ op: 'add', item: laid }, ...lay.filter((x) => !(x.op === 'patch' && x.id === id))], o.labels.addStep);
    return id;
  };

  const wrapInSection = (ids: readonly string[]): string | null => {
    const type = o.toolTypes.section;
    if (!writable() || !type || !registry.get(type)) return null;
    const b = selectionBox(ids.filter((id) => !isZone(item(id)!)));
    if (!b) return add(type, viewCenter());
    const pad = 48;
    return add(type, undefined, {
      x: b.x - pad,
      y: b.y - pad - ZONE_HEADER,
      w: b.w + 2 * pad,
      h: b.h + 2 * pad + ZONE_HEADER,
    });
  };

  const menuFor = (ids: readonly string[]): MenuEntry[] => {
    const list = ids.map((id) => item(id)).filter((it): it is Item => !!it);
    if (!list.length) return [];
    const km = o.keymap;
    const L = o.labels;
    const out: MenuEntry[] = [];
    const ro = o.readOnly;
    const all = (f: (c: Capabilities, it: Item) => boolean) => list.every((it) => f(caps(it), it));
    const any = (f: (c: Capabilities, it: Item) => boolean) => list.some((it) => f(caps(it), it));
    if (!ro) {
      out.push({ id: 'front', label: L.bringToFront, group: 'arrange', run: () => bringToFront(ids) });
      out.push({
        id: 'duplicate',
        label: L.duplicate,
        shortcut: hintFor('duplicate', km),
        group: 'arrange',
        run: () => void duplicate(ids),
      });
      if (list.length > 1 && all((c) => !!c.link))
        out.push({ id: 'link', label: L.link, shortcut: hintFor('link', km), group: 'link', run: () => link(ids) });
      if (any((_c, it) => !!it.glue))
        out.push({
          id: 'unlink',
          label: L.unlink,
          shortcut: hintFor('unlink', km),
          group: 'link',
          run: () => unlink(ids),
        });
      if (list.length === 1) {
        const it = list[0]!;
        const c = caps(it);
        if (c.dock) {
          if (it.dock?.side !== 'left')
            out.push({ id: 'dock-left', label: L.dockLeft, group: 'dock', run: () => dock(it.id, 'left') });
          if (it.dock?.side !== 'right')
            out.push({ id: 'dock-right', label: L.dockRight, group: 'dock', run: () => dock(it.id, 'right') });
          if (it.dock) out.push({ id: 'float', label: L.float, group: 'dock', run: () => undock(it.id, viewCenter()) });
        }
      }
      if (any((c) => !!c.fold)) {
        const folded = list.every((it) => it.fold);
        out.push({
          id: 'fold',
          label: folded ? L.unfold : L.fold,
          shortcut: hintFor('fold', km),
          group: 'fold',
          checked: folded,
          run: () => list.forEach((it) => caps(it).fold && toggleFold(it.id)),
        });
      }
      const sec = o.toolTypes.section;
      if (sec && registry.get(sec) && !any((c) => !!c.zone))
        out.push({
          id: 'section',
          label: L.putInSection,
          shortcut: hintFor('wrapInSection', km),
          group: 'section',
          run: () => void wrapInSection(ids),
        });
    }
    for (const it of list.length === 1 ? list : []) {
      const def = registry.get(it.type) as AnyWidgetDef | undefined;
      if (def?.menu) out.push(...def.menu(rt.apiFor(it)));
    }
    if (o.callbacks.menu) out.push(...o.callbacks.menu(ids));
    if (!ro)
      out.push({
        id: 'delete',
        label: L.delete,
        shortcut: hintFor('delete', km),
        danger: true,
        group: 'danger',
        run: () => remove(ids),
      });
    return out;
  };

  const radiusOf = (id: string): number => {
    const hit = radii.get(id);
    if (hit !== undefined) return hit;
    const it = item(id);
    let r = 0;
    const cr = it ? caps(it).corner?.radius : undefined;
    if (typeof cr === 'number') r = cr;
    else {
      const el = els.get(id);
      const surf =
        (el?.querySelector('[data-card]') as HTMLElement | null) ?? (el?.firstElementChild as HTMLElement | null);
      if (surf && typeof getComputedStyle === 'function') {
        const v =
          typeof cr === 'string'
            ? getComputedStyle(surf).getPropertyValue(cr)
            : getComputedStyle(surf).borderTopLeftRadius;
        r = parseFloat(v) || 0;
      }
    }
    radii.set(id, r);
    return r;
  };

  // ------------------------------------------------------------------ the runtime object
  const rt: FullRuntime = {
    get store() {
      return o.store;
    },
    get settings() {
      return o.settings;
    },
    camera: cam,
    get root() {
      return root;
    },
    defOf: (type) => registry.get(type) as AnyWidgetDef | undefined,
    widgets: () => registry.list() as AnyWidgetDef[],
    capsOf: caps,
    kindsOf: (it) => registry.kindsOf(it),
    getState: () => state,
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    onGesture(l) {
      gestureLs.add(l);
      return () => gestureLs.delete(l);
    },
    // Docked items are not rendered by the board itself: a dock layer draws them inside the board root, marked
    // data-jk="docked" data-id. Fall back to that element so overlays measure the window where it really is.
    elementFor: (id) => {
      const own = els.get(id);
      if (own) return own;
      if (!root || !item(id)?.dock) return null;
      const esc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id.replace(/["\\]/g, '\\$&');
      return root.querySelector<HTMLElement>(`[data-jk="docked"][data-id="${esc}"]`);
    },
    boxOf: (id) => transient.get(id) ?? restBox(id),
    radiusOf,
    hitTest: (p) => hitAt(p, { touch: state.touch }),
    canvasOrder,
    dockedIds(side) {
      return items()
        .filter((it) => it.dock && (!side || it.dock.side === side))
        .sort((a, b) =>
          a.dock!.side < b.dock!.side
            ? -1
            : a.dock!.side > b.dock!.side
              ? 1
              : a.dock!.col - b.dock!.col || a.dock!.row - b.dock!.row,
        )
        .map((it) => it.id);
    },
    select,
    clearSelection: () => select([]),
    setTool(tool) {
      if (state.tool !== tool) setState({ tool });
      o.onToolChange?.(tool);
    },
    setEditing(id) {
      if (id && (o.readOnly || !item(id))) return;
      if (state.editing !== id) setState({ editing: id });
    },
    apply: (txn) => {
      committing = true;
      try {
        o.store.apply(txn);
      } finally {
        committing = false;
      }
    },
    add,
    remove,
    duplicate,
    nudge,
    bringToFront,
    link,
    unlink,
    dock,
    undock,
    toggleFold,
    copy,
    cut() {
      if (!state.selection.length || !writable()) return;
      copy();
      remove(state.selection);
    },
    paste,
    undo() {
      internals.cancelGesture();
      o.store.undo?.();
    },
    redo() {
      internals.cancelGesture();
      o.store.redo?.();
    },
    cancel: () => internals.cancelGesture(),
    apiFor<T extends Item>(it: T): ItemApi<T> {
      const id = it.id;
      const c = caps(it);
      const kids = c.nest || c.drop ? childrenOf(id) : [];
      const spec = c.nest ?? null;
      const write = (ops: Op[], label: string, undo: Txn['undo'] = 'step') => {
        if (writable()) userTxn(ops, label, undo);
      };
      return {
        item: it,
        selected: state.selection.includes(id),
        editing: state.editing === id,
        docked: !!it.dock,
        folded: !!it.fold,
        caps: c,
        children: kids,
        rollup: kids.length ? rollupOf(kids, spec) : undefined,
        update: (data, opts) =>
          write(
            [{ op: 'patch', id, set: {}, data: data as Record<string, unknown> }],
            opts?.label ?? o.labels.edit,
            opts?.undo,
          ),
        patch: (set, opts) => write([{ op: 'patch', id, set }], opts?.label ?? o.labels.edit, opts?.undo),
        apply: (ops, label) => write(ops, label),
        remove: () => remove([id]),
        select: () => select([id]),
        setEditing: (on) => rt.setEditing(on ? id : state.editing === id ? null : state.editing),
        toggleFold: () => toggleFold(id),
        dock: (side) => dock(id, side),
        undock: () => undock(id, viewCenter()),
      };
    },
    menuFor,
    registerOverlay() {
      overlays++;
      setState({ overlay: true });
      let done = false;
      return () => {
        if (done) return;
        done = true;
        overlays--;
        setState({ overlay: overlays > 0 });
      };
    },
    run: (action) => internals.runAction(action),
    openMenu(ids, at) {
      const v = cam.viewport();
      const b = selectionBox(ids);
      const p = at ?? (b ? cam.worldToScreen({ x: b.x + b.w / 2, y: b.y + b.h / 2 }) : { x: v.w / 2, y: v.h / 2 });
      setState({ menu: { ids: [...ids], at: p } });
      o.callbacks.onContextMenu?.(ids, p);
    },
    closeMenu: () => setState({ menu: null }),
    focusItem(id) {
      if (!id) return setState({ focused: null });
      if (!item(id)) return;
      setState({ focused: id });
      select([id]);
      const el = els.get(id);
      if (el && typeof el.focus === 'function') el.focus({ preventScroll: true });
    },
    addChild,
    wrapInSection,
    dockRects() {
      const v = cam.viewport();
      const { rects } = dockLayout(docWindows(), v.w, v.h);
      return rects;
    },
  };

  const internals: BoardController = {
    rt,
    cam,
    opts: () => o,
    state: () => state,
    setState,
    items,
    item,
    caps,
    specOf,
    childrenOf,
    dropCtx,
    restBox,
    transient,
    canvasOrder,
    zOf,
    isZone,
    newId,
    commit: (ops, label, undo) => {
      if (writable()) userTxn(ops, label, undo);
    },
    committing: () => committing,
    emitGesture(frame) {
      gestureLs.forEach((l) => l(frame));
      o.callbacks.onGesture?.(frame);
    },
    hitAt,
    dockWindows: docWindows,
    dockOpts,
    dockHitWindows,
    dockHitAt: (p) => {
      const ws = dockHitWindows();
      return ws.length ? dockHitTest(p, ws, hitBandsAt(cam.get().z, cursorLook(), 0)) : null;
    },
    isStep,
    zoneAt,
    portsOn: 0,
    portSpotAt,
    carrySet,
    renderIds: () => {
      if (renderIds === EMPTY && canvasOrder().length) renderIds = computeRender();
      return renderIds;
    },
    subscribeRender(l) {
      renderLs.add(l);
      return () => renderLs.delete(l);
    },
    registerEl(id, el) {
      if (el) els.set(id, el);
      else els.delete(id);
    },
    cancelGesture: () => {},
    onStoreChange: () => {},
    runAction: () => false,
    guidesAlways: false,
    pointerWorld: () => pointerWorld ?? viewCenter(),
    setPointerWorld: (p) => {
      pointerWorld = p;
    },
    attach(r) {
      root = r;
      refreshRender();
    },
    update(next) {
      const widgetsChanged = next.widgets && next.widgets !== o.widgets;
      const settingsChanged = next.settings && next.settings !== o.settings;
      o = { ...o, ...next };
      if (widgetsChanged) registry = createRegistry(o.widgets as AnyWidgetDef[]);
      if (widgetsChanged || settingsChanged) {
        capsCache = new WeakMap();
        version++;
        scheduleRender();
      }
    },
    dispose() {
      offStore();
      offCam();
      cam.dispose();
      listeners.clear();
      gestureLs.clear();
      renderLs.clear();
      if (renderPending && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(renderPending);
    },
  };
  return internals;
}
