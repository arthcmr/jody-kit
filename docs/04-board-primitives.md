# 04. Board primitives

The board, and the one set of interaction primitives every widget shares. This is the heart of the kit and the answer to "a new widget should easily get resizing, docking, grouping and so on".

Sources: [research/06-interaction-primitives-analysis.md](research/06-interaction-primitives-analysis.md) (behavioral specs with exact constants and line numbers), [research/03b-engine-lab-detail.md](research/03b-engine-lab-detail.md) (the handles engine), [research/03-inventory-board-engine.md](research/03-inventory-board-engine.md).

## 1. What the research found

1. **The best interactions are already generic.** The "3 things need you" card is a mock item type (`testcard`, `cursors/TestCard.jsx`, marked "not part of Jody"). It behaves best only because it appears on every relevant type list. The hover, link, group and resize code is shared board code.
2. **Type lists are what hold other widgets back.** There are 39 of them across about 15 files: `CARD_TYPES`, `SIZABLE`, `RADIUS`, `canDock`, `canTab` in `Board.jsx`; `CONNECTABLE` in `lab/glueBase.js`; `KIND` in `cursors/engine.js`; `DOCKABLE` in `focus/dockOps.js`; `isCard` in `templates/frameOps.js` (duplicated in `Frame.jsx`); `NO_FOLD`, `NO_TOOLS` in `lab/LabLayers.jsx`; and more. Adding a widget today means editing many of them, and missing one is how a widget ends up without a behavior.
3. **The same behavior exists several times.** Four resize systems (engine, `BoxHandles`, `StickyHandles`, `ZoneHandles`) with different minimum sizes (area is 240x160 in one and 160x120 in another). Six separate "drop into a container" implementations. Three fold models. Two tab systems (one disabled).
4. **Each gold standard has one gap.** Links absorbs on drop but shows no highlight while you drag over it. Sub-note nesting is one level and only for stickies. Docking is limited to four types. Kanban cards can be dropped in but its columns cannot be added, removed or renamed.

## 2. The design in one picture

```
                     defineWidget({ type, render, caps })
                                   |
                            Widget registry            replaces all 39 type lists
                                   |
   +----------------+     +------------------+     +---------------------+
   | board/core     | <-- | board/react      | --> | board/handles       |
   | pure functions |     | Board, BoardItem |     | imperative overlay  |
   | geometry, glue |     | one pointer      |     | hover arcs, rings,  |
   | docking, drop, |     | session per      |     | cursors, previews   |
   | nesting, tabs  |     | board            |     | (lazy-loaded)       |
   +----------------+     +------------------+     +---------------------+
                                   |
                         Store interface (the app's data)
```

- **Widgets contain no interaction code.** A widget is its content component plus a declaration of what it can do.
- **One pointer session per board** decides what a gesture is (move, resize, link, dock, drop into, nest, tab). Widgets never fight over pointer events.
- **One overlay** draws all hover handles, rings, cursors and previews, so they look identical on every type.

## 3. The capability registry

```ts
interface Capabilities {
  move?:   boolean | { handle?: 'any' | 'header' };
  resize?: false | {
    min: Size; max?: Size;
    aspect?: 'free' | 'keep' | 'keep-on-shift';
    sides?: 'all' | Side[];
    autoHeight?: boolean;                 // height follows content until the user sets it
    reflow?: (item: Item, next: Box) => Op[];   // live re-layout of children (frame, links)
    noEdges?: Side[];                     // edges with no handle; their corners still resize (sections: ['n'])
  };
  link?:   false | { axes: Axis[]; cross?: boolean };   // link and group, ungroup
  fold?:   false | { height: number; look: 'bar' | 'header' };
  dock?:   false | { width?: number; view?: string };   // width omitted: the card's own, clamped to 280..480; view to switch to when docked
  tabs?:   false | { max: number };
  zone?:   boolean;                       // background container, never lifted
  drop?:   DropTarget;                    // accept things dragged in (section 6)
  nest?:   NestSpec;                      // own children with layout and rollup (section 7)
  ports?:  false | { sides: Side[] };     // connector arrows
  corner?: { radius: number | string };   // default reads the CSS radius
  handles?: { set?: 'card' | 'fold' | 'sticky' | 'section'; minZoom?: number };  // corner-handle set; zoom in percent below which sizing handles hide
  solid?:  boolean;                       // a zone that keeps the safe distance like a card (templates, Links, calendar)
}

interface WidgetDef<T extends Item = Item> {
  type: T['type'];
  title: string;                          // gallery, menus, tabs
  icon?: ComponentType;
  render: ComponentType<{ item: T; api: ItemApi<T> }>;
  caps: Capabilities | ((item: T) => Capabilities);
  kinds?: (item: T) => string[];          // what this item counts as when dropped elsewhere
  create?: (at: Point) => Partial<T>;     // default size and data, used by gallery and menus
  menu?: (item: T, api: ItemApi<T>) => MenuItem[];      // extra context menu entries
  bar?:  (item: T, api: ItemApi<T>) => BarControl[];    // extra selection bar controls
}

declare function defineWidget<T extends Item>(def: WidgetDef<T>): WidgetDef<T>;
```

