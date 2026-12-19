// A minimal in-memory BoardRuntime for the handles overlay's stories and tests: static items with boxes, settable session
// state (hover, pressed, held, selection, intent, guides, band, touch, modifiers) and a settable camera. It implements the
// read side of the contract; actions record calls and do nothing else. Not the board: no hit testing, no gestures.

import type { Box, BoardStore, Camera, Capabilities, Item, ItemApi, Txn } from '../../core/types';
import type { BoardRuntime, CameraApi, Hit, SessionState } from '../../react/runtime';
import { resolveSettings, type SettingsInput } from '../../core/model/settings';
import { zoomLabel } from '../../core/geometry/cameraMath';
import { hitTest as coreHitTest, zoneAt, type HitCandidate } from '../../core/hit/hitTest';

export interface FakeRuntimeOptions {
  items: Item[];
  camera?: Partial<Camera>;
  state?: Partial<SessionState>;
  settings?: SettingsInput;
  /** Corner radius per item in world px. Default: sticky 16, zone types 32, others 28 (the lab card look). */
  radius?: (item: Item) => number;
  caps?: (item: Item) => Capabilities;
  viewport?: { w: number; h: number };
}

export interface FakeRuntime extends BoardRuntime {
  /** Replace part of the session state (a new object, listeners called). */
  setState(patch: Partial<SessionState>): void;
  setCamera(next: Partial<Camera>): void;
  setItems(items: Item[]): void;
  /** The board root the overlay sets cursors on. */
  setRoot(el: HTMLElement | null): void;
  /** Calls made to actions, for assertions. */
  readonly calls: Array<{ name: string; args: unknown[] }>;
  /** Times `registerOverlay` was called and not yet undone. */
  readonly overlays: number;
}

const ZONE_TYPES = new Set(['area', 'frame', 'linkset', 'calendar', 'archive', 'section']);
const ROTATES = new Set(['sticky', 'doc', 'media', 'testcard']);

/** Default capabilities: resize on every side, rotate for stickies, docs, media and test cards, link for cards. */
export function defaultCaps(item: Item): Capabilities {
  return {
    move: true,
    resize: { min: { w: 40, h: 40 }, sides: 'all' },
    rotate: ROTATES.has(item.type) ? { snapDeg: 15 } : false,
    link: ZONE_TYPES.has(item.type) ? false : { axes: ['row', 'col'] },
    zone: ZONE_TYPES.has(item.type),
  };
}
export const defaultRadius = (item: Item): number =>
  item.type === 'sticky' ? 16 : ZONE_TYPES.has(item.type) ? 32 : 28;

/** The empty session state. */
export function emptySessionState(): SessionState {
  return {
    phase: 'idle',
    tool: 'select',
    hover: null,
    pressed: null,
    selection: [],
    editing: null,
    focused: null,
    boxes: {},
    intent: null,
    guides: [],
    band: null,
    pointer: { x: -999, y: -999 },
    modifiers: { shift: false, alt: false, meta: false, space: false },
    touch: false,
    held: 0,
  };
}

