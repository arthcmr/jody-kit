// The widget registry: one declaration per type replaces jody-app's 39 type lists (docs/04 section 3, research 06 C.2).
// Presets keep declarations short; `resolveCaps` applies the profile, the settings switches and the item's state;
// `PARITY_TABLE` is today's behavior per jody-app type (research 06 B.1 and B.2, checked against the source lists).

import type {
  Capabilities,
  CapName,
  DropCtx,
  DropPreview,
  DropTarget,
  ExternalPayload,
  InteractionSettings,
  Item,
  NestSpec,
  Op,
  Point,
  ResizeCap,
  Side,
  Size,
  WidgetDef,
} from '../types';
import { DEFAULT_SETTINGS } from './settings';

// ---------------------------------------------------------------------------------- defineWidget and presets

/** Identity, typed: `defineWidget({ type, title, render, caps })`. */
export function defineWidget<T extends Item = Item, R = unknown, I = unknown>(
  def: WidgetDef<T, R, I>,
): WidgetDef<T, R, I> {
  return def;
}

const ALL_SIDES: Side[] = ['n', 'e', 's', 'w'];

export type PresetExtra = Omit<Capabilities, 'resize'> & { resize?: Partial<ResizeCap> };

const withResize = (base: Capabilities, extra: PresetExtra): Capabilities => {
  const { resize, ...rest } = extra;
  const out: Capabilities = { ...base, ...rest };
  if (resize && base.resize) out.resize = { ...base.resize, ...resize };
  return out;
};

/**
 * Move, free resize with `min`, link on both axes, fold to the 72 px bar, dock (at the card's own width, clamped; see
 * `dockWidthFor`), up to 4 tabs.
 */
export function card({ min, ...extra }: { min: Size } & PresetExtra): Capabilities {
  return withResize(
    {
      move: true,
      resize: { min, aspect: 'free', sides: 'all' },
      link: { axes: ['row', 'col'] },
      fold: { height: 72, look: 'bar' },
      dock: {},
      tabs: { max: 4 },
    },
    extra,
  );
}

/** Background container: pointer-through body, never lifted, edge resize with `min`. Add `drop` and `nest` as needed. */
export function zone({ min, ...extra }: { min: Size } & PresetExtra): Capabilities {
  return withResize({ move: true, zone: true, resize: { min, aspect: 'free', sides: 'all' } }, extra);
}

/** Camera zoom in percent below which a sticky shows no sizing handles (cursors/engine.js STICKY_MINZ 0.76, D-100). */
export const STICKY_MIN_ZOOM = 76;

/** Sticky steps: a one-level stack of notes under a note (board/stepsCore.js). */
export const NOTE_STEPS: NestSpec = {
  accepts: ['sticky'],
  layout: 'stack',
  maxDepth: 1,
  carry: true,
  cascadeDelete: true,
  fold: true,
};

/**
 * Sticky behavior: aspect resize (min height 84), nested steps, ports on every side, the sticky corner set whose sizing
 * handles hide below 76% zoom (engine.js STICKY_MINZ, D-100).
 */
export function note(extra: PresetExtra = {}): Capabilities {
  return withResize(
    {
      move: true,
      resize: { min: { w: 120, h: 84 }, aspect: 'keep', sides: 'all' },
      nest: NOTE_STEPS,
      ports: { sides: [...ALL_SIDES] },
      handles: { set: 'sticky', minZoom: STICKY_MIN_ZOOM },
    },
    extra,
  );
}

/** Aspect-locked resize, link, dock at its own width (D-97: any card docks). */
export function media({
  aspect = 'keep',
  min = { w: 160, h: 120 },
  ...extra
}: { aspect?: ResizeCap['aspect']; min?: Size } & PresetExtra = {}): Capabilities {
  return withResize(
    {
      move: true,
      resize: { min, aspect, sides: 'all' },
      link: { axes: ['row', 'col'] },
      dock: {},
    },
    extra,
  );
}

// ---------------------------------------------------------------------------------- drop helper

