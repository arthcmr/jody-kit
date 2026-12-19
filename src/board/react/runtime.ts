/**
 * The board runtime contract. One instance per <Board>. It is what the handles overlay, the dock
 * sidebars, the minimap, the selection bar, the context menu and app chrome talk to. The board
 * (Board.tsx and its pointer session) implements it; everything else only consumes it.
 *
 * Written by the lead. Implementers may add optional members but must not rename or remove any.
 */
import type {
  Box,
  BoardStore,
  Camera,
  Capabilities,
  Corner,
  GestureFrame,
  Intent,
  InteractionSettings,
  Item,
  ItemApi,
  MenuEntry,
  Point,
  Side,
  Txn,
} from '../core/types';
import type { AnyWidgetDef } from './defs';
import type { HeldFx } from './itemStyle';

/** Board tools, as in jody-app's dock. */
export type Tool = 'select' | 'pan' | 'draw' | 'sticky' | 'section' | 'text';

/** What the pointer is over. */
export type Hit =
  | { kind: 'item'; id: string; zone: Side | Corner | 'body'; corner?: Corner }
  /** The seam between two linked cards, or a template line (resizes both neighbors). */
  | { kind: 'seam'; group: string; a: string; b: string; axis: 'row' | 'col'; rect: Box }
  /** A docked window (screen space). */
  | { kind: 'dock'; id: string; zone: Side | Corner | 'body' }
  | { kind: 'port'; id: string; side: Side };

export type Phase = 'idle' | 'hover' | 'press' | 'drag' | 'resize' | 'split' | 'band' | 'pan' | 'wire' | 'draw';

export interface Modifiers {
  shift: boolean;
  alt: boolean;
  meta: boolean;
  space: boolean;
}

export interface GuideLineView {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind?: 'edge' | 'center' | 'gap';
}

/** Everything transient about the current interaction. Never stored. Replaced, not mutated. */
export interface SessionState {
  /**
   * 'hover' while idle with something under the pointer; 'press' from pointer down on an item or seam until the drag,
   * resize or split starts (or the click ends); then the gesture's phase; 'idle' again after release or cancel.
   */
  phase: Phase;
  tool: Tool;
  hover: Hit | null;
  /**
   * What the gesture started on. Set on pointer down: the body hit (`zone: 'body'`) for a body press (select / move,
   * and the touch long-press when it lifts), the handle's hit (side or corner zone, or the seam) for a resize
   * or split press. Null for empty canvas (marquee), pan, draw and creation tools. Cleared on release, cancel
   * (Esc, pointercancel) and when the gesture cannot start. The overlay squeezes and lifts the handles only when
   * `pressed.zone === 'body'`, and the board lifts the card by the same rule (liftScale x held).
   */
  pressed: Hit | null;
  selection: readonly string[];
  /** Item being text-edited, if any. */
  editing: string | null;
  /**
   * Keyboard focus ring target (Tab navigation). Without an overlay the board outlines the focused and selected items
   * itself; with one (`overlay`) it draws nothing and the overlay draws `data-jk-part="focus-ring"`.
   */
  focused: string | null;
  /**
   * Items taking part in the gesture, with their previewed boxes (world units). Over a slot (join, dock, step, section)
   * the held cards are drawn smaller and leaning as `heldFx` says.
   */
  boxes: Readonly<Record<string, Box>>;
  /** What releasing would do. */
  intent: Intent | null;
  guides: readonly GuideLineView[];
  /** Marquee, in world units. */
  band: Box | null;
  /** Pointer in screen px relative to the board root. */
  pointer: Point;
  modifiers: Modifiers;
  /** True while the last input was touch or pen (coarse). */
  touch: boolean;
  /** 0..1 press-and-hold progress for the lift animation. */
  held: number;
  // ---- optional members added by the board implementation
  /**
   * True while a handles overlay is registered. The board's plain fallbacks are then off: no selection outline, no focus
   * outline, no native resize cursors, no band and no guides (the overlay draws them).
   */
  overlay?: boolean;
  /** Freehand stroke being drawn with the draw tool, world points. Drawn by the board (overlay or not); the overlay ignores it. */
  draft?: readonly (readonly [number, number])[] | null;
  /** Box being drawn with a creation tool (section, sticky, text), world units. Drawn by the board; the overlay ignores it. */
  creating?: Box | null;
  /** A context menu was asked for (menu key, Shift+F10, right click): ids and a screen point relative to the root. */
  menu?: { ids: readonly string[]; at: Point } | null;
  /** While a dock intent is shown: where the other docked windows part to, screen px, by id. */
  dockLayout?: Readonly<Record<string, Box>> | null;
  /** Neighbours parting for an insert between linked cards: their previewed boxes, world units. */
  parted?: Readonly<Record<string, Box>> | null;
  /** Items in the gesture (the carried set while dragging, the resized set while resizing). */
  active?: readonly string[];
  /**
   * The held card's look over a slot while a join, dock, step or section intent is shown (null otherwise): the board
   * draws it on the card's body, the overlay on its handles, from this one value.
   */
  heldFx?: HeldFx | null;
}