export function createFakeRuntime(o: FakeRuntimeOptions): FakeRuntime {
  let items = new Map(o.items.map((it) => [it.id, it]));
  let order: readonly string[] = o.items.map((it) => it.id);
  let state: SessionState = { ...emptySessionState(), ...o.state };
  let cam: Camera = { x: 0, y: 0, z: 1, ...o.camera };
  let root: HTMLElement | null = null;
  const settings = resolveSettings(o.settings);
  const subs = new Set<() => void>();
  const camSubs = new Set<() => void>();
  const storeSubs = new Set<() => void>();
  const calls: Array<{ name: string; args: unknown[] }> = [];
  const call =
    (name: string) =>
    (...args: unknown[]) =>
      void calls.push({ name, args });
  const emit = (set: Set<() => void>) => set.forEach((f) => f());
  const vp = o.viewport ?? { w: 800, h: 600 };

  const store: BoardStore = {
    getItem: (id) => items.get(id),
    getOrder: () => order,
    subscribe: (f) => (storeSubs.add(f), () => void storeSubs.delete(f)),
    subscribeItem: (_id, f) => (storeSubs.add(f), () => void storeSubs.delete(f)),
    apply: (txn: Txn) => void calls.push({ name: 'apply', args: [txn] }),
  };

  const camera: CameraApi = {
    get: () => cam,
    set: (next) => {
      cam = { ...next };
      emit(camSubs);
    },
    animateTo: (next) => camera.set(next),
    subscribe: (f) => (camSubs.add(f), () => void camSubs.delete(f)),
    screenToWorld: (p) => ({ x: (p.x - cam.x) / cam.z, y: (p.y - cam.y) / cam.z }),
    worldToScreen: (p) => ({ x: p.x * cam.z + cam.x, y: p.y * cam.z + cam.y }),
    zoomTo: (z) => camera.set({ ...cam, z }),
    zoomBy: (f) => camera.set({ ...cam, z: cam.z * f }),
    fit: () => {},
    centerOn: () => {},
    label: () => zoomLabel(cam.z),
    viewport: () => vp,
  };

  const boxOf = (id: string): (Box & { rot?: number }) | null => {
    const b = state.boxes[id];
    if (b) return b;
    const it = items.get(id);
    return it ? { x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot } : null;
  };

  const capsOf = (item: Item) => (o.caps ?? defaultCaps)(item);
  const esc = (v: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(v) : v.replace(/["\\]/g, '\\$&'));
  let overlays = 0;

  /** Screen point (root px) to what it is over: docked windows first (screen space), then the canvas (core hitTest). */
  const hitTest = (p: { x: number; y: number }): Hit | null => {
    const s = settings;
    for (const id of [...order].reverse()) {
      const it = items.get(id);
      if (!it?.dock || it.hidden) continue;
      const lx = p.x - it.x;
      const ly = p.y - it.y;
      const c = capsOf(it);
      const z = c.resize
        ? zoneAt(lx, ly, it.w, it.h, { O: s.edgeOut, I: s.edgeIn, C: s.cornerZone, Oc: s.edgeOut, Ic: s.edgeIn })
        : null;
      if (z) return { kind: 'dock', id, zone: z };
      if (lx >= 0 && ly >= 0 && lx <= it.w && ly <= it.h) return { kind: 'dock', id, zone: 'body' };
    }
    const sel = new Set(state.selection);
    const cands: HitCandidate[] = [];
    order.forEach((id, i) => {
      const it = items.get(id);
      if (!it || it.dock || it.hidden) return;
      const b = boxOf(id)!;
      const c = capsOf(it);
      cands.push({
        id,
        box: { x: b.x, y: b.y, w: b.w, h: b.h },
        rot: b.rot,
        sides: c.resize ? (c.resize.sides ?? 'all') : false,
        rotate: !!c.rotate,
        zone: !!c.zone,
        selected: sel.has(id),
        z: i,
        item: it,
      });
    });
    const w = { x: (p.x - cam.x) / cam.z, y: (p.y - cam.y) / cam.z };
    const look = s.look;
    const h = coreHitTest(
      w,
      cands,
      {
        edgeOut: s.edgeOut,
        edgeIn: s.edgeIn,
        cornerZone: s.cornerZone,
        rotStart: +(look.rotStart ?? 16),
        rotRing: +(look.rotr ?? 18),
      },
      cam.z,
    );
    return h as Hit | null;
  };

  const rt: FakeRuntime = {
    store,
    settings,
    camera,
    get root() {
      return root;
    },
    calls,
    get overlays() {
      return overlays;
    },
    registerOverlay() {
      overlays++;
      let done = false;
      return () => {
        if (!done) overlays--;
        done = true;
      };
    },
    defOf: () => undefined,
    widgets: () => [],
    capsOf,
    kindsOf: () => ['card'],
    getState: () => state,
    subscribe: (f) => (subs.add(f), () => void subs.delete(f)),
    onGesture: () => () => {},
    elementFor: (id) => root?.querySelector<HTMLElement>(`[data-jk="board-item"][data-id="${esc(id)}"]`) ?? null,
    boxOf,
    radiusOf: (id) => {
      const it = items.get(id);
      return it ? (o.radius ?? defaultRadius)(it) : 0;
    },
    hitTest,
    canvasOrder: () => order.filter((id) => !items.get(id)?.dock && !items.get(id)?.hidden),
    dockedIds: (side) => order.filter((id) => items.get(id)?.dock && (!side || items.get(id)!.dock!.side === side)),
    select: call('select'),
    clearSelection: call('clearSelection'),
    setTool: call('setTool'),
    setEditing: call('setEditing'),
    apply: call('apply'),
    add: (...a: unknown[]) => (calls.push({ name: 'add', args: a }), 'new'),
    remove: call('remove'),
    duplicate: (...a: unknown[]) => (calls.push({ name: 'duplicate', args: a }), []),
    nudge: call('nudge'),
    bringToFront: call('bringToFront'),
    link: call('link'),
    unlink: call('unlink'),
    dock: call('dock'),
    undock: call('undock'),
    toggleFold: call('toggleFold'),
    copy: call('copy'),
    cut: call('cut'),
    paste: call('paste'),
    undo: call('undo'),
    redo: call('redo'),
    cancel: call('cancel'),
    apiFor: <T extends Item = Item>(item: T) =>
      ({
        item,
        selected: state.selection.includes(item.id),
        editing: state.editing === item.id,
        docked: !!item.dock,
        folded: !!item.fold,
        caps: capsOf(item),
        children: [],
        update: () => {},
        patch: () => {},
        apply: () => {},
        remove: () => {},
        select: () => {},
        setEditing: () => {},
        toggleFold: () => {},
      }) as ItemApi<T>,
    menuFor: () => [],
    setState(patch) {
      state = { ...state, ...patch };
      emit(subs);
    },
    setCamera(next) {
      camera.set({ ...cam, ...next });
    },
    setItems(next) {
      items = new Map(next.map((it) => [it.id, it]));
      order = next.map((it) => it.id);
      emit(storeSubs);
    },
    setRoot(el) {
      root = el;
    },
  };
  return rt;
}
