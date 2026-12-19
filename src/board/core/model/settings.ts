// Interaction settings: the kit's one settings object, with jody-app's shipped values as defaults.
// Sources (read-only, jody-app extension/src/newtab):
//   lab/labState.js:168      TUNED (D-91: Guile's Board lab tuning, the source of truth; docs/04 section 8)
//   lab/labState.js:205-208  SNAP_STEP 8
//   lab/glueBase.js:4        JOIN_GAP 8
//   cursors/settings.js:11   DEF (cursor and handle look), KP (keys that change with the zoom), keyframes
//   lib/docking.js:8         DOCK.snap 44; focus/dockOps.js:16 DOCK_W.linkset 420
//   lib/cameraMath.js        MIN_Z, FULL_Z, MAX_Z
//   board/Board.jsx:689,828  drag starts after 4 px, 6 px from no-drag parts
// Color values are CSS variable references (`var(--look-...)`): the kit keeps color literals in src/tokens.
// Easing objects are kept whole in LAB_TUNED; in the flat `look` bag they become a `cubic-bezier(...)` string plus a
// `<key>S` duration in seconds. Two cursor DEF keys collide with lab keys and are stored as `cursor:<key>` in `look`.

import type { InteractionSettings } from '../types';
import { FULL_Z, MAX_Z, minZ } from '../geometry/cameraMath';

export interface Easing {
  type: 'easing';
  /** cubic-bezier control points. */
  ease: [number, number, number, number];
  /** Seconds. */
  duration: number;
}
export type LabValue = number | string | boolean | Easing;