Presets keep declarations short and consistent:

| Preset | Gives |
| :-- | :-- |
| `card({ min })` | move, resize, link on both axes, fold as a bar, dock at the card's own width (clamped to 280 to 480; a type can declare a width), tabs, hover handles, selection ring, context menu and selection bar entries |
| `zone({ min })` | background container behavior, edge resize with live re-flow, a drop target. Zones do not dock. Templates, Links and the calendar add `solid`; sections add `resize.noEdges: ['n']` and the section handle set |
| `note()` | sticky behavior: aspect resize with a minimum height of 84, nesting of steps, ports, the sticky handle set with sizing handles hidden below 76% zoom. No dock, no rotation |
| `media({ aspect })` | aspect-locked resize, link, dock at its own width |

`caps` may be a function of the item. That covers every field-based exception that lives in scattered conditions today: audio media does not link, a step sticky does not hold steps, a docked widget is not resized on the board.

### Adding a widget

```ts
import { defineWidget, card } from 'jody-kit/board';
import { CardFrame } from 'jody-kit/widgets';

export const Standup = defineWidget({
  type: 'standup',
  title: 'Standup',
  render: ({ item, api }) => (
    <CardFrame title="Standup" count={item.data.people.length}>
      {/* content only: no drag, resize, link or dock code */}
    </CardFrame>
  ),
  caps: {
    ...card({ min: { w: 300, h: 180 } }),
    drop: acceptKinds(['note'], (notes, at) => /* turn notes into rows */ []),
  },
});
```

That one declaration gives the widget hover handles, the selection ring, move with safe area and friction, resize with snapping, link and group with the join preview, ungroup, fold, docking with the dock preview, tabs, a context menu, a selection bar, keyboard and touch alternatives, an error boundary, and a place in the gallery. `npm run new:widget standup` scaffolds the file, a story and a test.

## 4. Interaction profiles

| Profile | Behavior | Used for |
| :-- | :-- | :-- |
| `unified` (default) | Every type gets every applicable capability, as in the matrix in section 10 | The kit's default, the playground, what jody-app should adopt |
| `parity` | Each type has exactly the capabilities it has in jody-app today | Regression proof against the current app; a safe first step when integrating |

A profile is only a different capability table for the built-in types. The engine is the same. Individual capabilities can also be switched per type or per item through `settings`, so the app can turn any of this on gradually.

## 5. Data contract

### 5.1 The kit never owns app data

```ts
interface BoardStore {
  getItem(id: string): Item | undefined;
  getOrder(): readonly string[];                 // z-order
  subscribe(listener: () => void): () => void;   // any change
  subscribeItem(id: string, listener: () => void): () => void;
  apply(txn: Txn): void;                         // the only way the kit writes
}

type Op =
  | { op: 'patch'; id: string; set: Partial<Item> }
  | { op: 'add'; item: Item }
  | { op: 'remove'; id: string }
  | { op: 'reorder'; ids: string[] };

interface Txn {
  ops: Op[];
  label: string;                       // "Move", "Resize", "Link cards": for undo UI
  undo: 'step' | 'merge' | 'none';     // one undo step per gesture
  source: 'user' | 'agent' | 'remote';
}
```