export interface CameraApi {
  get(): Camera;
  /** Set immediately (no React render). */
  set(next: Camera): void;
  animateTo(next: Camera, ms?: number): void;
  /** Subscribe to camera changes (called at most once per frame). */
  subscribe(listener: () => void): () => void;
  screenToWorld(p: Point): Point;
  worldToScreen(p: Point): Point;
  zoomTo(z: number, around?: Point): void;
  zoomBy(factor: number, around?: Point): void;
  /** Fit everything, or the given box, in view. */
  fit(box?: Box, opts?: { padding?: number; maxZoom?: number; animate?: boolean }): void;
  /**
   * Put one item, or the box around several, in the middle of the viewport (D-105, D-106, D-109). `zoom`: a camera
   * scale (clamped to the zoom limits), or 'fit' to show all of them at most at 100% (`settings.fullZoom`, as the app's
   * C key and double-click do); omitted, the zoom stays. Animated unless `animate` is false or motion is reduced.
   */
  centerOn(ids: string | readonly string[], opts?: { zoom?: number | 'fit'; animate?: boolean }): void;
  /** Zoom as displayed (scale 0.9 shows as 100). */
  label(): number;
  /** Size of the board viewport in px. */
  viewport(): { w: number; h: number };
}

export interface BoardRuntime {
  readonly store: BoardStore;
  readonly settings: InteractionSettings;
  readonly camera: CameraApi;
  /** The board's root element (pointer capture, overlay mount). Null before mount. */
  readonly root: HTMLElement | null;

  // ---- registry
  defOf(type: string): AnyWidgetDef | undefined;
  widgets(): readonly AnyWidgetDef[];
  /** Capabilities of an item under the active profile, settings and item state. */
  capsOf(item: Item): Capabilities;
  kindsOf(item: Item): string[];

  // ---- session
  getState(): SessionState;
  /** Called when the session state object is replaced (may be every frame during a gesture). */
  subscribe(listener: () => void): () => void;
  /** Transient frames during a gesture, for the minimap or live sharing. */
  onGesture(listener: (frame: GestureFrame | null) => void): () => void;

  // ---- geometry
  /** The wrapper element of an item (`[data-jk="board-item"][data-id]`), if rendered. */
  elementFor(id: string): HTMLElement | null;
  /** Current box of an item: the transient box during a gesture, else the stored one. World units. */
  boxOf(id: string): Box | null;
  /** Corner radius of an item in px (from caps.corner or the computed style, cached). */
  radiusOf(id: string): number;
  /** Hit test in screen px relative to the root. */
  hitTest(p: Point): Hit | null;
  /** Ids in z-order, bottom first, of items rendered on the canvas (not docked, not tabbed away). */
  canvasOrder(): readonly string[];
  dockedIds(side?: 'left' | 'right'): readonly string[];