/** Board lab tuning (lab/labState.js:168, TUNED). Colors as CSS variable references. */
export const LAB_TUNED = {
  spaceHand: true,
  grabCursor: true,
  pressArcs: true,
  dropDeselect: true,
  safeArea: true,
  safe: 24,
  resizeStop: true,
  connect: true,
  friction: 40,
  joinCardRef: 300,
  joinCardK: 0,
  joinCardMin: 0.5,
  joinCardMax: 2,
  joinZoomRef: 100,
  joinZoomK: 0,
  joinShow: false,
  joinReach: 0,
  boardRoom: 75,
  seam: true,
  selPriority: true,
  splitHandles: true,
  foldMinH: 220,
  fold: true,
  focusBtn: true,
  snap: 'free',
  pinchBoost: 2.5,
  showInput: true,
  panel: true,
  handleRoom: true,
  roomPct: 5,
  roomMin: 3,
  handleFit: true,
  fitRef: 400,
  fitMin: 0.65,
  cornerLook: 'auto',
  arcRound: 100,
  arcRoundHeld: 100,
  mRound: 100,
  mRoundHeld: 95,
  fRound: 100,
  fRoundHeld: 100,
  cRound: 100,
  cRoundHeld: 100,
  bGap: 22,
  bExt: -23.5,
  bRound: 100,
  bGapHeld: 3,
  bExtHeld: -5.5,
  bRoundHeld: 100,
  safeStyle: 'strip',
  safeMaxSq: 0,
  stripH0: 23,
  stripInset: 1,
  stripRad: 30,
  stripW0: 1.5,
  stripW: 2,
  stripDash: 5,
  stripGap: 7.5,
  stripCol: 'var(--look-strip-col)',
  stripOp0: 25,
  stripOp: 55,
  stripFill: 'var(--look-strip-fill)',
  stripFillOp0: 10,
  stripFillOp: 20,
  glowOn: true,
  glowCol: 'var(--look-glow-col)',
  glowOp0: 69,
  glowOp: 100,
  glowW: 8,
  glowBlur: 15,
  glowLen: 95,
  glowClipR: 24,
  safePad: 12,
  safeRad: 28,
  safeDash: 'dashed',
  safeW0: 1,
  safeW1: 2.5,
  safeCol: 'var(--look-safe-col)',
  safeOp0: 18,
  safeOp1: 68,
  safeFill: 'var(--look-safe-fill)',
  safeFillOp: 5,
  restShadowOff: true,
  holdShX: 2,
  holdShY: 20,
  holdShBlur: 32,
  holdShOp: 4,
  hovShadow: true,
  hovShX: 0,
  hovShY: 12,
  hovShBlur: 32,
  hovShOp: 4,
  hovShMs: 0,
  hovUp: 0,
  hovEase: { type: 'easing', ease: [0.09, 0.85, 0.33, 1.01], duration: 0.05 },
  greyHover: false,
  greyGroup: true,
  greyBelow: 60,
  cColGrey: 'var(--look-c-col-grey)',
  cColGreyDark: 'var(--look-c-col-grey-dark)',
  cColHeldDark: 'var(--look-c-col-held-dark)',
  sqMs: 160,
  sqBackMs: 0,
  sqCurve: 'smooth',
  sqOver: 1.35,
  sqColFrom: 30,
  sqColTo: 100,
  drawEase: { type: 'easing', ease: [0.35, 0, 0.2, 1], duration: 0.34 },
  sqEase: { type: 'easing', ease: [0.55, -0.35, 0.3, 1.35], duration: 0.2 },
  holdEaseIn: { type: 'easing', ease: [0.52, 0.12, 0.46, 0.94], duration: 0.1 },
  holdEaseOut: { type: 'easing', ease: [0.2, 0.8, 0.2, 1], duration: 0.22 },
  holdShadow: true,
  holdUp: 1.8,
  holdInMs: 150,
  holdOutMs: 220,
  stickyPorts: true,
  portGap: 14,
  portMinZoom: 70,
  portCorner: 28,
  portReach: 22,
  portDot: 9,
  arrowW: 2,
  arrowHead: 11,
  arrowCol: 'var(--look-arrow-col)',
  holdNoSel: 300,
  selStroke: 3,
  arcExt: 0,
  arcExtHeld: 0,
  bWid: 4,
  bWidHeld: 5,
  mWid: 4,
  mWidHeld: 5,
  fWid: 4,
  fWidHeld: 5,
  cWid: 4,
  cWidHeld: 5,
  arcLen: 74,
  arcGapAdd: 8.5,
  arcHeldGap: 2,
  arcHeldRad: 0,
  arcHeldPct: 100,
  arcHeldW: 1.25,
  hoverTools: false,
  toolsGap: 48,
  zoomRef: 150,
  zDist: 1,
  zDistMin: 0.3,
  zLen: 1,
  zLenMin: 0.2,
  zStroke: 0.3,
  zStrokeMin: 0.5,
  arcsBehind: true,
  bigCard: 200,
  mGap: 20,
  mExt: -24.5,
  mGapHeld: 0,
  mExtHeld: -17.5,
  fGap: 24.5,
  fExt: -30,
  fGapHeld: 1.5,
  fExtHeld: -28.5,
  foldShort: 70,
  cGap: 26,
  cExt: -14,
  cGapHeld: 2.5,
  cExtHeld: -4.5,
  cRad: 10.5,
  cCurve: 0.552,
  cStroke: 4.5,
  cHeldScale: 1.3,
  cStrokeHeld: 5,
  cColHeld: 'var(--look-c-col-held)',
  arcHug: 0.6,
  joinLook: 'figma',
  joinAnim: 'instant',
  joinEase: { type: 'easing', ease: [0.26, 1.17, 0.42, 1.08], duration: 0.66 },
  joinFrom: 16,
  joinFade: true,
  joinGlow: true,
  joinNear: 12,
  joinFar: 28,
  joinOnTop: 'link',
  joinScale: 0.85,
  joinTilt: -1.5,
  joinTiltMs: 0,
  joinWash: 0,
  slotRad: 28,
  settleMs: 260,
  joinSnap: 100,
  showZones: false,
  tabsOn: false,
  joinMid: 64,
  guideLook: 'figma',
  guideCol: 'var(--look-guide-col)',
  guideMark: 'var(--look-guide-mark)',
  // D-109, D-116: a mouse pan glides on after you let go (Guile's tuned inertia, labState.js BASE)
  panInertia: true,
  panGlide: 200, // ms: the time to lose about two thirds of the speed
  panInertiaMax: 8.4, // px a ms: the fastest it starts
  panInertiaMin: 0.3, // px a ms: slower than this when you let go, no glide
  // D-112, D-116: every part of the glide
  piCurve: 'friction', // 'friction' slows a little more every frame; 'ease' runs `piDur` on the `piEase` curve
  piBoost: 0.8, // x the speed you let go at
  piDur: 1200, // ease: how long the glide takes, ms
  piEase: { type: 'easing', ease: [0.15, 0.85, 0.25, 1], duration: 1.2 }, // ease: the curve (its duration is not used)
  piWindow: 100, // ms of the drag's end that set the speed
  piHold: 60, // ms held still before letting go: no glide
  piStop: 0.03, // px a ms: the glide ends under this speed
  piAxis: 0, // degrees: a flick this close to straight glides straight (0: off)
  piEdge: 'stop', // at the board's edge: 'slide' on along it, or 'stop'
  // D-120: a section's own corner handles (grey and held), started from the big card's set
  aGap: 22,
  aExt: -23.5,
  aRound: 100,
  aWid: 4,
  aGapHeld: 3,
  aExtHeld: -5.5,
  aRoundHeld: 100,
  aWidHeld: 5,
  // D-117: holding a card at the screen's edge pans the board, faster the further you push. Owner decision A5: on, and
  // faster than the app (app: deMin 0.15, deMax 2.4).
  dragEdge: true,
  deZone: 48, // px from the screen's edge where it starts
  deMin: 0.3, // px a ms at the start of that band
  deMax: 3.6, // px a ms at full push
  deRamp: 160, // px of push (past the window's edge too) to reach full speed
  deCurve: 1.6, // how it builds: 1 even, more is gentle first then quick
  // D-104, D-113, D-121: the section grip (colour is the `--grip` token, not a setting)
  gripLen: 26, // line length, px on screen at 100%
  gripLines: 2,
  gripGap: 5, // between the lines, px
  gripStroke: 2, // line thickness, px
  gripX: 20, // from the section's left edge, px
  gripY: 16, // from its top edge, px
  gripTint: 35, // D-113: on a coloured section, the grip is its fill this much darker (lighter on a dark fill), %
  gripOp: 100, // %
  gripStrip: 40, // the strip you hold to move the section, px tall
  gripFollow: 0.15, // 0: the same size on screen at every zoom; 1: grows and shrinks with the board
  gripMinZ: 59, // shown from this zoom, %
  // D-99, D-100: what drops into a section is placed beside or under what is there (owner decision C6: on)
  organizeOnDrop: true,
  // D-109: double-clicking a card centres it at 100%, as C does
  dblCenter: true,
  // kit keys the board reads: the header strip of a zone that takes a press as the zone's own (createRuntime
  // ZONE_HEADER), and the top band of a tabbed card a held card joins its tabs over (session tab intent)
  zoneHeader: 56,
  tabHead: 40,
} satisfies Record<string, LabValue>;