- `<Board store={store} widgets={[...]} />` is the main form. The app implements `BoardStore` over its own store, persistence, undo and sync. jody-app's `store/board.js` already has this shape (external store, per-field patches, `checkpoint`), so the adapter is thin.
- `createBoardStore(initial)` in the kit is a complete in-memory reference store with 60-step undo (ported from `store/board.js` with its tests). Stories, tests and the playground use it. An app may use it too and plug persistence into its `onTxn` hook.
- A controlled form, `<Board items={...} order={...} onChange={txn => ...} />`, wraps the same thing for small boards.

### 5.2 Gestures are transient, commits are single

During a gesture the kit does not write to the store. It moves DOM nodes with transforms and draws previews in the overlay. On release it applies **one** transaction. Today the app writes to the store on every pointer move and uses `checkpoint()` plus `record:false` to keep undo sane; one transaction per gesture replaces that and removes the per-frame store cost.

Code that needs live positions during a drag (minimap, live sharing) subscribes to `onGesture(frame)`, a stream of transient boxes, instead of reading the store.

A remote change that arrives mid-gesture is applied to the store as usual; the gesture is rebased on the new item box, or cancelled if the item was removed.

### 5.3 Item model and the legacy codec

The kit's item model names relations once:

| Relation | Kit field | jody-app fields today |
| :-- | :-- | :-- |
| Parent and children | `parent: { id, slot?, order? }` | `stepOf`, `inSet` + `setAt`, frame cell membership (`cellFree`), `archivedIn`, sticker `parent` |
| Link group | `glue: { g, ax, cross? }` | `glue` (same) |
| Dock | `dock: { side, col, row, w, h? }` | `pdock` + `dockW` + `dockH` |
| Fold | `fold: boolean` | `collapsed`, `labFold` |
| Tabs | `tab: { host, index }` | `host`, `tabs`, `tab`, `inTab` |
| Size set by the user | `sized: { w?, h? }` | `hSet`, `wSet` |

`jody-kit/board/compat` exports `fromLegacyItem` and `toLegacyItem`, pure and round-trip tested against seeded legacy fixtures. jody-app's stored data, sync and live sharing keep their current field names; the codec sits in the app's store adapter. No data migration is needed to adopt the kit.

## 6. Drop-into: one typed protocol

Generalizes the Kanban and Links behavior so any widget can accept things dragged into it.

```ts
interface DropTarget {
  accepts: (dragged: Item[], ctx: DropCtx) => boolean;       // usually by kind
  over?:   (dragged: Item[], at: Point, ctx: DropCtx) => DropPreview | null;
  drop:    (dragged: Item[], at: Point, ctx: DropCtx) => Op[];
  out?:    (item: Item, ctx: DropCtx) => Op[];               // cleanup on drag-out
}
interface DropPreview { rect?: Box; slot?: string | number; label?: string; tone?: 'accept' | 'done'; index?: number; }
```

| Step | Behavior (from the Kanban gold standard) |
| :-- | :-- |
| Hit test | The dragged card's middle point, against containers under it, topmost first |
| Preview | The target area gets a 16% tint and a ring, plus a pill that says where it will land ("Drop in Doing"). An insertion line shows the position when the target is an ordered list |
| Drop | The target returns operations: adopt as a child (Kanban, Links, Section), convert (Files turns a link card into a file row and removes the card), or place |
| Drag out | The target's `out` clears what it set (for example the faded look a card gets in Done) |
| Cancel | Esc or pointer cancel reverts; nothing is written |

Kinds make it typed: every item reports what it counts as (`['card', 'note']`, `['card', 'link']`, `['file']`), and external drags from outside the page (files, URLs, text) arrive as kinds too. `acceptKinds(['link', 'note'], handler)` is the helper most widgets use.

| Container | Today | In the kit |
| :-- | :-- | :-- |
| Kanban and other template frames | Cell hit test in `frameOps.js`; tint, ring and "Drop in X" pill; Done cell found by its label ("done" or "shipped") writes `faded` and `doneBy` | Same visuals. The Done column is marked by a column property, not by matching its label |
| Links | `settleSets` on pointer-up, no highlight during drag | Same absorb rule, **plus the highlight and an insertion line**. Preview fetch is the app's `fetchPreview` callback |
| Files widget | Converts link and media cards | Same, through `drop` |
| Section | Geometric (middle inside) | Same rule, plus the highlight |
| Calendar | Day hit test | Same, through `over` and `drop` with the day as the slot |
| Archive | Own code in `itemActions.js` | Same, plus the highlight |
| Sticky (steps) | Target is the parent box plus 12 px; 2.5 px accent ring and a dashed slot | Same visuals, through `nest` |
| Any new widget | Not possible without editing `Board.jsx` | Declare `drop` |

