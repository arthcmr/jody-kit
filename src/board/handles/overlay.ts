// The handles overlay: one SVG layer (plus a few HTML pills and slots) above the board items, drawn imperatively from the
// board runtime in a requestAnimationFrame loop, with no React render per frame. A port of the drawing half of jody-app's
// cursors/engine.js (frame, drawStates, drawCmdSeams, drawLockSeam, the hold timeline) and of lab/LabLayers.jsx
// (JoinFigma, InsertSlot) and focus/DockedPanels.jsx (DockSlot). Input, hit testing and gestures belong to the board's
// pointer session: this module only reads `runtime.getState()` and never writes to the store.

import type { Box, Corner, Item, Side } from '../core/types';
import type { BoardRuntime, GuideLineView, Hit, SessionState } from '../react/runtime';
import { cursorSettings, kv as kvAt, type CursorSettings } from '../core/model/settings';
import { prefersReducedMotion } from '../../internal/motion';
import { board as palette } from '../../tokens/palette';
import {
  ARf,
  CORNERS,
  NO_ROOM,
  bezierAt,
  cornerArc,
  handleTarget,
  cornerOn,
  figCorner,
  figLook,
  figStroke,
  fitK,
  gapAt,
  geoOf,
  groupRing,
  linePath,
  num,
  numOr,
  numQ,
  offRect,
  parseBezier,
  roomOf,
  rr,
  selOffset,
  selWid,
  sqEase,
  strokeOf,
  unionGeo,
  type Geo,
  type HandleCtx,
  type LookBag,
  type Room,
} from './core/geometry';
import { createCursorCache } from './core/cursor';
import { pickCursor, type CursorInput } from './core/cursorPick';
import { htmlEl, reconcile, setAttr, setStyle, svgEl, type ElSpec } from './dom';
import { LINK_D, LINK_OFF_D, LOCK_OPEN_D } from './icons';
import { dockBelow, dockSideZone, zoomAtLeast, type DockHitWindow } from '../core/hit/hitTest';
import { CURSOR_KINDS, HANDLES_CSS, type CursorKind } from './css';
import type { GlyphSpec } from './core/cursor';

export interface OverlayOptions {
  /** 'native' (default) sets CSS cursors built from the glyphs on the board root; 'none' leaves cursors alone. */
  cursor?: 'native' | 'none';
  /** Take the hold progress from `state.held` instead of running the squeeze timeline (stories, screenshot tests). */
  holdFromState?: boolean;
  /** Force reduced motion on or off. Default: `prefers-reduced-motion` or `html[data-reduced-motion=true]`. */
  reducedMotion?: boolean;
  /** Force how a pressed card's corners appear: 'squeeze' (grey to blue onto the card) or 'draw' (drawn in on it).
   * Default: squeeze when the card showed grey corners just before, else draw (as jody-app). */
  holdMode?: 'squeeze' | 'draw';
}

export interface OverlayHandle {
  /** Removes every element, listener, cursor and class the overlay added. */
  dispose(): void;
  /** Draws one frame now (tests; the overlay redraws by itself on every state, camera or store change). */
  redraw(): void;
}

/** Literal colours the overlay's CSS variables resolve to (src/tokens/palette.ts; written inline, no literals in TS). */
const LOOK_VARS: Record<string, string> = {
  '--look-c-col-grey': palette.cornerGrey,
  '--look-c-col-grey-dark': palette.cornerGreyDark,
  '--look-c-col-held': palette.handleBlue,
  '--look-c-col-held-dark': palette.handleBlue,
  '--look-guide-col': palette.guideLine,
  '--look-guide-mark': palette.guideMark,
  '--look-hov-line-col': palette.handleBlue,
  '--look-hov-fill-col': palette.handleBlue,
  '--look-strip-col': palette.stripStroke,
  '--look-strip-fill': palette.stripFill,
  '--look-glow-col': palette.safeGlow,
  '--look-safe-col': palette.safeStroke,
  '--look-safe-fill': palette.safeStroke,
  '--look-arrow-col': palette.connector,
  '--look-arrow-hex': palette.zoneSides.w,
  '--look-text-hex': palette.zoneSides.w,
  '--look-base-hex': palette.zoneSides.w,
};

const isSide = (z: string | null | undefined): z is Side => !!z && z.length === 1 && 'nsew'.includes(z);
const isCorner = (z: string | null | undefined): z is Corner => z === 'nw' || z === 'ne' || z === 'sw' || z === 'se';
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const f2 = (v: number) => +v.toFixed(2);

/**
 * Whether `zone` is one the item's capabilities allow at camera scale `zoom`: its resize sides, not an edge listed in
 * `caps.resize.noEdges` (D-96; that edge's corners still resize, D-122), and not below `caps.handles.minZoom` (D-100).
 * A docked window offers only its side towards the board (D-97). The same rules as the hit test (core/hit).
 */
export function zoneAllowed(runtime: BoardRuntime, it: Item, zone: Side | Corner, zoom = 1): boolean {
  if (it.dock) return zone === dockSideZone(it.dock.side);
  const caps = runtime.capsOf(it);
  if (!caps.resize) return false;
  if (!zoomAtLeast(zoom, caps.handles?.minZoom)) return false;
  if (zone.length === 1 && caps.resize.noEdges?.includes(zone as Side)) return false;
  const sides = caps.resize.sides ?? 'all';
  if (sides === 'all') return true;
  return zone.split('').every((s) => (sides as string[]).includes(s));
}

/** The accent colour a board root resolves (`--acc`, set per theme and `data-accent`), or null without a DOM. */
export function accentOf(el: Element | null): string | null {
  const win = el?.ownerDocument?.defaultView;
  if (!el || !win?.getComputedStyle) return null;
  const v = win.getComputedStyle(el).getPropertyValue('--acc').trim();
  return v && !v.startsWith('var(') ? v : null;
}

/**
 * The handles layer's clip (D-103): the whole layer minus one rounded rectangle per docked window (radius
 * min(24, w / 2, h / 2)), for `clip-path: path(evenodd, ...)`. Empty when there is nothing to cut out.
 */
export function dockClipPath(
  rects: ReadonlyArray<{ l: number; t: number; r: number; b: number }>,
  w: number,
  h: number,
) {
  const holes = rects.filter((r) => r.r - r.l > 0 && r.b - r.t > 0);
  if (!holes.length) return '';
  let d = `M-20000 -20000H${Math.round(w) + 20000}V${Math.round(h) + 20000}H-20000Z`;
  for (const g of holes) {
    const x = Math.round(g.l);
    const y = Math.round(g.t);
    const W = Math.round(g.r - g.l);
    const H = Math.round(g.b - g.t);
    const k = Math.min(24, W / 2, H / 2);
    d += ` M${x + k} ${y}H${x + W - k}A${k} ${k} 0 0 1 ${x + W} ${y + k}V${y + H - k}A${k} ${k} 0 0 1 ${x + W - k} ${y + H}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + H - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z`;
  }
  return d;
}

/** The glyph behind each page cursor variable (engine BASE; text follows the look's text glyph). */
export function pageSpec(k: CursorKind, ctx: HandleCtx): GlyphSpec {
  const t = String(ctx.look.text ?? '');
  switch (k) {
    case 'arrow':
      return ['arrow', 0, 0];
    case 'point':
      return ['point', 0, 0];
    case 'text':
      return [t === '180:636' ? 'text2' : t === '180:641' ? 'text3' : 'text1', 0, 0];
    case 'open':
      return ['open', 0, 0];
    case 'grab':
      return ['grab', 0, 0];
    case 'copy':
      return ['copy', 0, 0];
    case 'ns':
      return ['resizeNs', 0, 0];
    case 'ew':
      return ['resizeEw', 0, 0];
    case 'nesw':
      return ['resizeNesw', 0, 0];
    case 'nwse':
      return ['resizeNesw', 0, 1];
  }
}

/**
 * Mounts the overlay inside `mountEl` (an absolutely positioned child of the board root) and keeps it in step with the
 * runtime. The join slot goes in a second layer placed first in the board root, so it sits under the cards.
 */