// ---------------------------------------------------------------------------------- cursors and handles (DEF)

/** The settings that change with the zoom (one value per keyframe). cursors/settings.js `KP`. */
export const KP = [
  'out',
  'inn',
  'corner',
  'cout',
  'cinn',
  'llen',
  'thick',
  'gap',
  'hovScale',
  'arcR',
  'selW',
  'selGap',
] as const;
export type KeyedName = (typeof KP)[number];

export interface Keyframe {
  id: string;
  /** 'min' and 'max' follow the zoom range; the 'one' keyframe sits at full zoom (shown as 100%). */
  z: 'min' | 'max' | 'one' | number;
  v: Record<string, number>;
}

/** Keyframes of Guile's preset v02 (cursors/settings.js PRESET `kf`, D-93), without the rotate keys. */
const V02_KF: Keyframe[] = [
  {
    id: 'min',
    z: 'min',
    v: { out: 24, inn: 14, corner: 44, cout: 8, cinn: 18, llen: 70, thick: 3, gap: 12, hovScale: 5, arcR: 24 },
  },
  {
    id: 'one',
    z: 'one',
    v: { out: 14, inn: 14, corner: 44, cout: 8, cinn: 18, llen: 70, thick: 4, gap: 12, hovScale: 2.5, arcR: 24 },
  },
  {
    id: 'max',
    z: 'max',
    v: { out: 24, inn: 14, corner: 44, cout: 8, cinn: 18, llen: 70, thick: 6, gap: 12, hovScale: 2.5, arcR: 24 },
  },
];