Inside ordered containers, a shared sortable primitive gives **reorder by drag** and **drag out to the board** with the same insertion line and parting animation (neighbors part in 220 ms, as docking does today). It is used by Kanban cells, Links, checklist and list widgets, the files widget and sub-notes.

## 7. Nesting: a generic parent and children model

Generalizes notes and sub-notes.

```ts
interface NestSpec {
  accepts: string[] | ((child: Item) => boolean);
  layout: 'stack' | 'flow' | 'cells' | 'free';
  maxDepth?: number;                          // default 1, as today
  rollup?: (children: Item[]) => Rollup;      // { done, total } and optional label
  carry: boolean;                             // children move with the parent
  cascadeDelete?: boolean;
  fold?: boolean;                             // hide children, keep the rollup visible
}
```

| Layout | Used by | Source of the algorithm |
| :-- | :-- | :-- |
| `stack` | Sub-notes: indented column on a connector line, with checkboxes | `board/steps.js`, `stepsCore.js` |
| `flow` | Links: tiles re-flow in order as the card resizes | `links/links.js` |
| `cells` | Kanban and templates: children belong to a column or cell | `templates/frameOps.js` |
| `free` | Section: children keep their positions and move with it | `board/areas.js` |

What every nested parent gets: the "0 of 3 done" progress bar and count, the fold chevron, the connector line (stack layout), Enter to add the next child, children carried on move, and a rollup the parent's own component can read through `api.rollup`. Section membership stays geometric by default (JK-16), so sections behave as today.

In the `unified` profile any card can hold sub-items in a `stack`: a link card with follow-up notes under it, a brief card with steps. The visuals are the sub-note visuals.

## 8. The other capabilities

### Hover, selection and handles

Ported from `cursors/engine.js` with its tuned values (`TUNED` in `lab/labState.js` is the source of truth; `BOARD_LAB.md` contradicts itself in places).

| Aspect | Value |
| :-- | :-- |
| Hit test order | docked windows, selected cards first, seams between linked cards, cards by z-order. Nothing rotates, so there are no rotate zones (JK-39) |
| Edge bands | From the Cursor lab preset v02 keyframes (D-93): outside 24, 14 and 24 px, inside 14 px, at the minimum zoom, at 100% and at the maximum, blended between; corner zones 44 px, 8 outside and 18 inside |
| Press | lifts the card by 1.8% over 150 ms, releases over 220 ms; corner arcs squeeze in 160 ms |
| Selection ring | width and gap keyed to zoom (defaults 4 and 3.5), one ring around a linked group or a dock stack |
| Cursors | the Figma-style glyph set, drawn in the overlay |
| Grey corners | shown at 60% zoom or less and on groups (D-91). Back since D-94: they follow the board lab rules only (the old hover-arcs switch is gone). Never on docked windows |
| Sticky handles | the sticky has its own corner set and shows no sizing handles below 76% zoom (`handles.minZoom`, D-100); the body is still hit |
| Section corners | a section has its own corner set, grey and held (`aGap 22`, `aExt -23.5`, `aGapHeld 3`, `aExtHeld -5.5`, D-120) and no top edge handle; its top corners still size it (D-122) |
| Handles layer | sits at z-index 54 (`--z-handles`), over the cards and under the bars, sidebars and panels; at 59 (`--z-handles-dock`) while the pointer is on a docked window's own handles. It is clipped round every docked window, rounded like the window (D-103, D-107) |
| Carried layer | a moving section, template, Links or calendar, and everything it carries, draw above the rest at `--z-carried` (5600, D-110) |

### Move

Drag starts after 4 px (6 px on parts marked no-drag). Cards keep a 24 px safe gap and push each other; pushing past a friction of 40 divided by zoom breaks through to link. Zones marked `solid` (templates, Links, the calendar) keep the same safe distance from cards and other zones when moved, and never link or break through (D-105). Holding a card within 48 px of the screen's edge pans the board (section 11). Grid snap is 8. Guides show while Shift is held. Cmd gives free movement.