export function createOverlay(
  runtime: BoardRuntime,
  mountEl: HTMLElement,
  options: OverlayOptions = {},
): OverlayHandle {
  const store = runtime.store;
  const doc = mountEl.ownerDocument;
  const win = doc.defaultView;
  const cursorMode = options.cursor ?? 'native';

  // ---------------------------------------------------------------------------- DOM
  const layer = htmlEl('div', { 'data-jk': 'handles', 'aria-hidden': 'true', class: 'jk-handles' }, mountEl);
  setStyle(layer, LOOK_VARS);
  // the overlay brings its own rules (as jody-app's engine injects PAGE_CSS); the critical layout is also inline, so
  // the layers never collapse to a clipped 300 x 150 SVG when no stylesheet reached the page
  const sheet = htmlEl('style', { 'data-jk-part': 'css' }, layer);
  sheet.textContent = HANDLES_CSS;
  setStyle(layer, { position: 'absolute', inset: '0', 'pointer-events': 'none', overflow: 'visible' });
  const svg = svgEl('svg', { class: 'jk-handles-svg', 'data-jk-part': 'svg' }, layer);
  setStyle(svg, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: '100%',
    height: '100%',
    overflow: 'visible',
    'pointer-events': 'none',
  });
  const gPreviews = svgEl('g', { 'data-jk-part': 'previews' }, svg);
  const gGuides = svgEl('g', { 'data-jk-part': 'guides', class: 'jk-handles-guides' }, svg);
  const gSels = svgEl('g', { 'data-jk-part': 'rings', fill: 'none' }, svg);
  const gSeams = svgEl('g', { 'data-jk-part': 'seams' }, svg);
  const gHandles = svgEl('g', { 'data-jk-part': 'handles' }, svg);
  const pCorners = svgEl('path', { 'data-jk-part': 'corners', class: 'jk-handles-corners' }, gHandles);
  const pArc = svgEl('path', { 'data-jk-part': 'arc', class: 'jk-handles-hl' }, gHandles);
  const pLine = svgEl('path', { 'data-jk-part': 'line', class: 'jk-handles-hl' }, gHandles);
  const gTouch = svgEl('g', { 'data-jk-part': 'touch' }, svg);
  const htmlTop = htmlEl('div', { 'data-jk-part': 'html', class: 'jk-handles-html' }, layer);
  let under: HTMLElement | null = null;
  const ensureUnder = () => {
    const host = runtime.root ?? mountEl.parentElement;
    if (!host) return null;
    if (!under || under.parentElement !== host) {
      under?.remove();
      under = htmlEl('div', { 'data-jk': 'handles-under', 'aria-hidden': 'true', class: 'jk-handles-under' });
      setStyle(under, {
        ...LOOK_VARS,
        position: 'absolute',
        inset: '0',
        'pointer-events': 'none',
        overflow: 'visible',
      });
      host.insertBefore(under, host.firstChild);
    }
    return under;
  };

  // ---------------------------------------------------------------------------- per-instance state
  const cache = createCursorCache();
  let csFor: unknown = null;
  let cs: CursorSettings = cursorSettings();
  const HOLD = {
    t: 0,
    k: 0,
    c: 0,
    f: 1,
    mode: 'squeeze' as 'squeeze' | 'draw',
    g: null as Geo | null,
    id: null as string | null,
  };
  let lastGrey: { id: string; g: string | null } | null = null;
  const QUIET = { id: null as string | null, g: null as string | null, prev: null as string | null };
  let hlKey: string | null = null;
  /** Where the edge handle (or a dock seam's handle) sits along its line, eased toward the pointer (engine H.off). */
  let lineOff = 0;
  let clipSig = '';
  /** The accent the arrow cursor reads (C5), resolved from the board root; re-read on a theme or accent change. */
  let accent: string | null = null;
  let accentDirty = true;
  let raf = 0;
  let last = 0;
  let disposed = false;
  let cursorRoot: HTMLElement | null = null;
  let cursorVal = '';
  let pageFor: unknown = null;

  const reduced = () => options.reducedMotion ?? prefersReducedMotion();
  const isDark = () => {
    const r = runtime.root ?? mountEl;
    const t = r.closest('[data-theme]')?.getAttribute('data-theme') ?? doc.documentElement.dataset.theme;
    return t === 'dark';
  };

  // ---------------------------------------------------------------------------- frame
  function draw(now: number) {
    const dt = Math.min(50, now - (last || now)) / 1000;
    last = now;
    let again = false;
    const st: SessionState = runtime.getState();
    const cam = runtime.camera.get();
    const z = cam.z || 1;
    const look: LookBag = runtime.settings.look;
    if (csFor !== look) {
      csFor = look;
      cs = cursorSettings(look);
    }
    const ctx: HandleCtx = { look, zoom: z, kv: (k) => kvAt(k, z, cs) };
    const red = reduced();
    setAttr(layer, 'data-reduced', red ? '' : null);
    const dark = isDark();
    const GREY = String((dark ? look.cColGreyDark : look.cColGrey) ?? 'var(--jd-grey)');
    const BLUE = String((dark ? look.cColHeldDark : look.cColHeld) ?? 'var(--jd-blue)');
    const N = doc.documentElement.dataset.corners === 'round' ? 2 : 4;
    const LINE = Math.max(8, ctx.kv('llen'));
    const T = Math.max(1, ctx.kv('thick'));
    const gap = ctx.kv('gap');
    const handlesOn = z * 100 >= num(look, 'minz', 35) - 0.01;
    const far = z * 100 < num(look, 'minzc', 35) - 0.01;
    // docked windows are not zoomed: their handles show at any zoom (engine.js findDockHover has no handlesOn gate)
    const dockReady = !st.touch && st.tool === 'select' && st.phase !== 'pan' && !st.modifiers.space;
    const boardReady = handlesOn && dockReady;

    // groups (linked cards) and dock stacks
    const order = runtime.canvasOrder();
    const groups = new Map<string, string[]>();
    for (const id of order) {
      const gid = store.getItem(id)?.glue?.g;
      if (gid) (groups.get(gid) ?? groups.set(gid, []).get(gid)!).push(id);
    }
    const groupOf = (id: string | null | undefined) => (id ? (store.getItem(id)?.glue?.g ?? null) : null);

    const pressedId = st.pressed && (st.pressed.kind === 'item' || st.pressed.kind === 'dock') ? st.pressed.id : null;
    const pressedG = groupOf(pressedId);
    // a card is held only when pressed on its body (jody-app sets `pressed` on a body press, never for a handle): the
    // corners squeeze and the card lifts while pressing and carrying it, not while resizing or turning it
    const bodyPress =
      !!st.pressed && (st.pressed.kind === 'item' || st.pressed.kind === 'dock') && st.pressed.zone === 'body';
    const holdingPhase = bodyPress && (st.phase === 'press' || st.phase === 'drag');
    const liftIds = new Set<string>();
    if (pressedId && holdingPhase) {
      liftIds.add(pressedId);
      if (pressedG) for (const id of groups.get(pressedG) ?? []) liftIds.add(id);
    }
    // the held card's look over a slot (join, dock, step, section): the session's own numbers (SessionState.heldFx), the
    // ones the board puts on the card's body, so the handles sit on the card whatever the slot fits it to
    const held = st.heldFx ?? null;
    const heldIds = new Set<string>(held?.ids ?? []);

    // ---- geometry
    const geoCache = new Map<string, Geo | null>();
    // A docked window lives in screen space. Without its element, use the dock layout's rect; never the item's
    // canvas box (world units), which would draw the ring somewhere else on screen.
    const dockBox = (id: string): Box | null =>
      runtime.dockRects ? (runtime.dockRects()[id] ?? null) : (runtime.boxOf(id) ?? null); // no layout: a host's own boxes
    const dockGeo = (id: string, it: Item): Geo | null => {
      const el = runtime.elementFor(id);
      const root = runtime.root;
      let l: number, t: number, w: number, h: number;
      if (el && root) {
        const a = el.getBoundingClientRect();
        const b = root.getBoundingClientRect();
        if (a.width || a.height) {
          l = a.left - b.left;
          t = a.top - b.top;
          w = a.width;
          h = a.height;
        } else {
          const bx = dockBox(id);
          if (!bx) return null;
          ({ x: l, y: t, w, h } = bx);
        }
      } else {
        const bx = dockBox(id);
        if (!bx) return null;
        ({ x: l, y: t, w, h } = bx);
      }
      return geoOf(id, it.type, l, t, w, h, {
        R: runtime.radiusOf(id) || 24,
        N: 2,
        z: 1,
        collapsed: !!it.fold,
        dock: true,
      });
    };
    const geo = (id: string): Geo | null => {
      if (geoCache.has(id)) return geoCache.get(id)!;
      const it = store.getItem(id);
      let g: Geo | null = null;
      if (it?.dock) g = dockGeo(id, it);
      else if (it) {
        const b = runtime.boxOf(id);
        if (b) {
          let w = b.w * z;
          let h = b.h * z;
          let cx = cam.x + (b.x + b.w / 2) * z;
          let cy = cam.y + (b.y + b.h / 2) * z;
          let tilt = 0;
          let s = 1;
          // the board lifts a held card (its wrapper) and, over a slot, shrinks, leans and slides its body: the handles
          // follow (the body's slide is inside the lifted wrapper, so it is lifted too)
          if (!red && liftIds.has(id)) s *= 1 + (runtime.settings.liftScale - 1) * clamp01(st.held);
          if (held && heldIds.has(id)) {
            cx += held.dx * z * s;
            cy += held.dy * z * s;
            s *= held.s;
            tilt += held.tilt;
          }
          w *= s;
          h *= s;
          g = geoOf(id, it.type, cx - w / 2, cy - h / 2, w, h, {
            R: runtime.radiusOf(id) * z * s,
            N,
            tilt,
            z,
            collapsed: !!it.fold,
            set: runtime.capsOf(it).handles?.set,
          });
        }
      }
      geoCache.set(id, g);
      return g;
    };
    const membersGeo = (gid: string): Geo[] => (groups.get(gid) ?? []).map(geo).filter((g): g is Geo => !!g);
    /** Ordered linked members along the group axis (cross cards excluded). */
    const lineOf = (gid: string) => {
      const ids = (groups.get(gid) ?? []).filter((id) => !store.getItem(id)?.glue?.cross);
      const ax = store.getItem(ids[0] ?? '')?.glue?.ax ?? 'row';
      const key = (id: string) => {
        const b = runtime.boxOf(id);
        return b ? (ax === 'row' ? b.x : b.y) : 0;
      };
      return { ax, ids: ids.sort((a, b) => key(a) - key(b)) };
    };
    const neighbour = (id: string, side: Side): string | null => {
      const gid = groupOf(id);
      if (!gid || store.getItem(id)?.glue?.cross) return null;
      const { ax, ids } = lineOf(gid);
      const i = ids.indexOf(id);
      if (ax === 'row' && side === 'e') return ids[i + 1] ?? null;
      if (ax === 'row' && side === 'w') return i > 0 ? ids[i - 1]! : null;
      if (ax === 'col' && side === 's') return ids[i + 1] ?? null;
      if (ax === 'col' && side === 'n') return i > 0 ? ids[i - 1]! : null;
      return null;
    };
    const dockStack = (id: string): Geo | null => {
      const d = store.getItem(id)?.dock;
      if (!d) return null;
      const ids = runtime.dockedIds(d.side).filter((o) => (store.getItem(o)?.dock?.col ?? 0) === (d.col ?? 0));
      if (ids.length < 2) return null;
      const gs = ids.map(geo).filter((g): g is Geo => !!g);
      return gs.length ? unionGeo(gs[0]!, gs) : null;
    };
    let dockWinsMemo: DockHitWindow[] | null = null;
    /** The docked windows in screen px (for the seams between stacked windows and the clip round them). */
    const dockWins = (): DockHitWindow[] =>
      (dockWinsMemo ??= runtime.dockedIds().flatMap((id) => {
        const d = store.getItem(id)?.dock;
        const g = d ? geo(id) : null;
        return d && g
          ? [{ id, side: d.side, col: d.col, row: d.row, box: { x: g.l, y: g.t, w: g.r - g.l, h: g.b - g.t } }]
          : [];
      }));
    const roomFor = (g: Geo): Room => {
      if (!look.handleRoom || g.tilt || g.dock) return NO_ROOM;
      const gid = groupOf(g.id);
      const others: Array<{ l: number; t: number; r: number; b: number }> = [];
      for (const id of order) {
        if (id === g.id) continue;
        const it = store.getItem(id);
        if (!it || it.hidden || it.parent || (gid && it.glue?.g === gid) || runtime.capsOf(it).zone) continue;
        const b = runtime.boxOf(id);
        if (!b) continue;
        const l = cam.x + b.x * z;
        const t = cam.y + b.y * z;
        others.push({ l, t, r: l + b.w * z, b: t + b.h * z });
      }
      return roomOf(g, others, ctx);
    };

    // ---- what the pointer is on (from the session; the board did the hit test)
    const pressing = (st.phase === 'resize' || st.phase === 'split') && !!st.pressed;
    let hg: Geo | null = null;
    let zone: Side | Corner | null = null;
    let seam: Extract<Hit, { kind: 'seam' }> | null = null;
    /** The seam between two stacked docked windows (a dock hit on the upper window's 's'), D-92 / D-97. */
    let dockSeam: { a: Geo; b: Geo } | null = null;
    const hit = st.hover;
    const src = pressing ? st.pressed : st.phase === 'drag' || st.phase === 'band' || st.phase === 'pan' ? null : hit;
    if (src && ((src.kind === 'dock' ? dockReady : boardReady) || pressing)) {
      if ((src.kind === 'item' || src.kind === 'dock') && (isSide(src.zone) || isCorner(src.zone))) {
        const it = store.getItem(src.id);
        const w = it?.dock && src.zone === 's' ? dockWins().find((x) => x.id === src.id) : undefined;
        const below = w ? dockBelow(dockWins(), w) : null;
        const ga = below ? geo(src.id) : null;
        const gb = below ? geo(below.id) : null;
        if (ga && gb) dockSeam = { a: ga, b: gb };
        else if (it && zoneAllowed(runtime, it, src.zone, z)) {
          hg = geo(src.id);
          zone = hg ? src.zone : null;
        }
      } else if (src.kind === 'seam') seam = src;
    }
    const hovId = hit && (hit.kind === 'item' || hit.kind === 'dock') ? hit.id : null;
    const hovG = hg ?? (hovId && !st.touch && st.tool === 'select' ? geo(hovId) : null);
    const onHandle = !!(hg || seam || dockSeam);

    // ---- the layer's place (D-103, D-107): over the cards (--z-handles), clipped round every docked window; on a
    // docked window's own handles, or while sizing one, unclipped and just over the sidebars (--z-handles-dock)
    const raised = !!dockSeam || !!hg?.dock;
    setAttr(svg, 'data-raised', raised ? '' : null);
    const vp = runtime.camera.viewport();
    const clip = raised
      ? ''
      : dockClipPath(
          dockWins().map((w) => geo(w.id)!),
          vp.w,
          vp.h,
        );
    if (clip !== clipSig) {
      clipSig = clip;
      if (clip) svg.style.setProperty('clip-path', `path(evenodd, "${clip}")`);
      else svg.style.removeProperty('clip-path');
    }

    // ---- edge handle (a blue line) and hovered corner (a blue curve)
    const ptr = st.pointer;
    const mode = String(look.mode ?? 'static');
    const key =
      zone && hg
        ? hg.id + zone
        : seam
          ? `seam:${seam.a}:${seam.b}`
          : dockSeam
            ? `dseam:${dockSeam.a.id}:${dockSeam.b.id}`
            : null;
    if (key !== hlKey) {
      hlKey = key;
      lineOff = hg && isSide(zone) && mode !== 'magnet' ? handleTarget(hg, zone, LINE, ptr.x, ptr.y, ctx) : 0;
      replay(pLine, !!(key && (isSide(zone) || seam || dockSeam)));
      replay(pArc, !!(key && isCorner(zone)));
    }
    /** Eases lineOff toward `tg` (rate k: 1 - exp(-k dt)); reduced motion jumps. True while still moving. */
    const ease = (tg: number, k: number): boolean => {
      const prev = lineOff;
      lineOff = red ? tg : lineOff + (tg - lineOff) * (1 - Math.exp(-k * dt));
      const moving = Math.abs(lineOff - tg) > 0.3;
      if (!moving && Math.abs(prev - lineOff) < 0.01) lineOff = tg;
      return moving;
    };
    setAttr(gHandles, 'transform', hg && hg.tilt ? `rotate(${hg.tilt} ${hg.cx} ${hg.cy})` : null);
    let lineD = '';
    if (seam) {
      const r = seam.rect;
      const l = cam.x + r.x * z;
      const t = cam.y + r.y * z;
      const v = seam.axis === 'row';
      const a = v ? t : l;
      const b = v ? t + r.h * z : l + r.w * z;
      const at = v ? l + (r.w * z) / 2 : t + (r.h * z) / 2;
      const len = Math.min(LINE, Math.max(12, b - a - 8));
      lineD = v ? linePath(at, (a + b) / 2, len, T, true, look) : linePath((a + b) / 2, at, len, T, false, look);
      setAttr(gHandles, 'transform', null);
    } else if (dockSeam) {
      // D-97: one blue handle on the line between stacked docked windows, following the pointer along it
      const { a: A, b: B } = dockSeam;
      const at = (A.b + B.t) / 2;
      const a = Math.max(A.l, B.l);
      const b = Math.min(A.r, B.r);
      const len = Math.min(LINE, Math.max(12, b - a - 8));
      const lim = Math.max(0, (b - a) / 2 - len / 2 - 10);
      const mid0 = (a + b) / 2;
      if (ease(Math.max(-lim, Math.min(lim, ptr.x - mid0)), 30)) again = true;
      lineD = linePath(mid0 + lineOff, at, len, T, false, look);
      setAttr(gHandles, 'transform', null);
    } else if (hg && isSide(zone)) {
      // the handle slides along its side toward the pointer (look.mode: follow, magnet or static)
      if (mode === 'static') lineOff = 0;
      else if (ease(handleTarget(hg, zone, LINE, ptr.x, ptr.y, ctx), mode === 'follow' ? 30 : 12)) again = true;
      const v = zone === 'e' || zone === 'w';
      const ge = gapAt(hg, zone, gap, roomFor(hg), ctx);
      const Lf = Math.min(LINE * fitK(hg, ctx), Math.max(10, (v ? hg.b - hg.t : hg.r - hg.l) - 2 * ARf(hg, ctx)));
      lineD = v
        ? linePath(zone === 'w' ? hg.l - ge : hg.r + ge, (hg.t + hg.b) / 2 + lineOff, Lf, T, true, look)
        : linePath((hg.l + hg.r) / 2 + lineOff, zone === 'n' ? hg.t - ge : hg.b + ge, Lf, T, false, look);
    }
    setAttr(pLine, 'd', lineD);
    pLine.style.fill = BLUE;
    let arcD = '';
    if (hg && isCorner(zone)) {
      if (figLook(ctx)) {
        arcD = figCorner(hg, zone, ctx);
        setStyle(pArc, {
          fill: 'none',
          stroke: BLUE,
          'stroke-width': String(figStroke(hg, 0, ctx)),
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        });
      } else {
        arcD = cornerArc(hg, zone, gap * fitK(hg, ctx), strokeOf('b', 0, ctx, hg), ctx);
        setStyle(pArc, { fill: BLUE, stroke: 'none', 'stroke-width': '0' });
      }
    }
    setAttr(pArc, 'd', arcD);

    // ---- hold: the corners squeeze onto a pressed card and turn blue (or draw in when no grey corners showed)
    const prId = look.pressArcs !== false && pressedId && holdingPhase && !st.touch ? pressedId : null;
    const prG = prId ? geo(prId) : null;
    if (prG) HOLD.g = prG;
    if (prG && options.holdMode) HOLD.mode = options.holdMode;
    else if (prG && HOLD.t === 0)
      HOLD.mode =
        lastGrey && (lastGrey.id === prG.id || (lastGrey.g && lastGrey.g === groupOf(prG.id))) ? 'squeeze' : 'draw';
    const holdTo = prG ? 1 : 0;
    {
      const drawE = parseBezier(look.drawEase);
      const sqS = num(look, 'sqEaseS', 0) || numQ(look, 'sqMs', 320) / 1000;
      const dur = Math.max(
        1,
        holdTo
          ? HOLD.mode === 'draw'
            ? numOr(look, 'drawEaseS', 0.34) * 1000
            : sqS * 1000
          : numQ(look, 'sqBackMs', 200),
      );
      if (options.holdFromState) HOLD.t = holdTo ? clamp01(st.held) : 0;
      else if (red) HOLD.t = holdTo;
      else
        HOLD.t =
          !holdTo && !(num(look, 'sqBackMs', 0) > 0) ? 0 : clamp01(HOLD.t + ((holdTo ? 1 : -1) * dt * 1000) / dur);
      if (HOLD.t !== holdTo && !options.holdFromState) again = true;
      HOLD.k = HOLD.t <= 0 ? 0 : HOLD.t >= 1 ? 1 : sqEase(HOLD.t, look);
      const c0 = clamp01(num(look, 'sqColFrom', 0) / 100);
      const c1 = Math.max(c0 + 0.01, Math.min(1, (numQ(look, 'sqColTo', 100) || 100) / 100));
      HOLD.c = clamp01((HOLD.t - c0) / (c1 - c0));
      HOLD.f = 1;
      if (HOLD.mode === 'draw') {
        HOLD.k = HOLD.t > 0 ? 1 : 0;
        HOLD.c = HOLD.t > 0 ? 1 : 0;
        HOLD.f = HOLD.t >= 1 ? 1 : clamp01(drawE ? bezierAt(drawE, HOLD.t) : HOLD.t);
      }
    }
    if (!HOLD.t) HOLD.g = null;

    // ---- quiet: a card just let go of shows no grey corners until the pointer leaves it
    const prNow = pressedId && holdingPhase ? pressedId : null;
    if (QUIET.prev && !prNow) QUIET.id = QUIET.prev;
    QUIET.prev = prNow;
    if (prNow) QUIET.id = null;
    if (QUIET.id && !prNow) QUIET.g = groupOf(QUIET.id) || QUIET.g;
    const hovGroup = groupOf(hovG?.id);
    if (QUIET.id && !prNow && QUIET.g && hovG && hovG.id !== QUIET.id && hovGroup === QUIET.g) {
      /* still quiet on a card of the same group */
    } else if (QUIET.id && hovG?.id !== QUIET.id && !(hovGroup && QUIET.g && hovGroup === QUIET.g)) QUIET.id = null;
    if (prNow) QUIET.g = groupOf(prNow);
    const quiet = (gg: Geo) => !!(QUIET.id && (gg.id === QUIET.id || (QUIET.g && groupOf(gg.id) === QUIET.g)));

    // ---- grey corners: the board lab's rules only (D-91, D-94): zoomed out to greyBelow (60%), on linked groups, or
    // with greyHover on; and the held card's blue ones. No hover tilt (D-94), no `hovArcs` switch (A6).
    const greyLow = runtime.camera.label() <= numQ(look, 'greyBelow', 68);
    const hovIsGroup = !!(hovG && groupOf(hovG.id));
    const greyGrp = look.greyGroup !== false && hovIsGroup && !pressing;
    let arcsG: Geo | null =
      (handlesOn || greyLow || greyGrp) && !st.touch
        ? pressing
          ? hg
          : hovG && !onHandle && (look.greyHover === true || greyLow || greyGrp) && !hovG.dock
            ? hovG
            : null
        : null;
    if (seam) arcsG = null;
    if (arcsG && !pressing && quiet(arcsG)) arcsG = null;
    if (HOLD.g && HOLD.t > 0 && !pressing && !quiet(HOLD.g)) arcsG = HOLD.g;
    if (arcsG?.dock) arcsG = null; // D-97, D-99: no corner arcs on docked windows, grey or blue, at any zoom
    let cornersD = '';
    if (arcsG) {
      const held = arcsG === HOLD.g ? HOLD.k : 0;
      if (!hg || held)
        setAttr(gHandles, 'transform', arcsG.tilt ? `rotate(${arcsG.tilt} ${arcsG.cx} ${arcsG.cy})` : null);
      let ring: Geo = arcsG;
      let corners: Corner[] = [...CORNERS];
      const grpJoin = !pressing && arcsG === HOLD.g && st.intent?.kind === 'join';
      const gid = groupOf(arcsG.id);
      if (gid && look.seam !== false && (!arcsG.tilt || arcsG === HOLD.g)) {
        if (st.modifiers.meta && !grpJoin && !arcsG.tilt) {
          if (!held) corners = corners.filter((k) => !(k.split('') as Side[]).some((sd) => neighbour(arcsG!.id, sd)));
        } else ring = groupRing(arcsG, membersGeo(gid)) || arcsG;
      }
      if (ring !== arcsG)
        setAttr(gHandles, 'transform', ring.turn ? `rotate(${ring.turn} ${ring.px} ${ring.py})` : null);
      const trim = arcsG === HOLD.g && HOLD.mode === 'draw' ? HOLD.f : 1;
      const fl = figLook(ctx);
      cornersD = corners
        .filter((k) => held || (ring === arcsG ? k !== zone : !(hg && zone && cornerOn(ring, hg, k, zone))))
        .map((k) => {
          const own = ring.cg?.[k] || ring;
          return fl
            ? figCorner(own, k, ctx, held, trim)
            : cornerArc(own, k, gap * fitK(own, ctx), strokeOf('b', held, ctx, arcsG), ctx, held);
        })
        .join('');
      const hc = arcsG === HOLD.g ? HOLD.c : 0;
      const col = hc >= 1 ? BLUE : hc > 0 ? `color-mix(in srgb, ${GREY} ${f2((1 - hc) * 100)}%, ${BLUE})` : GREY;
      const owner = ring.cg?.[corners.find((k) => ring.cg?.[k]) || 'nw'] || arcsG;
      if (fl)
        setStyle(pCorners, {
          fill: 'none',
          stroke: col,
          'stroke-width': String(figStroke(owner, held, ctx)),
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        });
      else setStyle(pCorners, { fill: col, stroke: 'none', 'stroke-width': '0' });
      setAttr(pCorners, 'data-held', held > 0 ? '' : null);
    }
    setAttr(pCorners, 'd', cornersD);
    setAttr(pCorners, 'data-on', arcsG ? '' : null);
    lastGrey = arcsG && !(arcsG === HOLD.g && HOLD.t > 0) ? { id: arcsG.id, g: groupOf(arcsG.id) } : null;

    // ---- Cmd over linked cards: the seams show as a blue line with a broken-link pill. On a seam the second card keeps
    // its size by default and nothing extra shows (D-123); with Cmd it gives way: the line along it with an OPEN lock
    const seamSpecs: ElSpec[] = [];
    const pill = (key: string, x: number, y: number, v: boolean, d: string): ElSpec[] => {
      const pw = v ? 30 : 22;
      const ph = v ? 22 : 30;
      return [
        {
          key: key + 'p',
          tag: 'rect',
          ns: 'svg',
          attrs: { x: x - pw / 2, y: y - ph / 2, width: pw, height: ph, rx: 10, 'data-jk-part': 'pill' },
          style: { fill: BLUE },
        },
        {
          key: key + 'i',
          tag: 'path',
          ns: 'svg',
          attrs: {
            d,
            transform: `translate(${x - 7} ${y - 7}) scale(${14 / 24})`,
            class: 'jk-handles-icon',
            'data-jk-part': 'pill-icon',
          },
        },
      ];
    };
    const lockSeam =
      st.modifiers.meta && handlesOn && seam && (st.phase === 'hover' || st.phase === 'idle' || st.phase === 'split')
        ? seam
        : null;
    if (lockSeam) {
      const gid = groupOf(lockSeam.b);
      let ids = [lockSeam.b];
      if (gid && !store.getItem(lockSeam.b)?.glue?.cross) {
        const line = lineOf(gid).ids;
        const i = line.indexOf(lockSeam.b);
        if (i >= 0) ids = line.slice(i);
      }
      const gs = ids.map(geo).filter((g): g is Geo => !!g);
      if (gs.length) {
        const b = unionGeo(gs[0]!, gs);
        const R = Math.min(gs[0]!.R || 0, (b.r - b.l) / 3, (b.b - b.t) / 3);
        const row = lockSeam.axis === 'row';
        const off = 9;
        const [x, y] = row ? [(b.l + b.r) / 2, b.t - off] : [b.l - off, (b.t + b.b) / 2];
        seamSpecs.push({
          key: 'lock-line',
          tag: 'rect',
          ns: 'svg',
          attrs: row
            ? { x: b.l + R, y: y - 2, width: Math.max(0, b.r - b.l - 2 * R), height: 4, rx: 2, 'data-jk-part': 'seam' }
            : { x: x - 2, y: b.t + R, width: 4, height: Math.max(0, b.b - b.t - 2 * R), rx: 2, 'data-jk-part': 'seam' },
          style: { fill: BLUE },
        });
        seamSpecs.push(...pill('lock', x, y, row, LOCK_OPEN_D));
      }
    } else if (
      st.modifiers.meta &&
      handlesOn &&
      st.phase !== 'drag' &&
      hovG &&
      !hovG.dock &&
      !(pressedG && st.intent?.kind === 'join')
    ) {
      const it = store.getItem(hovG.id);
      if (it?.glue && look.seam !== false) {
        const ax = it.glue.ax;
        for (const sd of (ax === 'row' ? ['w', 'e'] : ['n', 's']) as Side[]) {
          const n = neighbour(hovG.id, sd);
          const A = n && geo(sd === 'e' || sd === 's' ? hovG.id : n);
          const B = n && geo(sd === 'e' || sd === 's' ? n : hovG.id);
          if (!A || !B) continue;
          const v = ax === 'row';
          const at = v ? (A.r + B.l) / 2 : (A.b + B.t) / 2;
          const a = v ? Math.max(A.t, B.t) : Math.max(A.l, B.l);
          const b = v ? Math.min(A.b, B.b) : Math.min(A.r, B.r);
          const mid = (a + b) / 2;
          const [x, y] = v ? [at, mid] : [mid, at];
          seamSpecs.push({
            key: 'seam' + sd,
            tag: 'rect',
            ns: 'svg',
            attrs: v
              ? { x: at - 2, y: a, width: 4, height: Math.max(0, b - a), rx: 2, 'data-jk-part': 'seam' }
              : { x: a, y: at - 2, width: Math.max(0, b - a), height: 4, rx: 2, 'data-jk-part': 'seam' },
            style: { fill: BLUE },
          });
          seamSpecs.push(...pill('seam' + sd, x, y, v, LINK_OFF_D));
        }
      }
    }
    reconcile(gSeams, seamSpecs);

    // ---- selected rings: one per card, one round a fully selected linked group, plain rounded rects on docked windows
    const ringSpecs: ElSpec[] = [];
    if (!st.editing) {
      const sel = st.selection;
      const selSet = new Set(sel);
      const sw = selWid(ctx);
      const o = selOffset(ctx);
      const doneG = new Set<string>();
      const doneDock = new Set<string>();
      for (const id of sel) {
        const it = store.getItem(id);
        if (!it) continue;
        if (it.dock) {
          const d = it.dock;
          const sk = `${d.side}:${d.col}`;
          if (doneDock.has(sk)) continue;
          let g = geo(id);
          const stack = runtime.dockedIds(d.side).filter((x) => (store.getItem(x)?.dock?.col ?? 0) === (d.col ?? 0));
          if (stack.length > 1 && stack.every((x) => selSet.has(x))) {
            doneDock.add(sk);
            g = dockStack(id) ?? g;
          }
          if (g)
            ringSpecs.push({
              key: 'dock:' + id,
              tag: 'path',
              ns: 'svg',
              attrs: { d: rr(g.l - o, g.t - o, g.r + o, g.b + o, g.R + o), 'stroke-width': sw, 'data-jk-part': 'ring' },
              style: { stroke: BLUE },
            });
          continue;
        }
        if (
          (holdingPhase && pressedId === id) ||
          (st.phase === 'drag' && (st.active ? st.active.includes(id) : id in st.boxes))
        )
          continue;
        if (it.glue && pressedG && it.glue.g === pressedG && holdingPhase) continue;
        let g = geo(id);
        if (!g) continue;
        let rkey = id;
        if (it.glue && look.seam !== false && !g.tilt) {
          const gid = it.glue.g;
          if (doneG.has(gid)) continue;
          const all = groups.get(gid) ?? [];
          if (all.length > 1 && all.every((x) => selSet.has(x))) {
            doneG.add(gid);
            const ring = groupRing(g, membersGeo(gid));
            if (ring) g = { ...ring, tilt: 0 };
            rkey = 'g:' + gid;
          }
        }
        const tr = g.tilt ? `rotate(${g.tilt} ${g.cx} ${g.cy})` : null;
        ringSpecs.push({
          key: rkey,
          tag: 'path',
          ns: 'svg',
          attrs: {
            d: offRect(g, o),
            transform: tr,
            'stroke-width': sw,
            'stroke-linejoin': 'round',
            'data-jk-part': 'ring',
          },
          style: { stroke: BLUE },
        });
        if (it.type === 'media' && !g.cg) {
          const px = g.r;
          const py = g.t + Math.max(20 * g.z, 0.2 * (g.b - g.t));
          ringSpecs.push({
            key: rkey + ':dot',
            tag: 'circle',
            ns: 'svg',
            attrs: { cx: px, cy: py, r: 8 * g.z, transform: tr, 'stroke-width': 2 * g.z },
            style: { fill: 'var(--panel)', stroke: BLUE },
          });
          ringSpecs.push({
            key: rkey + ':dot2',
            tag: 'circle',
            ns: 'svg',
            attrs: { cx: px, cy: py, r: 3 * g.z, transform: tr },
            style: { fill: BLUE, stroke: 'none' },
          });
        }
      }
    }
    // ---- keyboard focus (Tab navigation): a thinner ring outside the selected one, on the focused item only
    const f = st.focused && !st.editing && !st.touch ? st.focused : null;
    const fit = f ? store.getItem(f) : undefined;
    const fg = f && fit ? geo(f) : null;
    if (fg) {
      const fo = selOffset(ctx) + selWid(ctx) / 2 + 3;
      const tr = fg.tilt ? `rotate(${fg.tilt} ${fg.cx} ${fg.cy})` : null;
      ringSpecs.push({
        key: 'focus:' + f,
        tag: 'path',
        ns: 'svg',
        attrs: {
          d: fg.dock ? rr(fg.l - fo, fg.t - fo, fg.r + fo, fg.b + fo, fg.R + fo) : offRect(fg, fo),
          transform: tr,
          'stroke-width': 2,
          'stroke-dasharray': '6 4',
          'data-jk-part': 'focus-ring',
        },
        style: { stroke: BLUE },
      });
    }
    reconcile(gSels, ringSpecs);

    // ---- touch: large handles on the selection only (44 px targets), no hover arcs
    const touchSpecs: ElSpec[] = [];
    if (st.touch && st.tool === 'select' && !st.editing && st.phase !== 'drag') {
      for (const id of st.selection) {
        const it = store.getItem(id);
        const g = it && !it.dock ? geo(id) : null;
        if (!g || !it) continue;
        const caps = runtime.capsOf(it);
        if (!caps.resize) continue;
        const children: ElSpec[] = [];
        const tw = Math.max(5, figStroke(g, 1, ctx) * 1.2);
        for (const k of CORNERS) {
          if (!zoneAllowed(runtime, it, k, z)) continue;
          children.push({
            key: k,
            tag: 'path',
            ns: 'svg',
            attrs: { d: figCorner(g, k, ctx, 0.5), 'data-jk-part': 'touch-corner' },
            style: { fill: 'none', stroke: BLUE, 'stroke-width': String(tw), 'stroke-linecap': 'round' },
          });
          const x = k.includes('e') ? g.r : g.l;
          const y = k.includes('s') ? g.b : g.t;
          children.push({
            key: k + 't',
            tag: 'circle',
            ns: 'svg',
            attrs: { cx: x, cy: y, r: 22, 'data-jk-part': 'touch-target', class: 'jk-handles-target' },
          });
        }
        for (const s of ['n', 'e', 's', 'w'] as Side[]) {
          if (!zoneAllowed(runtime, it, s, z)) continue;
          const v = s === 'e' || s === 'w';
          const len = Math.min(LINE, Math.max(10, (v ? g.b - g.t : g.r - g.l) - 2 * ARf(g, ctx) - 24));
          const ge = gap * 0.6;
          const x = s === 'w' ? g.l - ge : s === 'e' ? g.r + ge : (g.l + g.r) / 2;
          const y = s === 'n' ? g.t - ge : s === 's' ? g.b + ge : (g.t + g.b) / 2;
          children.push({
            key: s,
            tag: 'path',
            ns: 'svg',
            attrs: { d: linePath(x, y, len, tw + 1, v, look), 'data-jk-part': 'touch-edge' },
            style: { fill: BLUE },
          });
          children.push({
            key: s + 't',
            tag: 'circle',
            ns: 'svg',
            attrs: { cx: x, cy: y, r: 22, 'data-jk-part': 'touch-target', class: 'jk-handles-target' },
          });
        }
        touchSpecs.push({
          key: id,
          tag: 'g',
          ns: 'svg',
          attrs: { transform: g.tilt ? `rotate(${g.tilt} ${g.cx} ${g.cy})` : null },
          children,
        });
      }
    }
    reconcile(gTouch, touchSpecs);

    // ---- intent previews, alignment guides, marquee
    const prevSvg: ElSpec[] = [];
    const prevTop: ElSpec[] = [];
    const prevUnder: ElSpec[] = [];
    const sb = (b: Box) => ({ x: cam.x + b.x * z, y: cam.y + b.y * z, w: b.w * z, h: b.h * z });
    const iconSvg = (key: string, d: string, size: number, deg = 0): ElSpec => ({
      key,
      tag: 'svg',
      ns: 'svg',
      attrs: { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true' },
      style: deg ? { transform: `rotate(${deg}deg)` } : {},
      children: [{ key: 'p', tag: 'path', ns: 'svg', attrs: { d } }],
    });
    const px = (v: number) => `${f2(v)}px`;
    const boxStyle = (b: { x: number; y: number; w: number; h: number }) => ({
      left: px(b.x),
      top: px(b.y),
      width: px(b.w),
      height: px(b.h),
    });
    const near = numOr(look, 'joinNear', 12);
    const farR = numOr(look, 'joinFar', 28);
    const it = st.intent;
    if (it?.kind === 'join') {
      const tb = runtime.boxOf(it.targetId);
      if (tb) {
        const slot = sb(it.slot);
        const t = sb(tb);
        const side = it.side;
        const vert = side === 'e' || side === 'w';
        const radW = (
          {
            e: [near, farR, farR, near],
            w: [farR, near, near, farR],
            s: [near, near, farR, farR],
            n: [farR, farR, near, near],
          } as const
        )[side];
        const dir = { e: 'to right', w: 'to left', s: 'to bottom', n: 'to top' }[side];
        prevUnder.push({
          key: `join:${it.targetId}:${side}`,
          tag: 'div',
          attrs: { class: 'jk-join-slot', 'data-jk-part': 'join-slot' },
          style: { ...boxStyle(slot), 'border-radius': radW.map((r) => px(r * z)).join(' '), '--jk-join-dir': dir },
        });
        if (look.joinGlow !== false) {
          const gw = 66 * z;
          const gin = 13 * z;
          const gs = {
            e: { left: t.w - gin, top: 0, width: gw, height: t.h },
            w: { left: gin - gw, top: 0, width: gw, height: t.h },
            s: { top: t.h - gin, left: 0, height: gw, width: t.w },
            n: { top: gin - gw, left: 0, height: gw, width: t.w },
          }[side];
          prevTop.push({
            key: `glow:${it.targetId}:${side}`,
            tag: 'div',
            attrs: { class: 'jk-join-glow', 'data-jk-part': 'join-glow' },
            style: { ...boxStyle(t), 'border-radius': px(24 * z) },
            children: [
              {
                key: 'i',
                tag: 'i',
                style: {
                  left: px(gs.left),
                  top: px(gs.top),
                  width: px(gs.width),
                  height: px(gs.height),
                  'border-radius': px(60 * z),
                  filter: `blur(${f2(37 * z)}px)`,
                },
              },
            ],
          });
        }
        let s: { x: number; y: number; len: number };
        if (vert) {
          const x = side === 'e' ? (t.x + t.w + slot.x) / 2 : (slot.x + slot.w + t.x) / 2;
          const a = Math.max(t.y, slot.y);
          const b = Math.min(t.y + t.h, slot.y + slot.h);
          s = { x, y: (a + b) / 2, len: Math.max(20 * z, b - a) };
        } else {
          const y = side === 's' ? (t.y + t.h + slot.y) / 2 : (slot.y + slot.h + t.y) / 2;
          const a = Math.max(t.x, slot.x);
          const b = Math.min(t.x + t.w, slot.x + slot.w);
          s = { x: (a + b) / 2, y, len: Math.max(20 * z, b - a) };
        }
        const top = look.joinOnTop === 'link';
        prevTop.push({
          key: `seam:${it.targetId}:${side}`,
          tag: 'div',
          attrs: { class: 'jk-join-seam', 'data-jk-part': 'join-seam' },
          style: vert
            ? boxStyle({ x: s.x - 2, y: s.y - s.len / 2, w: 4, h: s.len })
            : boxStyle({ x: s.x - s.len / 2, y: s.y - 2, w: s.len, h: 4 }),
        });
        const pw = vert ? 30 : 22;
        const ph = vert ? 22 : 30;
        prevTop.push({
          key: `pill:${it.targetId}:${side}`,
          tag: 'div',
          attrs: { class: 'jk-join-pill', 'data-top': top ? '' : null, 'data-jk-part': 'join-pill' },
          style: boxStyle({ x: s.x - pw / 2, y: s.y - ph / 2, w: pw, h: ph }),
          children: [iconSvg('icon', LINK_D, 14, vert ? 0 : 90)],
        });
      }
    } else if (it?.kind === 'dock') {
      const r = it.rect;
      const side = it.side === 'right' ? 'e' : 'w';
      const radW = side === 'e' ? [farR, near, near, farR] : [near, farR, farR, near];
      const dockGap = 8;
      const sx = side === 'e' ? r.x + r.w + dockGap / 2 : r.x - dockGap / 2;
      prevTop.push({
        key: `dock:${it.side}:${it.col}:${it.row}`,
        tag: 'div',
        attrs: { class: 'jk-dock-slot jk-handles-abs', 'data-jk-part': 'dock-slot' },
        style: {
          ...boxStyle(r),
          'border-radius': radW.map(px).join(' '),
          '--jk-join-dir': side === 'e' ? 'to left' : 'to right',
        },
      });
      prevTop.push({
        key: `dseam:${it.side}`,
        tag: 'div',
        attrs: { class: 'jk-dock-slot-seam jk-handles-abs', 'data-jk-part': 'join-seam' },
        style: boxStyle({ x: sx - 2, y: r.y, w: 4, h: r.h }),
      });
      prevTop.push({
        key: `dpill:${it.side}`,
        tag: 'div',
        attrs: { class: 'jk-dock-slot-pill jk-handles-abs', 'data-jk-part': 'join-pill' },
        style: boxStyle({ x: sx - 15, y: r.y + r.h / 2 - 11, w: 30, h: 22 }),
        children: [iconSvg('icon', LINK_D, 14)],
      });
    } else if (it?.kind === 'drop') {
      const tg = geo(it.targetId);
      const tb = runtime.boxOf(it.targetId);
      const pv = it.preview;
      if (tg && tb) {
        const area = sb(pv.rect ?? tb);
        const tint = pv.tone === 'done' ? 'var(--jk-tint-done, var(--ok))' : 'var(--jk-tint, var(--acc))';
        const rad = pv.rect ? 16 * z : tg.R;
        const tr = !pv.rect && tg.tilt ? `rotate(${tg.tilt} ${tg.cx} ${tg.cy})` : null;
        prevSvg.push({
          key: 'drop-ring',
          tag: 'path',
          ns: 'svg',
          attrs: {
            d: rr(area.x - 2, area.y - 2, area.x + area.w + 2, area.y + area.h + 2, rad + 2),
            transform: tr,
            'stroke-width': 4,
            fill: 'none',
            'data-jk-part': 'drop-ring',
          },
          style: { stroke: `color-mix(in srgb, ${tint} 18%, transparent)` },
        });
        prevSvg.push({
          key: 'drop-tint',
          tag: 'path',
          ns: 'svg',
          attrs: {
            d: rr(area.x, area.y, area.x + area.w, area.y + area.h, rad),
            transform: tr,
            'stroke-width': 1,
            'data-jk-part': 'drop-tint',
          },
          style: { fill: `color-mix(in srgb, ${tint} 16%, transparent)`, stroke: tint },
        });
        if (pv.line) {
          const a = { x: cam.x + pv.line.x1 * z, y: cam.y + pv.line.y1 * z };
          const b = { x: cam.x + pv.line.x2 * z, y: cam.y + pv.line.y2 * z };
          prevSvg.push({
            key: 'drop-line',
            tag: 'line',
            ns: 'svg',
            attrs: {
              x1: a.x,
              y1: a.y,
              x2: b.x,
              y2: b.y,
              'stroke-width': 3,
              'stroke-linecap': 'round',
              'data-jk-part': 'drop-line',
            },
            style: { stroke: tint },
          });
        }
        if (pv.label) {
          prevTop.push({
            key: 'drop-pill-box',
            tag: 'div',
            attrs: { class: 'jk-handles-abs jk-handles-pillbox' },
            style: { ...boxStyle(area), '--jk-tint': pv.tone === 'done' ? 'var(--ok)' : 'var(--acc)' },
            children: [
              {
                key: 'pill:' + pv.label,
                tag: 'div',
                attrs: { class: 'jk-drop-pill', 'data-jk-part': 'drop-pill' },
                children: [{ key: 't', tag: 'span', attrs: { 'data-label': pv.label } }],
              },
            ],
          });
        }
      }
    } else if (it?.kind === 'nest') {
      // a stack parent (a task's steps): the board draws the step slot itself (D-95), and a step moved inside its own
      // thread shows only the held card's corners (D-97): no ring, no slot here in either case
      const parent = store.getItem(it.parentId);
      const stack = !!parent && runtime.capsOf(parent).nest?.layout === 'stack';
      const pg = stack ? null : geo(it.parentId);
      if (pg) {
        const tr = pg.tilt ? `rotate(${pg.tilt} ${pg.cx} ${pg.cy})` : null;
        prevSvg.push({
          key: 'nest-ring',
          tag: 'path',
          ns: 'svg',
          attrs: {
            d: offRect(pg, 1.25),
            transform: tr,
            fill: 'none',
            'stroke-width': 2.5,
            'data-jk-part': 'nest-ring',
          },
          style: { stroke: 'var(--acc)' },
        });
        const s = sb(it.slot);
        const r = Math.min(numOr(look, 'slotRad', 28) * z, s.w / 2, s.h / 2);
        prevTop.push({
          key: `nest:${it.parentId}:${it.index}`,
          tag: 'div',
          attrs: {
            class: 'jk-join-slot jk-handles-abs jk-handles-nest',
            'data-insert': '',
            'data-jk-part': 'nest-slot',
          },
          style: { ...boxStyle(s), 'border-radius': px(r) },
        });
      }
    } else if (it?.kind === 'tab') {
      const hgT = geo(it.hostId);
      if (hgT) {
        const tr = hgT.tilt ? `rotate(${hgT.tilt} ${hgT.cx} ${hgT.cy})` : null;
        prevSvg.push({
          key: 'tab-ring',
          tag: 'path',
          ns: 'svg',
          attrs: {
            d: offRect(hgT, 1.25),
            transform: tr,
            fill: 'none',
            'stroke-width': 2.5,
            'data-jk-part': 'tab-ring',
          },
          style: { stroke: BLUE },
        });
        const th = Math.min(36 * z, (hgT.b - hgT.t) / 3);
        prevSvg.push({
          key: 'tab-row',
          tag: 'path',
          ns: 'svg',
          attrs: {
            d: rr(hgT.l + 8 * z, hgT.t + 8 * z, hgT.r - 8 * z, hgT.t + 8 * z + th, Math.min(10 * z, th / 2)),
            transform: tr,
            'stroke-width': 1.5,
            'stroke-dasharray': '4 4',
            'data-jk-part': 'tab-row',
          },
          style: { fill: `color-mix(in srgb, ${BLUE} 12%, transparent)`, stroke: BLUE },
        });
      }
    } else if (it?.kind === 'unlink') {
      const gs = it.ids.map(geo).filter((g): g is Geo => !!g);
      if (gs.length) {
        const u = unionGeo(gs[0]!, gs);
        prevTop.push({
          key: 'unlink',
          tag: 'div',
          attrs: { class: 'jk-join-pill jk-handles-unlink', 'data-top': '', 'data-jk-part': 'unlink-pill' },
          style: boxStyle({ x: (u.l + u.r) / 2 - 15, y: u.t - 9 - 11, w: 30, h: 22 }),
          children: [iconSvg('icon', LINK_OFF_D, 14)],
        });
      }
    }
    reconcile(gPreviews, prevSvg);

    // guides (world units -> screen), Figma look: hairlines with crosses at the ends, ticks on gap guides
    const guideSpecs: ElSpec[] = [];
    const classic = look.guideLook === 'classic';
    st.guides.forEach((gl: GuideLineView, i) => {
      const a = { x: cam.x + gl.x1 * z, y: cam.y + gl.y1 * z };
      const b = { x: cam.x + gl.x2 * z, y: cam.y + gl.y2 * z };
      const kind = gl.kind === 'center' ? 'mid' : gl.kind === 'gap' ? 'gap' : 'edge';
      guideSpecs.push({
        key: 'l' + i,
        tag: 'line',
        ns: 'svg',
        attrs: {
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          class: 'jk-guide',
          'data-look': classic ? 'classic' : 'figma',
          'data-kind': kind,
          'data-jk-part': 'guide',
        },
      });
      if (classic) return;
      if (kind === 'gap') {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const hor = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
        guideSpecs.push({
          key: 't' + i,
          tag: 'line',
          ns: 'svg',
          attrs: hor
            ? { x1: mx, y1: my - 4, x2: mx, y2: my + 4, class: 'jk-guide-tick' }
            : { x1: mx - 4, y1: my, x2: mx + 4, y2: my, class: 'jk-guide-tick' },
        });
      } else {
        const c = 3;
        const cross = (p: { x: number; y: number }) =>
          `M${p.x - c} ${p.y - c}L${p.x + c} ${p.y + c}M${p.x + c} ${p.y - c}L${p.x - c} ${p.y + c}`;
        guideSpecs.push({
          key: 'm' + i,
          tag: 'path',
          ns: 'svg',
          attrs: { d: cross(a) + cross(b), class: 'jk-guide-mark' },
        });
      }
    });
    reconcile(gGuides, guideSpecs);

    if (st.band && st.band.w > 0 && st.band.h > 0) {
      prevTop.push({
        key: 'band',
        tag: 'div',
        attrs: { class: 'jk-band', 'data-jk-part': 'band' },
        style: { ...boxStyle(sb(st.band)), 'z-index': 'var(--z-guides)' },
      });
    }
    reconcile(htmlTop, prevTop);
    // drop pill text goes in as text, never markup
    for (const span of Array.from(htmlTop.querySelectorAll<HTMLElement>('span[data-label]'))) {
      const v = span.getAttribute('data-label') ?? '';
      if (span.textContent !== v) span.textContent = v;
    }
    const u = ensureUnder();
    if (u) reconcile(u, prevUnder);

    // ---- cursor
    if (cursorMode === 'native') applyCursor(st, ctx, hg, zone, seam, far, boardReady);

    if (again && !disposed) kick();
  }

  function applyCursor(
    st: SessionState,
    ctx: HandleCtx,
    hg: Geo | null,
    zone: Side | Corner | null,
    seam: Extract<Hit, { kind: 'seam' }> | null,
    far: boolean,
    boardReady: boolean,
  ) {
    const root = runtime.root ?? mountEl.parentElement;
    if (!root) return;
    const hit = st.hover;
    let over: CursorInput['over'] = { kind: 'none' };
    if (hg && zone) over = { kind: 'zone', zone, g: hg };
    else if (seam) over = { kind: 'seam', axis: seam.axis };
    else if (hit?.kind === 'port' && boardReady) over = { kind: 'port' };
    else if (hit && (hit.kind === 'item' || hit.kind === 'dock'))
      over = { kind: 'body', linked: !!store.getItem(hit.id)?.glue };
    else if (st.phase === 'split' && st.pressed?.kind === 'seam') over = { kind: 'seam', axis: st.pressed.axis };
    const choice = pickCursor(
      {
        tool: st.tool,
        phase: st.phase,
        over,
        px: st.pointer.x,
        py: st.pointer.y,
        modifiers: st.modifiers,
        holding:
          !!st.pressed &&
          st.pressed.kind === 'item' &&
          st.pressed.zone === 'body' &&
          (st.phase === 'press' || st.phase === 'drag'),
        far,
        touch: st.touch,
      },
      ctx,
    );
    if (cursorRoot !== root) accentDirty = true;
    if (cursorRoot && cursorRoot !== root) clearCursor();
    cursorRoot = root;
    // the page cursors (engine applyVars): written once per look, read by the overlay's cursor rules
    // the accent the blue arrow reads (C5): resolved once, again after a theme or accent change
    if (accentDirty) {
      accentDirty = false;
      const a = accentOf(root);
      if (a !== accent) {
        accent = a;
        pageFor = null;
      }
    }
    if (pageFor !== ctx.look) {
      pageFor = ctx.look;
      for (const k of CURSOR_KINDS)
        root.style.setProperty('--jk-c-' + k, cache.css(pageSpec(k, ctx), ctx.look, accent));
    }
    setAttr(root, 'data-jk-far', far ? '' : null);
    if (!choice) {
      clearCursor();
      return;
    }
    const v = choice.kind === 'glyph' ? cache.css(choice.spec, ctx.look, accent) : choice.value;
    if (v !== cursorVal) {
      root.style.setProperty('--jk-cursor', v);
      cursorVal = v;
    }
    setAttr(root, 'data-jk-cursor', choice.force ? 'force' : 'soft');
    setAttr(root, 'data-jk-cursor-name', choice.name);
  }
  function clearCursor() {
    if (!cursorRoot) return;
    cursorRoot.style.removeProperty('--jk-cursor');
    for (const k of CURSOR_KINDS) cursorRoot.style.removeProperty('--jk-c-' + k);
    cursorRoot.removeAttribute('data-jk-cursor');
    cursorRoot.removeAttribute('data-jk-cursor-name');
    cursorRoot.removeAttribute('data-jk-far');
    cursorVal = '';
    pageFor = null;
  }

  /** Restarts the handle's enter animation (scale .4 -> 1, opacity), as the engine's replay(). */
  function replay(e: SVGElement, on: boolean) {
    e.classList.remove('jk-on');
    if (!on) return;
    void e.getBoundingClientRect();
    e.classList.add('jk-on');
  }

  // ---------------------------------------------------------------------------- scheduling
  const raf_ = win?.requestAnimationFrame?.bind(win);
  const caf_ = win?.cancelAnimationFrame?.bind(win);
  function kick() {
    if (disposed || raf) return;
    if (!raf_) {
      draw(Date.now());
      return;
    }
    raf = raf_((t) => {
      raf = 0;
      if (!disposed) draw(t);
    });
  }
  const offs: Array<() => void> = [runtime.subscribe(kick), runtime.camera.subscribe(kick), store.subscribe(kick)];
  const mo =
    win && 'MutationObserver' in win
      ? new win.MutationObserver(() => {
          accentDirty = true;
          kick();
        })
      : null;
  mo?.observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-accent', 'data-reduced-motion', 'data-corners'],
  });
  const reg = runtime.registerOverlay?.();
  draw(win?.performance?.now() ?? Date.now());

  return {
    redraw() {
      if (!disposed) draw(win?.performance?.now() ?? Date.now());
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) caf_?.(raf);
      raf = 0;
      offs.forEach((f) => f());
      mo?.disconnect();
      if (typeof reg === 'function') reg();
      clearCursor();
      layer.remove();
      under?.remove();
      under = null;
    },
  };
}