export interface AcceptKindsOpts {
  /** Preview while hovering; default highlights the whole target with the accept tone. */
  over?: DropTarget['over'];
  out?: DropTarget['out'];
  /** Pill text in the default preview. */
  label?: string;
  /** Content from outside the board, when one of its kinds matches. */
  external?(payload: ExternalPayload, at: Point, ctx: DropCtx): Op[] | null;
}

/**
 * A DropTarget that takes items whose kinds include one of `kinds`, while the pointer is over it; `handler` returns the
 * ops to apply on drop.
 */
export function acceptKinds(
  kinds: string[],
  handler: (dragged: Item[], at: Point, ctx: DropCtx) => Op[],
  opts: AcceptKindsOpts = {},
): DropTarget {
  const ok = (list: string[]) => list.some((k) => kinds.includes(k));
  const target: DropTarget = {
    accepts: (dragged, ctx) => dragged.length > 0 && dragged.every((d) => d.id !== ctx.target.id && ok(ctx.kindsOf(d))),
    over:
      opts.over ||
      ((dragged, at, ctx): DropPreview | null => {
        // only while the pointer is over the target (edges included), like kindsTarget in core/drop
        const t = ctx.target;
        const over = at.x >= t.x && at.x <= t.x + t.w && at.y >= t.y && at.y <= t.y + t.h;
        return over && target.accepts(dragged, ctx)
          ? { tone: 'accept', ...(opts.label ? { label: opts.label } : {}) }
          : null;
      }),
    drop: (dragged, at, ctx) => (target.accepts(dragged, ctx) ? handler(dragged, at, ctx) : []),
  };
  if (opts.out) target.out = opts.out;
  const ext = opts.external;
  if (ext) target.external = (payload, at, ctx) => (ok(payload.kinds) ? ext(payload, at, ctx) : null);
  return target;
}

// ---------------------------------------------------------------------------------- resolving capabilities

/** Values a capability gets when a setting switches it on for a type that does not declare it. */
export function defaultCap(name: CapName): Capabilities[CapName] | undefined {
  switch (name) {
    case 'move':
      return true;
    case 'resize':
      return { min: { w: 120, h: 80 }, aspect: 'free', sides: 'all' };
    case 'link':
      return { axes: ['row', 'col'] };
    case 'fold':
      return { height: 52, look: 'header' };
    case 'dock':
      return {};
    case 'tabs':
      return { max: 4 };
    case 'ports':
      return { sides: [...ALL_SIDES] };
    default:
      // drop and nest need a declaration: a switch alone cannot make one
      return undefined;
  }
}

const switchCaps = (caps: Capabilities, sw: Partial<Record<CapName, boolean>> | undefined) => {
  if (!sw) return;
  for (const [k, on] of Object.entries(sw) as [CapName, boolean | undefined][]) {
    if (on === false) delete caps[k];
    else if (on === true && !caps[k]) {
      const v = defaultCap(k);
      if (v !== undefined) (caps as Record<string, unknown>)[k] = v;
    }
  }
};

/** Context for item-state rules that depend on other items. */
export interface ResolveCtx {
  /** The item's parent, when it has one. */
  parent?: Item;
  /** The parent's resolved capabilities (a child of a 'stack' parent is a sub-note). */
  parentCaps?: Capabilities;
  /** Nesting depth of the item (0 at the top). Children deeper than `settings.maxNestDepth` cannot hold children. */
  depth?: number;
}

/** True for an item that sits in another item's tabs (not drawn by itself). */
const isTabMember = (item: Item) => !!item.tab && item.tab.host !== item.id;

/**
 * The capabilities an item has right now: the definition's caps (or `parityCaps` under the 'parity' profile), then
 * `settings.enable`, then `settings.enableByType[item.type]`, then the item's state:
 * locked items do not move, resize or link; docked items do not resize on the board or link;
 * a child (any `parent`) does not link, dock or make tabs; a sub-note (child of a 'stack' parent) does not resize;
 * nothing nests deeper than `settings.maxNestDepth`; a tab member only keeps fold.
 */
