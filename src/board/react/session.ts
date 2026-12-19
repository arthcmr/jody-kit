// The pointer session: one state machine per board (docs/04 section 5.2, research 06 C.4). Pointer Events with capture
// on the board root; hover is a hit test in a frame callback that writes `data-hov`; a gesture previews with transforms
// on the wrappers and SessionState.boxes, and commits ONE transaction on release. Esc and pointercancel revert.
//
//   idle -> hover -> press -> drag | resize | split | band | pan | draw | create -> commit -> settle -> idle
import type { Box, Camera, GestureFrame, Intent, Item, Op, Point, Side } from '../core/types';
import { createAssist, assistStep, type AssistState, type DragSnapper } from '../core/assist';
import { stopBoxes } from '../core/assist/stops';
import { commitIntent, intentKeepsMove, resolveIntent, applyPatchOps } from '../core/intent';
import { findDropTarget, commitDrop, looseOf, type DropCandidate, type DropHit } from '../core/drop';
import { trackDock, applyDock, commitDock, dockLayout, dockWidthFor, SLOT_ROOM, type DockPreview } from '../core/dock';
import { dockSideZone } from '../core/hit';
import { dockResizeStep } from '../core/resize/dockResize';
import { areaAt, freeMembers, organizeOps } from '../core/layout/free';
import { mergeTabs, patchOps, hostOf, tabsOf, type TabItems } from '../core/tabs';
import {
  EDGE_MAX_DT,
  edgePanVelocity,
  glideHitEdge,
  glideStep,
  isPinch,
  makeSnapper,
  pathOf,
  releaseVelocity,
  screenToWorld,
  snapTargets,
  startGlide,
  trimTrail,
  viewRect,
  wheelIntent,
  type GlideState,
  type TrailSample,
} from '../core/geometry';
import { resizePatches, containBox, type ResizeZone, type MultiMember } from '../core/resize';
import { boardModel, dockSplit, seamOf, seamSplit, type SplitSession } from '../core/splits';
import { groupIdsOf, patchesToOps, type PatchMap } from '../core/glue';
import { copyInPlace, canCopy } from '../core/place';
import { stackDropTarget } from '../core/layout';
import { specAccepts } from '../core/nest';
import { prefersReducedMotion } from '../../internal/motion';
import type { BoardController } from './createRuntime';
import type { GuideLineView, Hit, Modifiers } from './runtime';
import { autoHeightOf, placeEl, transformOf, type HeldFx, type ItemFx } from './itemStyle';
import { edgePanSettingsOf, glideSettingsOf } from './motionSettings';

type Mode = 'move' | 'resize' | 'split' | 'band' | 'pan' | 'draw' | 'create' | 'pinch' | 'hold' | 'tap' | 'dock';

interface Gesture {
  mode: Mode;
  /** Still under the start threshold. */
  pending: boolean;
  pointerId: number;
  start: Point;
  startWorld: Point;
  last: Point;
  threshold: number;
  hit: Hit | null;
  target: Element | null;
  lead?: string;
  /** Ids that took part (the carried set, resized set, ...). */
  ids: string[];
  startBoxes: Map<string, Box>;
  startItems: Map<string, Item>;
  // move
  roots?: string[];
  tearOff?: string | null;
  duplicate?: boolean;
  assist?: AssistState | null;
  offset?: Point;
  intent?: Intent | null;
  dropHit?: DropHit | null;
  dock?: DockPreview | null;
  parted?: Record<string, Box>;
  /** D-99: the section the lead was in when the drag started (moving inside it is a plain move, no organize). */
  startSection?: string | null;
  /** Section each carried card was in at the start (D-99: organize only what comes in). */
  startIn?: Map<string, string | null>;
  /** Steps marked to part for the step drop slot (`data-step-shift="open"`). */
  shifted?: Set<string>;
  // docked windows (D-97, D-92): width resize from the side handle, or the seam between two stacked windows
  dockId?: string;
  dockZone?: 'side' | 'seam';
  dockStart?: Box;
  dockPatches?: Record<string, Item['dock']>;
  // resize
  zone?: ResizeZone;
  multi?: MultiMember[];
  patches?: PatchMap;
  reflowOps?: Op[];
  /** World distance the camera moved under the held cards (edge pan, D-117); added to the drag. */
  po?: Point;
  /** caps.move `{ handle: 'header' }` and the press was not on the card's header: the card does not move. */
  noMove?: boolean;
  // split
  split?: SplitSession | null;
  /** 'seam' between linked cards (D-123: the second card keeps its size unless Cmd is held), 'frame' a template line. */
  splitKind?: 'seam' | 'frame';
  // band
  base?: string[];
  /** D-96: the unlocked section the band started in; a click (no drag) selects it. */
  inZone?: string | null;
  // pan, pinch
  /** Touch or pen pointer: the touch targets and the long press. */
  touch?: boolean;
  /** A finger (not a pen): no glide after a pan and no edge pan, as in the app (Board.jsx checks `'touch'` only). */
  finger?: boolean;
  /** D-109: the pan's last moments (screen px, ms), for the glide after it. */
  trail?: TrailSample[];
  /** D-96 pan mode: a click (no drag) on the empty board clears the selection. */
  panClick?: boolean;
  cam0?: Camera;
  dist0?: number;
  center0?: Point;
  // draw
  points?: [number, number][];
  // after press
  selectOnUp?: string[] | null;
  /** Pressed on a control inside a card: not captured, not selected, not lifted until the drag starts. */
  control?: boolean;
  timer?: ReturnType<typeof setTimeout> | null;
  moved: boolean;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const html = () => (typeof document !== 'undefined' ? document.documentElement : null);
const LONG_PRESS = 350;
const TOUCH_SLOP = 8;
/** Controls a card can hold. A press on one is not captured by the board, so the control still receives its click. */
const NATIVE_CONTROL =
  'button,a[href],input,select,textarea,summary,[role="button"],[role="radio"],[role="checkbox"],[role="switch"],[role="tab"],[role="menuitem"],[role="slider"],[role="combobox"],[role="option"]';

/**
 * Parts that keep the pointer: a press there never moves the card (typing, selecting text, ports, media controls).
 * Board.jsx onItemPointerDown (D-79). `[data-typing]` grids (the table) are not here: in the app they drag late.
 */
const KEEPS_POINTER =
  'input,textarea,select,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"],[data-port],video,audio';
/**
 * Parts that drag late: buttons, rows, lists and other controls (`data-nodrag`, `data-jk-interactive`, native controls).
 * A press that does not move stays their click; a move past `dragStartLate` (6 px) moves the card (D-79).
 */
const LATE_PART = `[data-nodrag],[data-jk-interactive],${NATIVE_CONTROL}`;
/** A card's header part: where a card whose caps.move is `{ handle: 'header' }` can be picked up. */
const HEADER_PART = '[data-jk-part="header"],[data-jk-part="head"],header';
/**
 * Double-clicks that belong to the card's own parts: buttons, links, fields, editable text, media and frames. The board
 * neither edits nor centres from there (D-109).
 */
const DBL_OWN =
  'button,a,input,textarea,select,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"],[data-typing],video,audio,iframe';
/** An inline text editor, open in a card. */
const EDITOR = 'textarea,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]';
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const raf = (f: (t: number) => void): number =>
  typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(f)
    : (setTimeout(() => f(now()), 16) as unknown as number);
const caf = (h: number) =>
  typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(h) : clearTimeout(h as unknown as number);

/** A press on an element's own scroll bar (Board.jsx `onBar`). */
const onScrollBar = (t: Element, e: PointerEvent) => {
  const el = t as HTMLElement;
  return el.clientWidth > 0 && (e.offsetX > el.clientWidth || e.offsetY > el.clientHeight);
};

/** Can this element still scroll in the wheel's direction? (Board.jsx `canScroll`) */
function canScroll(t: Element | null, dx: number, dy: number, root: Element): boolean {
  for (let el = t as HTMLElement | null; el && el !== root && el.nodeType === 1; el = el.parentElement) {
    const cs = getComputedStyle(el);
    const y = /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
    const x = /(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1;
    if (
      y &&
      Math.abs(dy) >= Math.abs(dx) &&
      ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0))
    )
      return true;
    if (
      x &&
      Math.abs(dx) > Math.abs(dy) &&
      ((dx > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1) || (dx < 0 && el.scrollLeft > 0))
    )
      return true;
  }
  return false;
}

const CURSOR: Record<string, string> = {
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
};

export interface SessionHandle {
  dispose(): void;
  cancel(): void;
  /** Space held (temporary hand), from the keyboard module. */
  setSpace(on: boolean): void;
  /** Ctrl physically held (tells a trackpad pinch from Ctrl-wheel). */
  setCtrl(on: boolean): void;
  /**
   * Shift and Cmd (or Ctrl) pressed or let go without a pointer move: the select cursor (D-96), the seam lock look and
   * a seam drag in progress (D-123) follow at once.
   */
  setKeyMods(mods: { shift: boolean; meta: boolean }): void;
  /**
   * The window lost focus (Cmd+Tab and the like): the keys it saw go down will never be seen coming up, so Space, Ctrl,
   * Shift and Cmd all count as let go. The next pointer event reads the keys afresh.
   */
  blur(): void;
  /** The item under the pointer (the session's own hover), or null. */
  hovered(): string | null;
  /** Stop the glide after a mouse pan, if one is running. */
  stopGlide(): void;
  active(): boolean;
}