  // ---- actions (each is one undoable transaction unless noted)
  select(ids: readonly string[], opts?: { add?: boolean; toggle?: boolean }): void;
  clearSelection(): void;
  setTool(tool: Tool): void;
  setEditing(id: string | null): void;
  apply(txn: Txn): void;
  /** Add an item of a type at a world point (uses the widget's `create`). Returns its id. */
  add(type: string, at?: Point, init?: Partial<Item>): string;
  remove(ids: readonly string[]): void;
  duplicate(ids: readonly string[]): string[];
  nudge(ids: readonly string[], dx: number, dy: number): void;
  bringToFront(ids: readonly string[]): void;
  link(ids: readonly string[]): void;
  unlink(ids: readonly string[]): void;
  dock(id: string, side: 'left' | 'right'): void;
  undock(id: string, at?: Point): void;
  toggleFold(id: string): void;
  copy(): void;
  cut(): void;
  paste(at?: Point): void;
  undo(): void;
  redo(): void;
  /** Cancel the gesture in progress without writing anything. */
  cancel(): void;

  // ---- per item
  /** The ItemApi handed to a widget's render component. */
  apiFor<T extends Item = Item>(item: T): ItemApi<T>;
  /** Context menu entries for the current selection (capabilities + widget + app entries). */
  menuFor(ids: readonly string[]): MenuEntry[];

  // ---- optional members added by the board implementation
  /**
   * A handles overlay announces itself: the board turns off its plain fallbacks (selection outline, native resize
   * cursors). Returns the function that unregisters it.
   */
  registerOverlay?(): () => void;
  /** Run a keymap action by name (see DEFAULT_KEYMAP). Returns false when the action is unknown or does nothing. */
  run?(action: string): boolean;
  /** Ask for the context menu of `ids` at a screen point relative to the root (sets SessionState.menu). */
  openMenu?(ids: readonly string[], at?: Point): void;
  closeMenu?(): void;
  /** Move keyboard focus to an item (Tab order) and select it. */
  focusItem?(id: string | null): void;
  /** Add the next child under a nesting parent (Enter). Returns its id. */
  addChild?(parentId: string): string | null;
  /** Put the items in a new section of type `toolTypes.section`. Returns its id. */
  wrapInSection?(ids: readonly string[]): string | null;
  /** Docked items as windows with their screen rects (dock layout), for the dock sidebars. */
  dockRects?(): Readonly<Record<string, Box & { side: 'left' | 'right' }>>;
}

/** Props the handles overlay and other board layers receive. */
export interface BoardLayerProps {
  runtime: BoardRuntime;
}

/** App-supplied callbacks for things the kit must not do itself. */
export interface BoardCallbacks {
  /** System clipboard write. Default: in-memory clipboard. */
  writeClipboard?(payload: { text: string; data: string; mime: string }): void | Promise<void>;
  readClipboard?(): Promise<{ text?: string; data?: string } | null> | { text?: string; data?: string } | null;
  /** Content pasted or dropped from outside the page. Return ops-producing items or nothing. */
  onExternal?(payload: { kinds: string[]; text?: string; urls?: string[]; files?: File[] }, at: Point): void;
  /** Extra context menu entries. */
  menu?(ids: readonly string[]): MenuEntry[];
  /** Open the app's details / focus view for an item. */
  onOpen?(id: string): void;
  onSelectionChange?(ids: readonly string[]): void;
  onCameraChange?(camera: Camera): void;
  onGesture?(frame: GestureFrame | null): void;
  /** Reported when a widget's render throws. */
  onItemError?(id: string, error: unknown): void;
  /** A context menu was asked for (menu key, Shift+F10, right click). `at` is screen px relative to the board root. */
  onContextMenu?(ids: readonly string[], at: Point): void;
}
