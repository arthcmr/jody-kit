/**
 * Board contracts. Everything else in the board (core logic, React layer, handles overlay, items,
 * widgets) is written against these types. No DOM and no React types here: `render` and icon slots
 * are generic so the core stays framework-free.
 *
 * See docs/04-board-primitives.md.
 */

// ---------------------------------------------------------------------------------- geometry

export interface Point {
  x: number;
  y: number;
}
export interface Size {
  w: number;
  h: number;
}
/** A box in world units (the board's own coordinate space). */
export interface Box extends Point, Size {}

export type Axis = 'row' | 'col';
export type Side = 'n' | 'e' | 's' | 'w';
export type Corner = 'nw' | 'ne' | 'se' | 'sw';
/** A handle zone on an item: a side, a corner, or the body. */
export type Zone = Side | Corner | 'body';

/** Camera: `x`,`y` are the screen offset of the world origin in px, `z` is the scale. */
export interface Camera {
  x: number;
  y: number;
  z: number;
}

// ---------------------------------------------------------------------------------- items

/** Parent and children relation (sub-notes, Links members, Kanban cells, stickers). */
export interface ParentRef {
  id: string;
  /** Cell, column or named slot inside the parent. */
  slot?: string | number;
  /** Position among siblings in the same slot. */
  order?: number;
  /** True when the user placed the child by hand inside a cell (legacy `cellFree`). */
  free?: boolean;
}

/** Peer relation: cards linked side by side as one group. */
export interface GlueRef {
  /** Group id. */
  g: string;
  ax: Axis;
  /** True for a card that spans the cross axis of its group. */
  cross?: boolean;
}

/** A card docked to a sidebar, in screen space. */
export interface DockRef {
  side: 'left' | 'right';
  col: number;
  row: number;
  w: number;
  h?: number;
  /** View the widget had before docking switched it to its compact view. */
  prevView?: string;
}

export interface TabRef {
  /** Id of the item whose frame hosts the tab strip. */
  host: string;
  index: number;
  /** True for the tab currently shown. */
  active?: boolean;
}

/**
 * A board item. Geometry and relations are first-class fields; everything type-specific lives in
 * `data`. jody-app's legacy flat fields map through `board/compat`.
 */
export interface Item<D = Record<string, unknown>> {
  id: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  parent?: ParentRef;
  glue?: GlueRef;
  dock?: DockRef;
  tab?: TabRef;
  fold?: boolean;
  /** Dimensions the user set by hand (stops auto-height / auto-width). */
  sized?: { w?: boolean; h?: boolean };
  locked?: boolean;
  hidden?: boolean;
  /** Who made it: 'you', 'jody', or a name. */
  by?: string;
  /** Creation time, ms. */
  born?: number;
  data: D;
}

// ---------------------------------------------------------------------------------- transactions

export type Op =
  | { op: 'patch'; id: string; set: Partial<Omit<Item, 'id' | 'data'>>; data?: Record<string, unknown> }
  | { op: 'add'; item: Item; index?: number }
  | { op: 'remove'; id: string }
  /** Replace the z-order (bottom first), or move `ids` to the top when `to` is 'top'. */
  | { op: 'reorder'; ids: string[]; to?: 'top' | 'bottom' | 'replace' };

export interface Txn {
  ops: Op[];
  /** Human label for undo UI: "Move", "Resize", "Link cards". */
  label: string;
  /** 'step' = one undo step, 'merge' = fold into the previous step, 'none' = not undoable. */
  undo: 'step' | 'merge' | 'none';
  source: 'user' | 'agent' | 'remote';
}

/** The only thing the board needs from the app's data layer. */
export interface BoardStore {
  getItem(id: string): Item | undefined;
  /** Z-order, bottom first. Must return the same array instance until it changes. */
  getOrder(): readonly string[];
  /** Called on any change. */
  subscribe(listener: () => void): () => void;
  /** Called when one item changes or is removed. */
  subscribeItem(id: string, listener: () => void): () => void;
  /** The only way the board writes. */
  apply(txn: Txn): void;
  undo?(): void;
  redo?(): void;
  canUndo?(): boolean;
  canRedo?(): boolean;
}

// ---------------------------------------------------------------------------------- drop-into

export interface DropCtx {
  /** The container item receiving the drop. */
  target: Item;
  getItem(id: string): Item | undefined;
  /** Direct children of an item, in order. */
  childrenOf(id: string): Item[];
  /** Kinds an item counts as, from its widget definition (for example ['card','link']). */
  kindsOf(item: Item): string[];
  camera: Camera;
  settings: InteractionSettings;
}