export function resolveCaps<T extends Item>(
  def: WidgetDef<T, unknown, unknown> | undefined,
  item: T,
  settings: InteractionSettings = DEFAULT_SETTINGS,
  ctx: ResolveCtx = {},
): Capabilities {
  const src = def ? (settings.profile === 'parity' && def.parityCaps ? def.parityCaps : def.caps) : { move: true };
  const caps: Capabilities = { ...(typeof src === 'function' ? src(item) : src) };
  switchCaps(caps, settings.enable);
  switchCaps(caps, settings.enableByType[item.type]);

  if (item.locked) {
    caps.move = false;
    caps.resize = false;
    caps.link = false;
  }
  if (item.dock) {
    caps.resize = false;
    caps.link = false;
  }
  if (item.parent) {
    caps.link = false;
    caps.dock = false;
    caps.tabs = false;
    if (ctx.parentCaps?.nest?.layout === 'stack') caps.resize = false;
  }
  const depth = ctx.depth ?? (item.parent ? 1 : 0);
  if (caps.nest && depth >= Math.min(caps.nest.maxDepth ?? 1, settings.maxNestDepth)) delete caps.nest;
  if (isTabMember(item)) {
    caps.move = false;
    caps.resize = false;
    caps.link = false;
    caps.dock = false;
  }
  return caps;
}

/** What an item counts as when dropped on a container (default ['card']). */
export function kindsOf<T extends Item>(def: WidgetDef<T, unknown, unknown> | undefined, item: T): string[] {
  return def?.kinds ? def.kinds(item) : ['card'];
}

/** True when a resolved capability is on. */
export const hasCap = (caps: Capabilities, name: keyof Capabilities): boolean => !!caps[name];

// ---------------------------------------------------------------------------------- registry

export interface Registry<R = unknown, I = unknown> {
  get(type: string): WidgetDef<Item, R, I> | undefined;
  has(type: string): boolean;
  list(): WidgetDef<Item, R, I>[];
  types(): string[];
  /** Adds or replaces a definition. Returns a function that removes it. */
  register(def: WidgetDef<Item, R, I>): () => void;
  caps(item: Item, settings?: InteractionSettings, ctx?: ResolveCtx): Capabilities;
  kindsOf(item: Item): string[];
}

// WidgetDef is invariant in T through its callbacks; the registry stores them widened.
type AnyDef<R, I> = WidgetDef<any, R, I>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** A registry over `defs` (later definitions of the same type win). Unknown types get `{ move: true }`. */
export function createRegistry<R = unknown, I = unknown>(defs: AnyDef<R, I>[] = []): Registry<R, I> {
  const map = new Map<string, WidgetDef<Item, R, I>>();
  for (const d of defs) map.set(d.type, d as WidgetDef<Item, R, I>);
  return {
    get: (type) => map.get(type),
    has: (type) => map.has(type),
    list: () => [...map.values()],
    types: () => [...map.keys()],
    register(def) {
      map.set(def.type, def);
      return () => {
        if (map.get(def.type) === def) map.delete(def.type);
      };
    },
    caps: (item, settings, ctx) => resolveCaps(map.get(item.type), item, settings, ctx),
    kindsOf: (item) => kindsOf(map.get(item.type), item),
  };
}

// ---------------------------------------------------------------------------------- parity: today's jody-app behavior

const LINK = { axes: ['row', 'col'] } as const satisfies Capabilities['link'];
const FOLD_HEADER = { height: 52, look: 'header' } as const; // lab/glueBase.js FOLD_H
const FOLD_BAR = { height: 72, look: 'bar' } as const; // lab/glueBase.js FOLD_H_JODY
const rs = (w: number, h: number, extra: Partial<ResizeCap> = {}): ResizeCap => ({
  min: { w, h },
  aspect: 'free',
  sides: 'all',
  ...extra,
});
const r = (radius: number) => ({ radius });