/**
 * Cursor and handle look defaults: cursors/settings.js DEF (Dec 7) with Guile's preset v02 on top (PRESET, D-93,
 * owner decision C5). Colors as CSS variable references; the blue arrow reads the kit's cursor blue token. The rotate
 * and hover tilt keys (`hovTiltOn`, `hovTilt`, `rotSpread`, `rotStart`, `rotr`) are gone (C1), and so is `hovArcs` (A6:
 * the app's engine never read it; the grey hover arcs always show).
 */
export const CURSOR_DEF = {
  // cursors
  arrowCol: 'blue', // v02 (DEF: black)
  arrowHex: 'var(--look-arrow-hex)',
  arrowSize: 0.85, // v02
  textCol: 'black',
  textHex: 'var(--look-text-hex)',
  textSize: 0.8, // v02
  baseCol: 'black',
  baseHex: 'var(--look-base-hex)',
  baseSize: 1.35, // v02
  cGlow: false, // v02
  cGlowOp: 45, // v02
  render: 'overlay',
  dir: 'both',
  point: 'out',
  curve: true,
  sweep: 70, // v02
  text: '180:641', // v02
  // handles
  mode: 'follow', // v02
  mag: 60,
  cmag: false,
  cmagS: 40, // v02
  prof: 'taper', // v02
  taper: 90, // v02
  hLight: 'press', // v02
  hGlowR: 26, // v02
  hGlowOp: 30, // v02
  hSpillMode: 'press', // v02
  hSpillR: 90, // v02
  hSpillOp: 15, // v02
  pinch: 2.5,
  padOn: false,
  padX: 20,
  padY: 20,
  arcPct: 100,
  arcMatch: false, // v02
  // card states
  hovScaleOn: false,
  hovShadow: true,
  hovLine: false,
  hovLineCol: 'var(--look-hov-line-col)',
  hovLineOp: 5, // v02
  hovLineGap: 5, // v02
  hovLineW: 2.5, // v02
  hovFill: false,
  hovFillCol: 'var(--look-hov-fill-col)',
  hovFillOp: 35, // v02
  selStyle: '1',
  // trigger areas
  minz: 35,
  minzc: 35,
  zones: false,
  // keyed: their values live in the keyframes (`kf`). These flat values are what v02 gives at 100% (the 'one'
  // keyframe), so DEFAULT_LOOK tells the truth; a host `look` that sets one to another value overrides the keyframes
  // for that key at every zoom (`cursorSettings`).
  out: 14,
  inn: 14,
  corner: 44,
  cout: 8,
  cinn: 18,
  llen: 70,
  thick: 4,
  gap: 12,
  hovScale: 2.5,
  arcR: 24,
  selW: 4,
  selGap: 3.5,
  kfEase: 'linear' as 'linear' | 'smooth',
  kf: V02_KF as Keyframe[] | null,
};
export type CursorSettings = Omit<typeof CURSOR_DEF, 'kf'> & { kf: Keyframe[] | null };

/** The zoom range keyframes resolve against: min, full ('one') and max scale. */
export interface KfRange {
  min: number;
  one: number;
  max: number;
}
export const DEFAULT_KF_RANGE: KfRange = { min: minZ(), one: FULL_Z, max: MAX_Z };

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Only known keys, deep-copied (presets, imports from the lab artifact). */
export function pick(o: unknown): Partial<CursorSettings> {
  const r: Record<string, unknown> = {};
  if (o && typeof o === 'object') for (const k in CURSOR_DEF) if (k in o) r[k] = (o as Record<string, unknown>)[k];
  return clone(r) as Partial<CursorSettings>;
}

export const zOf = (f: Keyframe, range: KfRange = DEFAULT_KF_RANGE): number =>
  f.z === 'min' ? range.min : f.z === 'max' ? range.max : f.id === 'one' ? range.one : +f.z;
export const same = (a: number, b: number): boolean => Math.abs(Math.log(a / b)) < 0.012;