### Resize

Starts after 2 px. Snaps and stops at the safe distance. Option resizes from the center; Shift keeps proportions. Resizing a linked group goes through the split solver (`lab/splits.js`), which also handles the seam between two linked cards and template lines. On a seam, the first card grows and the second keeps its size and is pushed along with everything past it; nothing extra is drawn for that default. Holding Cmd lets the second card give way (one grows, the other shrinks) and shows the line along the second card with an open lock (D-123). A section has no top edge handle; its top corners size it. Minimum sizes live in the widget declaration, one place instead of five. One undo step for a multi-item resize.

### Link, group, ungroup

The join preview is the dashed slot with a blue glow and a link pill; the dragged card scales to 0.85 and tilts 1.5 degrees; it settles in 260 ms and writes one transaction. Linked cards sit 8 px apart. To ungroup: drag a card 40 px out, Cmd-drag to tear it off, or Cmd-click a seam, which shows the broken-link pill. Option-click picks one card of a group.

### Dock

From `lib/docking.js` (moved to core with its tests), at 12424b6 (D-94, D-97, D-98, D-103).

| Aspect | Behavior |
| :-- | :-- |
| What docks | Any card, except stickies and anything that carries cards (sections, templates, the calendar, the planning matrix, the Archive), lines, stickers and children. A card declares it with `caps.dock`; a card without a window of its own is drawn in the sidebar at its own size by the same render function |
| Where | A card docks when dragged within 44 px of a screen edge. The outer quarters of an existing column make a new column. At most two columns, both sides together (`DOCK.maxCols`); past that a window can only stack, and the edges stop offering a new column |
| Width | The user's own size (`item.dock.w`, kept within 260 to 560), else the width the type declares (Links 420 with the compact view; Slack and connector cards 360), else the card's own width clamped to 280 to 480 (`dockWidthFor`). Docked windows stay resizable, 260 to 560 |
| Preview | Over the dock the held card already sits in its slot, smaller and tilted, as over a card's connect area. The gap between two docked windows is one drop place with one preview. Neighbors part in 220 ms |
| Stored | Side, column, row and width (`dock.w`); optionally switches the widget to a compact view and remembers the previous one. Docking takes a card out of its linked group |
| Undock | Dragging the header more than 5 px, or Float, puts the card back on the board at the nearest free spot, where it covers nothing (`floatOps`, `nearestFree`) |
| Docked window handles | A docked window has no grey corners, no corner handles and no bottom edge. One blue handle sits on the seam between stacked windows and follows the pointer along it. The side (width) handle runs the window's whole height, corners and the gaps beside seams included (D-98). Columns always fill the height (`columnHeights`) |

A dock stack resizes like linked cards (D-92). One `DockPanel` renders any registered widget when docked, so docking needs no per-widget code.

### Sections

A section is a zone that carries cards by position (JK-16). Since D-96, D-99 and D-100:

- **Drop-in placement.** A card dropped in from outside is placed beside a thing in the section (tops lined up) or under it (left edges lined up), in reading order, in the first such spot that is free, or in a new row under everything when none is (`placeIn`, `organizeOps`). What is already in the section never moves; the section grows when the new things need room and never shrinks. Linked cards are placed as one block, steps follow their task, and a locked section is left alone. Once inside, a card moves freely. On by default (`organizeOnDrop`); what you hold over a section shows the connect look.
- **Grip.** The top of a section is a strip, 40 px tall, that you hold to move it. A grip of two lines (26 px long, 5 px apart, 2 px thick, 20 px in from the left and 16 px down) shows from 59% zoom and follows the zoom a little (`gripFollow 0.15`). It is the `--grip` colour on a white section and the section's fill 35% darker (lighter on a dark fill) on a coloured one. Every grip value accepts 0 (JK-58).
- **Bar and name.** The selected section's bar always sits above it, and the name stays above the section at every zoom. A click on the empty inside selects the section; a drag there selects what is inside.

### Fold

One capability replaces the three versions. Two looks are kept so nothing changes visually: `header` (widgets collapse to their header with the chevron) and `bar` (cards fold to the 72 px bar the brief card uses).

### Tabs