/** Card types that hold steps-like children and are generic cards in frames (templates/frameOps.js `isCard`). */
export const FRAME_CARD_TYPES = ['sticky', 'note', 'link', 'image', 'voice', 'media', 'prompt', 'result'] as const;
/** lab/glueBase.js CONNECTABLE. */
export const CONNECTABLE_TYPES = [
  'widget',
  'note',
  'result',
  'link',
  'image',
  'voice',
  'slack',
  'conn',
  'pagethumb',
  'doc',
  'media',
  'table',
  'viz',
  'web',
  'player',
  'prompt',
  'testcard',
] as const;
/** board/Board.jsx zoneLike (pointer-through containers). */
export const ZONE_TYPES = ['matrix', 'archive', 'frame', 'linkset', 'area', 'calendar'] as const;
/**
 * lib/docking.js NO_DOCK (D-97): sticky notes, the things that carry cards, lines and stickers never dock. Everything
 * else docks (board/Board.jsx canDock: a widget, or `canDockItem`), except a child (in Links, a step, a tab member).
 */
export const NO_DOCK_TYPES = [
  'sticky',
  'area',
  'frame',
  'calendar',
  'matrix',
  'archive',
  'edge',
  'sticker',
  'section',
] as const;
/** The parity types that dock: every PARITY_TABLE type not in NO_DOCK_TYPES. */
export const DOCKABLE_TYPES = [
  'text',
  'stroke',
  'linkset',
  'table',
  'viz',
  'doc',
  'media',
  'prompt',
  'player',
  'web',
  'testcard',
  'widget',
  'note',
  'result',
  'link',
  'image',
  'voice',
  'pagethumb',
  'slack',
  'conn',
] as const;
/** lab/dragAssist.js SOLID (D-105): zones that keep the safe distance like cards. */
export const SOLID_TYPES = ['frame', 'linkset', 'calendar'] as const;
/** Docks at its own width, clamped (focus/dockOps.js `asDockable` for a type with no DOCK_W). */
const DW: Pick<Capabilities, 'dock'> = { dock: {} };

/**
 * Capabilities per jody-app type at 12424b6. Sources: cursors/engine.js:30-50 `KIND` (min sizes, radius, zone, `noTop`;
 * nothing rotates, `canRotate` is false since D-94), engine.js `STICKY_MINZ` (D-100), lab/glueBase.js `CONNECTABLE`
 * (link), board/Board.jsx `canDock` with lib/docking.js `NO_DOCK` (D-97), focus/dockOps.js `DOCK_W`/`DOCKABLE`,
 * lab/dragAssist.js `SOLID` (D-105), lab/LabLayers.jsx `NO_TOOLS`/`NO_FOLD` (fold), board/Board.jsx `RADIUS`,
 * research 06 B.1.
 * Not verified in a browser (research 06 marks B.1 UNVERIFIED at runtime). Item-field exceptions (audio media,
 * small or step stickies) are in `parityCapsFor`. Drop targets need code and come from each widget's definition.
 */