/** Makes sure the three fixed keyframes exist and every keyed value is a number. Mutates and returns `s`. */
export function ensureKf<S extends CursorSettings>(s: S): S {
  if (!Array.isArray(s.kf) || !['min', 'one', 'max'].every((id) => s.kf!.some((f) => f && f.id === id))) {
    const v: Record<string, number> = {};
    KP.forEach((k) => (v[k] = +s[k]));
    s.kf = [
      { id: 'min', z: 'min', v: { ...v, hovScale: v.hovScale! * 2 } },
      { id: 'one', z: 'one', v: { ...v } },
      { id: 'max', z: 'max', v: { ...v } },
    ];
  }
  s.kf.forEach((f) => {
    f.v = f.v || {};
    KP.forEach((k) => {
      if (!Number.isFinite(+f.v[k]!)) f.v[k] = +CURSOR_DEF[k];
    });
  });
  return s;
}

/**
 * Fresh cursor settings (defaults plus `o`), keyframes ensured. When `o` brings no keyframes of its own (a host's flat
 * `look` bag), a keyed value it sets to something other than the default flat value is the host's choice: it holds at
 * every zoom, in place of the keyframes for that key. Keys it leaves at the default follow the keyframes.
 */
export function cursorSettings(o?: unknown): CursorSettings {
  const given = pick(o || {});
  const s = { ...clone(CURSOR_DEF), ...given } as CursorSettings;
  s.kf = Array.isArray(s.kf) ? s.kf : null;
  ensureKf(s);
  if ('kf' in given) return s;
  for (const k of KP) {
    const v = Number(given[k]);
    if (given[k] === undefined || !Number.isFinite(v) || v === CURSOR_DEF[k]) continue;
    for (const f of s.kf!) f.v[k] = v;
  }
  return s;
}

const DEFAULT_CURSOR: CursorSettings = cursorSettings();

export interface KfAt {
  f: Keyframe;
  z: number;
}
export function kfList(s: CursorSettings = DEFAULT_CURSOR, range: KfRange = DEFAULT_KF_RANGE): KfAt[] {
  const a = range.min * 0.999;
  const b = range.max * 1.001;
  return (s.kf || [])
    .map((f) => ({ f, z: zOf(f, range) }))
    .filter((o) => o.z >= a && o.z <= b)
    .sort((x, y) => x.z - y.z);
}
export const kfAt = (
  z: number,
  s: CursorSettings = DEFAULT_CURSOR,
  range: KfRange = DEFAULT_KF_RANGE,
): KfAt | undefined => kfList(s, range).find((o) => same(o.z, z));

/** A keyed setting at zoom `z`: keyframes blended in log-zoom (linear or smooth), held past the ends. */
export function blendAt(
  k: string,
  z: number,
  s: CursorSettings = DEFAULT_CURSOR,
  range: KfRange = DEFAULT_KF_RANGE,
): number {
  const L = kfList(s, range);
  const raw = (s as unknown as Record<string, unknown>)[k];
  if (!L.length) return +(raw as number);
  const first = L[0]!;
  const last = L[L.length - 1]!;
  if (z <= first.z) return +first.f.v[k]!;
  if (z >= last.z) return +last.f.v[k]!;
  for (let i = 0; i < L.length - 1; i++) {
    const a = L[i]!;
    const b = L[i + 1]!;
    if (z <= b.z) {
      let u = Math.log(z / a.z) / Math.log(b.z / a.z);
      if (!Number.isFinite(u)) u = 0;
      if (s.kfEase === 'smooth') u = u * u * (3 - 2 * u);
      return +a.f.v[k]! + (b.f.v[k]! - a.f.v[k]!) * u;
    }
  }
  /* c8 ignore next */
  return +(raw as number);
}

/** An unsaved edit at a zoom with no keyframe yet. */
export interface KfDraft {
  z: number;
  v: Record<string, number>;
}

/** A keyed setting at `zoom` (an unsaved edit at this zoom on top). cursors/settings.js `kv`, zoom as an argument. */
export function kv(
  k: string,
  zoom: number,
  s: CursorSettings = DEFAULT_CURSOR,
  draft: KfDraft | null = null,
  range: KfRange = DEFAULT_KF_RANGE,
): number {
  if (draft && same(draft.z, zoom) && k in draft.v) return draft.v[k]!;
  return blendAt(k, zoom, s, range);
}