/** Attach the pointer session to the board root. */
export function attachSession(c: BoardController, root: HTMLElement, world: HTMLElement): SessionHandle {
  const rt = c.rt;
  let g: Gesture | null = null;
  const pointers = new Map<number, Point>();
  let space = false;
  let ctrlDown = false;
  let hovId: string | null = null;
  let hoverRaf = 0;
  let heldRaf = 0;
  let panUntil = 0;
  let wheelT: ReturnType<typeof setTimeout> | null = null;
  let lastMove: PointerEvent | null = null;
  const settleTimers = new Set<ReturnType<typeof setTimeout>>();
  /** Shift / Cmd from the keys since the last pointer move (null: read them from the event). */
  let keyMods: { shift: boolean; meta: boolean } | null = null;
  let cursorSel = false;
  let edgeRaf = 0;
  let edgeLast = 0;
  let glide: { raf: number; s: GlideState; last: number; cam: Camera } | null = null;
  /** A double click waiting to see whether its card claimed it: the timer, and what takes its document listener away. */
  const dblTimers = new Map<ReturnType<typeof setTimeout>, () => void>();

  const S = () => c.opts().settings;
  const rel = (e: { clientX: number; clientY: number }): Point => {
    const r = root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const toWorld = (p: Point) => screenToWorld(p, c.cam.get());
  const metaOf = (e: { metaKey: boolean; ctrlKey: boolean }) => keyMods?.meta ?? (e.metaKey || e.ctrlKey);
  const shiftOf = (e: { shiftKey: boolean }) => keyMods?.shift ?? e.shiftKey;
  const mods = (e: { shiftKey: boolean; altKey: boolean; metaKey: boolean; ctrlKey: boolean }): Modifiers => ({
    shift: shiftOf(e),
    alt: e.altKey,
    meta: metaOf(e),
    space,
  });
  const dragMode = () => c.opts().dragMode ?? 'select';

  // ------------------------------------------------------------------ D-96: what a drag on the empty board does
  /**
   * A press at screen point `p` with nothing under it: select (a band) or pan. Inside a zone a drag always selects; on
   * the open board it pans in pan mode unless Shift or Cmd is held.
   */
  function emptyDrag(p: Point, shift: boolean, meta: boolean): { select: boolean; zone: Item | null } {
    const zone = c.zoneAt(toWorld(p));
    return { zone, select: !!zone || dragMode() !== 'pan' || shift || meta };
  }
  /** The zone a click on its empty inside selects: an unlocked section (caps.handles.set 'section'). */
  const clickSelects = (z: Item | null): string | null => {
    if (!z || z.locked) return null;
    const cp = c.caps(z);
    return cp.handles?.set === 'section' && cp.move !== false ? z.id : null;
  };
  function setSelectCursor(on: boolean) {
    if (on === cursorSel) return;
    cursorSel = on;
    if (on) root.setAttribute('data-cursor', 'select');
    else root.removeAttribute('data-cursor');
  }
  const el = (id: string) => rt.elementFor(id);

  // ------------------------------------------------------------------ sections (D-96, D-99, D-100)
  /** A section: a zone drawing the section handle set (caps.handles.set 'section'). Capability, not type. */
  const isSection = (it: Item) => c.isZone(it) && c.caps(it).handles?.set === 'section';
  /** Sections on the board (not docked, not hidden), as they are in `list`. */
  const sectionsIn = (list: readonly Item[]) =>
    list.filter((it) => !it.dock && !it.hidden && isSection(it) && c.canvasOrder().includes(it.id));
  const midOfBox = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

  // ------------------------------------------------------------------ DOM restore
  function restoreEl(id: string) {
    const e = el(id);
    if (!e) return;
    const it = c.item(id);
    const b = c.restBox(id);
    if (it && b) {
      e.style.transform = transformOf(b);
      e.style.width = `${b.w}px`;
      e.style.height = autoHeightOf(it, c.caps(it)) ? 'auto' : `${b.h}px`;
      e.style.zIndex = String(c.zOf(id));
    }
    e.style.translate = '';
    e.classList.remove('jk-part');
    e.removeAttribute('data-lifted');
    e.removeAttribute('data-held');
    e.removeAttribute('data-carried');
    e.style.removeProperty('--jd-lift-o');
  }

  /**
   * The DOM says which card a press is on when geometry cannot: a `[data-jk-grab]` part, or any part of a container
   * (zone). A zone's wrapper takes no pointer (its body lets presses through to the board, as in the app), so a target
   * inside a zone is one of its own handles: the section chip above the box, a header, a column title. That press moves
   * the zone even where an edge band of the hit test lies under it (`zoneOwned`).
   */
  function grabHit(t: Element | null, itemEl: HTMLElement | null): { hit: Hit; zoneOwned: boolean } | null {
    if (!t || !itemEl || !world.contains(itemEl)) return null;
    const id = itemEl.dataset.id!;
    const it = c.item(id);
    if (!it) return null;
    const zone = c.isZone(it);
    if (!zone && !t.closest('[data-jk-grab]')) return null;
    return { hit: { kind: 'item', id, zone: 'body' }, zoneOwned: zone };
  }

  // ------------------------------------------------------------------ hover
  function setHov(id: string | null) {
    if (id === hovId) return;
    if (hovId) el(hovId)?.removeAttribute('data-hov');
    hovId = id;
    if (id) el(id)?.setAttribute('data-hov', '');
  }
  const hitKey = (h: Hit | null) =>
    !h
      ? ''
      : h.kind === 'item'
        ? `i:${h.id}:${h.zone}:${h.corner ?? ''}`
        : h.kind === 'seam'
          ? `s:${h.a}:${h.b}`
          : h.kind === 'dock'
            ? `d:${h.id}:${h.zone}`
            : `${h.kind}:${h.id}`;
  function hover() {
    hoverRaf = 0;
    const e = lastMove;
    if (!e || g) return;
    const st = c.state();
    if (st.tool !== 'select' || space) return setSelectCursor(false);
    const p = rel(e);
    const t = e.target as Element | null;
    // D-97: the docked windows first (their side handle, the seam between stacked ones, their body)
    const dh = !st.touch ? dockHere(p) : null;
    if (dh) {
      setHov(null);
      if (hitKey(dh) !== hitKey(st.hover) || st.phase !== 'hover') c.setState({ hover: dh, phase: 'hover' });
      if (!st.overlay)
        root.style.cursor =
          dh.kind === 'dock' && dh.zone !== 'body' ? (dh.zone === 's' ? 'row-resize' : 'ew-resize') : '';
      return setSelectCursor(false);
    }
    let h =
      // a port dot takes its own press (KEEPS_POINTER), so nothing on the board is under it (engine.js: no handle there)
      t && (t.closest?.('[data-jk-interactive],[data-port]') || (!world.contains(t) && t !== root))
        ? null
        : c.hitAt(p, { touch: st.touch });
    const itemEl = t?.closest?.('[data-jk="board-item"]') as HTMLElement | null;
    const grab = grabHit(t, itemEl);
    if (grab && (!h || grab.zoneOwned)) h = grab.hit;
    if (st.editing && h && h.kind === 'item' && h.id === st.editing) h = null;
    setHov(h ? (h.kind === 'item' ? h.id : h.kind === 'seam' ? h.a : null) : null);
    const ph = st.phase === 'idle' || st.phase === 'hover' ? (h ? 'hover' : 'idle') : st.phase;
    if (hitKey(h) !== hitKey(st.hover) || ph !== st.phase) c.setState({ hover: h, phase: ph });
    if (!st.overlay) root.style.cursor = cursorFor(h);
    // D-96: over the empty inside of a zone (or, in pan mode with Shift or Cmd, the empty board) a drag selects
    const empty = !h && !e.buttons && !!t && (t === root || t === world || !!t.closest?.('[data-jk-part="grid"]'));
    const zone = empty && !c.opts().readOnly ? c.zoneAt(toWorld(p)) : null;
    setSelectCursor(!!zone || (empty && !c.opts().readOnly && dragMode() === 'pan' && (shiftOf(e) || metaOf(e))));
  }
  const cursorFor = (h: Hit | null): string => {
    if (!h) return '';
    if (h.kind === 'seam') return h.axis === 'row' ? 'col-resize' : 'row-resize';
    if (h.kind !== 'item') return '';
    if (h.zone === 'body') return c.opts().readOnly ? '' : 'grab';
    return CURSOR[h.zone] ?? '';
  };
  const scheduleHover = () => {
    if (hoverRaf) return;
    hoverRaf =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(hover)
        : (setTimeout(hover, 16) as unknown as number);
  };

  // ------------------------------------------------------------------ held progress (lift 150 ms in, 220 ms out)
  function animateHeld(to: 0 | 1) {
    if (heldRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(heldRaf);
    heldRaf = 0;
    const from = c.state().held;
    const ms = to ? S().liftIn : S().liftOut;
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function' || ms <= 0) {
      c.setState({ held: to });
      return paintFx(liftIds());
    }
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      c.setState({ held: from + (to - from) * k });
      paintFx(liftIds());
      heldRaf = k < 1 ? requestAnimationFrame(step) : 0;
    };
    heldRaf = requestAnimationFrame(step);
  }
  // ------------------------------------------------------------------ gesture look on the cards (same rules as the overlay)
  // The handles overlay scales a held card's handles by liftScale x held; the wrappers get the same scale so both line
  // up. The look over a slot (join, dock, step, section) is not on the wrapper: it is on the body (heldLook, HeldFx).
  const numLook = (k: string, d: number) => {
    const v = Number((S().look as Record<string, unknown>)[k]);
    return Number.isFinite(v) ? v : d;
  };
  const liftIds = (): string[] => {
    const st = c.state();
    const p = st.pressed;
    if (!p || p.kind !== 'item' || p.zone !== 'body' || (st.phase !== 'press' && st.phase !== 'drag')) return [];
    const it = c.item(p.id);
    return it?.glue ? groupIdsOf(c.items(), p.id) : [p.id];
  };
  function fxOf(id: string, lift: readonly string[]): ItemFx | undefined {
    const st = c.state();
    let s = 1;
    let tilt = 0;
    if (!prefersReducedMotion() && lift.includes(id)) s *= 1 + (S().liftScale - 1) * Math.min(1, Math.max(0, st.held));
    return s !== 1 || tilt ? { s, tilt } : undefined;
  }
  function paintFx(ids: readonly string[]) {
    const lift = liftIds();
    for (const id of ids) {
      const e = el(id);
      const b = c.transient.get(id) ?? c.restBox(id);
      if (e && b) e.style.transform = transformOf(b, fxOf(id, lift));
    }
  }

  const markHeld = (ids: readonly string[], on: boolean) => {
    for (const id of ids) {
      const e = el(id);
      if (!e) continue;
      if (on) e.setAttribute('data-held', '');
      else e.removeAttribute('data-held');
    }
  };

  // ------------------------------------------------------------------ selection on press
  function pressSelect(id: string, e: PointerEvent): string[] | null {
    const st = c.state();
    const it = c.item(id);
    if (!it) return null;
    const group = it.glue && !e.altKey ? groupIdsOf(c.items(), id) : [id];
    if (e.shiftKey) {
      rt.select(group, { toggle: true });
      return null;
    }
    if (e.altKey) {
      rt.select([id]); // Option-click picks one card of a group
      return null;
    }
    if (!st.selection.includes(id)) {
      rt.select(group);
      return null;
    }
    // already selected: a click without a drag narrows to this card's group
    return group.length === st.selection.length && group.every((x) => st.selection.includes(x)) ? null : group;
  }

  // ------------------------------------------------------------------ pointer down
  function onDown(e: PointerEvent) {
    stopGlide();
    if (e.button === 2) return;
    const p = rel(e);
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    pointers.set(e.pointerId, p);
    const st = c.state();
    const t = e.target as Element;
    // a press inside the menu (the built-in panel, or an app menu rendered under the root) belongs to the menu
    const inMenu = !!t.closest?.('[data-jk-menu],[role="menu"],[role="menuitem"]');
    c.setState({ touch, pointer: p, modifiers: mods(e), ...(st.menu && !inMenu ? { menu: null } : {}) });
    // D-97, D-92: a docked window's side handle sizes its width, the line between two stacked windows splits them.
    // Before the board's own hit test, not on touch; the window's body keeps its own press (the dock layer).
    if (!touch && !inMenu && e.button === 0 && !g && pointers.size === 1 && dockPress(e, p)) return;
    // layers above the world (toolbars, overlay controls) handle their own pointer
    if (t !== root && !world.contains(t) && !t.closest?.('[data-jk-part="grid"]')) return;
    const itemEl = t.closest?.('[data-jk="board-item"]') as HTMLElement | null;
    if (st.editing && itemEl?.dataset.id === st.editing) return;
    if (st.editing) rt.setEditing(null);
    // D-79: a drag that starts anywhere on a card moves it, buttons and lists included (late, see LATE_PART); only text
    // fields, ports, media controls and scroll bars keep the pointer
    if (itemEl && (t.closest?.(KEEPS_POINTER) || onScrollBar(t, e))) return;
    const control = !!itemEl && !!t.closest?.(NATIVE_CONTROL);
    const late = !!itemEl && !!t.closest?.(LATE_PART);
    if (typeof document !== 'undefined' && !root.contains(document.activeElement)) root.focus({ preventScroll: true });
    setSelectCursor(false);

    // two fingers: pan and pinch
    if (touch && pointers.size === 2) {
      if (g) cancel();
      const [a, b] = [...pointers.values()] as [Point, Point];
      g = base('pinch', e, p, null, t);
      g.pending = false;
      g.cam0 = c.cam.get();
      g.dist0 = Math.max(1, dist(a, b));
      g.center0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      return;
    }
    if (pointers.size > 2 || g) return;
    // a press on a control inside a card keeps its own click: capturing the pointer would retarget the click to the board
    if (!late && !t.closest?.(NATIVE_CONTROL)) {
      try {
        root.setPointerCapture(e.pointerId);
      } catch {
        /* not a real pointer (tests) */
      }
    }

    const tool = st.tool;
    const ro = c.opts().readOnly;
    if (e.button === 1 || space || tool === 'pan') return startPan(e, p, t, false);
    if (!ro && tool === 'draw') {
      g = base('draw', e, p, null, t);
      g.pending = false;
      g.points = [[g.startWorld.x, g.startWorld.y]];
      c.setState({ phase: 'draw', draft: g.points });
      return;
    }
    if (!ro && (tool === 'sticky' || tool === 'section' || tool === 'text')) {
      g = base('create', e, p, null, t);
      g.threshold = S().dragStart;
      return;
    }

    let hit = c.hitAt(p, { touch });
    const grab = grabHit(t, itemEl);
    if (grab && (!hit || grab.zoneOwned)) hit = grab.hit;
    if (hit && hit.kind === 'item' && hit.id === st.editing) return;

    if (ro) {
      // look and pan: a tap selects, a drag pans
      g = base('tap', e, p, hit, t);
      g.threshold = S().dragStart;
      return;
    }

    if (touch && (!hit || (hit.kind === 'item' && hit.zone === 'body'))) {
      // one finger: pan, unless it is held 350 ms on a card, which lifts it
      g = base(hit ? 'hold' : 'tap', e, p, hit, t);
      g.threshold = TOUCH_SLOP;
      if (hit && hit.kind === 'item') {
        const id = hit.id;
        g.timer = setTimeout(() => {
          if (!g || g.mode !== 'hold' || !g.pending) return;
          g.timer = null;
          if (!c.state().selection.includes(id)) rt.select(c.item(id)?.glue ? groupIdsOf(c.items(), id) : [id]);
          g.mode = 'move';
          g.lead = id;
          g.threshold = 2;
          c.setState({ pressed: { kind: 'item', id, zone: 'body' }, phase: 'press' });
          markHeld([id], true);
          animateHeld(1);
        }, LONG_PRESS);
      }
      return;
    }

    // a control in a pass-through container body (no card under it) is only a control: no marquee from it
    if (!hit && late) return;
    if (!hit) {
      const d = emptyDrag(p, e.shiftKey, e.metaKey || e.ctrlKey);
      if (!d.select) {
        // D-96 pan mode: the empty board moves (the closed hand shows once it does, D-108); a click clears the selection
        startPan(e, p, t, false, true);
        g!.panClick = true;
        return;
      }
      g = base('band', e, p, null, t);
      g.threshold = S().dragStart;
      g.base = e.shiftKey ? [...st.selection] : [];
      g.inZone = clickSelects(d.zone);
      return;
    }
    if (hit.kind === 'seam') {
      g = base('split', e, p, hit, t);
      g.threshold = S().resizeStart;
      c.setState({ pressed: hit, phase: 'press' });
      return;
    }
    if (hit.kind !== 'item') return;
    if (hit.zone !== 'body') {
      g = base('resize', e, p, hit, t);
      g.lead = hit.id;
      g.zone = hit.zone as ResizeZone;
      g.threshold = S().resizeStart;
      c.setState({ pressed: hit, phase: 'press' });
      return;
    }
    // body: select, then a drag after 4 px (6 px on no-drag parts)
    g = base('move', e, p, hit, t);
    g.lead = hit.id;
    g.threshold = late ? S().dragStartLate : S().dragStart;
    // a card that moves by its header only (caps.move { handle: 'header' }): a press elsewhere selects, never moves
    const mv = c.item(hit.id) ? c.caps(c.item(hit.id)!).move : undefined;
    if (typeof mv === 'object' && mv.handle === 'header') {
      const head = t.closest?.(HEADER_PART);
      g.noMove = !head || !itemEl || itemEl.dataset.id !== hit.id || !itemEl.contains(head);
    }
    // a button or link: not selected and not lifted on the press, so its click lands first (D-33); a drag still moves it
    g.control = control;
    if (control) return;
    g.selectOnUp = pressSelect(hit.id, e);
    c.setState({ pressed: hit, phase: 'press' });
    const lead = c.item(hit.id);
    if (lead && !g.noMove && c.caps(lead).move !== false && !c.isZone(lead)) {
      markHeld([hit.id], true);
      animateHeld(1);
    }
  }

  /** The dock hit under `p` (screen px), when the board takes presses there (select tool, no Space, writable). */
  function dockHere(p: Point): Hit | null {
    const st = c.state();
    if (st.tool !== 'select' || space || c.opts().readOnly) return null;
    const dh = c.dockHitAt(p);
    return dh ? { kind: 'dock', id: dh.id, zone: dh.zone } : null;
  }

  /** A press on a docked window's side handle or on the seam below it: starts the dock gesture. */
  function dockPress(e: PointerEvent, p: Point): boolean {
    const hit = dockHere(p);
    if (!hit || hit.kind !== 'dock' || hit.zone === 'body') return false;
    const w = c.dockHitWindows().find((x) => x.id === hit.id);
    const it = c.item(hit.id);
    if (!w || !it?.dock) return false;
    e.stopPropagation();
    e.preventDefault();
    try {
      root.setPointerCapture(e.pointerId);
    } catch {
      /* not a real pointer (tests) */
    }
    if (c.state().editing) rt.setEditing(null);
    g = base('dock', e, p, hit, e.target as Element);
    g.threshold = S().resizeStart;
    g.dockId = hit.id;
    g.dockZone = hit.zone === 's' ? 'seam' : 'side';
    g.dockStart = w.box;
    g.ids = [hit.id];
    if (g.dockZone === 'seam') {
      // the split reads the windows' rects once, at the press: the dock layer resizes them to the preview while the
      // drag runs, and the delta is the total since the press, so reading them again on every move would compound
      const wins = c.dockHitWindows();
      const b = wins.find(
        (x) => x.side === w.side && (x.col ?? 0) === (w.col ?? 0) && (x.row ?? 0) === (w.row ?? 0) + 1,
      );
      const boxes = new Map(wins.map((x) => [x.id, x.box]));
      g.split = b ? dockSplit(boardModel(c.items()), w.id, b.id, (id) => boxes.get(id) ?? null, 1).begin() : null;
    }
    c.setState({ pressed: hit, phase: 'press' });
    return true;
  }

  /** One move of a dock gesture: the new `dock` refs, previewed through the dock layout (`SessionState.dockLayout`). */
  function dockStep(p: Point) {
    const gs = g!;
    const it = c.item(gs.dockId!);
    if (!it?.dock || !gs.dockStart) return;
    const delta = { x: p.x - gs.start.x, y: p.y - gs.start.y };
    let next: Record<string, Item['dock']> = {};
    if (gs.dockZone === 'side') {
      const zone = dockSideZone(it.dock.side);
      next[it.id] = dockResizeStep({
        dock: it.dock,
        zone,
        start: { w: gs.dockStart.w, h: gs.dockStart.h },
        delta,
      });
    } else {
      const patch = gs.split ? gs.split.apply(0, delta.y) : {};
      next = Object.fromEntries(
        Object.entries(patch).flatMap(([id, pt]) => (pt && 'dock' in pt ? [[id, pt.dock as Item['dock']]] : [])),
      );
    }
    gs.dockPatches = next;
    gs.ids = [...new Set([gs.dockId!, ...Object.keys(next)])];
    const ws = c.dockWindows();
    for (const [id, d] of Object.entries(next)) {
      const o = c.item(id);
      if (o && d) ws[id] = { ...ws[id]!, dock: d, w: dockWidthFor({ ...o, dock: d }, c.caps(o).dock || undefined) };
    }
    const v = c.cam.viewport();
    const { rects } = dockLayout(ws, v.w, v.h);
    c.setState({ phase: gs.dockZone === 'side' ? 'resize' : 'split', dockLayout: rects, active: gs.ids });
  }

  function base(mode: Mode, e: PointerEvent, p: Point, hit: Hit | null, target: Element | null): Gesture {
    return {
      mode,
      pending: true,
      pointerId: e.pointerId,
      start: p,
      startWorld: toWorld(p),
      last: p,
      threshold: 0,
      hit,
      target,
      ids: [],
      startBoxes: new Map(),
      startItems: new Map(),
      moved: false,
      touch: e.pointerType === 'touch' || e.pointerType === 'pen',
      finger: e.pointerType === 'touch',
    };
  }

  /** `lazy`: the closed hand shows from the first move, not on the press (D-108). */
  function startPan(e: PointerEvent, p: Point, t: Element, fromTap: boolean, lazy = false) {
    g = base('pan', e, p, null, t);
    g.pending = false;
    g.moved = fromTap;
    g.cam0 = c.cam.get();
    g.trail = [];
    if (!lazy) root.setAttribute('data-panning', '');
    c.setState({ phase: 'pan' });
  }

  // ------------------------------------------------------------------ D-109: the glide after a mouse pan
  function stopGlide() {
    if (!glide) return;
    if (glide.raf) caf(glide.raf);
    glide = null;
  }
  function runGlide(st: GlideState) {
    stopGlide();
    glide = { raf: 0, s: st, last: now(), cam: c.cam.get() };
    glide.raf = raf(glideTick);
  }
  function glideTick(t: number) {
    const gl = glide;
    if (!gl) return;
    gl.raf = 0;
    const cur = c.cam.get();
    // anything else moved the camera (a key, a zoom, the app): the glide gives way
    if (cur.x !== gl.cam.x || cur.y !== gl.cam.y || cur.z !== gl.cam.z) return stopGlide();
    const dt = Math.max(0, t - gl.last);
    gl.last = t;
    const r = glideStep(gl.s, dt, glideSettingsOf(S().look));
    c.cam.set({ x: cur.x + r.delta.x, y: cur.y + r.delta.y, z: cur.z });
    const after = c.cam.get();
    gl.cam = after;
    if (!r.next || glideHitEdge(r.delta, { x: after.x - cur.x, y: after.y - cur.y }, r.stopAtEdge)) return stopGlide();
    gl.s = r.next;
    gl.raf = raf(glideTick);
  }

  // ------------------------------------------------------------------ D-117: edge pan while holding a card
  function stopEdge() {
    if (edgeRaf) caf(edgeRaf);
    edgeRaf = 0;
    edgeLast = 0;
  }
  function edgeKick() {
    const gs = g;
    if (edgeRaf || !gs || gs.mode !== 'move' || gs.pending || gs.finger) return;
    if (edgePanSettingsOf(S().look).dragEdge === false) return;
    edgeRaf = raf(edgeTick);
  }
  function edgeTick(t: number) {
    edgeRaf = 0;
    const gs = g;
    const ev = lastMove;
    // not while a dock or tab target is lit (Board.jsx edgeTick); the next pointer move starts it again
    const ik = gs?.intent?.kind;
    if (!gs || gs.mode !== 'move' || gs.pending || !ev || ik === 'dock' || ik === 'tab') return void (edgeLast = 0);
    const v = edgePanVelocity(gs.last, c.cam.viewport(), edgePanSettingsOf(S().look));
    if (!v.x && !v.y) return void (edgeLast = 0);
    const dt = edgeLast ? Math.min(EDGE_MAX_DT, Math.max(0, t - edgeLast)) : 16;
    edgeLast = t;
    const c0 = c.cam.get();
    c.cam.set({ x: c0.x + v.x * dt, y: c0.y + v.y * dt, z: c0.z });
    const c1 = c.cam.get();
    if (c1.x !== c0.x || c1.y !== c0.y) {
      // the held cards stay under the pointer: add the world distance the camera really moved
      const po = (gs.po ??= { x: 0, y: 0 });
      po.x -= (c1.x - c0.x) / c1.z;
      po.y -= (c1.y - c0.y) / c1.z;
      moveStep(ev, gs.last); // may already have asked for the next frame (edgeKick): one pending frame, never two
    }
    if (!edgeRaf) edgeRaf = raf(edgeTick);
  }

  // ------------------------------------------------------------------ gesture starts
  function beginMove(e: PointerEvent): boolean {
    const gs = g!;
    const lead = c.item(gs.lead!);
    if (!lead || c.caps(lead).move === false) return false;
    const st = c.state();
    const all = c.items();
    const group = lead.glue ? groupIdsOf(all, lead.id) : [lead.id];
    const solo = !!lead.glue && st.selection.filter((s) => group.includes(s)).length === 1;
    const tearOff = e.metaKey || e.ctrlKey || solo ? lead.id : null;
    const roots = st.selection.includes(lead.id) ? [...st.selection] : [lead.id];
    const leadZone = c.isZone(lead);
    let carry = c.carrySet(roots, { tearOff: tearOff && lead.glue ? tearOff : null });
    carry = carry.filter((id) => {
      const it = c.item(id);
      return (
        !!it &&
        !it.dock &&
        c.caps(it).move !== false &&
        (leadZone || id === lead.id || !c.isZone(it) || !roots.includes(id) ? true : false)
      );
    });
    if (!leadZone) carry = carry.filter((id) => id === lead.id || !c.isZone(c.item(id)!));
    if (!carry.includes(lead.id)) carry.unshift(lead.id);
    carry = [lead.id, ...carry.filter((id) => id !== lead.id)];
    gs.roots = roots;
    gs.tearOff = tearOff && lead.glue ? tearOff : null;
    gs.ids = carry;
    for (const id of carry) {
      const b = c.restBox(id);
      const it = c.item(id);
      if (b) gs.startBoxes.set(id, b);
      if (it) gs.startItems.set(id, it);
    }
    gs.duplicate = e.altKey && canCopy(Object.fromEntries(all.map((x) => [x.id, x])), roots);
    // D-99: which section each carried card starts in (organize places only what comes in)
    const secs = sectionsIn(all);
    gs.startIn = new Map(
      carry.map((id) => {
        const b = gs.startBoxes.get(id);
        return [id, b ? (areaAt(midOfBox(b), secs, carry)?.id ?? null) : null];
      }),
    );
    gs.startSection = gs.startIn.get(lead.id) ?? null;
    // a zone that is not solid turns the assist off (createAssist); a solid one keeps the safe distance (D-105). A step
    // moved inside or out of its thread has no assist and no snap guides (Board.jsx `stepMove`)
    gs.assist = c.isStep(lead) ? null : setupAssist(gs, all);
    gs.offset = { x: 0, y: 0 };
    gs.po = { x: 0, y: 0 };
    const h = html();
    h?.classList.add('jk-dragging');
    // D-110: a moving zone and what it carries draw above the rest in their own order (--z-carried + z, the zone under
    // its cards), without the held card's lifted look; held cards go above everything (--z-lifted + z)
    const zoneCarry = carry.some((id) => !!c.item(id) && c.isZone(c.item(id)!));
    for (const id of carry) {
      const x = el(id);
      if (!x) continue;
      if (zoneCarry) {
        x.setAttribute('data-carried', '');
        x.removeAttribute('data-held');
        x.style.zIndex = `calc(var(--z-carried, 5600) + ${c.zOf(id)})`;
      } else {
        x.setAttribute('data-lifted', '');
        x.setAttribute('data-held', '');
        x.style.zIndex = `calc(var(--z-lifted, 5700) + ${c.zOf(id)})`;
      }
      x.removeAttribute('data-glide');
    }
    setHov(null);
    return true;
  }

  function setupAssist(gs: Gesture, all: Item[]): AssistState | null {
    const s = S();
    const z = c.cam.get().z;
    const v = c.cam.viewport();
    const view = v.w && v.h ? viewRect(c.cam.get(), v.w, v.h) : null;
    const carried = new Set(gs.ids);
    const others = all
      .filter((o) => !carried.has(o.id) && !o.dock && c.canvasOrder().includes(o.id))
      .map((o) => c.restBox(o.id)!)
      .filter(Boolean);
    const moving = gs.ids.map((id) => gs.startBoxes.get(id)!).filter(Boolean);
    const sn = makeSnapper(snapTargets(others, view), moving, { zoom: z });
    const snapper: DragSnapper | undefined = sn
      ? {
          snap: (b, free) => {
            const r = sn.snap(b, free, false);
            return { dx: r.dx, dy: r.dy, guides: r.lines };
          },
        }
      : undefined;
    return createAssist({
      carry: gs.ids,
      leadId: gs.lead!,
      items: all.map((o) => (c.isZone(o) || !o.fold ? o : { ...o, h: c.restBox(o.id)?.h ?? o.h })),
      settings: { safeGap: s.safeGap, friction: s.friction, grid: s.grid },
      gridSnap: s.look.snap === 'grid',
      safeArea: s.look.safeArea !== false,
      connect: true,
      isZone: c.isZone,
      solid: (it) => !!c.caps(it).solid,
      canLink: (it) => !!c.caps(it).link,
      ...(snapper ? { snapper } : {}),
    });
  }

  function beginResize(): boolean {
    const gs = g!;
    const it = c.item(gs.lead!);
    if (!it) return false;
    const cp = c.caps(it);
    if (!cp.resize) return false;
    const all = c.items();
    const model = boardModel(all, {
      minOf: (x) => {
        const r = c.caps(x).resize;
        return r ? r.min : { w: 160, h: 72 };
      },
      autoHeight: (x) => !!(c.caps(x).resize && (c.caps(x).resize as { autoHeight?: boolean }).autoHeight),
    });
    // a zone on a linked card where it has a neighbour is their seam
    const sm = seamOf(model, it.id, gs.zone!);
    if (!sm) return false;
    if (sm.split) {
      gs.mode = 'split';
      gs.splitKind = sm.split.kind;
      gs.split = sm.split.begin();
      gs.ids = it.glue ? groupIdsOf(all, it.id) : [it.id];
      snapshot(gs);
      return !!gs.split;
    }
    gs.zone = sm.zone as ResizeZone;
    const sel = c.state().selection;
    gs.multi =
      sel.length > 1 && sel.includes(it.id) && !it.glue
        ? sel
            .filter((id) => id !== it.id)
            .map((id) => c.item(id)!)
            .filter((o) => o && !o.glue && !c.isZone(o) && c.caps(o).resize)
            .map((o) => ({
              item: o,
              min: (c.caps(o).resize as { min: { w: number; h: number } }).min,
              stops: stopBoxes(o, all, { skipIds: sel, room: S().safeGap, isZone: c.isZone }),
              autoHeight: !!(c.caps(o).resize as { autoHeight?: boolean }).autoHeight,
            }))
        : [];
    gs.ids = [
      it.id,
      ...(it.glue ? groupIdsOf(all, it.id).filter((x) => x !== it.id) : []),
      ...gs.multi.map((m) => m.item.id),
    ];
    snapshot(gs);
    const h = html();
    h?.classList.add('jk-dragging');
    return true;
  }

  function beginSplit(): boolean {
    const gs = g!;
    const h = gs.hit;
    if (!h || h.kind !== 'seam') return false;
    const all = c.items();
    const model = boardModel(all, {
      minOf: (x) => {
        const r = c.caps(x).resize;
        return r ? { w: Math.max(160, r.min.w), h: Math.max(72, r.min.h) } : { w: 160, h: 72 };
      },
    });
    const sp = seamSplit(model, h.a, h.b, h.axis === 'row' ? 'x' : 'y');
    gs.splitKind = sp.kind;
    gs.split = sp.begin();
    gs.ids = groupIdsOf(all, h.a);
    snapshot(gs);
    return !!gs.split;
  }

  const snapshot = (gs: Gesture) => {
    for (const id of gs.ids) {
      const b = c.restBox(id);
      const it = c.item(id);
      if (b) gs.startBoxes.set(id, b);
      if (it) gs.startItems.set(id, it);
    }
  };

  // ------------------------------------------------------------------ moves
  function onMove(e: PointerEvent) {
    lastMove = e;
    keyMods = null;
    const p = rel(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
    c.setPointerWorld(toWorld(p));
    const md = mods(e);
    const st = c.state();
    const mchanged = md.shift !== st.modifiers.shift || md.alt !== st.modifiers.alt || md.meta !== st.modifiers.meta;
    if (!g) {
      c.setState({ pointer: p, ...(mchanged ? { modifiers: md } : {}) });
      scheduleHover();
      return;
    }
    if (g.mode === 'pinch') return pinchMove();
    if (e.pointerId !== g.pointerId) return;
    g.last = p;
    if (g.pending) {
      if (dist(p, g.start) <= g.threshold) return;
      if (!startGesture(e)) return;
    }
    g.moved = true;
    step(e, p);
  }

  function startGesture(e: PointerEvent): boolean {
    const gs = g!;
    if (gs.timer) {
      clearTimeout(gs.timer);
      gs.timer = null;
    }
    // touch before the long press, and read-only drags: pan
    if (gs.mode === 'hold' || gs.mode === 'tap') {
      startPan(e, gs.start, gs.target!, true);
      return true;
    }
    gs.pending = false;
    // a press on a late part was not captured (it keeps its click): take the pointer now that it drags
    if (gs.pointerId >= 0) {
      try {
        if (!root.hasPointerCapture?.(gs.pointerId)) root.setPointerCapture(gs.pointerId);
      } catch {
        /* not a real pointer (tests) */
      }
    }
    if (gs.control) {
      // the press on a control becomes a drag: select and lift like a body press
      if (gs.hit?.kind === 'item') {
        const id = gs.hit.id;
        if (!c.state().selection.includes(id))
          rt.select(c.item(id)?.glue && !e.altKey ? groupIdsOf(c.items(), id) : [id]);
        c.setState({ pressed: gs.hit, phase: 'press' });
      }
    }
    let ok = true;
    if (gs.mode === 'move') ok = !gs.noMove && beginMove(e);
    else if (gs.mode === 'resize') ok = beginResize();
    else if (gs.mode === 'split') ok = beginSplit();
    else if (gs.mode === 'dock') {
      const h = html();
      h?.classList.add('jk-dragging');
    } else if (gs.mode === 'band') {
      c.setState({ phase: 'band' });
    } else if (gs.mode === 'create') {
      c.setState({ phase: 'press' });
    }
    if (!ok) {
      markHeld([gs.lead ?? ''], false);
      g = null;
      c.setState({ pressed: null, phase: 'idle' });
      if (gs.lead) paintFx([gs.lead]);
      animateHeld(0);
      return false;
    }
    gs.selectOnUp = null;
    return true;
  }

  function step(e: PointerEvent, p: Point) {
    const gs = g!;
    const cam = c.cam.get();
    switch (gs.mode) {
      case 'pan': {
        if (!root.hasAttribute('data-panning')) root.setAttribute('data-panning', '');
        c.cam.set({ x: gs.cam0!.x + p.x - gs.start.x, y: gs.cam0!.y + p.y - gs.start.y, z: gs.cam0!.z });
        if (!gs.finger)
          gs.trail = trimTrail([...(gs.trail ?? []), { x: p.x, y: p.y, t: now() }], glideSettingsOf(S().look));
        return;
      }
      case 'move':
        return moveStep(e, p);
      case 'dock':
        return dockStep(p);
      case 'resize':
        return resizeStep(e, p);
      case 'split': {
        const dx = (p.x - gs.start.x) / cam.z;
        const dy = (p.y - gs.start.y) / cam.z;
        // D-123: on a seam the second card keeps its size (lock) unless Cmd is held; a template line never locks
        const meta = metaOf(e);
        gs.patches = gs.split ? gs.split.apply(dx, dy, gs.splitKind === 'frame' ? false : !meta) : {};
        if (meta !== c.state().modifiers.meta) c.setState({ modifiers: mods(e) });
        previewPatches(gs.patches, 'split');
        return;
      }
      case 'band':
        return bandStep(e, p);
      case 'draw': {
        const w = toWorld(p);
        gs.points!.push([Math.round(w.x * 10) / 10, Math.round(w.y * 10) / 10]);
        c.setState({ draft: [...gs.points!] });
        return;
      }
      case 'create': {
        const a = gs.startWorld;
        const b = toWorld(p);
        c.setState({
          creating: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) },
        });
        return;
      }
      default:
    }
  }

  function moveStep(e: PointerEvent, p: Point) {
    const gs = g!;
    const s = S();
    const z = c.cam.get().z;
    const po = gs.po ?? { x: 0, y: 0 };
    const raw = { x: (p.x - gs.start.x) / z + po.x, y: (p.y - gs.start.y) / z + po.y };
    let off = raw;
    let guides: GuideLineView[] = [];
    let join = null;
    let pushed: Record<string, Box> = {};
    if (gs.assist) {
      const r = assistStep(gs.assist, { raw, meta: e.metaKey || e.ctrlKey, zoom: z });
      gs.assist = r.state;
      off = r.offset;
      join = gs.duplicate ? null : r.join;
      pushed = gs.duplicate ? {} : r.pushed;
      if (e.shiftKey || c.guidesAlways)
        guides = (r.guides as { axis: 'x' | 'y'; at: number; from: number; to: number; kind?: string }[]).map((l) =>
          l.axis === 'x'
            ? { x1: l.at, y1: l.from, x2: l.at, y2: l.to, kind: l.kind === 'mid' ? 'center' : 'edge' }
            : { x1: l.from, y1: l.at, x2: l.to, y2: l.at, kind: l.kind === 'mid' ? 'center' : 'edge' },
        );
    }
    gs.offset = off;
    c.transient.clear();
    for (const id of gs.ids) {
      const b = gs.startBoxes.get(id);
      if (!b) continue;
      const nb = { ...b, x: b.x + off.x, y: b.y + off.y };
      c.transient.set(id, nb);
      const x = el(id);
      if (x) placeEl(x, nb);
    }
    // neighbours part for an insert between linked cards (220 ms, CSS translate)
    const parted: Record<string, Box> = {};
    const prev = gs.parted ?? {};
    for (const [id, b] of Object.entries(pushed)) {
      const r = c.restBox(id);
      const x = el(id);
      if (!r || !x) continue;
      parted[id] = b;
      x.classList.add('jk-part');
      x.style.translate = `${b.x - r.x}px ${b.y - r.y}px`;
    }
    for (const id of Object.keys(prev))
      if (!parted[id]) {
        const x = el(id);
        if (x) x.style.translate = '';
      }
    gs.parted = parted;

    // intent, in the fixed order: dock > drop-into / nest > tab > join > unlink
    const leadBox = c.transient.get(gs.lead!)!;
    const moved = movedItems(gs);
    const lead = c.item(gs.lead!)!;
    const v = c.cam.viewport();
    // no dock while the viewport has no size (not laid out yet, or a test DOM)
    const canDock =
      !gs.duplicate &&
      (gs.roots!.length === 1 || gs.tearOff === lead.id) &&
      // D-97: a linked card docks when it is torn off its group (Cmd-drag, or the only selected card of it)
      (!lead.glue || gs.tearOff === lead.id) &&
      !!c.caps(lead).dock &&
      gs.ids.length === 1 &&
      v.w > 0 &&
      v.h > 0;
    gs.dock = null;
    const intent = gs.duplicate
      ? null
      : resolveIntent({
          leadId: gs.lead!,
          carry: gs.ids,
          items: moved,
          settings: s,
          box: leadBox,
          pointer: p,
          viewport: v,
          canDock,
          dockCap: (it) => c.caps(it).dock || undefined,
          dock: (ptr) => {
            const ws = windows(gs.lead!);
            const pv = trackDock(ws, gs.lead!, ptr, v.w, v.h, {}, { snap: s.dockEdge });
            gs.dock = pv;
            if (!pv) return null;
            const r = pv.rect ?? { x: 0, y: 0, w: dockWidthFor(lead, c.caps(lead).dock || undefined), h: v.h };
            return {
              kind: 'dock',
              side: pv.target.side,
              col: pv.target.col,
              row: pv.target.row ?? 0,
              rect: { x: r.x, y: r.y, w: r.w, h: r.h },
            };
          },
          container: (mid) => containerAt(gs, moved, mid),
          tab: (ptr) => tabAt(gs, toWorld(ptr)),
          join,
          tearOff: !!gs.tearOff,
        });
    gs.intent = intent;
    const dockPv = gs.dock as DockPreview | null;
    const heldFx = heldLook(gs, intent, leadBox);
    const boxes = Object.fromEntries(c.transient);
    c.setState({
      phase: 'drag',
      pointer: p,
      modifiers: mods(e),
      boxes,
      intent,
      guides,
      parted: Object.keys(parted).length ? parted : null,
      dockLayout: dockPv ? (dockPv.layout as Record<string, Box>) : null,
      active: gs.ids,
      heldFx,
    });
    paintFx(gs.ids);
    emit({ kind: 'move', boxes, intent });
    edgeKick();
  }

  // The held look's custom properties live on this board's root (lab-look.css reads them on its descendants, so they
  // inherit): two boards on a page never see each other's values, and `end()` / `dispose()` take them away again.
  const heldVars = new Set<string>();
  function setHeldVar(k: string, v: string) {
    root.style.setProperty(k, v);
    heldVars.add(k);
  }
  function clearHeldVars() {
    for (const k of heldVars) root.style.removeProperty(k);
    heldVars.clear();
  }

  /**
   * The held card's look over a slot, one mechanism for all four (CSS on its body, `lab-look.css`; the wrapper keeps only
   * the press lift): over a connect area it is smaller and leans (Dec 15: `--jd-join-*`, html.jk-joining, the app's
   * JoinPreview); over the dock it sits in its slot (D-92, D-95: `--jd-dock-*`, the app's DockSlot); over a task it sits
   * in the step slot (D-95: `--jd-step-*`, html.jk-stepping); over a section it could enter it is a little smaller and
   * leans (D-96: `--jd-sec-*`, html.jk-sectioning). A step moved inside its own thread gets none of it (D-97). Returns
   * the same numbers for the state (`SessionState.heldFx`), which the overlay reads to put the handles on the card.
   */
  function heldLook(gs: Gesture, intent: Intent | null, lb: Box): HeldFx | null {
    const h = html();
    const scale = numLook('joinScale', 0.85);
    const tilt = numLook('joinTilt', 0);
    const snap = Math.max(0, Math.min(100, numLook('joinSnap', 100))) / 100;
    // the lifted cards: a moving zone and what it carries take no lifted look (D-110)
    const ids = gs.ids.some((id) => {
      const it = c.item(id);
      return !!it && c.isZone(it);
    })
      ? []
      : gs.ids;
    let fx: HeldFx | null = null;
    if (intent?.kind === 'join') {
      fx = { kind: 'join', s: scale, tilt, dx: 0, dy: 0, ids };
      setHeldVar('--jd-join-s', String(scale));
      setHeldVar('--jd-join-r', `${tilt}deg`);
      setHeldVar('--jd-join-x', '0px');
      setHeldVar('--jd-join-y', '0px');
    } else if (intent?.kind === 'dock') {
      // screen px: the slot is in screen space, the card's body moves in world units (divide by the zoom)
      const cam = c.cam.get();
      const z = cam.z || 1;
      const r = intent.rect;
      const cw = lb.w * z;
      const ch = lb.h * z;
      const room = SLOT_ROOM.dock;
      const fit = Math.max(0.2, Math.min(scale, (r.w - room * 2) / cw, (r.h - room * 2) / ch));
      const cx = cam.x + (lb.x + lb.w / 2) * z;
      const cy = cam.y + (lb.y + lb.h / 2) * z;
      const dx = Number((((r.x + r.w / 2 - cx) * snap) / z).toFixed(1));
      const dy = Number((((r.y + r.h / 2 - cy) * snap) / z).toFixed(1));
      const s = Number(fit.toFixed(3));
      fx = { kind: 'dock', s, tilt, dx, dy, ids };
      setHeldVar('--jd-dock-x', `${dx}px`);
      setHeldVar('--jd-dock-y', `${dy}px`);
      setHeldVar('--jd-dock-s', String(s));
      setHeldVar('--jd-dock-r', `${tilt}deg`);
    }
    const lead = c.item(gs.lead!);
    const nest = intent?.kind === 'nest' ? intent : null;
    const reorder = !!nest && lead?.parent?.id === nest.parentId;
    if (nest && !reorder) {
      // world units; the app keeps 4 px round the card inside the 44 px step slot (Sticky.jsx DropSlot)
      const r = nest.slot;
      const room = SLOT_ROOM.step * 2;
      const fit = Math.max(0.2, Math.min(scale, (r.w - room) / lb.w, (r.h - room) / lb.h));
      const dx = Number((r.x + r.w / 2 - (lb.x + lb.w / 2)).toFixed(1));
      const dy = Number((r.y + r.h / 2 - (lb.y + lb.h / 2)).toFixed(1));
      const s = Number(fit.toFixed(3));
      fx = { kind: 'step', s, tilt, dx, dy, ids };
      setHeldVar('--jd-step-x', `${dx}px`);
      setHeldVar('--jd-step-y', `${dy}px`);
      setHeldVar('--jd-step-s', String(s));
      setHeldVar('--jd-dock-r', `${tilt}deg`);
    }
    shiftSteps(gs, nest);
    // D-96: over a section the held cards could enter (not the one they started in)
    const sec = intent?.kind === 'drop' ? c.item(intent.targetId) : null;
    if (sec && isSection(sec) && sec.id !== gs.startSection) {
      fx = { kind: 'section', s: scale, tilt, dx: 0, dy: 0, ids };
      setHeldVar('--jd-sec-s', String(scale));
      setHeldVar('--jd-sec-r', `${tilt}deg`);
    }
    // the app's --jd-join-t (joinTiltMs, shipped 0): how long the body takes to take the look
    setHeldVar('--jd-join-t', `${Math.max(0, numLook('joinTiltMs', 0))}ms`);
    h?.classList.toggle('jk-joining', fx?.kind === 'join');
    h?.classList.toggle('jk-docking', fx?.kind === 'dock');
    h?.classList.toggle('jk-stepping', fx?.kind === 'step');
    h?.classList.toggle('jk-sectioning', fx?.kind === 'section');
    return fx && ids.length ? fx : null;
  }

  /** D-95: the steps from the drop slot down part one place (`data-step-shift="open"`), and slide back when it closes. */
  function shiftSteps(gs: Gesture, nest: Extract<Intent, { kind: 'nest' }> | null) {
    const next = new Set<string>();
    if (nest) {
      const kids = c
        .childrenOf(nest.parentId)
        .filter((k) => !gs.ids.includes(k.id))
        .sort((a, b) => (a.parent?.order ?? 0) - (b.parent?.order ?? 0));
      for (const k of kids.slice(nest.index)) next.add(k.id);
    }
    const prev = gs.shifted ?? new Set<string>();
    for (const id of next) el(id)?.setAttribute('data-step-shift', 'open');
    for (const id of prev) if (!next.has(id)) closeShift(id);
    gs.shifted = next;
  }
  function closeShift(id: string) {
    const x = el(id);
    if (!x) return;
    x.setAttribute('data-step-shift', 'closed');
    const t = setTimeout(() => {
      settleTimers.delete(t);
      if (x.getAttribute('data-step-shift') === 'closed') x.removeAttribute('data-step-shift');
    }, 180);
    settleTimers.add(t);
  }

  const movedItems = (_gs?: Gesture): Item[] =>
    c.items().map((it) => {
      const b = c.transient.get(it.id);
      return b ? { ...it, x: b.x, y: b.y } : it;
    });

  const windows = (extra: string) => c.dockWindows(extra);

  /** The drop target of `it`: its own `caps.drop`, or the step target of a stack parent (`nest.layout 'stack'`). */
  function targetOf(it: Item) {
    const cp = c.caps(it);
    if (cp.drop) return cp.drop;
    const spec = cp.nest;
    return spec && spec.layout === 'stack' ? stackDropTarget({ accepts: (ch) => specAccepts(spec, ch) }) : undefined;
  }

  function containerAt(gs: Gesture, moved: Item[], mid: Point): Extract<Intent, { kind: 'drop' | 'nest' }> | null {
    const carried = new Set(gs.ids);
    const cands: DropCandidate[] = [];
    for (const id of c.canvasOrder()) {
      // D-99: moving inside the section it started in is a plain move (it does not light the section up)
      if (carried.has(id) || id === gs.startSection) continue;
      const it = moved.find((m) => m.id === id);
      if (!it) continue;
      const t = targetOf(it);
      if (t) cands.push({ item: it, target: t });
    }
    if (!cands.length) {
      gs.dropHit = null;
      return null;
    }
    const dragged = gs.ids.map((id) => moved.find((m) => m.id === id)!).filter(Boolean);
    const hit = findDropTarget(dragged, mid, cands, (t) => c.dropCtx(t));
    gs.dropHit = hit;
    if (!hit) return null;
    if (c.caps(hit.item).drop) return { kind: 'drop', targetId: hit.item.id, preview: hit.preview };
    const r = hit.preview.rect ?? { x: hit.item.x, y: hit.item.y + hit.item.h, w: hit.item.w, h: 44 };
    return { kind: 'nest', parentId: hit.item.id, index: hit.preview.index ?? 0, slot: r };
  }

  function tabAt(gs: Gesture, w: Point): Extract<Intent, { kind: 'tab' }> | null {
    if (gs.roots!.length !== 1 || gs.ids.length !== 1) return null;
    const lead = c.item(gs.lead!);
    if (!lead || !c.caps(lead).tabs || c.isZone(lead)) return null;
    const order = c.canvasOrder();
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i]!;
      if (id === lead.id) continue;
      const it = c.item(id);
      const b = c.restBox(id);
      if (!it || !b || c.isZone(it) || !c.caps(it).tabs) continue;
      const head = Number(S().look.tabHead ?? 40);
      if (w.x > b.x && w.x < b.x + b.w && w.y > b.y && w.y < b.y + Math.min(head, b.h / 3)) {
        const ws = Object.fromEntries(c.items().map((x) => [x.id, x])) as TabItems;
        const host = hostOf(ws, id);
        const max = (c.caps(c.item(host)!).tabs as { max: number } | undefined)?.max ?? 4;
        if (tabsOf(ws, host).length >= max) return null;
        return { kind: 'tab', hostId: host, index: tabsOf(ws, host).length };
      }
    }
    return null;
  }

  function resizeStep(e: PointerEvent, p: Point) {
    const gs = g!;
    const it = gs.startItems.get(gs.lead!);
    if (!it) return;
    const cp = c.caps(it);
    if (!cp.resize) return;
    const z = c.cam.get().z;
    const all = c.items();
    const others = all
      .filter((o) => !gs.ids.includes(o.id) && c.canvasOrder().includes(o.id))
      .map((o) => c.restBox(o.id)!)
      .filter(Boolean);
    const start = gs.startBoxes.get(it.id)!;
    const sn = makeSnapper(others, start, { zoom: z });
    const kids = c.childrenOf(it.id);
    const input = {
      item: it,
      zone: gs.zone!,
      start,
      delta: { x: p.x - gs.start.x, y: p.y - gs.start.y },
      zoom: z,
      modifiers: { shift: e.shiftKey, alt: e.altKey, meta: e.metaKey || e.ctrlKey },
      caps: cp.resize,
      snapper: sn
        ? {
            size: (b: Box, sides: { x: 'left' | 'right' | null; y: 'top' | 'bottom' | null }, free: boolean) => {
              const r = sn.size(b, { ...(sides.x ? { x: sides.x } : {}), ...(sides.y ? { y: sides.y } : {}) }, free);
              return { dw: r.dw, dh: r.dh };
            },
          }
        : null,
      stops: stopBoxes(it, all, { skipIds: gs.ids, room: S().safeGap, isZone: c.isZone }),
      contain: cp.zone && kids.length ? containBox(kids.map((k) => ({ x: k.x, y: k.y, w: k.w, h: k.h }))) : null,
    };
    const model = boardModel(all, {
      minOf: (x) => {
        const r = c.caps(x).resize;
        return r ? r.min : { w: 160, h: 72 };
      },
      autoHeight: (x) =>
        !!(
          (c.caps(x).resize as { autoHeight?: boolean } | false | undefined) &&
          (c.caps(x).resize as { autoHeight?: boolean }).autoHeight
        ),
    });
    gs.patches = resizePatches(input, { model, others: gs.multi ?? [] });
    // containers re-flow their children live (frames, Links)
    gs.reflowOps = [];
    const lead = gs.patches[it.id];
    if (cp.resize.reflow && lead) {
      const next = { x: lead.x ?? it.x, y: lead.y ?? it.y, w: lead.w ?? it.w, h: lead.h ?? it.h };
      gs.reflowOps = cp.resize.reflow(it, next, c.dropCtx(it));
    }
    const merged: PatchMap = { ...gs.patches };
    for (const op of gs.reflowOps) if (op.op === 'patch') merged[op.id] = { ...(merged[op.id] || {}), ...op.set };
    previewPatches(merged, 'resize');
  }

  function previewPatches(patches: PatchMap, kind: GestureFrame['kind']) {
    c.transient.clear();
    for (const [id, p] of Object.entries(patches)) {
      const b = c.restBox(id);
      if (!b) continue;
      const nb = {
        x: p.x ?? b.x,
        y: p.y ?? b.y,
        w: p.w ?? b.w,
        h: p.h ?? b.h,
      };
      c.transient.set(id, nb);
      const x = el(id);
      if (x) placeEl(x, nb, true);
    }
    const boxes = Object.fromEntries(c.transient);
    c.setState({
      phase: kind === 'split' ? 'split' : 'resize',
      boxes,
      active: g?.ids ?? [],
    });
    emit({ kind, boxes, intent: null });
  }

  function bandStep(e: PointerEvent, p: Point) {
    const gs = g!;
    const a = gs.startWorld;
    const b = toWorld(p);
    const r: Box = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
    const hits: string[] = [];
    const all = c.items();
    for (const id of c.canvasOrder()) {
      const it = c.item(id);
      const bx = c.restBox(id);
      if (!it || !bx) continue;
      const overlap = bx.x < r.x + r.w && bx.x + bx.w > r.x && bx.y < r.y + r.h && bx.y + bx.h > r.y;
      if (!overlap) continue;
      if (c.isZone(it)) {
        // a zone is caught when fully inside the band, or touched by a band that did not start inside it
        const fully = r.x <= bx.x && r.y <= bx.y && r.x + r.w >= bx.x + bx.w && r.y + r.h >= bx.y + bx.h;
        const startedIn = a.x > bx.x && a.x < bx.x + bx.w && a.y > bx.y && a.y < bx.y + bx.h;
        if (fully || !startedIn) hits.push(id);
      } else hits.push(id);
    }
    // a band that catches a linked card selects its whole group; Option picks just that card (D-91)
    if (!e.altKey)
      for (const id of [...hits])
        if (c.item(id)?.glue) for (const x of groupIdsOf(all, id)) if (!hits.includes(x)) hits.push(x);
    rt.select([...new Set([...(gs.base ?? []), ...hits])]);
    c.setState({ band: r, phase: 'band' });
    emit({ kind: 'band', boxes: {}, intent: null });
  }

  function pinchMove() {
    const gs = g!;
    const pts = [...pointers.values()];
    if (pts.length < 2) return;
    const [a, b] = pts as [Point, Point];
    const d = Math.max(1, dist(a, b));
    const ctr = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const c0 = gs.cam0!;
    const s = S();
    const z = Math.min(s.maxZoom, Math.max(s.minZoom, c0.z * (d / gs.dist0!)));
    const w0 = screenToWorld(gs.center0!, c0);
    c.cam.set({ z, x: ctr.x - w0.x * z, y: ctr.y - w0.y * z });
  }

  // ------------------------------------------------------------------ release
  function onUp(e: PointerEvent) {
    pointers.delete(e.pointerId);
    if (!g) return;
    if (g.mode === 'pinch') {
      if (pointers.size < 2) end();
      return;
    }
    if (e.pointerId !== g.pointerId) return;
    const gs = g;
    if (gs.timer) clearTimeout(gs.timer);
    if (gs.pending) {
      click(e, gs);
      return end();
    }
    switch (gs.mode) {
      case 'move':
        commitMove();
        break;
      case 'resize':
      case 'split':
        commitPatches(gs);
        break;
      case 'dock': {
        const ops: Op[] = Object.entries(gs.dockPatches ?? {}).map(([id, dock]) => ({
          op: 'patch',
          id,
          set: { dock },
        }));
        if (ops.length) c.commit(ops, c.opts().labels.resize, 'step');
        break;
      }
      case 'pan': {
        if (!gs.moved && (c.state().tool === 'pan' || gs.panClick)) rt.clearSelection();
        // D-109: with a mouse or a pen the board glides on after a pan (not with a finger, not under reduced motion)
        const gset = glideSettingsOf(S().look);
        const v =
          gs.moved && !gs.finger && !prefersReducedMotion() ? releaseVelocity(gs.trail ?? [], now(), gset) : null;
        const st = v ? startGlide(v, gset) : null;
        if (st) runGlide(st);
        break;
      }
      case 'draw':
        commitDraw(gs);
        break;
      case 'create':
        commitCreate(gs, true);
        break;
      default:
    }
    end();
  }

  /** A press that never became a gesture. */
  function click(e: PointerEvent, gs: Gesture) {
    const st = c.state();
    if (gs.mode === 'move' || gs.mode === 'hold' || (gs.mode === 'tap' && gs.hit)) {
      const id = gs.hit && gs.hit.kind === 'item' ? gs.hit.id : gs.lead;
      if (gs.mode !== 'move' && id) rt.select(c.item(id)?.glue ? groupIdsOf(c.items(), id) : [id]);
      else if (gs.selectOnUp) rt.select(gs.selectOnUp);
      return;
    }
    if (gs.mode === 'band' || gs.mode === 'tap') {
      // D-96: a click on the empty inside of an unlocked section selects the section
      if (!e.shiftKey && gs.inZone) rt.select([gs.inZone]);
      else if (!e.shiftKey && st.selection.length) rt.clearSelection();
      return;
    }
    if (gs.mode === 'dock' && gs.dockId) {
      rt.select([gs.dockId]);
      return;
    }
    if (gs.mode === 'create') commitCreate(gs, false);
    if (gs.mode === 'resize') {
      const id = gs.lead;
      if (id && !st.selection.includes(id)) rt.select([id]);
    }
  }

  function commitMove() {
    const gs = g!;
    const s = S();
    const L = c.opts().labels;
    const off = gs.offset ?? { x: 0, y: 0 };
    const intent = gs.intent ?? null;
    if (!off.x && !off.y && !intent) return;
    const movePatches: Op[] = [];
    for (const id of gs.ids) {
      const it = gs.startItems.get(id);
      if (!it) continue;
      const host = it.tab && it.tab.host !== it.id ? it.tab.host : id;
      const base = gs.startItems.get(host) ?? c.item(host);
      if (!base) continue;
      movePatches.push({
        op: 'patch',
        id: host,
        set: { x: Math.round(base.x + off.x), y: Math.round(base.y + off.y) },
      });
    }
    let ops: Op[] = [];
    let label = L.move;
    let selectAfter: string[] | null = null;
    if (gs.duplicate) {
      const map = Object.fromEntries(c.items().map((x) => [x.id, x]));
      const res = copyInPlace(map, gs.roots!, () => c.newId('copy'), Date.now(), c.isStep);
      ops = res.ops.map((op) =>
        op.op === 'add'
          ? { ...op, item: { ...op.item, x: Math.round(op.item.x + off.x), y: Math.round(op.item.y + off.y) } }
          : op,
      );
      label = L.duplicate;
      selectAfter = res.ids;
    } else {
      const moved = applyPatchOps(c.items(), movePatches);
      if (intentKeepsMove(intent)) ops.push(...movePatches);
      const dragged = gs.ids.map((id) => moved.find((m) => m.id === id)!).filter(Boolean);
      const leadMoved = moved.find((m) => m.id === gs.lead)!;
      const at = { x: leadMoved.x + leadMoved.w / 2, y: leadMoved.y + leadMoved.h / 2 };
      const dropOpts = {
        getItem: (id: string) => moved.find((m) => m.id === id),
        ctxFor: (t: Item) => c.dropCtx(t),
        targetFor: (id: string) => {
          const it = c.item(id);
          return it ? targetOf(it) : undefined;
        },
      };
      const intentOps = commitIntent(intent, {
        leadId: gs.lead!,
        carry: gs.ids,
        items: moved,
        settings: s,
        tearOff: !!gs.tearOff,
        canLink: (it) => !!c.caps(it).link,
        dockCap: (it) => c.caps(it).dock || undefined,
        dockOps: (it, list) => {
          const pv = gs.dock;
          const ws = windows(gs.lead!);
          const t = pv ? pv.target : { side: it.side, col: it.col, row: it.row, newCol: true };
          // the items as the intent sees them (a torn-off card has already left its group)
          const map = Object.fromEntries(list.map((x) => [x.id, x]));
          // D-97: commitDock also takes a linked card out of its group (ops in this same transaction)
          return commitDock(map, applyDock(ws, gs.lead!, t), c.dockOpts);
        },
        dropOps: () => commitDrop(dragged, at, gs.dropHit ?? null, dropOpts),
        nestOps: () => commitDrop(dragged, at, gs.dropHit ?? null, dropOpts),
        tabOps: (it) => {
          const ws = Object.fromEntries(c.items().map((x) => [x.id, x])) as TabItems;
          return patchOps(mergeTabs(ws, it.hostId, gs.lead!));
        },
      });
      ops.push(...intentOps);
      // dragged out of a container onto the open board: the old parent's cleanup
      if (!intent || intent.kind === 'join' || intent.kind === 'unlink') {
        const loose = looseOf(dragged).filter((d) => d.parent && !gs.ids.includes(d.parent.id));
        if (loose.length) ops.push(...commitDrop(loose, at, null, dropOpts));
      }
      label =
        intent?.kind === 'join'
          ? L.linkCards
          : intent?.kind === 'dock'
            ? L.dock
            : intent?.kind === 'drop'
              ? L.dropIn
              : intent?.kind === 'nest'
                ? L.addStep
                : intent?.kind === 'tab'
                  ? L.makeTabs
                  : intent?.kind === 'unlink'
                    ? L.unlinkCards
                    : L.move;
    }
    // D-96, D-99, D-100: what comes into a section from outside it (or is a fresh copy) takes its place there, in this
    // same transaction; the cards glide there with the settle
    const org = organizeDrop(gs, ops, intent, selectAfter);
    ops.push(...org);
    const placed = org.flatMap((o) => (o.op === 'patch' && el(o.id) ? [o.id] : []));
    settle([...new Set([...gs.ids, ...placed])]);
    c.transient.clear();
    c.commit(ops, label, 'step');
    for (const id of new Set([...gs.ids, ...placed])) restoreEl(id);
    if (selectAfter) rt.select(selectAfter);
    else if (intent?.kind === 'dock' || intent?.kind === 'tab') rt.select(intent.kind === 'tab' ? [intent.hostId] : []);
  }

  /**
   * Organize on drop (`settings.look.organizeOnDrop`, on by default): the cards whose middle ends inside a section they
   * were not in when the drag started (or fresh copies) take the first free place there (`organizeOps`). Cards already
   * inside move freely; a section that is itself carried is left out; a join, dock, step or other drop places the card
   * its own way.
   */
  function organizeDrop(gs: Gesture, ops: readonly Op[], intent: Intent | null, copies: string[] | null): Op[] {
    if (S().look.organizeOnDrop === false) return [];
    if (intent && intent.kind !== 'unlink' && intent.kind !== 'drop') return [];
    if (intent?.kind === 'drop') {
      const t = c.item(intent.targetId);
      if (!t || !isSection(t)) return [];
    }
    const added = ops.flatMap((o) => (o.op === 'add' ? [o.item] : []));
    const after = [...applyPatchOps(c.items(), ops), ...added];
    const byId = new Map(after.map((o) => [o.id, o]));
    const carried = new Set(gs.ids);
    const ids = copies ?? gs.ids;
    const secs = sectionsIn(after.filter((o) => !carried.has(o.id)));
    const incoming = new Map<string, Item[]>();
    for (const id of ids) {
      const it = byId.get(id);
      if (!it || it.dock || isSection(it)) continue;
      const sec = areaAt(midOfBox(it), secs, ids);
      if (!sec || (!copies && gs.startIn?.get(id) === sec.id)) continue;
      const list = incoming.get(sec.id) ?? [];
      list.push(it);
      incoming.set(sec.id, list);
    }
    const out: Op[] = [];
    for (const [sid, list] of incoming) {
      const sec = byId.get(sid)!;
      const fresh = new Set(list.map((o) => o.id));
      const newItems = freeMembers(sec, list);
      if (!newItems.length) continue;
      const existing = freeMembers(sec, after).filter((o) => !fresh.has(o.id));
      out.push(...organizeOps(sec, newItems, existing, { holds: (o) => !!c.caps(o).solid }));
    }
    return out;
  }

  function commitPatches(gs: Gesture) {
    const L = c.opts().labels;
    const patches = gs.patches ?? {};
    const ops = [...patchesToOps(patches), ...(gs.reflowOps ?? [])];
    c.transient.clear();
    c.commit(ops, L.resize, 'step');
    for (const id of [...gs.ids, ...Object.keys(patches)]) restoreEl(id);
  }

  function commitDraw(gs: Gesture) {
    const pts = gs.points ?? [];
    const type = c.opts().toolTypes.draw;
    if (pts.length < 2 || !type || !rt.defOf(type)) return;
    const xs = pts.map((q) => q[0]);
    const ys = pts.map((q) => q[1]);
    const pad = 4;
    const x = Math.floor(Math.min(...xs) - pad);
    const y = Math.floor(Math.min(...ys) - pad);
    const w = Math.ceil(Math.max(...xs) + pad - x);
    const h = Math.ceil(Math.max(...ys) + pad - y);
    const local = pts.map(
      ([px, py]) => [Math.round((px - x) * 10) / 10, Math.round((py - y) * 10) / 10] as [number, number],
    );
    rt.add(type, undefined, {
      x,
      y,
      w: Math.max(w, 8),
      h: Math.max(h, 8),
      data: { points: local, path: pathOf(local) },
    });
  }

  function commitCreate(gs: Gesture, dragged: boolean) {
    const st = c.state();
    const tool = st.tool as 'sticky' | 'section' | 'text';
    const type = c.opts().toolTypes[tool];
    if (!type || !rt.defOf(type)) return;
    const r = st.creating;
    const id =
      dragged && r && r.w > 24 && r.h > 24
        ? rt.add(type, undefined, { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) })
        : rt.add(type, gs.startWorld);
    rt.setTool('select');
    rt.select([id]);
    if (tool !== 'section') rt.setEditing(id);
  }

  function settle(ids: readonly string[]) {
    const ms = S().settle;
    if (prefersReducedMotion() || ms <= 0) return;
    for (const id of ids) {
      const x = el(id);
      if (!x) continue;
      x.style.transition = `transform ${ms}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;
      const t = setTimeout(() => {
        x.style.transition = '';
        settleTimers.delete(t);
      }, ms);
      settleTimers.add(t);
    }
  }

  /** Back to idle (after a commit or a cancel). */
  function end() {
    const gs = g;
    g = null;
    stopEdge();
    // a dock gesture's ids are docked windows: the dock layer places those, not the wrapper rules below
    const own = gs && gs.mode !== 'dock' ? gs.ids : [];
    if (gs) {
      if (gs.timer) clearTimeout(gs.timer);
      for (const id of own) {
        const x = el(id);
        x?.removeAttribute('data-lifted');
        x?.removeAttribute('data-held');
        x?.removeAttribute('data-carried');
        if (x) x.style.zIndex = String(c.zOf(id));
      }
      if (gs.lead) markHeld([gs.lead], false);
      for (const id of Object.keys(gs.parted ?? {})) {
        const x = el(id);
        if (x) x.style.translate = '';
      }
      try {
        root.releasePointerCapture(gs.pointerId);
      } catch {
        /* already released */
      }
    }
    c.transient.clear();
    if (gs?.shifted) for (const id of gs.shifted) closeShift(id);
    const h = html();
    h?.classList.remove('jk-dragging', 'jk-joining', 'jk-docking', 'jk-stepping', 'jk-sectioning');
    clearHeldVars();
    root.removeAttribute('data-panning');
    animateHeld(0);
    c.setState({
      phase: 'idle',
      pressed: null,
      boxes: {},
      intent: null,
      guides: [],
      band: null,
      draft: null,
      creating: null,
      parted: null,
      dockLayout: null,
      active: [],
      heldFx: null,
    });
    // drop the lift / join look: back to the plain rest transform (the gesture's ids are not transient any more)
    if (gs) paintFx([...new Set([...own, ...(gs.lead ? [gs.lead] : [])])]);
    emit(null);
  }

  /** Esc, pointercancel, or a remote change that removed a part: revert, write nothing. */
  function cancel() {
    if (!g) return;
    const gs = g;
    for (const id of new Set([...(gs.mode === 'dock' ? [] : gs.ids), ...c.transient.keys()])) restoreEl(id);
    c.transient.clear();
    end();
  }

  const emit = (f: GestureFrame | null) => c.emitGesture(f);

  // a store change from elsewhere mid-gesture: rebase on the new boxes, or cancel when a part is gone
  c.onStoreChange = () => {
    const gs = g;
    if (!gs || gs.pending || !gs.ids.length) return;
    if (gs.ids.some((id) => !c.item(id))) return cancel();
    if (gs.mode === 'move') {
      gs.startBoxes.clear();
      gs.startItems.clear();
      for (const id of gs.ids) {
        const b = c.restBox(id);
        const it = c.item(id);
        if (b) gs.startBoxes.set(id, b);
        if (it) gs.startItems.set(id, it);
      }
      if (gs.assist) gs.assist = setupAssist(gs, c.items());
      if (lastMove) moveStep(lastMove, gs.last);
    } else if (gs.mode === 'resize') {
      snapshot(gs);
      if (lastMove) step(lastMove, gs.last);
    } else cancel();
  };
  c.cancelGesture = cancel;

  // ------------------------------------------------------------------ wheel: pan, zoom, pinch (D-101, D-111)
  function onWheel(e: WheelEvent) {
    stopGlide();
    const t0 = now();
    const going = t0 < panUntil;
    const mod = e.ctrlKey || e.metaKey;
    const t = e.target as Element | null;
    const st = c.state();
    if (st.editing && t && el(st.editing)?.contains(t) && !mod) return;
    // chrome that owns the wheel (mini map, dock sidebars, menus): never pan or zoom the board from there
    if (t?.closest?.('[data-jk-nowheel]')) {
      if (!t || !canScroll(t, e.deltaX, e.deltaY, root)) e.preventDefault();
      return;
    }
    const legacy = e as WheelEvent & { wheelDeltaY?: number; wheelDelta?: number };
    const input = {
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      deltaMode: e.deltaMode,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
      wheelDeltaY: legacy.wheelDeltaY,
      wheelDelta: legacy.wheelDelta,
      ctrlDown,
      // a pan that started on the board keeps panning over lists until the gesture pauses (220 ms, D-79)
      overScrollable: !going && !!t && canScroll(t, e.deltaX, e.deltaY, root),
    };
    const what = wheelIntent(input, c.opts().wheelMode ?? 'scroll');
    if (what === 'native') return;
    e.preventDefault();
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    if (what === 'zoom') {
      c.cam.zoomBy(Math.exp(-e.deltaY * k * 0.0045 * (isPinch(input) ? S().pinchBoost : 1)), rel(e));
    } else {
      const cam = c.cam.get();
      c.cam.set({ x: cam.x - e.deltaX * k, y: cam.y - e.deltaY * k, z: cam.z });
      panUntil = t0 + 220;
      root.setAttribute('data-wheel-pan', '');
      if (wheelT) clearTimeout(wheelT);
      wheelT = setTimeout(() => root.removeAttribute('data-wheel-pan'), 240);
    }
  }

  function onCancel(e: PointerEvent) {
    pointers.delete(e.pointerId);
    cancel();
  }

  /** The item ids double-click and C centre for `id`: a linked card brings its group when a click selects it (look.seam). */
  const centreIds = (id: string): string[] => {
    const it = c.item(id);
    return it?.glue && S().look.seam !== false ? groupIdsOf(c.items(), id) : [id];
  };
  /** Cards double-click centres: not zones and not drawings (the draw tool's type). */
  const centres = (it: Item) => !c.isZone(it) && it.type !== c.opts().toolTypes.draw;

  /**
   * Double-click on a card: edit it (a note or text opens its editor); a card that opens nothing goes to the middle of
   * the screen at 100% (D-105, D-106, D-109, `look.dblCenter`). The card's own double-click wins: one that stops the
   * event or prevents its default (a file opening its viewer) is not centred, and neither is a press on a button, link,
   * field, editable text, media or frame inside it.
   */
  function onDblClick(e: MouseEvent) {
    const t = e.target as Element;
    if (t.closest?.('[data-jk-interactive]')) return;
    if (t !== root && !world.contains(t)) return;
    const st = c.state();
    const h = c.hitAt(rel(e), { touch: st.touch });
    if (h?.kind !== 'item' || h.zone !== 'body' || h.id === st.editing) return;
    const id = h.id;
    const it = c.item(id);
    if (!it) return;
    const own = !!t.closest?.(DBL_OWN);
    if (!c.opts().readOnly && !own) {
      rt.select([id]);
      rt.setEditing(id);
    }
    if (c.isZone(it)) return;
    // did the card claim it? Its own handler runs after this one (React listens above the board): if the event never
    // reaches the document it was stopped. Decide once it has gone through.
    const doc = root.ownerDocument;
    let reached = false;
    const mark = (ev: Event) => {
      if (ev === e) reached = true;
    };
    doc.addEventListener('dblclick', mark);
    const unmark = () => doc.removeEventListener('dblclick', mark);
    const timer = setTimeout(() => {
      dblTimers.delete(timer);
      unmark();
      const x = el(id);
      const editor =
        !!x &&
        ((!!doc.activeElement && x.contains(doc.activeElement) && !!doc.activeElement.closest?.(`${EDITOR},input`)) ||
          !!x.querySelector(EDITOR));
      // a card with no editor does not stay in editing (it would stop taking presses)
      if (!editor && c.state().editing === id) rt.setEditing(null);
      const claimed = !reached || e.defaultPrevented;
      if (editor || claimed || own || !centres(it) || S().look.dblCenter === false) return;
      c.cam.centerOn(centreIds(id), { zoom: 'fit' });
    }, 0);
    dblTimers.set(timer, unmark);
  }

  function onContext(e: MouseEvent) {
    const t = e.target as Element;
    if (t !== root && !world.contains(t)) return;
    const p = rel(e);
    const h = c.hitAt(p, { touch: false });
    const st = c.state();
    if (h?.kind === 'item') {
      if (!st.selection.includes(h.id)) rt.select([h.id]);
      e.preventDefault();
      rt.openMenu(c.state().selection, p);
    } else if (c.opts().callbacks.onContextMenu) {
      e.preventDefault();
      rt.openMenu([], p);
    }
  }

  function onLeave() {
    if (g) return;
    lastMove = null;
    setSelectCursor(false);
    setHov(null);
    const st = c.state();
    if (st.hover || st.phase === 'hover')
      c.setState({ hover: null, ...(st.phase === 'hover' ? { phase: 'idle' as const } : {}) });
  }

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onCancel);
  root.addEventListener('pointerleave', onLeave);
  root.addEventListener('wheel', onWheel, { passive: false, capture: true });
  root.addEventListener('dblclick', onDblClick);
  root.addEventListener('contextmenu', onContext);

  return {
    dispose() {
      cancel();
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onCancel);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('wheel', onWheel, { capture: true });
      root.removeEventListener('dblclick', onDblClick);
      root.removeEventListener('contextmenu', onContext);
      if (hoverRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(hoverRaf);
      if (heldRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(heldRaf);
      if (wheelT) clearTimeout(wheelT);
      settleTimers.forEach((t) => clearTimeout(t));
      dblTimers.forEach((unmark, t) => {
        clearTimeout(t);
        unmark();
      });
      dblTimers.clear();
      stopGlide();
      stopEdge();
      clearHeldVars();
      setSelectCursor(false);
      c.cancelGesture = () => {};
      c.onStoreChange = () => {};
    },
    cancel,
    setSpace(on) {
      space = on;
      if (on) root.setAttribute('data-space-held', '');
      else root.removeAttribute('data-space-held');
      c.setState({ modifiers: { ...c.state().modifiers, space: on } });
    },
    setCtrl(on) {
      ctrlDown = on;
    },
    setKeyMods(m) {
      keyMods = { shift: m.shift, meta: m.meta };
      const st = c.state();
      if (st.modifiers.shift !== m.shift || st.modifiers.meta !== m.meta)
        c.setState({ modifiers: { ...st.modifiers, shift: m.shift, meta: m.meta } });
      // a seam drag re-applies with the new lock; idle, the select cursor follows
      if (g && !g.pending && g.mode === 'split' && lastMove) step(lastMove, g.last);
      else if (!g) scheduleHover();
    },
    blur() {
      space = false;
      ctrlDown = false;
      keyMods = { shift: false, meta: false }; // until the next pointer event reads the keys afresh
      root.removeAttribute('data-space-held');
      const st = c.state();
      if (st.modifiers.space || st.modifiers.shift || st.modifiers.meta)
        c.setState({ modifiers: { ...st.modifiers, space: false, shift: false, meta: false } });
      if (g && !g.pending && g.mode === 'split' && lastMove) step(lastMove, g.last);
      else if (!g) scheduleHover();
    },
    hovered: () => hovId,
    stopGlide,
    active: () => !!g && !g.pending,
  };
}

/** Sides a corner or side zone moves (for tests and the overlay). */
export const zoneSides = (zone: string): Side[] => zone.split('') as Side[];
