# 03. Inventory of the board engine (jody-app)

Source root: `/Users/arthcmr/AIWorkspace/Coding/Jody/jody-app/extension/src` (paths below are relative to it). Ignored: `extension/dist`, `.backup-before-boardlab-2026-12-16`. Written Dec 18, 2026 PT. Read-only research; nothing in jody-app was modified.

Confidence legend: items marked **(skimmed)** were only partly read (head, exports, structure). Items marked **(uncertain)** are inferences. Line numbers are from the files as read on Dec 18.

Out-of-scope neighbours the engine imports and a kit must abstract: `newtab/focus/state.js` (boardOf, pageOf, currentBoard, onBoard, mode, hideShy, logEvent), `focus/ContextMenu.jsx`, `focus/itemActions.js`, `focus/dockOps.js`, `focus/panels.js`, `templates/frameOps`, `media/edgeGeom` and `media/Edges.jsx`, `tasks/*` (Cards.jsx, paste.js), `widgets/WidgetView`, `shared/data`, `shared/bus.js`.

---

## 0. Per-file inventory

Kind: C = React component, H = hook, L = pure logic, S = store, CSS, E = imperative DOM engine. Tests: Y = a test file exists, N = none.

### 0.1 newtab/board

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| board/Board.jsx | 1314 | C + E (pointer engine) | `Board` (default), `Item`, `Guides`, `marqueeHits`, `areaAt` | store/board, lib/camera, lib/ui, lib/flags, lib/docking, focus/state, lab/*, items/*, cursors (lazy), localStorage (`jody.pinchSpeed`), window globals, `document.querySelector('.board-root')` | N |
| board/MiniMap.jsx | 161 | C (canvas 2D) | `MiniMap` | lib/camera (`onUserCam`), store/board, flag `canvas.minimap` | N |
| board/areas.js | 210 | L | `wrapInArea`, `tidyArea`, area helpers | store/board (`checkpoint`, `updateItems`) | N |
| board/bootPaint.js | 344 | L (plain DOM painter) | `paintBoot` | lib/bootSnapshot, lib/camera, lib/grid; no React | N |
| board/clip.js | 135 | L | `gather`, `onCopy`, `clipOf`, `pasteClip`, `nearestFree` | store/board, clipboard API, MIME `application/x-jody-items` | N |
| board/dragExtras.js | 201 | L | `makeSnapper`, `copyInPlace`, guide helpers | store/board, lib/ui `guideLines`, DOM (`.board-root`) | N |
| board/pack.js | 46 | L | pack/layout helper | none | Y (pack.test.js, 37) |
| board/place.js | 101 | L | placement helpers (find a free spot) | store/board, geom | N |
| board/steps.js | 148 | L | `layout`, `slot`, step helpers | store/board | Y (steps.test.js, 52) |
| board/stepsCore.js | 60 | L | pure half of steps | none | Y (via steps.test.js) |

### 0.2 newtab/items

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| items/Sticky.jsx | 341 | C | `MainSticky`, `SmallSticky`, `AddStep`, `DropSlot`, `FoldButton`, `LinkOut`, `Face`, `TextEditor` | store/board, lib/ui, steps | N |
| items/stickyText.js | 44 | L | `FONTS` (sans, serif, mono, hand), `SIZES` (14/18/24/32/44) | none | N |
| items/StickyActions.jsx | 76 | C | `StickyActions` | store, quadrant action list | N |
| items/stickyActionList.js | 18 | L | per-quadrant action list | none | Y (20 lines) |
| items/BoxHandles.jsx | 79 | C | `BoxHandles` | resize.js, ui | N |
| items/StickyHandles.jsx | 104 | C | `StickyHandles` | store, ui | N |
| items/ZoneHandles.jsx | 227 | C | `ZoneHandles` | store, dragExtras, camera | N |
| items/resize.js | 38 | L | `resizeBox` | none | N |
| items/Area.jsx | 112 | C | `Area` | store, ui, areas | N |
| items/Frame.jsx | 108 | C | `Frame` | store, templates/frameOps | N |
| items/Matrix.jsx | 96 | C | `Matrix` (plan quadrants) | store, geom | N |
| items/Sticker.jsx | 128 | C | `Sticker` | store (parent/dx/dy), tasks | N |
| items/Stroke.jsx | 14 | C | `Stroke` | none | N |
| items/Text.jsx | 9 | C | `Text` (wraps TextEditor) | Sticky | N |
| items/DocCard.jsx | 36 | C | `DocCard` | store | N |
| items/ArchiveZone.jsx | 22 | C | `ArchiveZone` | focus/itemActions | N |

### 0.3 newtab/lab

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| lab/glueBase.js | 41 | L | glue constants (JOIN_GAP 8, MIN_W/MIN_H) | none | N |
| lab/glue.js | 294 | L | `canJoin`, `CONNECTABLE`, `watchGroups`, `unlinkAll`, join/detach | store, labState, DOM | N |
| lab/cardTabs.js | 121 | L | card tabs (`tabg`/`tabi`/`tabOn`, MAX_TABS 2), `watchTabs` | store, labState | N |
| lab/parting.js | 37 | E | parting (CSS translate of cards past an insert spot) | DOM | N |
| lab/dragAssist.js | 363 | E/L | join zones, friction, safe area, reach | store, DOM, labState | N |
| lab/splits.js | 382 | L/E | `seamSplit`, `crossSplit`, `frameSplit`, `dockSplit` | store, DOM | Y (splits.test.js, 12) |
| lab/StickyPorts.jsx | 162 | C | sticky ports that create `edge` items | store, media/edgeGeom | N |
| lab/labState.js | 221 | S | lab settings (`jody.boardlab.v1`), `TUNED`, `lab()`, subscribe | localStorage | N |
| lab/LabLayers.jsx | 755 | C **(skimmed)** | `JoinPreview`, `JoinZones`, `TabRow`, `toggleFold`, `canFoldItem`, `LabBarButtons`, `ItemTools`, `openFocus`, `closeFocus`, `FocusLayer` | store, labState, window globals (`__jdPutVars`, `__jdPutStore`, `__jdFocusKey`, `__jdFarOn`) | N |
| lab/LabPanel.jsx | 539 | C **(skimmed)** | `LabPanel` (Board lab, Handles, Hover & hold) | dialpanel, labHints, localStorage backup | N |
| lab/dialpanel.js | 589 | E **(skimmed)** | vendored DialKit-style panel | DOM, localStorage | N |
| lab/labHints.js | 608 | E **(skimmed)** | `decorate` (SVG hover pictures) | DOM | N |

### 0.4 newtab/cursors

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| cursors/engine.js | 2152 | E | `enable`, `disable`, KIND table, hover/drag/resize/rotate/seam/dock | store, camera, ui, flags, DOM (`[data-id]`, getBoundingClientRect), `window.__jdHandlesOff`, `import.meta.hot.decline()`, localStorage (`jody.cursors.v1`). Head, KIND table, findHover, drag start/move, onDown/enable/disable read. `frame()` draw loop (1087-1450) and drawZones/drawStates **(skimmed)** | N |
| cursors/glyphs.js | 9 | L | `CUR` (Figma glyph table) | none | N |
| cursors/index.js | 28 | L | bootstrap/lazy entry | engine, panel | N |
| cursors/settings.js | 203 | L/S | keyframed settings by zoom (`KP`, `blendAt`) | localStorage | Y (63) |
| cursors/panel.js | 572 | E **(skimmed)** | shadow-root cursor lab panel (flag `cursors.lab`, default false) | DOM, localStorage | N |
| cursors/presetFile.js | 254 | L | file-based presets (File System Access API) | IndexedDB (folder handle), FS Access API | Y (36) |
| cursors/timeline.js | 218 | L **(skimmed)** | timeline/keyframe helper | none | N |
| cursors/TestCard.jsx | 275 | C **(skimmed)** | `testcard` item, variants default/state/buttons/credit/flight | store | N |
| cursors/addTestCard.js | 18 | L | adds a testcard | store | N |
| cursors/cmdIcon.js | 2 | L | icon constant | none | N |

### 0.5 newtab/jody (the AI cursor)

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| jody/cursor.js | 271 | E | `CursorEngine` (spring, bezier, minimum-jerk), `useCursorUI` | DOM, rAF, tiny store | Y (jody.test.js, 68, shared) |
| jody/player.js | 73 | L | moves the cursor to items with `by:'jody'` and fresh `born`/`anim` | store, cursor | Y |
| jody/events.js | 29 | L | maps `run.progress` to a status pill | bus | Y |
| jody/ask.js | 82 | L | sends prompts, streams bubbles | `bus.request`, ui | Y |
| jody/answer.js | 19 | L | question stickers | store | Y |
| jody/speech.js | 67 | L | Web Speech API wrapper | window.SpeechRecognition | Y |

### 0.6 newtab/store

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| store/board.js | 417 | S | `diffFields`, `createBoardStore`, `board` + actions (see section 10) | persistence adapter via runtime | Y (215) |
| store/persistence.js | 224 | S adapter | `createPersistence({db})`, `createLocalPersistence`, `migrateLocalToDb` | shared/data (IndexedDB), BroadcastChannel `jody-data`, localStorage, `storage` event | Y (idb test 87) |
| store/runtime.js | 11 | L | runtime holder | none | N |
| store/openPersistence.js | 27 | L | picks IndexedDB (4 s timeout) or localStorage | `chrome.runtime.id` | N |
| store/snapshotWriter.js | 29 | L | writes the boot snapshot | lib/bootSnapshot | N |
| store/fakeDb.js | 29 | L (test) | in-memory db | none | N |

### 0.7 newtab/design

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| design/DesignChrome.jsx | 351 | C **(skimmed)** | design system panel (Design area only) | designVars, designFile | N |
| design/designFile.js | 177 | L | file-based design presets | IndexedDB handle, FS Access API | Y (21) |
| design/fade.js | 48 | L | fade helper | DOM | N |
| design/linkHint.js | 46 | E | link hint | DOM | N |
| design/seed.js | 202 | L | seed board for design area | store | Y (10) |
| design/seedLayout.js | 22 | L | layout of seed | none | N |
| design/zoneHover.js | 51 | E | `data-zhov` hover for zones | DOM | N |

### 0.8 newtab/record

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| record/recorder.js | 710 | E **(skimmed)** | screen/PiP recorder | Document PiP, speech, `chrome.runtime`, `chrome.scripting`, `chrome.tabs` | N |
| record/ink.js | 183 | E **(skimmed)** | page ink injection | `chrome.scripting.executeScript` | N |
| record/recState.js | 6 | S | recording state | ui | N |

### 0.9 lib

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| lib/camera.js | 101 | S (external store) | `useCam`, `getCam`, `setCam`, `animateCam`, `clampCam`, `userCam`, `setCamBounds`, `setCamRoom`, `fitRect`, `cameraMoved`/`markCameraMoved`, `onUserCam` | flags, cameraMath | N |
| lib/cameraMath.js | 35 | L | `MIN_Z`, `FULL_Z`, `MAX_Z`, `minZ`, `fitCamera`, label | flags | N |
| lib/geom.js | 171 | L | rect, zoneOf, quadrants | none | Y |
| lib/grid.js | 33 | L | `GRID`, `gridStyle`, `gridLevel` | none | Y |
| lib/docking.js | 137 | L | `DOCK`, `FLOAT`, `dockLayout`, `dockTarget`, `applyDock`, `undock`, `previewRect`, `columnHeights`, `columnsToDock` | none | Y |
| lib/path.js | 12 | L | path helper | none | N |
| lib/colors.js | 65 | L | color tables | none | Y |
| lib/designVars.js | 159 | L | `DESIGN_KEY` (`jody.design.v1`), `DESIGN_DEF`, `BUILTIN_SIZES`, `applyDesignVars`, `sizeHook` | localStorage, DOM | Y |
| lib/typeIn.js | 38 | L | early key buffer `__jodyEarlyKeys` | window | Y |
| lib/ui.js | 121 | S | `createStore`, selection, editing, tool, hovered, dropArea, dropDay, prefs, toasts, bubbles, dock, micState, dockContext, modal, menuOpen, settingsUi, commandUi, emptyHint, `markDragEnd`/`justDragged`, `isPinch` | none | N |
| lib/tabs.js | 70 | L | widget tabs (`host`, `tabs`, `tab`, `inTab`, `isTabMember`) | flags | Y |
| lib/time.js | 12 | L | time helpers | none | N |
| lib/flags.js | 100 | S | `flag`, `FLAG_DEFAULTS`, `applyFlagAttrs` | localStorage `jody.flags.v1`, DOM | N |
| lib/bus.js | 3 | L | wraps shared/bus with chrome.runtime | chrome.runtime | N |
| lib/devBus.js | 14 | L | dev stand-in for the bus | none | N |
| lib/bootSnapshot.js | 110 | L | `readSnapshot`, snapshot builder (200 KB cap, v:1) | localStorage `jody.boot` | Y |

### 0.10 newtab root

| Path | Lines | Kind | Main exports | Coupling | Test |
| :-- | --: | :-- | :-- | :-- | :-- |
| App.jsx | 167 | C | `App` (lazy chunks, Suspense, LabPanel when mode is design at 91-97, cursors via requestIdleCallback) | store, ui, flags | N |
| main.jsx | 124 | entry | mounts `AppSafe>App`, `start()` | store, persistence, bus, `chrome.runtime.id`, window globals | N |
| boot.js | 27 | entry | reads snapshot, applies theme/flags/designVars, `paintBoot`, then imports main.jsx | localStorage, DOM | N |
| keyboard.js | 201 | L (window keydown) | installs shortcuts | store, ui, flags | N |
| slots.js | 48 | L | slot registry for lazy pieces | none | N |
| flags.js | 11 | L | re-export (newtab-level flags helper) | lib/flags | N |
| safety.jsx | 139 | C | `AppSafe` error boundary | localStorage `jody.crash.v1`, `jody.reloadedAt` | Y (safetyCore.test.js, plain half) |
| brand.jsx | 30 | C | brand mark | none | N |
| app.css | 4 | CSS | imports | none | N |
| styles.css | 673 | CSS | all board, item, lab and theme styles | none | N |

---

## 1. Board canvas

**Camera model.** `screen = world * z + (x, y)`. State lives outside React in `lib/camera.js` with listeners and `useCam` (useSyncExternalStore). `Board.jsx` writes `transform: translate(x,y) scale(z)` and `--cam-z` straight to the DOM (effect near Board.jsx:482), so pan and zoom cause no React renders. The grid is `gridStyle(c)` on `.board-root`.

**Zoom range** (`lib/cameraMath.js`): MIN_Z 0.1, FULL_Z 0.9 (shown as 100%), MAX_Z 1.35 (150%). `minZ()` is `MIN_Z*(FULL_Z/MIN_Z)^0.4` (about 0.3, shown 40%) when flag `canvas.deepZoom` is on, else 0.35 to 2. The label is log-scale below FULL_Z. `fitCamera(rect, vw, vh, {maxZ 1.05, pad {t36, r40, b104, l32}})`.

**Bounds.** `clampCam` and `userCam` keep KEEP_X 220 and KEEP_Y 160 px of the board in view; `setCamBounds(on)`; `setCamRoom` is fed by lab `boardRoom` (75%); `boundsOn` at Board.jsx:404. `animateCam` is a 900 ms cubic ease with a setTimeout fallback. `fitRect` and `markCameraMoved` feed the minimap through `onUserCam`.

**Wheel** (Board.jsx:591-638, capture phase on `.board-root`):
- Ctrl/Meta wheel zooms at the pointer: factor `exp(-deltaY * 0.0045 * wheelZoomRate * pinchBoost)`.
- A trackpad pinch is a Ctrl-wheel with no physical Control key (`isPinch`, lib/ui.js). `pinchSpeed` defaults to 2.5 and is stored in `jody.pinchSpeed`.
- Plain wheel pans through `userCam`. Lab options `panThrough` and `edgePan` let a pan continue over scrollable lists; `canScroll()` and `mouseLike()` (Board.jsx:1268-1290) tell mouse from trackpad.
- A window-level wheel listener zooms with Ctrl/Meta over panels outside the board.

**Pan.** `startPan` at Board.jsx:640; triggered by hand tool, Space, middle button (`onPointerDownCapture`). The empty-board default is the selection band when `canvas.selectBand` is on, else pan.

**Touch and pointer.** Pointer events only. There is no touch or pinch gesture handler on the board. `P.touch` appears only in `cursors/engine.js` (disables hover handles). Mobile or touch is therefore unsupported for gestures.

**Keyboard zoom.** Only `0` / Numpad0 (100%) and `Shift+1` (fit all). No `+` / `-` zoom keys (keyboard.js).

**Grid** (`lib/grid.js`): GRID 16 world units. At z>=1 the spacing is 16*z and the dot radius is `min(0.6*z^1.15, 4)`. Below 1 the screen spacing is kept in (10, 20] by doubling (`gridLevel`). Dots are radial gradients using `--dot` and `--dot-near`. The legacy 22 px grid sits behind `canvas.figmaGrid`.

**Snapping.**
- Alignment guides: `makeSnapper` (board/dragExtras.js). Edges and middles, tolerance `6/z` (`7/z` for resize), only items on screen, max 300. Lines are drawn only while Shift is held; Cmd/Ctrl moves freely. Flag `canvas.guides`; lines go to the `guideLines` store; `Guides` component at Board.jsx:73-114.
- Grid snap: lab `snap: 'free'|'grid'`, SNAP_STEP 8 world units, default free.

**Culling.** None found. All items on the current board and page render. The only limit is the boot snapshot cap (200 KB), which prefers items near the viewport centre.

**Minimap** (`board/MiniMap.jsx`): canvas 2D, max 220x140, visible while the camera is moving (hides after 1.2 s), click or drag recentres, flag `canvas.minimap`, lazy-mounted after the first user cam move.

**Fit to content.** `Shift+1` calls `fitRect` over visible items with `fitCamera` (keyboard.js). `board.fit` and `board.opened` also arrive from the bus (main.jsx).

**Boot paint and snapshot.** boot.js imports styles.css, calls `readSnapshot` (localStorage `jody.boot`, v:1, max 200 KB), applies theme, flag attributes and designVars, runs `paintBoot` (a plain-DOM painter that mirrors the React classes per type), then after rAF sets `window.__jodyBootPaint` and dynamically imports main.jsx. main.jsx does `initFromState` from the snapshot, renders `AppSafe>App`, and after the first frame runs `start()`: `bus.open`, `openPersistence` (IndexedDB with 4 s timeout, else localStorage), hydrate merge, camera restore, `persistence.subscribe`, the snapshot writer, flush on `visibilitychange` and `beforeunload`. bootPaint covers: sticky, frame, media, prompt, player, web, linkset, area, calendar/table (shell only), viz, doc, text, matrix, stroke, widget, note/result; edge returns null; other types are skipped on first paint (for example testcard).

---

## 2. Item model

**Types observed** in the board store: `sticky`, `text` (legacy, main.jsx migrates old text cards to `prompt` "Text box"), `matrix`, `archive`, `stroke`, `sticker`, `frame`, `linkset`, `area`, `table`, `viz`, `calendar`, `doc`, `media`, `prompt`, `player`, `web`, `testcard`, `edge`, `section` (Jody task frame, `members`), `widget` (separate `widgets` map, tagged `type:'widget'` in memory, stripped on save), task card types `note`, `result`, `link`, `image`, `voice`, `slack`, `conn`, `pagethumb` (CARD_TYPES). `logo` is mentioned in the store header comment (uncertain).

**Fields (observed vocabulary, not a schema; none is declared in one place):**
- Base: `id type x y w h rot by('user'|'jody') board('plan'|'focus'|'design') page born updated anim dying shy faded pinned locked archived archivedIn archivedAt task planId remote who`.
- Sticky: `text color colorSet size('main'|'small') fs font bold strike href list align src done fold stepOf order`.
- Layout and zones: `hSet wSet sized inSet cal calAway cellFree title stroke fill brain cells cols rows colW rowH inboxW jodyW points width`.
- Widget: `recipe renderer settings collapsed pdock{side,col,row} dockH tabs tab inTab dockW`.
- Board lab (local-only): `glue{g,ax,cross?}`, `labFold`, `labAnim`, `tabg`, `tabi`, `tabOn`.
- Sticker: `parent dx dy kind note* question pulse`.
- Edge: `from fs fa to ts tx ty`.

**Render switch.** Inline if-chain in `Item` (Board.jsx:255-325) with lazy chunks. No registry. Widgets go through `WidgetView`, task cards through lazy `tasks/Cards.jsx` `TaskCard`. Radius table `RADIUS` is in Board.jsx.

**Z-order.** The `order` array in the store (matrix first, others appended). Item z-index is index in `order` plus 1; DOM order is kept stable. `bringToFront` moves an item and its children (by `parent`) to the end (store/board.js).

---

## 3. Selection, drag, clipboard, undo, menus

- **Selection** is `selection[]` in lib/ui.js. Connected (glued) groups select together; Alt picks a single card. Marquee: `startBand` Board.jsx:666, `marqueeHits` :421 (includes lines; zones only if fully enclosed or the band did not start inside).
- **Drag.** `onItemPointerDown` Board.jsx:841-1146. Carry rules (:907-945): containers carry children by geometry (centre-inside): area, frame, matrix (planArea), calendar (`cal.id`), archive (`archivedIn`), linkset (`inSet`), sticky with its steps. `lateDrag` and drag-from-anywhere (:811; D-79/D-82), `dropDeselect`, `holdNoSel`, `markDragEnd`/`justDragged` (120 ms click-vs-drag guard). Docked widgets use `dockOps.trackDock`/`commitDock`; widget tabs use `tabOps.trackTab`/`commitMerge`.
- **Nudging.** No arrow-key nudging exists.
- **Copy, paste, duplicate.** `board/clip.js` (MIME `application/x-jody-items`, `pasteClip` with `nearestFree`), wired through `tasks/paste.js` (out of scope) for Cmd+C/X/V. Alt-drag duplicates with `copyInPlace` (dragExtras.js). No Cmd+D, no select all.
- **Delete and archive.** `Delete`/`Backspace` runs `removeWithSteps` (steps go with their task; dismisses task results). Archive moves items into the archive zone (`focus/itemActions.js`: `archive`, `unarchive`, `settleArchive`, `hideAll`, `deleteAll`).
- **Undo and redo.** Store history of 60 snapshots `{items, widgets, order}`; gestures call `checkpoint()` once then write with `{record:false}`. Cmd+Z and Shift+Cmd+Z.
- **Context menu** (`focus/ContextMenu.jsx`, flag-aware): Details (flag `inspector.onRequest`), Centre on screen (C), Pin/Unpin, dock/float for dockables (widget, linkset, slack, conn; flag `plan.dockWidgets`), Put in a section (Alt+Cmd+S), Brain toggle for areas, Archive/Take out, Hide, Delete. Empty-board menu is a different body (not read). Opened from Board.jsx:787 through the `ctxMenu` store. Double-click on empty board creates a sticky (:799). File drops go to media/doc/table importers.

---

## 4. Resizing: four implementations

| # | Where | Used when | Behaviour |
| :-- | :-- | :-- | :-- |
| a | items/BoxHandles.jsx + items/resize.js `resizeBox` | area, table, doc/media only when `jodyHandles` is off | 8 handles, aspect, min, max 20000, `contain` for areas, `mark` |
| b | items/StickyHandles.jsx | `jodyHandles` off, `cards.fixedSizes` off, sticky not small, no `stepOf` | two shapes (square or wide 10:7); corners and top/bottom scale with MIN_H 84 and MAX_H 1400; left/right flip the shape past an 18 px threshold |
| c | items/ZoneHandles.jsx | frame, linkset, calendar, area, archive, matrix | edge strips plus a Grip; per-type MIN; live re-flow of contents via `live()` and `settle`; `makeSnapper.size`; lab `splitHandles` moves section lines into the engine; hidden with `inner` (jodyHandles) |
| d | cursors/engine.js (default, flag `cursors.jody` on) | all KIND types | one overlay for edges, corners, rotation, seams and docked windows; per-KIND min; aspect lock for sticky and image/video; Shift keeps aspect on corners; Alt resizes from centre; stop at neighbours (stopBoxes/stopResize); multi-select resize; group resize `groupPatches`; guide snapping; rotation with Shift to 15 degrees |

In (d) sticky left and right sides are ports, not resize; pictures resize from corners only. Per-type opt-in is the engine's KIND table (engine.js head) plus lab options; there is no per-item flag.

---

## 5. Linking, grouping, glue, parting, splits, tabs, ports

- **Glue** (Board lab, D-91): `glue:{g, ax:'x'|'y', cross?:'e'|'w'|'n'|'s'}`. A row is `ax x` with common height; a column is `ax y` with common width. JOIN_GAP 8 (glueBase.js). A card can join across a whole row or column (`cross`, one per side). Safe area 24, friction 40 screen px, "Connect reach" (`joinReach`). Cmd drags a card out. `watchGroups` re-lays out groups per frame. `unlinkAll` is the Unlink button.
- **CONNECTABLE:** widget, note, result, link, image, voice, slack, conn, pagethumb, doc, media, table, viz, web, player, prompt, testcard. `canJoin` excludes stickies, steps, locked, pdock, archived, inSet and audio media.
- **Parting** (lab/parting.js): shifts cards past an insert spot with a CSS translate before the drop.
- **Splits** (lab/splits.js, 382 lines, first ~130 read): `seamSplit`, `crossSplit`, `frameSplit` (template section lines), `dockSplit`.
- **dragAssist.js:** join zones, friction and reach logic (read).
- **Card tabs** (lab/cardTabs.js): `tabg`/`tabi`/`tabOn`, MAX_TABS 2, gated by lab `tabsOn` which is false in TUNED. `watchTabs` has no caller (dead or unfinished; uncertain). Not the same as lib/tabs.js widget tabs (flag `widgets.tabs`).
- **Ports and connectors** (lab/StickyPorts.jsx, first 60 lines read): a dot on a sticky's left or right side creates `edge` items (`fs`/`fa`), drawn by `media/Edges.jsx` using `edgeGeom.arrowCurve` (out of scope). `labHints.js` supplies hover pictures.

---

## 6. Docking (lib/docking.js)

`DOCK = {head 64, pad 8, gap 8, snap 44, minW 260, maxW 560, collapsedH 58, minH 120}`; `FLOAT = {head 68, foot 88, pad 12}`. Dockables: widget, linkset, slack, conn (`focus/dockOps.js` `DOCKABLE`, widths `DOCK_W` 420 and 360). Item field `pdock{side,col,row}`. `dockLayout(widgets, vw, vh, fold, opts)` returns screen rects and per-side cover. `dockTarget`: within 44 px of a side edge makes a new column; over a docked rect, the outer quarters (fx<0.25 or >0.75) make a new column beside it, otherwise above or below by fy<0.5. Also `applyDock`, `undock`, `previewRect`, `columnHeights`, `columnsToDock`. `docks.floating` flag switches between floating windows and an edge track (`dockOpts`). Docked windows are screen-space while board cards are world-space.

---

## 7. Nesting

- **Sticky sub-notes.** Separate sticky items with `stepOf` (parent id), `order`, `done`, `size:'small'`. `layout()` in steps.js places them in world space via `slot(p,i)`: x+18 indent, y below the task +8, 44 high each, 6 gap. The parent draws "N of M done" with a 4 px bar, a `FoldButton` chevron (`fold`), a 2 px vertical connector line (left 9 px), and two peeking layers when folded (items/Sticky.jsx). Deleting a task takes its steps (`removeWithSteps`).
- **Frames, areas, sections.** `area` (section, children by centre-inside, z -1), `frame` (template), `matrix` (plan quadrants), `section` (Jody task frame with `members`), `linkset` (`inSet`), `calendar` (`cal`), archive (`archivedIn`). Children are not stored; containment is computed at drag time. No cascade delete except steps and stickers. Stickers use a true `parent` plus `dx`/`dy`.

---

## 8. Cursors

- **engine.js (2152 lines).** Draws custom cursors from `glyphs.js` `CUR` in `overlay` mode (fixed `#jc-cur`) or `native` mode (CSS cursor data URLs through `--jc-*` vars). Keyframed settings by zoom in settings.js. A single rAF `frame` loop paints handle overlays `#jc-ov` when pointer or state changes (`kick`): held and hover corners, group rings, dock rings, seams and lock lines. Guard `window.__jdHandlesOff`; `import.meta.hot.decline()`. Loaded lazily from App.jsx via requestIdleCallback.
- **Jody AI cursor** (jody/cursor.js): rAF spring `CursorEngine`, cubic bezier with wobble and minimum-jerk profile, 2 s hide at tab start, writes DOM directly, tiny store for React. `player.js` follows new `by:'jody'` items; `events.js` shows status; `ask.js` sends prompts and streams bubbles; `speech.js` wraps Web Speech; `answer.js` handles question stickers.
- **Panel** (cursors/panel.js): shadow-root lab panel behind `cursors.lab` (default off). Presets are saved to a folder through the File System Access API (`presetFile.js`).
- **Performance:** one rAF loop, redraws only on `kick`; the engine reads layout from the DOM (`[data-id]`, getBoundingClientRect) each frame (cost not measured here; uncertain).

---

## 9. Lab panel, dialpanel and design chrome

| Piece | Audience | Gate |
| :-- | :-- | :-- |
| LabPanel (Board lab, Handles, Hover & hold) + dialpanel.js + labHints | dev-facing tuning | mounted only when `mode === 'design'` (App.jsx:91-97); the Design tab appears in TopBar (line 74) with no gate seen (uncertain whether users see it) |
| DesignChrome (design system panel) | dev-facing | Design area only |
| Cursor lab panel (cursors/panel.js) | dev-facing | flag `cursors.lab`, default false |
| LabLayers (JoinPreview, JoinZones, TabRow, ItemTools, FocusLayer, LabBarButtons) | user-facing runtime layers driven by lab settings | always mounted; `E` toggles Focus on a card |
| Lab settings | `jody.boardlab.v1` with `TUNED` defaults (Guile's Dec 15 backup), backup key `jody.boardlab.backup` | |

The lab settings are the real runtime configuration of user-facing behaviour (glue, snap, folds, tabs), so "lab" is not dev-only: the panel is, the settings are not.

---

## 10. Store API and persistence (for a store-agnostic kit)

`createBoardStore` is an external store (useSyncExternalStore). State `{items, widgets, widgetData, order, ready}`. Exports: `diffFields`, `createBoardStore`, `board`, plus actions `getState subscribe useBoard setState checkpoint undo redo canUndo canRedo addItem addWidget updateItem(id, patchFn|object, {record,persist,touch}) updateItems moveItems(skips stickers) removeItems(stickers go with parent) bringToFront initFromState hydrate flush setCamera applyExternal setItemDefaults setSizeHook` (`resetForTests` on the object).

- Persistence is optimistic: debounced flush (180 ms) of per-field patches (last-writer-wins). `recentlyDeleted` guards late echoes (5 s). `applyExternal` merges edits from other tabs, the worker and Jody. `hydrate` merges the boot snapshot with stored data. Items with `remote` (D-85) are never saved.
- Hooks `setItemDefaults` (focus page/board) and `setSizeHook` (design library sizes) are the only injection points; most board and item files still import `store/board.js` directly, plus `focus/state.js`. A kit needs an interface: `getState/subscribe/updateItem(s)/addItem/removeItems/checkpoint/undo/redo/bringToFront` plus context accessors (board, page, mode).
- Adapters: `createPersistence({db})` (repos `board_items`, `board_meta` `{id:'main', order, camera}`, `widgets`, `widget_data`, `settings`; BroadcastChannel `jody-data`), `createLocalPersistence` (`jody.local.v1`, `storage` event), `migrateLocalToDb` once. UI stores in lib/ui.js use a second micro-store (`createStore` get/set/sub). Camera is a third module-level store.

---

## 11. Keyboard shortcuts

Window keydown in keyboard.js, ignored while typing (`isTyping`, Board.jsx:1311) or an overlay is open.

| Key | Action |
| :-- | :-- |
| Cmd K | command bar |
| Cmd . | chat |
| Alt M | mic |
| Cmd Z / Shift Cmd Z | undo / redo |
| Alt Cmd S | wrap in a section |
| / | focus the prompt |
| ? | shortcuts modal |
| , | settings |
| Shift 1 | fit all |
| Shift G | toggle guides |
| Shift R | record |
| 0 / Numpad0 | zoom to 100% |
| A | chat |
| M | mic |
| N | new sticky |
| T | new text |
| C | centre the selection |
| F | focus mode |
| P | plan mode |
| L | list or canvas |
| Shift S | wrap selection in a section, or the section tool |
| Shift H | toggle hidden |
| S | toggle all folds |
| J | hand to Jody |
| V / H / D | select / hand / pen tool |
| Enter | edit sticky or text; with nothing selected, focus prompt |
| Delete, Backspace | delete (`removeWithSteps`) |
| Esc | clear selection, close menu, reset tool |
| Space (hold) | temporary hand (Board.jsx) |
| Shift (hold) | show guides (Board.jsx) |
| E | toggle Focus on hovered or selected card (LabLayers) |
| Cmd C / X / V | copy, cut, paste (tasks/paste.js, out of scope) |

Missing: arrow nudge, select all, Cmd+D, zoom in/out keys.

---

## 12. CSS, variables, keyframes, z-index

`newtab/styles.css` (673 lines; app.css is 4 lines) imports `generated/kit-tokens.css` and fontsource (Libre Franklin 400/500/600, Caveat 500/600, Nothing You Could Do 400).

- **Variables:** `--canvas --panel --panel2 --pline --chip --mute --acc* --dot --dot-near --track --jody* --ok* --viz-* --sh --inkp --shadow-card --shadow-pop`; D-84/86 `--rad-card/small/zone/sticky/chrome/pop --card-pad --card-in --card-out --sh-*`; engine `--jd-grey --jd-blue --jd-hold-* --jd-hov-* --jc-*`; `--cam-z`. Variants: dark; accent orange or blue (`data-accent`); canvas warm or neutral (`data-canvas`); `data-cards`.
- **Keyframes:** pop-in, sticker-in, poof, fade-up, fade-down, row-in, shimmer, pulse-ring, pulse-ring-warn, mic-live, wave, grow-x, click-ripple, cursor-in, caret, slide-in, mode-item-in, mode-rise, fade-out, q-color, jd-shake, lab-in, lab-zoom, lab-wash-in, jd-dockin.
- **Classes:** `.item-anim .item-body .item-backing .item-faded .item-hid .item-arch .item-sel .no-select`; `.board-root.{space-held,panning,wheel-pan,view-only,mode-in,mode-rise,lab-anim}`; `body.dragging`; `.jd-*` components; `.lab-*` (tools, ghost, seam, focus, panel).
- **z-index layers (observed in code, not exhaustive):** -1 area; 0 matrix/frame/linkset/task frames/edges; item z = order index + 1; 50 band; 57-58 docked; 60 wire svg; 61 minimap; 70 drop overlay and sticky bar; 80 lab-focus; 90 linkhint; 95 context menu; 5000 stickers; 5300 area overlay; 5400-5450 join and ports; 5500 guides; 5600 `#jc-ov`; 5700+z lifted cards; 6000 drafts; 9000 lab panel; 99000 insert slot; 2147483000+ dial panels and the cursor.

---

## 13. Inconsistencies (for unifying primitives)

1. **Four resize systems** (section 4) with different handle visuals, hit areas, minimums, snapping (only ZoneHandles and engine use `makeSnapper`), aspect rules and undo calls. Legacy ones show only with `cursors.jody` off.
2. **Sticky sides:** resize handles in StickyHandles, ports in the engine, with a different shape model.
3. **Selection ring:** Board's `.item-sel` (1.5 px, radius+4), the engine's own ring (`[data-jc] > .item-sel{display:none}`), area inset shadow, BoxHandles outline.
4. **Hover affordances differ:** `data-zhov` (zoneHover.js) for zones, `data-hov`/`data-held` for cards, `group-hover/item` for sticky actions, ItemChrome badges and `.lab-tools` on some types.
5. **Fold exists three ways:** sticky `fold` (steps), generic `labFold` (excluded for sticky, image, media, link, voice, pagethumb, widget, area), widget `collapsed`. Folded heights differ (FOLD_H 52 vs FOLD_H_JODY 72).
6. **Containment is geometric and per type** (area, frame, matrix, calendar, archive, linkset, steps, stickers). No common parent/children model; cascade delete only for steps and stickers.
7. **Locked** is honoured only for areas and in drag (partial).
8. **Two DROP lists** for copy (dragExtras) and paste (clip), and `NO_COPY` differs from `NO_CLIP`.
9. **Inline text editing:** `TextEditor` is shared by sticky and text; frames and areas have their own rename inputs (different styles and radii); `jody:rename-area` window event.
10. **Radius tables are duplicated:** Board.jsx `RADIUS`, engine KIND `r`, design vars, hard-coded radii in bootPaint.
11. **Min-size tables are duplicated:** engine KIND.min, ZoneHandles MIN, BoxHandles opts in Board.jsx, glue MIN_W/MIN_H, StickyHandles MIN_H.
12. **Docking applies only to** widget, linkset, slack, conn.
13. **Tabs exist twice** (widget tabs vs card tabs); card tabs are disabled and `watchTabs` is never called.
14. **Docked windows are screen-space,** board cards world-space; engine has special dock code.
15. **Plan logic is baked in:** matrix, quadrants, `zoneOf`, inbox/jody zones sit in geom, Matrix, Board, StickyActions and keyboard.
16. **Boot paint mirrors only some types** (no testcard; table shell only).
17. **Guides:** classic pink vs Figma look; shown only with Shift.
18. **Undo granularity** is hand-managed: `checkpoint()` then `{record:false}` writes, repeated in engine, BoxHandles, ZoneHandles and areas.tidyArea.
19. **No touch or pinch gesture support;** no nudge, select-all, duplicate or zoom keys.
20. **Global singletons** block multiple boards: camera.js module state, ui.js stores, `document.querySelector('.board-root')` in engine, dragAssist, parting, dragExtras, many window globals.
21. **Engine reads state from the DOM** (`[data-id]`, getBoundingClientRect), coupling it to the render output.
22. **CSS depends on Tailwind arbitrary class names** such as `[class*='shadow-[var(--sh)]']`.
23. **No item registry or schema:** types, fields, min sizes, radii, connectable and dockable sets are scattered across at least eight files.

---

## Appendix: localStorage and other storage keys

`jody.flags.v1`, `jody.boot`, `jody.local.v1`, `jody.boardlab.v1`, `jody.boardlab.backup`, `jody.cursors.v1`, `jody.cursors.presets.v1`, `jody.cursors.panel.v1`, `jody.design.v1`, `jody.design.presets.v1`, `jody.pinchSpeed`, `jody.focus.v1`, `jody.pages.v1`, `jody.dockfold.v1`, `jody.cams.v1`, `jody.chatui.v1`, `jody.crash.v1`, `jody.reloadedAt`, `jody.showCursor` (setting). IndexedDB: shared/data repos plus directory handles in presetFile.js and designFile.js. BroadcastChannel `jody-data`. chrome.*: record/ink.js, record/recorder.js, lib/bus.js, lib/devBus.js, store/openPersistence.js, main.jsx. No fetch or network in scope.

## Gaps in this inventory

Not read in full: LabLayers.jsx, LabPanel.jsx, dialpanel.js, labHints.js, cursors/panel.js, cursors/timeline.js, engine.js `frame()` loop (1087-1450), splits.js beyond ~130 lines, StickyPorts.jsx beyond 60 lines, DesignChrome.jsx, recorder.js, ink.js. DECISIONS.md D-8x/D-9x and `docs/fmap/*.md` were not read. Exact export lists for some files in section 0 are inferred from names and the mechanical scan, so verify before relying on them.