The widget tabs system (`lib/tabs.js`, `widgets/tabOps.js`, D-33) becomes the single tabs capability: drop a card on another card's header to merge them into tabs, drag a tab out to split. Enabled for widgets by default, available to every card type by setting (JK-17). The disabled lab "card tabs" experiment is not ported.

### Ports and connector arrows

Sticky ports and prompt-node edges become one capability: ports on the sides of a card, drag from a port to create an arrow to another card. Arrow geometry is `media/edgeGeom.js`.

### Keyboard

Today there is no arrow-key nudge, select all, duplicate shortcut or zoom key. The kit's keymap keeps every existing shortcut from `keyboard.js` and adds:

| Keys | Action |
| :-- | :-- |
| Tab, Shift+Tab | Move focus between items in reading order |
| Arrows, Shift+arrows | Nudge by 8, by 80 |
| Option+arrows | Resize by 8 |
| Cmd+A, Cmd+D | Select all, duplicate |
| Cmd+G, Cmd+Shift+G | Link the selection, unlink |
| Cmd+plus, Cmd+minus, Cmd+0, Shift+1 | Zoom in, out, 100%, fit |
| Enter on a parent | Add the next child |
| Menu key or Shift+F10 | Context menu, which lists Link to, Dock left, Dock right, Put in, Fold |
| Esc | Cancel the gesture in progress, then clear selection |

The keymap is data the app can extend or override. Every pointer-only gesture has a context menu entry, so nothing needs a mouse.

### Touch

Desktop behavior does not change. On coarse pointers:

| Gesture | Action |
| :-- | :-- |
| One finger on the canvas, two fingers anywhere | Pan |
| Pinch | Zoom |
| Tap | Select |
| Long-press then drag | Move (with the same safe area, link, dock and drop-into logic) |
| Drag a handle on the selected item | Resize (handles are drawn larger, 44 px targets, only on the selection) |
| Tap the selection bar | Link, dock, fold, more |

### Agent cursor

`AgentCursor` is the Jody cursor (spring K=150, D=20.5, the arrow, the status pill and the tooltip) with an imperative handle: `moveTo(point | itemId)`, `click()`, `say(text)`, `setStatus(text)`, `hide()`. What drives it (the data-change feed, run events) stays in the app. Reduced motion makes it jump with a fade.

## 9. Porting the handles engine

`cursors/engine.js` is 2,152 lines of imperative code with DOM queries, capture-phase listeners and about 200 settings reads per frame. It is the highest-risk port. The plan is to keep it imperative (it is fast because it avoids React) and to split it along its real seams:

| Kit module | From the engine | Risk |
| :-- | :-- | :-- |
| `core/settings` | `DEF`, zoom keyframes, `blendAt`, preset codec | low (already tested) |
| `core/geometry` | local and world transforms, `zoneAt`, path builders, easing | low |
| `core/scaling` | size and stroke scaling by zoom and room | medium |
| `core/corners` | `figCorner`, `figSet`, `cornerArc` (closures inside the frame loop today) | medium to high |
| `core/resize` | the resize solver inside `dragMove`: aspect, minimums, snap, stops, multi-select | medium to high |
| `core/splits` | seam, cross, frame and dock splits | medium |
| `core/hitTest` | `findHover` and its ordering, driven by the registry instead of `KIND` | high (order-sensitive) |
| `handles/overlay` | the single SVG overlay, cursor glyphs, ring and state drawing | medium to high |
| `handles/controller` | listeners, the frame scheduler, `enable` and `dispose` | medium |

Changes made during the port: settings resolved once per frame into one object, geometry read from the store and a per-item cache instead of the DOM (the DOM is read only for corner radius, cached until resize), no `window` globals, a real `dispose()`, reduced motion honored.

### Golden tests: proving the port

Before any engine code is rewritten, a capture harness in the kit (`scripts/golden/`) loads the current engine's modules from `../jody-app/extension/src` **read-only** through a Vite alias, with a stubbed store and stubbed geometry, and records fixtures. Nothing is written to jody-app. The new core must reproduce them exactly:

1. **Hit-test tables.** A grid of pointer positions over fixture boards (single sticky, a doc, a linked row of three, a row with a cross card, a 2x2 template, a dock stack) at the minimum zoom, at 0.9 and at 1.35, giving zone and owner per position.
2. **Resize sequences.** Pointer-move sequences with Shift, Option and Cmd for each type and zone, snapshotting the patches.
3. **Splits.** Seam, cross, frame and dock splits over a sweep of deltas, locked and unlocked.
4. **Path strings.** The SVG `d` strings of corner arcs and handles for each corner set, zoom and card size.
5. **Cursor glyphs** for every state.
6. **Settings.** The keyframe blend table over zoom and preset round-trips.
7. **Animation timelines.** The hold state machine stepped at a fixed 16.67 ms.
8. **Agent cursor.** Seeded path samples and spring step response.

Golden fixtures are committed to the kit. After capture, the kit's tests no longer need jody-app on disk.

## 10. Capability matrix: today and unified

`Y` has it. `-` does not. `+` is **gained in the unified profile**. `opt` is available but off by default. Today's column values come from the type lists in the code; they were not each tested in a browser, which is one reason the `parity` profile and its tests exist.

| Type | Hover handles | Resize | Link and group | Fold | Dock | Tabs | Accepts drops | Reorder inside | Sub-items | Keyboard | Touch |
| :-- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Brief card ("3 things") | Y | Y | Y | Y | + | opt | + (notes become rows) | + | + | + | + |
| Data widgets (12) | Y | Y | Y | Y | Y | Y | Y for files, + for checklist, list, links | + | + | + | + |
| Connector card, Slack card | Y | Y | Y | Y | Y | opt | - | - | + | + | + |
| Task cards (note, result, link, image, voice, page thumb) | Y | + (handles only when linked today) | Y | Y, + for link and image | + | opt | - | - | + | + | + |
| Sticky | Y | Y | opt (kept out on purpose today, JK-15) | + | - (D-97: stickies never dock) | - | Y (steps) | Y | Y | + | + |
| Sub-note | Y | - | - | - | - | - | - | Y | opt (depth, JK-14) | + | + |
| Doc card | Y | Y | Y | Y | + | opt | - | - | + | + | + |
| Media card, player | Y | Y | Y (not audio) | + | + | opt | - | - | + | + | + |
| Prompt node | Y | Y | Y | Y | + | opt | Y (arrows) | - | - | + | + |
| Table card, chart card | Y | Y | Y | Y | + | opt | + (paste and file kinds) | n/a | - | + | + |
| Web window | Y | Y | Y | Y | + | opt | + (a link opens in it) | - | - | + | + |
| Links card | Y | Y | - (zone) | + | Y | + | Y, + highlight while dragging | Y, + insertion line | - | + | + |
| Kanban and template frames | Y | Y | - (zone) | - | - | - | Y | + | - | + | + |
| Section | Y | Y | - (zone) | + | - | - | Y, + highlight | - | Y (geometric) | + | + |
| Calendar | Y | Y | - (zone) | - | - (carries cards) | - | Y | - | - | + | + |
| Archive | Y | Y | - (zone) | + | - | - | Y, + highlight | - | - | + | + |
| Planning matrix | Y | Y | - | - | - | - | Y (quadrants) | - | - | + | + |
| Timer card, Music card (D-122) | Y | Y | - | Y (bar) | Y | - | - | - | - | + | + |

Visual rule for everything gained: it reuses an existing gold-standard visual. Corner arcs and the press squeeze from the brief card, the join slot, glow and pill for linking and for docking, the Kanban tint, ring and pill for every drop target, the sub-note bar, chevron and line for every nested parent. No new visual language is introduced.

Kept separate on purpose: the planning matrix (a custom zone widget with its own rules) and the different layout algorithms for cells and flow (they share the protocol, not the math). Rotation is not a capability any more: nothing turns, and a stored `rot` is ignored (JK-39). The dock column follows the app's rule (JK-30): stickies and the zones that carry cards do not dock, so the unified profile gains dock only where the app allows it.

## 11. Canvas basics