export const PARITY_TABLE: Readonly<Record<string, Capabilities>> = {
  sticky: {
    move: true,
    resize: rs(120, 84, { aspect: 'keep' }),
    nest: NOTE_STEPS,
    ports: { sides: [...ALL_SIDES] },
    handles: { set: 'sticky', minZoom: STICKY_MIN_ZOOM },
    corner: r(12),
  },
  text: { move: true, resize: false, ...DW, corner: r(8) },
  matrix: { move: true, zone: true, resize: rs(640, 480) }, // items/ZoneHandles.jsx:16
  archive: {
    move: true,
    zone: true,
    resize: rs(600, 200),
    nest: { accepts: () => true, layout: 'flow', carry: true },
    corner: r(28),
  },
  stroke: { move: true, resize: false, ...DW },
  sticker: { move: false, resize: false },
  frame: {
    move: true,
    zone: true,
    resize: rs(320, 220),
    nest: { accepts: [...FRAME_CARD_TYPES], layout: 'cells', carry: true },
    solid: true,
    corner: r(24),
  },
  linkset: {
    move: true,
    zone: true,
    resize: rs(360, 200, { autoHeight: true }),
    dock: { width: 420, view: 'compact' },
    nest: { accepts: (c) => !(ZONE_TYPES as readonly string[]).includes(c.type), layout: 'flow', carry: true },
    solid: true,
    corner: r(24),
  },
  // KIND.area is 160x120; items/ZoneHandles.jsx uses 240x160 (research 06 B.2 #39). The engine's value ships.
  // D-96, D-122: no top edge, the top corners size it; D-120: its own corner set.
  area: {
    move: true,
    zone: true,
    resize: rs(160, 120, { noEdges: ['n'] }),
    handles: { set: 'section' },
    nest: { accepts: () => true, layout: 'free', carry: true, geometric: true },
    corner: r(16),
  },
  edge: { move: false, resize: false },
  section: { move: true, resize: false },
  table: { move: true, resize: rs(320, 200), link: LINK, fold: FOLD_HEADER, ...DW, corner: r(16) },
  viz: { move: true, resize: rs(360, 260), link: LINK, fold: FOLD_HEADER, ...DW, corner: r(20) },
  calendar: { move: true, zone: true, resize: rs(840, 620), solid: true, corner: r(28) },
  doc: { move: true, resize: rs(260, 160), link: LINK, fold: FOLD_HEADER, ...DW, corner: r(20) },
  media: { move: true, resize: rs(160, 120, { aspect: 'keep' }), link: LINK, ...DW, corner: r(20) },
  // prompt: resize is listed in research 06 B.1 but prompt has no KIND entry; min from lab/glueBase.js MIN_W/MIN_H
  prompt: {
    move: true,
    resize: rs(160, 72),
    link: LINK,
    fold: FOLD_HEADER,
    ...DW,
    ports: { sides: ['w', 'e'] },
    corner: r(22),
  },
  player: { move: true, resize: rs(260, 160), link: LINK, fold: FOLD_HEADER, ...DW, corner: r(18) },
  web: { move: true, resize: rs(300, 300), link: LINK, fold: FOLD_HEADER, ...DW, corner: r(18) },
  testcard: { move: true, resize: rs(260, 300), link: LINK, fold: FOLD_BAR, ...DW, corner: r(28) },
  widget: {
    move: true,
    resize: rs(220, 140),
    link: LINK,
    fold: FOLD_HEADER, // `collapsed`
    ...DW, // a widget keeps its own width in a sidebar (lib/docking.js dockLayout)
    tabs: { max: Infinity }, // board/Board.jsx:961 canTab, flag widgets.tabs
    corner: r(24),
  },
  // task cards (board/Board.jsx:62 CARD_TYPES): handles only when linked today ('grab' in engine.js kindOfItem)
  note: { move: true, resize: false, link: LINK, fold: FOLD_HEADER, ...DW, corner: r(20) },
  result: { move: true, resize: false, link: LINK, fold: FOLD_HEADER, ...DW, corner: r(20) },
  link: { move: true, resize: false, link: LINK, ...DW, corner: r(40) },
  // image: research 06 B.1 lists aspect resize; no KIND entry (UNVERIFIED)
  image: { move: true, resize: rs(120, 80, { aspect: 'keep' }), link: LINK, ...DW, corner: r(20) },
  voice: { move: true, resize: false, link: LINK, ...DW, corner: r(20) },
  pagethumb: { move: true, resize: false, link: LINK, ...DW },
  slack: {
    move: true,
    resize: rs(300, 160, { autoHeight: true }),
    link: LINK,
    fold: FOLD_HEADER,
    dock: { width: 360 },
    corner: r(24),
  },
  conn: {
    move: true,
    resize: rs(300, 160, { autoHeight: true }),
    link: LINK,
    fold: FOLD_HEADER,
    dock: { width: 360 },
    corner: r(24),
  },
};

/**
 * Today's capabilities for a type as a function of the item, adding the field-based exceptions:
 * audio media does not link or get handles (engine.js kindOfItem, glueBase.js canJoin); a small sticky or a step does
 * not resize or hold steps; archived or dying items do nothing. Fields are read from `item.data` (legacy flat
 * fields land there through board/compat).
 */
export function parityCapsFor(type: string): (item: Item) => Capabilities {
  const base = PARITY_TABLE[type] || { move: true };
  return (item) => {
    const d = item.data || {};
    const caps: Capabilities = { ...base };
    if (d.dying || d.archived) return { move: false, resize: false };
    if (type === 'media' && d.kind === 'audio') {
      caps.link = false;
      caps.resize = false;
    }
    if (type === 'sticky' && (d.size === 'small' || item.parent)) {
      caps.resize = false;
      delete caps.nest;
    }
    return caps;
  };
}