export interface DropPreview {
  /** Area to highlight, in world units. Defaults to the whole target. */
  rect?: Box;
  slot?: string | number;
  /** Pill text, for example "Drop in Doing". */
  label?: string;
  tone?: 'accept' | 'done';
  /** Insertion index inside an ordered slot (draws the insertion line). */
  index?: number;
  /** Where to draw the insertion line, in world units. */
  line?: { x1: number; y1: number; x2: number; y2: number };
}

/** External content dragged or pasted from outside the board. */
export interface ExternalPayload {
  kinds: string[];
  text?: string;
  urls?: string[];
  files?: unknown[];
}

export interface DropTarget {
  /** Would this target take these items? */
  accepts(dragged: Item[], ctx: DropCtx): boolean;
  /** Preview while hovering. Return null to refuse at this point. */
  over?(dragged: Item[], at: Point, ctx: DropCtx): DropPreview | null;
  /** Operations to apply on drop (adopt, convert, place). */
  drop(dragged: Item[], at: Point, ctx: DropCtx): Op[];
  /** Cleanup when a child is dragged back out. */
  out?(item: Item, ctx: DropCtx): Op[];
  /** Accept content from outside the board (files, URLs, text). */
  external?(payload: ExternalPayload, at: Point, ctx: DropCtx): Op[] | null;
}

// ---------------------------------------------------------------------------------- nesting

export interface Rollup {
  done: number;
  total: number;
  label?: string;
}

export interface NestSpec {
  /** Child types, or a predicate. */
  accepts: string[] | ((child: Item) => boolean);
  /** stack = sub-notes column, flow = Links tiles, cells = Kanban columns, free = Section. */
  layout: 'stack' | 'flow' | 'cells' | 'free';
  /** Default 1. */
  maxDepth?: number;
  rollup?(children: Item[]): Rollup;
  /** Children move with the parent. */
  carry: boolean;
  cascadeDelete?: boolean;
  /** Children can be hidden while the rollup stays visible. */
  fold?: boolean;
  /** For 'free': membership is geometric (middle inside), not stored. */
  geometric?: boolean;
}

// ---------------------------------------------------------------------------------- capabilities

export interface ResizeCap {
  min: Size;
  max?: Size;
  aspect?: 'free' | 'keep' | 'keep-on-shift';
  sides?: 'all' | Side[];
  /** Height follows content until the user sets it. */
  autoHeight?: boolean;
  /** Live re-layout of children while resizing (frames, Links). */
  reflow?(item: Item, next: Box, ctx: DropCtx): Op[];
  /** Edges that offer no resize handle; their corners still resize. */
  noEdges?: Side[];
}

export interface Capabilities {
  move?: boolean | { handle?: 'any' | 'header' };
  resize?: false | ResizeCap;
  /** Link and group with other cards, and ungroup. */
  link?: false | { axes: Axis[]; cross?: boolean };
  fold?: false | { height: number; look: 'bar' | 'header' };
  /** Width when docked. Omitted: the card's own width, clamped to DOCK.autoMinW..DOCK.autoMaxW. */
  dock?: false | { width?: number; view?: string };
  tabs?: false | { max: number };
  /** Background container: pointer-through body, never lifted above cards. */
  zone?: boolean;
  drop?: DropTarget;
  nest?: NestSpec;
  ports?: false | { sides: Side[] };
  /** Corner radius in px, or a CSS variable name. Default reads the element's computed radius. */
  corner?: { radius: number | string };
  /**
   * Which corner-handle set the overlay draws, and the camera zoom (in percent, like `minz`) below which sizing handles
   * are hidden.
   */
  handles?: { set?: 'card' | 'fold' | 'sticky' | 'section'; minZoom?: number };
  /** A zone that keeps the safe distance from cards and other zones when moved; it never links or breaks through. */
  solid?: boolean;
}

export type CapName = Exclude<keyof Capabilities, 'corner' | 'zone' | 'handles' | 'solid'>;

/** A menu entry contributed by a widget or a capability. */
export interface MenuEntry {
  id: string;
  label: string;
  shortcut?: string;
  danger?: boolean;
  checked?: boolean;
  disabled?: boolean;
  /** Group heading or divider grouping key. */
  group?: string;
  run(): void;
}

/** What a widget's content component can do to its own item. */
export interface ItemApi<T extends Item = Item> {
  item: T;
  selected: boolean;
  editing: boolean;
  docked: boolean;
  folded: boolean;
  /** Resolved capabilities for this item under the active profile and settings. */
  caps: Capabilities;
  /** Direct children, in order. */
  children: Item[];
  rollup?: Rollup;
  /** Patch this item's `data`. One undoable step unless `undo` says otherwise. */
  update(data: Partial<T['data']>, opts?: { label?: string; undo?: Txn['undo'] }): void;
  /** Patch geometry or relations of this item. */
  patch(set: Partial<Omit<Item, 'id' | 'data'>>, opts?: { label?: string; undo?: Txn['undo'] }): void;
  /** Apply arbitrary ops (add children, remove, reorder). */
  apply(ops: Op[], label: string): void;
  remove(): void;
  select(): void;
  setEditing(on: boolean): void;
  toggleFold(): void;
  /**
   * Docks this item at `side` by the board's own rules (the column limit, the dock width, the docked view): the same
   * path a drag to the edge takes. Does nothing where the item cannot dock or no column is free.
   */
  dock(side: 'left' | 'right'): void;
  /** Floats this docked item back onto the board, at the nearest spot where it covers nothing. */
  undock(): void;
}