| Feature | Behavior | Source |
| :-- | :-- | :-- |
| Pan | Space or middle button drag, trackpad two-finger scroll (continues over cards with a 220 ms gap rule), the Pan tool | `Board.jsx`, `lib/camera.js` |
| Drag mode | `Board` prop `dragMode`. `'select'` (default): a click and drag on the empty board draws a selection band. `'pan'`: the drag moves the board, and Shift or Cmd selects instead. In both, a drag on the empty inside of a zone (section, template, Links, calendar) selects what is in it, and a click there selects an unlocked section. The select cursor (`--cursor-select`) shows there; in pan mode the empty board keeps the arrow and the closed hand shows only while dragging (D-96, D-108). The board root carries `data-drag-mode` | `lib/dragMode.js` (the kit takes it as a prop) |
| Mouse pan inertia | A mouse pan (pan mode, Space, the hand tool, the middle button) glides on after release and is stopped by any press or wheel. Defaults are Guile's tuned values: friction, glide 200 ms, top speed 8.4 px a ms, flick to start 0.3, boost 0.8, stops under 0.03, window 100 ms, hold 60 ms (`panInertia`, `pi*` settings, D-109, D-116). The curve (`piCurve: 'ease'`) is optional. Pure steps are in `board/core` (`startGlide`, `glideStep`, `releaseVelocity`) | `Board.jsx` `glide`, `labState.js` |
| Edge pan | Holding a card, or anything else you drag, within 48 px of the screen's edge pans the board, faster the further you push (0.3 to 3.6 px a ms over 160 px of push, curve 1.6). On by default (`dragEdge`). The kit is faster than the app (0.15 to 2.4) on the owner's request (JK-57). Pure functions `edgeSpeed`, `edgePanVelocity` | D-117 |
| Wheel mode | `Board` prop `wheelMode`. `'scroll'` (default): the wheel moves the board, Cmd or Ctrl zooms. `'zoom'`: a mouse wheel zooms at the pointer with or without Cmd, and Shift with the wheel moves the board. A trackpad always moves with two fingers and zooms with a pinch, and a list under the pointer still scrolls (`wheelIntent`, D-101, D-111) | `Board.jsx` wheel handler |
| Zoom | Cmd or Ctrl wheel and trackpad pinch (boost 2.5) around the pointer; range 40% to 150% as displayed (a scale of 0.9 is shown as 100%, maximum scale 1.35; constants in `lib/cameraMath.js`); animated zoom to fit, to 100%, to an item | `lib/camera.js`, `cameraMath.js`, `focus/fit.js` |
| Camera | Outside React: the transform is written straight to the world element, so pan and zoom render nothing. One camera per board instance. `--cam-z` is exposed so chrome such as the Section title keeps a constant screen size | `lib/camera.js` |
| Dot grid | Level-of-detail dots from the `--dot` tokens | `lib/grid.js` |
| Culling | Off-screen items are not rendered (new; today nothing is culled). Hit testing uses a spatial index in core | new |
| Marquee, multi-select | Band select with zone rules; Shift adds | `Board.jsx` |
| Guides and snapping | Alignment guides on Shift, grid snap 8 | `board/dragExtras.js` |
| Z-order | The `order` array; lifted items and overlays use the named layer ladder | `store/board.js`, engine |
| Clipboard | Copy, cut, paste, duplicate with the `application/x-jody-items` type; pasted text, links, images and files arrive as kinds through the app's handler. A copied sub-note pastes back into its thread, right under the one copied, and pasting again goes under the last pasted copy; dragged out, or copied with a copy-drag, it becomes a normal note (`PasteState`, `mainNoteOps`, D-94, D-95) | `board/clip.js`, `tasks/paste.js` |
| Centre | Double-clicking a card, or pressing C over it, puts it in the middle of the screen at 100%, or as close as fits; a linked card brings its row or column. With the pointer over no card, C centres the selection. Sticky notes and Text still edit on double-click, a card that handles its own double-click keeps it (`dblCenter`, D-106, D-109) | `Board.jsx` |
| Minimap | Canvas 2D overview with the view box. `MiniMap` is exported by `jody-kit/board`; `FullBoard` shows it only when asked (`minimap`), off by default (D-109, JK-59) | `board/MiniMap.jsx` |
| Mode transition | The Planning to Focus transition, with reduced-motion fallback | `focus/transition.js` |
| Boot paint | A plain-DOM painter that draws the board from a snapshot before React mounts | `board/bootPaint.js`, `lib/bootSnapshot.js` |
| Multiple boards | Supported (no singletons). The playground shows two boards side by side | new |