export interface CursorSettingsStore {
  readonly S: CursorSettings;
  getDraft(): KfDraft | null;
  dropDraft(): void;
  kfList(): KfAt[];
  blendAt(k: string, z: number): number;
  kv(k: string, zoom: number): number;
  /** A keyed slider moved at `zoom`: into the keyframe there, or an unsaved edit. */
  setKeyed(k: string, val: number, zoom: number): void;
  /** A new keyframe at `z` (every keyed setting gets its blended value there). Returns it, or the one already there. */
  addKf(z: number): Keyframe;
  setKfValue(f: Keyframe | null | undefined, k: string, val: number): void;
  /** Move an added keyframe to another zoom, staying between its neighbours (the ends stay put). */
  setKfZoom(f: Keyframe | null | undefined, z: number): void;
  deleteKf(f: Keyframe | null | undefined): void;
  /** Replace every setting (reset, preset, import). */
  replaceAll(o?: unknown): void;
  subscribe(fn: () => void): () => void;
}

/** The cursor lab's settings with its keyframe editing, as an instance (no module state, no storage). */
export function createCursorSettings(initial?: unknown, range: KfRange = DEFAULT_KF_RANGE): CursorSettingsStore {
  const S = cursorSettings(initial);
  let draft: KfDraft | null = null;
  let seq = 0;
  const subs = new Set<() => void>();
  const changed = () => {
    ensureKf(S);
    subs.forEach((f) => f());
  };
  const fixed = (f: Keyframe) => ['min', 'one', 'max'].includes(f.id);
  return {
    S,
    getDraft: () => draft,
    dropDraft() {
      draft = null;
      changed();
    },
    kfList: () => kfList(S, range),
    blendAt: (k, z) => blendAt(k, z, S, range),
    kv: (k, zoom) => kv(k, zoom, S, draft, range),
    setKeyed(k, val, zoom) {
      const o = kfAt(zoom, S, range);
      if (o) {
        o.f.v[k] = val;
        draft = null;
      } else {
        if (!draft || !same(draft.z, zoom)) draft = { z: zoom, v: {} };
        draft.v[k] = val;
      }
      changed();
    },
    addKf(z) {
      const at = kfAt(z, S, range);
      if (at) return at.f;
      const v: Record<string, number> = {};
      KP.forEach((k) => (v[k] = blendAt(k, z, S, range)));
      if (draft && same(draft.z, z)) Object.assign(v, draft.v);
      const f: Keyframe = {
        id: `k${(++seq).toString(36)}${Math.random().toString(36).slice(2, 5)}`,
        z: Math.round(z * 1e4) / 1e4,
        v,
      };
      S.kf!.push(f);
      draft = null;
      changed();
      return f;
    },
    setKfValue(f, k, val) {
      if (!f || !(KP as readonly string[]).includes(k) || !Number.isFinite(+val)) return;
      f.v[k] = +val;
      changed();
    },
    setKfZoom(f, z) {
      if (!f || fixed(f)) return;
      const L = kfList(S, range).filter((o) => o.f !== f);
      const cur = zOf(f, range);
      let lo = range.min;
      let hi = range.max;
      for (const o of L) {
        if (o.z < cur) lo = Math.max(lo, o.z);
        if (o.z > cur) hi = Math.min(hi, o.z);
      }
      f.z = Math.round(Math.min(hi / 1.03, Math.max(lo * 1.03, z)) * 1e4) / 1e4;
      changed();
    },
    deleteKf(f) {
      if (!f || fixed(f)) return;
      S.kf = S.kf!.filter((x) => x !== f);
      changed();
    },
    replaceAll(o) {
      const next = cursorSettings(o);
      for (const k of Object.keys(S)) delete (S as unknown as Record<string, unknown>)[k];
      Object.assign(S, next);
      draft = null;
      changed();
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}

// ---------------------------------------------------------------------------------- the flat look bag

/** Keys of CURSOR_DEF that collide with Board lab keys; stored as `cursor:<key>` in `look`. */
export const CURSOR_LOOK_COLLISIONS = ['arrowCol', 'hovShadow'] as const;

const isEasing = (v: unknown): v is Easing => !!v && typeof v === 'object' && (v as Easing).type === 'easing';
export const easingCss = (e: Easing): string => `cubic-bezier(${e.ease.join(', ')})`;

/** Flattens lab and cursor values into the `look` bag (number, string or boolean only). */
export function flattenLook(
  lab: Record<string, LabValue>,
  cursor: Record<string, unknown>,
): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {};
  for (const [k, v] of Object.entries(lab)) {
    if (isEasing(v)) {
      out[k] = easingCss(v);
      out[`${k}S`] = v.duration;
    } else out[k] = v;
  }
  for (const [k, v] of Object.entries(cursor)) {
    if (k === 'kf' || v === null || typeof v === 'object') continue;
    const key = (CURSOR_LOOK_COLLISIONS as readonly string[]).includes(k) ? `cursor:${k}` : k;
    out[key] = v as number | string | boolean;
  }
  return out;
}

/** The default look bag: every TUNED key and every cursor DEF key. */
export const DEFAULT_LOOK: Readonly<Record<string, number | string | boolean>> = flattenLook(LAB_TUNED, CURSOR_DEF);

// ---------------------------------------------------------------------------------- InteractionSettings

/** jody-app's shipped interaction values. */
export const DEFAULT_SETTINGS: InteractionSettings = {
  profile: 'unified',
  grid: 8, // lab/labState.js:208 SNAP_STEP
  dragStart: 4, // board/Board.jsx:689, :990
  dragStartLate: 6, // board/Board.jsx:828, :857 (no-drag parts, late drag)
  resizeStart: 2, // docs/04 section 8 (engine dragMove)
  safeGap: LAB_TUNED.safe, // TUNED.safe 24
  friction: LAB_TUNED.friction, // TUNED.friction 40 (divided by zoom)
  joinGap: 8, // lab/glueBase.js:4 JOIN_GAP
  unlinkPull: 40, // docs/04 section 8, research 06 A.1.6
  dockEdge: 44, // lib/docking.js:8 DOCK.snap
  dockWidth: 420, // focus/dockOps.js:16 DOCK_W.linkset
  nestMargin: 12, // research 06 A.4 (sticky step target: parent box + 12 px)
  liftScale: 1 + LAB_TUNED.holdUp / 100, // TUNED.holdUp 1.8 (%)
  liftIn: LAB_TUNED.holdInMs, // TUNED.holdInMs 150
  liftOut: LAB_TUNED.holdOutMs, // TUNED.holdOutMs 220
  settle: LAB_TUNED.settleMs, // TUNED.settleMs 260
  part: 220, // docs/04 section 6 (neighbours part in 220 ms)
  minZoom: minZ(), // lib/cameraMath.js minZ() with deep zoom (shown as 40%)
  maxZoom: MAX_Z, // 1.35 (shown as 150%)
  fullZoom: FULL_Z, // 0.9 (shown as 100%)
  pinchBoost: LAB_TUNED.pinchBoost, // TUNED.pinchBoost 2.5
  enable: {},
  enableByType: {},
  touch: false,
  cull: true, // new in the kit (docs/04 section 11)
  maxNestDepth: 1, // research 06 A.4 (steps are one level)
  look: { ...DEFAULT_LOOK },
};

export type SettingsInput = Partial<Omit<InteractionSettings, 'look' | 'enable' | 'enableByType'>> & {
  look?: Record<string, number | string | boolean>;
  enable?: InteractionSettings['enable'];
  enableByType?: InteractionSettings['enableByType'];
};

/** Defaults with `partial` on top. `look`, `enable` and each type in `enableByType` merge key by key. */
export function resolveSettings(
  partial?: SettingsInput | null,
  base: InteractionSettings = DEFAULT_SETTINGS,
): InteractionSettings {
  const p = partial || {};
  const byType: InteractionSettings['enableByType'] = { ...base.enableByType };
  for (const [t, v] of Object.entries(p.enableByType || {})) byType[t] = { ...byType[t], ...v };
  const defined = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
  return {
    ...base,
    ...defined,
    enable: { ...base.enable, ...p.enable },
    enableByType: byType,
    look: { ...base.look, ...p.look },
  };
}