/**
 * A widget declaration. `R` is the render component type and `I` the icon type, kept generic so
 * the core has no React dependency. `board/react` narrows them.
 */
export interface WidgetDef<T extends Item = Item, R = unknown, I = unknown> {
  type: T['type'];
  /** Shown in the gallery, menus and tabs. */
  title: string;
  icon?: I;
  /** Gallery category. */
  category?: 'notes' | 'containers' | 'widgets' | 'connectors' | 'media' | 'data' | 'jody' | 'other';
  render: R;
  caps: Capabilities | ((item: T) => Capabilities);
  /** What this item counts as when dropped on a container. Default ['card']. */
  kinds?(item: T): string[];
  /** Default size and data for a new item. */
  create?(at: Point): Partial<Omit<T, 'id' | 'type'>>;
  /** Extra context menu entries. */
  menu?(api: ItemApi<T>): MenuEntry[];
  /** Capabilities under the 'parity' profile (today's jody-app behavior). Defaults to `caps`. */
  parityCaps?: Capabilities | ((item: T) => Capabilities);
}

export type Profile = 'unified' | 'parity';

// ---------------------------------------------------------------------------------- settings

/**
 * Tunable interaction constants. Defaults are jody-app's shipped values (TUNED in lab/labState.js
 * and DEF in cursors/settings.js). `core/settings.ts` owns the full default object; extra keys from
 * the engine's settings live under `look`.
 */
export interface InteractionSettings {
  profile: Profile;
  /** Grid snap in world units (8). */
  grid: number;
  /** Drag starts after this many px (4); 6 on no-drag parts. */
  dragStart: number;
  dragStartLate: number;
  /** Resize starts after this many px (2). */
  resizeStart: number;
  /** Gap kept between cards while dragging (24). */
  safeGap: number;
  /** Push-through friction, divided by zoom (40). */
  friction: number;
  /** Gap between linked cards (8). */
  joinGap: number;
  /** Distance a card must be pulled out of its group to unlink (40). */
  unlinkPull: number;
  /** Distance from a screen edge that triggers docking, px (44). */
  dockEdge: number;
  /** Default docked width (420). */
  dockWidth: number;
  /** Extra margin around a parent that still counts as "drop to nest" (12). */
  nestMargin: number;
  /** Press lift scale (1.018) and timings in ms (150, 220). */
  liftScale: number;
  liftIn: number;
  liftOut: number;
  /** Settle animation after a drop, ms (260). */
  settle: number;
  /** Neighbors part animation, ms (220). */
  part: number;
  /** Zoom limits as scales, and the scale shown as 100%. */
  minZoom: number;
  maxZoom: number;
  fullZoom: number;
  /** Pinch multiplier (2.5). */
  pinchBoost: number;
  /** Capability switches by name, applied on top of the profile. */
  enable: Partial<Record<CapName, boolean>>;
  /** Per-type capability switches, for example { sticky: { link: true } }. */
  enableByType: Record<string, Partial<Record<CapName, boolean>>>;
  /** Touch: larger handles on the selection, long-press drag. */
  touch: boolean;
  /** Skip rendering items outside the viewport. */
  cull: boolean;
  /** Maximum nesting depth allowed by settings (1). */
  maxNestDepth: number;
  /** Handles, cursors and hover look values from the engine (keyed as in jody-app). */
  look: Record<string, number | string | boolean>;
}

// ---------------------------------------------------------------------------------- gestures

/** Transient frame emitted during a gesture (nothing is written to the store until release). */
export interface GestureFrame {
  kind: 'move' | 'resize' | 'split' | 'band';
  /** Item boxes as currently previewed. */
  boxes: Record<string, Box>;
  intent: Intent | null;
}

/** What releasing the pointer would do right now. */
export type Intent =
  | { kind: 'join'; targetId: string; side: Side; slot: Box }
  | { kind: 'dock'; side: 'left' | 'right'; col: number; row: number; rect: Box }
  | { kind: 'drop'; targetId: string; preview: DropPreview }
  | { kind: 'nest'; parentId: string; index: number; slot: Box }
  | { kind: 'tab'; hostId: string; index: number }
  | { kind: 'unlink'; ids: string[] };
