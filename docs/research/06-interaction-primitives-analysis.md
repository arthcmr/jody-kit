# 06. Interaction primitives: analysis and unified design

Status: research, read-only analysis of `jody-app/extension/src` (Dec 18, 2026 PT). Nothing in jody-app was changed.

Scope: how hover, linking (glue), grouping, ungrouping, resizing, docking, drop-into/absorb and nesting work today, which implementation is best for each, and how jody-kit should expose them as one set of primitives so every widget gets every board interaction.

Conventions used below:

- Paths are relative to `jody-app/extension/src/newtab/` unless they start with `lib/` or `cursors/` (`extension/src/lib/...`, `extension/src/newtab/cursors/...`). Line numbers come from the reading done on Dec 18, 2026 PT.
- Citations without a line number mean the symbol was read but the exact line was not recorded. They are file-level.
- **[UNVERIFIED]** marks anything I could not confirm by reading code.
- "TUNED" means the frozen lab defaults in `lab/labState.js:168` (D-91). Those are the values users actually get, not `BASE`.

---

## 0. Key findings up front

1. **The "3 things need you" card is not a production widget.** It is `type: 'testcard'` (default variant) rendered by `cursors/TestCard.jsx`, marked "Not part of Jody" (D-79). It is the gold standard for hover, link, group, ungroup and resize only because it sits on every relevant whitelist: `CONNECTABLE` (`lab/glueBase.js`), `KIND.testcard` (`cursors/engine.js:30-50`, r28, rot, min 260x300), `grabKind`, and labFold with `FOLD_H_JODY` 72. Its behaviour is therefore 100% generic board machinery, which is good news: the "best" interactions are already type-agnostic code that is gated by lists.
2. **Every capability is gated by type whitelists, about 30 of them across 15 files** (section B.2). That is the single root cause of "widget X does not get interaction Y".
3. **The engine is split in two.** The handle/hover/ring renderer (`cursors/engine.js`, 2152 lines) is imperative: rAF loop, an SVG overlay `#jc-ov` at z 5600, DOM queries, a capture-phase global `pointerdown`. The move/drop pipeline is React plus module singletons (`board/Board.jsx` `onItemPointerDown` :841-1146). jody-kit must keep the imperative overlay for performance but give both halves one input session.
4. **Absorb is implemented six times as post-drop "settle" passes** (frames, link sets, archive, calendar, widget files, sticky steps), each with its own hit test, its own hover preview (or none), and its own data field (`cellFree`/`faded`, `inSet`, `archivedIn`, calendar dates, widget `added`, `stepOf`).
5. **Nesting exists in exactly one shape:** sticky steps, one level deep (`board/stepsCore.js`). Everything else is "containment by geometry" (areas) or "membership by field" (`inSet`, `archivedIn`, glue `g`, `pdock`).
6. **Docking only applies to linkset, slack, conn (and widgets through a separate older path).** The docking solver (`lib/docking.js`) is pure and reusable; the gating (`focus/dockOps.js` `DOCKABLE`, `Board.jsx:956` `canDock`) is the only obstacle.
7. **Performance hazard:** `moveItems` writes the store on every pointermove, so every `useBoard` selector re-runs per frame. jody-kit should move drag preview to transient transforms and commit on drop.

---

## A. Gold-standard specs

Each spec is written as states, transitions, thresholds, visuals and writes.

### A.1 The "3 things need you" card (testcard): hover, linking, grouping, ungrouping, resizing

Sources: `cursors/TestCard.jsx`, `cursors/engine.js`, `cursors/settings.js`, `lab/labState.js`, `lab/glueBase.js`, `lab/glue.js`, `lab/dragAssist.js`, `lab/parting.js`, `lab/splits.js`, `lab/LabLayers.jsx`, `board/Board.jsx`.

#### A.1.1 Look at rest

- `.jd-tc` (TestCard.jsx CSS): radius `var(--rad-card, 28)`, padding `--card-pad` 20, gap 14. Heading 24/700; avatar 34px; rows on `panel2` with radius `rad - 12`; action buttons 34h; main button 46h; chips 30h. `data-card="feature"`.
- An `::after` inset glow appears when the wrapper carries `[data-hov]` or `[data-held]`.
- Rest shadow is off (`restShadowOff: true`).
- Folded: a bar with a 38px avatar, the count and an open button, at `FOLD_H_JODY` = 72 (`lab/glueBase.js`).

#### A.1.2 Hover state machine

States: `idle -> hover(card) -> hover(zone) -> pressing -> dragging | resizing | rotating -> quiet -> idle`.

- **Hover detection** is `findHover` in `cursors/engine.js`, run every animation frame, not via React. Priority order:
  1. selected cards first (`selPriority: true`);
  2. splits and seams between glued cards (`seamAt`, tolerance `max(7, JOIN_GAP*z/2 + 3)`, `lab/splits.js`);
  3. the element under the pointer;
  4. nearby candidates;
  5. the rotate zone.
- **Zone resolution** (`zoneAt`, engine.js) uses the S thresholds in screen px:

  | Constant | Value | Meaning |
  | :-- | :-- | :-- |
  | `out` | 16 | edge band outside the card |
  | `inn` | 10 | edge band inside the card |
  | `corner` | 44 | corner capture size |
  | `cout` / `cinn` | 16 / 10 | corner bands outside / inside |
  | `rotStart` / `rotr` | 16 / 18 | rotation ring start and radius |
  | `llen`, `thick`, `gap` | 70, 4, 14 | edge line length, stroke, gap from card |
  | `minz` | 35 | below this zoom % the card is "far" (`jd-far` class) and handles are suppressed |

- **Exclusions:**
  - sticky e/w edges when `stickyPorts` is on (the ports own those sides);
  - edges on "pictures";
  - collapsed cards (e/w only);
  - `kindOfItem` (engine.js:216-227) returns nothing for steps, small stickies, audio media and docked widgets (`pdock`). Glued cards without a `KIND` entry get the `'grab'` kind (move only, no resize).
- **Visuals on hover (TUNED):**
  - hover shadow 0/12/32 at 4%, `hovShMs` 0, `hovUp` 0;
  - `greyHover: false`, so no grey corner arcs on plain hover; grey corners appear only at zoom <= `greyBelow` 60, on a group (`greyGroup: true`), or on a frame with lines;
  - corner arcs are drawn by `figCorner` / `figSet` with geometry per size band:

    | Band | Gap | Ext | Gap held | Ext held |
    | :-- | :-- | :-- | :-- | :-- |
    | big (h >= `bigCard` 200) | 22 | -23.5 | 3 | -5.5 |
    | mid | 20 | -24.5 | 0 | -17.5 |
    | small / folded (h <= `foldShort` 70) | 24.5 | -30 | 1.5 | -28.5 |
    | sticky (c) | 26 | -14 | 2.5 | -4.5 |

  - stroke 4 grey, 5 held; colours `cColGrey` #D7D7D7 (dark #4A4A4A), held `cColHeld` #65ADFF;
  - the card's own radius is read from CSS (`cornerOfEl` reads `border-radius` and `corner-shape`), so arcs hug any shape;
  - handle room: `roomPct` 5, `roomMin` 3, fit `fitRef` 400 / `fitMin` 0.65;
  - zoom scaling: `zoomRef` 150, `zDist` 1 (min 0.3), `zLen` 1 (min 0.2), `zStroke` 0.3 (min 0.5);
  - edge hover shows a line (`linePath`, thick 4, length 70).
- **CSS bridge:** LabLayers writes `--jd-hold-*`, `--jd-hov-*`, `--jd-grey`, `--jd-blue` and toggles `jd-far` below `CUR.minz`, so styled cards pick up the state without React renders.
- **Keyboard:** none for hover. **Touch:** `P.touch` disables the handles entirely (engine.js). There is no touch hover.

#### A.1.3 Press / hold

- `onItemPointerDown` (Board.jsx:841-1146):
  - sets `pressed` (labState store);
  - a `data-nodrag` child waits for a 6px move before dragging (`anyPartDrag`);
  - the engine's capture-phase `onDown` runs first and claims the gesture if the pointer is on a handle zone.
- **Hold visuals:**
  - `holdUp` 1.8 (lift), `holdInMs` 150, `holdOutMs` 220;
  - ease in cubic-bezier(0.52,0.12,0.46,0.94) over 0.1s; ease out (0.2,0.8,0.2,1) over 0.22s;
  - hold shadow 2/20/32 at 4%;
  - corner arcs "squeeze" into the held geometry (`sqMs` 160, `sqEase` (0.55,-0.35,0.3,1.35) over 0.2s, overshoot `sqOver` 1.35) or "draw" (`drawEase` (0.35,0,0.2,1) over 0.34s);
  - after release there is a `QUIET` period so the arcs do not flash back (engine.js `frame()` :1087-1449).
- **Long hold without moving:** `heldLong >= max(80, holdNoSel 300ms)` means the release does not change the selection (Board.jsx up handler).
- **Lifted z:** `isLifted ? 5700 + z : z` (Board.jsx:229). The lifted group transform origin is `--jd-lift-o` (Board.jsx:152-171).

#### A.1.4 Drag and link (glue join)

- **Thresholds:**
  - move starts at 4px (Board.jsx:990);
  - the late drag for already-selected cards uses 6px and eats the follow-up click (Board.jsx:811-838);
  - band select uses 4px (:666-705).
- **Carry set:**
  - the selection plus all glue-group members (:940);
  - tear-off happens with ⌘/Ctrl, or when exactly one card of a group is selected (`soloSel`);
  - zone types are excluded from the lifted set (:1009).
- **Pipeline per move** (`lab/dragAssist.js` `adjust`):
  1. grid snap (`SNAP_STEP` 8 if snap is on; TUNED `snap: 'free'`) and the alignment snapper (`board/dragExtras.js` `makeSnapper`; Shift shows guide lines, :1017);
  2. ⌘ = move freely, skipping all assist;
  3. **safe-area push-out:** obstacles within 900 reach, up to 4 iterations, keeping cards `safe` 24 apart (`gap0` keeps an existing closer gap);
  4. **break-through:** when penetration depth exceeds `friction / z` (friction 40), the card is allowed through;
  5. side of contact = `sideOf` by normalised middles;
  6. `midHit` (within `joinMid` 64 of the middle) would make tabs, but `tabsOn: false`;
  7. if joinable, `preview` returns `{boxes, tbox, dbox, insert, others, wash}` and sets the `joinPreview` store; otherwise the "pressing" state `{k, side, m}` drives the safe-area strip and glow.
- **`joinable`** (`lab/glue.js`):
  - one card, or one whole same-axis group;
  - same board and page;
  - a cross card joins only if no other is on that side;
  - both sides must pass `canJoin` (`lab/glueBase.js`): not dying, locked, `pdock`, archived, `inSet`, `stepOf` or audio media; type in `CONNECTABLE`.
- **Join preview visuals** (`lab/LabLayers.jsx` `JoinPreview` and `JoinFigma`, `joinLook: 'figma'`, `joinAnim: 'instant'`):
  - the dragged card gets `jd-joining` with `--jd-join-s` (scale `joinScale` 0.85), `-r`, `-t` (tilt `joinTilt` -1.5deg, `joinTiltMs` 0), `-x`, `-y`;
  - the slot is drawn at z 0 under the cards: dashed 2/z rgba(57,126,247,.35), gradient fill, radii near `joinNear` 12 / far `joinFar` 28, `slotRad` 28;
  - glow: 66 wide, 13 in, blur 37, rgba(101,173,255,.3), z 5440;
  - seam line 4/z;
  - link pill 30x22 (vertical seam) or 22x30, radius 10/z, at z 99000 when `joinOnTop: 'link'`, else 5450;
  - expand animation via WAAPI `clip-path`;
  - neighbours part to make room through `lab/parting.js`: CSS `translate` on wrappers with class `lab-part`; `data-joinwash`; `joinWash` 0.
- **Pressing (not joinable):**
  - strip and glow at the contact side (`safeStyle: 'strip'`, `stripH0` 23, `stripRad` 30, colours #FF9257 / fill #FFD5A1, `glowCol` #ffac80, `glowOp0` 69 -> 100, `glowW` 8, blur 15, `glowLen` 95, `glowClipR` 24);
  - glow z is `5702 + order.length`;
  - the strip itself shows only with Shift (LabLayers `JoinPreview`).
- **Drop** (`assist.end`): `clearParting` -> `settleFrom` (transform ease cubic-bezier(0.2,0.8,0.2,1) over `settleMs` 260, minimum 120) -> `join` (or `makeTabs` when tabs are on).
- **`join` writes** (`lab/glue.js`):
  - `glue: {g, ax: 'row'|'col', cross?}` on every member;
  - `labAnim` for the glide;
  - `checkpoint()` first, so the join is one undo step;
  - `bumpAnim` (default 420ms);
  - `joinPatches` keeps the first card in place; `layoutPatches` anchors and applies a common height (row) or width (column) with `JOIN_GAP` 8.
- **Live relayout:** `watchGroups` re-lays groups out in rAF when a member's size changes, skipped while dragging.

#### A.1.5 Group behaviour

- Clicking any member selects the whole group (band select adds glue groups unless ⌥, :666-705).
- One ring for the group (`groupRing`, engine.js); grey corners on groups (`greyGroup`).
- Seams between members are hover targets: `drawCmdSeams` shows the broken-link pill while ⌘ is held; `drawLockSeam` uses offset 9.
- **Resize inside a group** uses `groupPatches` (`lab/splits.js`):
  - in a row, height changes propagate to all members;
  - dragging a seam (`seamSplit`) trades width between neighbours, clamped by `MIN_W` 160 / `MIN_H` 72;
  - ⌘ lock pushes later cards instead;
  - conn and slack also get `hSet`;
  - cross cards use `crossSplit` and the `crossMain` rule.
- **Fold:** `toggleFold` (LabLayers). A row folds together; in a column one card folds and the rest relayout. Height `FOLD_H` 52, or 72 for the Jody card. Widgets use `collapsed` instead of `labFold`.

#### A.1.6 Ungroup

- **Detach one card** (`lab/glue.js` `detach`):
  - a cross card nudges 40px;
  - otherwise the card steps 40px down (row) or right (column) and the rest close up via `regroup` / `relayout`.
- **Tear off by dragging:** ⌘/Ctrl-drag, or drag when only that card of the group is selected.
- **⌘-click a seam:** the broken-link pill splits the group at that seam.
- **Disconnect all:** `unlinkAll` steps cards apart to `safe` 24.
- **UI:** `ItemTools` / `LabBarButtons` in LabLayers offer Disconnect, Expand and Fold. `NO_TOOLS` = sticker, edge, section, stroke, matrix, archive, text.
- [UNVERIFIED] Whether a keyboard shortcut exists for disconnect. I found none.

#### A.1.7 Resize

- Owned by `cursors/engine.js` (`startDrag`, `dragMove`, `endDrag`), started by the capture-phase `onDown`. It runs before Board's handler.
- **Rules:**
  - starts at 2px;
  - `snapper.size` aligns edges to neighbours; ⌘ disables it;
  - `contain` keeps children inside;
  - `stopResize` stops the edge at the safe distance 24 from obstacles unless ⌘;
  - ⌥ resizes from the centre;
  - Shift on a corner keeps proportions;
  - aspect is always kept for sticky and image/video/recording;
  - sticky minimum is 84 high (scaled width);
  - multi-selection resize scales every selected box;
  - group members resize through `groupPatches`.
- **Minimums** come from `KIND` (engine.js:30-50): testcard 260x300, widget 220x140, doc 260x160, media 160x120, table 320x200, viz 360x260, web 300x300, conn / slack 300x160, player 260x160, dock 260x120, linkset 360x200, area 160x120, frame 320x220, calendar 840x620, archive 600x200.
- **Writes:**
  - `w`, `h`, `x`, `y` with `{record: false}` after one `checkpoint()`;
  - per-KIND flags: `hSet` (conn, slack, linkset, archive), `wSet` (archive), `also: 'sized'` (table);
  - `FLOW` re-flows contents of linkset and frame live.
- **Rotation:** rotate zone outside corners for kinds with `rot` (sticky, doc, media, testcard); Shift snaps to 15 degrees.
- `endDrag` eats the click.
- **Keyboard:** none for resize. **Touch:** disabled.

#### A.1.8 Store writes summary (testcard)

| Gesture | Fields | Undo |
| :-- | :-- | :-- |
| move | `x, y` per frame via `moveItems` | `checkpoint()` at drag start |
| join | `glue`, `labAnim`, `x/y/w/h` | `checkpoint()` in `join` |
| detach | `glue` removed, `x/y` | checkpoint |
| resize | `w, h, x, y`, `hSet/wSet/also` | checkpoint at start, writes with `record: false` |
| fold | `labFold`, plus relayout | checkpoint |

### A.2 Links card (linkset): docking

Sources: `links/LinkSet.jsx`, `links/links.js`, `lib/docking.js`, `focus/dockOps.js`, `focus/DockedPanels.jsx`, `focus/ItemPanel.jsx`, `board/Board.jsx:956`.

- **Entry points:**
  1. drag the Links card by its header (only the header takes the pointer; the body is `data-card="zone"`) toward a viewport side;
  2. the `⋯` menu items "Dock left" / "Dock right";
  3. the context menu (`ContextMenu.jsx:56` dockable list).
- **Hover detection while dragging on the board:**
  - `canDock` (Board.jsx:956) is true when every carried item is widget, linkset, slack or conn;
  - `trackDock` (`focus/dockOps.js`) computes the target via `dockTarget` (`lib/docking.js`):
    - within `snap` 44 px of the screen edge, the side is chosen;
    - inside an existing column, the outer quarters (`fx < 0.25` or `> 0.75`) make a new column, otherwise above or below by `fy < 0.5`.
- **Preview** (`DockedPanels.jsx` `DockSlot`, D-92):
  - reuses the `JoinFigma` visuals (slot, glow, pill) in fixed screen px at z 59/60;
  - adds `jd-docking` to the dragged card with `--jd-dock-s` / `--jd-dock-r` (scale and radius morph);
  - existing windows part to make room (`layout` from `trackDock`, transitions .22s).
- **Commit** (`commitDock`, dockOps.js):
  - writes `pdock: {side, col, row}` and `dockW` (`DOCK_W`: linkset 420, slack 360, others 360);
  - a linkset switches to the compact view and remembers `viewBeforeDock`;
  - the new window scales in with `jd-dockin` (400ms).
- **Docked window** (`focus/ItemPanel.jsx`):
  - 56px header and collapse chevron (`collapsedH` 58);
  - bottom-edge `dockH` resize, `dockSplit` MINH 120 in screen px, double-click resets;
  - the corner grip is hidden when Jody handles are on;
  - `DOCK` constants (`lib/docking.js`): head 64, pad 8, gap 8, minW 260, maxW 560, minH 120; `FLOAT` head 68, foot 88, pad 12.
- **Engine integration:** `geoDock`, `dockRing`, `DOCK_ZONES` (left side shows e, s, se; right side shows w, s, sw), and `findDockHover` with the dock seam. Docked stacks get one ring.
- **Undock / re-dock** (`startPanelDrag`, DockedPanels.jsx):
  - drag the header past 5px with a title-chip ghost;
  - drop on another column to re-dock, on a window title to tab-merge, or on the board to float (`undock` restores `viewBeforeDock`).
- **Keyboard:** `[` and `]` fold the left and right sidebars. [UNVERIFIED] Any keyboard dock command. I found none.
- **Touch:** [UNVERIFIED] Pointer events are used, so touch probably drags, but there is no touch-specific code.
- **Edge cases:**
  - docked items are excluded from `canJoin` (`pdock`) and from `kindOfItem` for widgets;
  - `DockedPanels.jsx:200` has its own `itemKey` type list.

### A.3 Kanban and Links: drop-into and absorb

#### A.3.1 Kanban (template frame)

Sources: `templates/templates.js`, `templates/frameOps.js`, `items/Frame.jsx`, `items/ZoneHandles.jsx`, Board.jsx up handler.

- **Model:** a `frame` item with `cells`, column fractions `colW` and row fractions `rowH`. Kanban is cols 3 labelled To do / Doing / Done.
- **Acceptance:** `isCard` = sticky, note, link, image, voice, media, prompt, result (frameOps.js). `Frame.jsx` duplicates this list for its counts.
- **Hover:** during board drag, `trackHover` writes the `frameHover` store `{frame, cell}`; `cellAt` uses `cellRects` (HEAD 64, PAD 12, GAP 12, LABEL 76).
- **Visuals** (Frame.jsx):
  - the hot cell gets a 16% tint, a tint border and a 4px ring at 18%;
  - a pill reads "Drop in X", or "Drop to mark it done" for the Done cell;
  - per-cell counts.
- **Drop:**
  - `settle` places the card with `layoutCell` (`CARD_GAP` 14), flowing cards into the cell's free slots (`cellFree`);
  - the Done cell sets `faded` and `doneBy: 'frame'`; `doneInFrame` reports it;
  - moving a card out of Done clears it.
- **Resize:**
  - outer edges via engine `KIND.frame` (flow frame) or `ZoneHandles` when inner handles are off;
  - section lines via `frameSplit` (lab, `splitHandles: true`) or ZoneHandles `split` (min fraction 0.06, `ZoneHandles.jsx:117-125`);
  - live re-flow via `resizeFlow` (D-44).
- **Carry:** dragging the frame head (`data-framehead`) carries contained cards (Board.jsx carry rules).

#### A.3.2 Links (linkset)

Sources: `links/links.js`, `links/LinkSet.jsx`.

- **Layout:** `SET` pad 24, head 76, gap 20, minW 680, minH 300, cardW 300. Views: gallery 300x330, summary 300x124, compact 260x46. The header turns narrow at 124. `relayout` flows rows.
- **Absorb:** on drop, `settleSets` absorbs any non-zone item whose middle lies inside the set (exclusion list `links.js:106`), writes `inSet: setId` and `setAt`, and fetches the OG preview for links. `addLinks` dedupes.
- **Drag out:** removes `inSet`.
- **Hover preview: none.** I verified by grep that Links has no drag-over highlight. This is the one gap in this "gold standard"; the Frame cell highlight and the Area `dropArea` highlight (`items/Area.jsx:79-89`: accent 6% fill and a 2.5px inset stroke) are the visuals to reuse.

#### A.3.3 Other absorb implementations (for comparison)

| Container | Hover preview | Absorb write | File |
| :-- | :-- | :-- | :-- |
| Frame cell | yes (tint, ring, pill) | position, `faded`/`doneBy` | frameOps.js, Frame.jsx |
| Linkset | **no** | `inSet`, `setAt` | links.js |
| Area (section) | yes (`dropArea`: 6% accent fill, 2.5/z stroke) | none: geometry only, "what you drop stays where you drop it" | Area.jsx, board/areas.js `HOLDS` :164 |
| Archive | [UNVERIFIED] | `archivedIn` | focus/itemActions.js `settleArchive` |
| Calendar | yes (calendar settle) [details UNVERIFIED] | date fields | templates/calendar.js (`SKIP` :14) |
| Widget files | yes (`filesHover`) | widget `added` entry; source card removed; `takeOut` reverses, ⌥ keeps the entry | widgets/files.js, Board.jsx:985 `toFiles` |
| Sticky steps | yes (2.5px `--acc` ring, dashed `DropSlot`) | `stepOf`, `order` | board/stepsCore.js |

### A.4 Stickies and subnotes: nesting

Sources: `board/stepsCore.js`, `board/steps.js`, `items/Sticky.jsx`, `lab/StickyPorts.jsx`.

- **Model:**
  - a main sticky (`MAIN` 160x112) owns steps: small stickies (`SMALL` 160x44) with `stepOf: parentId`, `order`, `done`, plus `fold` on the parent;
  - `STEP` h 44, gap 6, indent 18, top 8;
  - **one level only**: a step cannot hold steps (`canHold`).
- **Drop target:** `dropTarget` uses the parent box ±12 plus the step column below it.
- **Visuals while hovering:** the parent gets `0 0 0 2.5px var(--acc)` and a dashed `DropSlot` at the insertion index.
- **Drop:** `dock` writes `stepOf` / `order` and runs `layout`, which stacks steps under the parent. Dragging a step out runs `undock`. Carrying the parent carries its steps (Board.jsx carry rules).
- **Rendering** (Sticky.jsx):
  - steps render as `SmallSticky` with a checkbox; Enter adds the next step (`addStep`);
  - "X of Y done" with a 4px progress bar and a `FoldButton`;
  - when folded, two stacked layers sit behind the sticky;
  - a 2px vertical line runs down the step column;
  - `AddStep` is a 34px dashed button;
  - `addSteps` comes from `tasks/breakdown.js` (Jody breakdown).
- **Delete:** `removeWithSteps`.
- **Exclusions:**
  - steps are not resizable (`kindOfItem` skips them);
  - steps cannot glue (`canJoin` excludes `stepOf`, and stickies are not in `CONNECTABLE` at all).
- **Sticky ports** (lab, `stickyPorts: true`):
  - a hover dot on e/w sides; dragging pulls an arrow edge `{from, fs, fa, to, ts, tx, ty}`;
  - z 5450 / 5440 / 5445;
  - hidden below `portMinZoom` 70;
  - `portGap` 14, `portCorner` 28, `portReach` 22, `portDot` 9, `arrowW` 2, `arrowHead` 11, `arrowCol` #adadad.
- **Keyboard:** Enter in a step adds the next. **Touch:** [UNVERIFIED] nothing specific.

---

## B. Capability table and whitelists

### B.1 Who has what

Legend: Y = yes, - = no, L = lab-only (behind `lab()` settings), F = behind a `flag()`.

| type | hover arcs | glue/link | group resize | resize | rotate | fold | dock | tab-merge | absorbs others | can be absorbed | nest children |
| :-- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| testcard | Y | L | L | Y (engine) | Y | L (`labFold`) | - | - | - | linkset, area | - |
| widget | Y | L | L | Y | - | `collapsed` | Y (old path) | F (`widgets.tabs`) | files (link/media) | area | - |
| note/result/voice/pagethumb | Y [via CARD_TYPES] | L | L | [UNVERIFIED: no KIND entry, so 'grab' only when glued] | - | L | - | - | - | frame, linkset, area | - |
| link | as above | L | L | as above | - | - (NO_FOLD) | - | - | - | frame, linkset, files | - |
| image | as above | L | L | aspect (BoxHandles/engine) | - | - | - | - | - | frame, linkset, files? | - |
| media | Y | L (not audio) | L | Y aspect | Y | - | - | - | - | frame, files | - |
| doc | Y | L | L | Y | Y | L | - | - | - | linkset, area | - |
| sticky | Y | **-** | - | Y (aspect, min 84h) | Y | - | - | - | steps | frame, area, linkset | **Y (steps, 1 level)** |
| conn / slack | Y | L | L | Y (`hSet`) | - | L | Y | - | - | area | - |
| table / viz / web / player / prompt | Y | L | L | Y | - | L | - | - | - | area | - |
| linkset | Y (zone) | - | - | Y (flow) | - | - | Y | - | **Y** | - | - |
| frame | Y (zone) | - | - | Y (flow) | - | - | - | - | **Y (cells)** | - | - |
| area | Y (zone) | - | - | Y (contain) | - | - | - | - | geometric | - | - |
| calendar | Y (zone) | - | - | Y | - | - | - | - | Y | - | - |
| archive | Y (zone) | - | - | Y | - | - | - | - | Y | - | - |
| matrix | ZoneHandles only | - | - | ZoneHandles | - | - | - | - | quadrants | - | - |

The note/link/image rows above are derived from the whitelists, not tested in the browser. Mark the whole table **[UNVERIFIED at runtime]**.

### B.2 Every `item.type` whitelist found

| # | Name | Location | Members / purpose |
| :-: | :-- | :-- | :-- |
| 1 | `CARD_TYPES` | board/Board.jsx:62 | note, result, link, image, voice, slack, conn, pagethumb; auto height via ResizeObserver :181-195 |
| 2 | `AUTO_H` | Board.jsx:63 | auto-height types |
| 3 | `SIZABLE` | Board.jsx:65-66 | conn, slack (`setH`, `hSet`) |
| 4 | `RADIUS` | Board.jsx:116 | per-type corner radius |
| 5 | render switch | Board.jsx:255-325 | type to component |
| 6 | faded exclusion | Board.jsx:205 | types never faded |
| 7 | zoneLike (pointer-events none) | Board.jsx:210, :232 | matrix, archive, frame, linkset, area, calendar |
| 8 | ZoneHandles gating | Board.jsx:334 | zoneLike minus area; minus linkset when jodyHandles |
| 9 | BoxHandles gating | Board.jsx:341-345 | area, table (+doc, media when flag off) |
| 10 | StickyHandles gating | Board.jsx:346 | sticky (flags) |
| 11 | `marqueeHits` zones | Board.jsx:432 | zone list for band select |
| 12 | `lateDrag` exclusion | Board.jsx:818 | area, frame, linkset, calendar, matrix, archive |
| 13 | carry rules | Board.jsx:~900-944 | matrix, calendar, area, sticky steps, archive, linkset, frame |
| 14 | `canDock` | Board.jsx:956 | widget, linkset, slack, conn |
| 15 | `canTab` | Board.jsx:961 | widget |
| 16 | `toFiles` | Board.jsx:985 | link, media |
| 17 | lifted exclusion | Board.jsx:1009 | zone types |
| 18 | layer zone list | Board.jsx:1193 | zone types |
| 19 | `CONNECTABLE` | lab/glueBase.js | widget, note, result, link, image, voice, slack, conn, pagethumb, doc, media, table, viz, web, player, prompt, testcard |
| 20 | `canJoin` field exclusions | lab/glueBase.js | dying, locked, pdock, archived, inSet, stepOf, audio |
| 21 | `KIND` | cursors/engine.js:30-50 | per-type r / rot / min / zone / flow / hSet / wSet |
| 22 | `kindOfItem` | engine.js:216-227 | sticky (not step, not small), media (not audio), widget (not pdock), glued -> 'grab' |
| 23 | `ZONE_T`, `grabKind`, `isPicture` | engine.js:592-597 | zone exclusion; picture edge rule |
| 24 | `ZONES`, `SKIP` | lab/dragAssist.js | obstacles to ignore |
| 25 | `NO_TOOLS`, `NO_FOLD`, `ZONE`, `BAR_OWN` | lab/LabLayers.jsx | tools bar, fold, zone, own-bar types |
| 26 | `DOCKABLE`, `DOCK_W` | focus/dockOps.js | linkset, slack, conn |
| 27 | `itemKey` types | focus/DockedPanels.jsx:200 | docked window kinds |
| 28 | dockable menu | ContextMenu.jsx:56 | menu "Dock" entry |
| 29 | `isCard` (+ dup in Frame.jsx counts) | templates/frameOps.js | sticky, note, link, image, voice, media, prompt, result |
| 30 | `settleSets` exclusion | links/links.js:106 | zone types |
| 31 | `canHold` | board/stepsCore.js | sticky main only |
| 32 | addCards types | widgets/files.js | link, media |
| 33 | `NAMES` | lab/cardTabs.js | tab titles |
| 34 | `SKIP` | lab/StickyPorts.jsx | port exclusions |
| 35 | `HOLDS` | board/areas.js:164 | what an area holds |
| 36 | `SKIP` | templates/calendar.js:14 | calendar exclusions |
| 37 | `SHARED_TYPES` | live.js | live-shared types |
| 38 | `AREAS` | place.js:28 | placement avoidance |
| 39 | `MIN` per zone | items/ZoneHandles.jsx:16 | plan 640x480 (zone 240), frame 320x220, archive 600x200; linkset 360x200, calendar 840x620, area 240x160 inline (:157-187) |

Note that #39 disagrees with #21 for area: ZoneHandles uses 240x160 (:181-182) while `KIND.area` uses 160x120. That is an existing inconsistency to resolve in the registry.

### B.3 Best implementation per capability

| Capability | Best | Why | Wiring today |
| :-- | :-- | :-- | :-- |
| hover/handles/rings | cursors/engine.js | imperative rAF, reads CSS radius, zoom-aware | capture `pointerdown`, `#jc-ov` SVG at z 5600, `KIND` gate |
| move/drag | Board.jsx `onItemPointerDown` + dragAssist | safe area, friction, snapper | React handler, `moveItems` per frame |
| link/group | lab/glue.js + JoinFigma | clear preview, one undo | `CONNECTABLE`, `canJoin`, `joinPreview` store |
| resize | engine.js `dragMove` | contain, stop, aspect, groups, multi | `KIND` |
| docking | lib/docking.js + DockSlot | pure solver, shared visuals | `DOCKABLE`, `canDock` |
| drop preview | Frame cell highlight | tint, ring, explicit pill copy | `frameHover` store |
| absorb | links.js `settleSets` | simplest contract (middle inside -> member) | post-drop pass |
| nesting | stepsCore.js | explicit parent, order, rollup | `stepOf`, `canHold` |
| zone edge resize (legacy) | ZoneHandles.jsx | live re-flow callback (`live`), snapper | per-type branches |

---

## C. Unified architecture (recommendation)

### C.1 The one design

Four layers, one input session, one overlay, and a capability registry that replaces every whitelist.

```
@jody-kit/core      pure TS: geometry, camera math, glue graph, dock solver, splits,
                    drop resolution, constraint pipeline, patch ops. No DOM, no React.
@jody-kit/react     headless hooks + BoardProvider + one PointerSession state machine.
                    Imperative overlay renderer (port of engine.js frame()).
@jody-kit/shells    <Board>, <BoardItem>, <DockColumn>, <DropHighlight>, <JoinSlot>,
                    <ContainerBody>. Styled with the gold-standard CSS.
widgets             defineWidget({...}) declarations; no interaction code inside.
```

### C.2 The capability registry

```ts
type Axis = 'row' | 'col';
type Side = 'n' | 'e' | 's' | 'w';

interface Capabilities {
  move?: boolean | { handle?: 'any' | 'header' | string /* selector */ };
  resize?: false | {
    min: { w: number; h: number };
    max?: { w: number; h: number };
    aspect?: 'free' | 'keep' | 'keep-on-shift';
    sides?: Side[] | 'all';
    marks?: Partial<{ hSet: boolean; wSet: boolean; also: string }>;
    flow?: (item: Item, next: Box) => Patch[];   // live re-flow (frame, linkset)
    contain?: boolean;
  };
  rotate?: false | { snapDeg: number };
  link?: false | { axes: Axis[]; cross?: boolean };       // glue
  fold?: false | { height: number; mode: 'labFold' | 'collapsed' };
  dock?: false | { width: number; compactView?: string };
  tabs?: false | { max: number };
  zone?: boolean;               // background container: pointer-through, never lifted
  drop?: DropTarget;            // see C.5
  nest?: NestSpec;              // see C.6
  ports?: false | { sides: Side[] };
  corner?: { radius: number; shape?: 'round' | 'squircle' }; // otherwise read from CSS
}

interface WidgetDef<T extends Item = Item> {
  type: T['type'];
  render: React.ComponentType<{ item: T; api: ItemApi<T> }>;
  caps: Capabilities | ((item: T) => Capabilities);   // dynamic: audio media, steps, pdock
  autoHeight?: boolean;
  kindOf?: (item: T) => string;                       // accepts-matching tags (C.5)
}

declare function defineWidget<T extends Item>(def: WidgetDef<T>): WidgetDef<T>;
```

`caps` as a function covers every field-based exception that today lives in `kindOfItem` and `canJoin`: audio media, steps, small stickies, `pdock` and archived.

### C.3 Controlled data contract

```ts
interface Item { id: string; type: string; x: number; y: number; w: number; h: number;
  z: number; rot?: number; parentId?: string; slot?: string | number; order?: number;
  glue?: { g: string; ax: Axis; cross?: boolean }; dock?: { side: 'left'|'right'; col: number; row: number; w: number; h?: number };
  fold?: boolean; data?: unknown; }

type Op =
  | { op: 'patch'; id: string; set: Partial<Item> }
  | { op: 'add'; item: Item }
  | { op: 'remove'; id: string }
  | { op: 'reparent'; id: string; parentId: string | null; slot?: string | number; order?: number };

interface Txn { ops: Op[]; label: string; undo: 'step' | 'merge' | 'none'; source: 'user' | 'jody' | 'remote'; }

interface BoardProps {
  items: Record<string, Item>;
  onChange: (txn: Txn) => void;   // the app owns persistence, undo, sync
  widgets: WidgetDef[];
  camera?: Camera; onCamera?: (c: Camera) => void;
  settings?: Partial<InteractionSettings>; // TUNED as defaults
}
```

Rules:

- **During a gesture the kit does not call `onChange`.** The preview is transient: transforms on DOM nodes plus overlay drawing. That fixes the per-frame `moveItems` cost.
- **On commit,** one `Txn` with `undo: 'step'` replaces today's `checkpoint()` + `{record: false}` pattern.
- **Live re-flow during a resize** (frame, linkset) is the one case that needs content to move mid-gesture. The kit applies `flow` patches to a transient overlay map and commits once.

### C.4 Event model: one PointerSession

One state machine owned by `<Board>`, not one per widget:

```
idle
  -> hover(target, zone)             // rAF hit test, no React
  -> press(target, zone, t0)
       -> resize | rotate | seam-split | port-pull   (zone != body, 2px)
       -> drag                                       (body, 4px; 6px for nodrag parts / late drag)
       -> band                                       (empty canvas, 4px)
       -> long-press (>= 300ms, no move): no selection change
  drag: each frame runs the constraint pipeline
       snap -> safe-area push -> friction break -> resolve intents:
         join? dock? drop-into(container)? tab? none
       -> one active Intent, rendered by the overlay
  release: commit(intent) -> Txn -> settle animation (260ms) -> quiet -> idle
cancel: Esc or pointercancel -> revert transient state, no Txn
```

Intent resolution runs in a fixed order. Dock (screen edge, 44px) comes first, then nest/drop-into (container under pointer middle), then join (contact side), then free placement. The order removes today's implicit ordering in the Board.jsx up handler (steps, calendar, files, frame, sets, tabs, dock, archive, quadrant).

Modifiers stay as today:

| Modifier | Effect |
| :-- | :-- |
| ⌘ | free move, tear-off, no stop, seam break |
| ⌥ | from centre; single card on band |
| Shift | guides, proportional resize, 15deg rotation |

### C.5 Typed drop protocol

```ts
interface DropTarget {
  accepts: (dragged: Item[], ctx: DropCtx) => boolean | string[]; // kinds, e.g. ['card','link']
  over?: (dragged: Item[], at: Point, ctx: DropCtx) => DropPreview | null; // where, label
  drop: (dragged: Item[], at: Point, ctx: DropCtx) => Op[];        // absorb / convert / place
  out?: (item: Item, ctx: DropCtx) => Op[];                         // drag-out cleanup
}
interface DropPreview { rect?: Box; slot?: string | number; label?: string; tone?: 'accept' | 'done'; }
```

Mapping of today's implementations:

| Today | Protocol |
| :-- | :-- |
| Frame | `over` returns the cell rect and "Drop in X"; `drop` emits reparent to slot plus `faded` for Done |
| Linkset | `drop` reparents and asks the app (callback) for OG fetch; `over` gains the Frame-style highlight |
| Widget files | `drop` emits remove plus a patch to the widget's `data.added` (convert) |
| Sticky | `nest` (C.6) |
| Area | `accepts` all, `drop` returns `[]` (geometric) but `over` highlights |

Data fetching (OG previews) stays in the app: the kit emits an `onAbsorb` callback.

### C.6 Nesting generalisation

```ts
interface NestSpec {
  childTypes: string[] | ((child: Item) => boolean);
  layout: 'stack' | 'flow' | 'cells' | 'free';   // steps | linkset | frame | area
  depth?: number;                                 // steps: 1
  rollup?: (children: Item[]) => { done: number; total: number };
  carry: boolean;                                 // move parent moves children
  fold?: boolean;
}
```

- One field, `parentId` (plus `slot`, `order`), replaces `stepOf`, `inSet`, `archivedIn` and frame cell membership.
- Glue stays separate: it is a peer relation, not a parent.
- Keep the existing field names as adapters in jody-app during migration.

### C.7 Docking generalisation

- `dock` becomes a capability with `width` and optional `compactView`.
- The solver (`lib/docking.js`) moves to core unchanged. `DockSlot` already reuses the join visuals, so the shell has one `<JoinSlot>` used in world space (join) and screen space (dock).
- Docked windows render the widget's own `render` inside `<DockPanel>` (header 56, collapse, bottom resize).

### C.8 Pointer, touch and keyboard

- Pointer events only, with `setPointerCapture` on the board root.
- **Touch:** today handles are disabled (`P.touch`). The kit should keep that by default (`settings.touchHandles = false`) and only support move, band and pinch. Do not promise touch parity in v1.
- **Keyboard:** this is new and needs product sign-off. Proposed:
  - arrows nudge (Shift x10);
  - Enter adds a step;
  - E opens focus (exists);
  - `[`/`]` fold docks (exists);
  - Esc cancels a gesture;
  - ⌘G / ⌘⇧G link and unlink selected;
  - accessible names on handles.
  - [UNVERIFIED] None of the link/unlink shortcuts exist today.

### C.9 Performance

- Hover, handles and previews are drawn in the imperative overlay (rAF, single SVG); React does not render per frame.
- Drag preview uses transient `translate` on item wrappers (as `lab/parting.js` and `--jd-lift-o` already do); commit on drop.
- The camera transform stays on the world div with no React render (as today).
- Hit testing uses a spatial index in core (grid buckets) instead of DOM queries; DOM reads are only for corner radius, and they are cached per item until resize.
- Selectors are per item id. `useItem(id)` must not re-render on other items' changes.
- `watchGroups` / `watchTabs` rAF loops become event-driven: re-layout on a size-change event from ResizeObserver.

### C.10 Z-layer model

Keep the numbers; name them once in core:

| Layer | z |
| :-- | :-- |
| wire svg | 60 (world) |
| band | 50 |
| items | item.z |
| join slot | 0 (under cards) |
| showAreas | 5300 |
| join glow / mid-tab preview | 5440 |
| port arrow / pill alt | 5445 / 5450 |
| guides | 5500 |
| overlay `#jc-ov` | 5600 |
| lifted items | 5700 + z |
| pressing glow | 5702 + n |
| stickers | 5000 |
| drafts | 6000 |
| link pill on top | 99000 |
| dock slot (screen) | 59 / 60 |

### C.11 What not to unify

- **Rotation semantics:** only stickies, docs, media and testcard rotate. Keep it per widget.
- **Frame cells vs Links flow layout:** both are `nest` layouts but different algorithms. Share the protocol, not the layout.
- **Planning matrix quadrants and zones** (`inboxW`, `jodyW`): bespoke, flag `plan.zones`. Leave them as a custom widget with its own ZoneHandles.
- **Touch handles:** do not build them.
- **Tabs inside cards** (`lab/cardTabs.js`): off in TUNED, D-91 keeps them in the lab, and `TabRow` is exported but never rendered (grep found no `<TabRow`). Do not port them. Port only widget tabs (`widgets.tabs`, D-33).
- **Area containment:** geometric, not membership. Keep it as `layout: 'free'` without reparenting unless the owner wants sections to own items.

---

## D. Migration map per type

The visual rule is no change to resting looks. New capabilities reuse the gold-standard visuals: corner arcs and hold squeeze (A.1), JoinFigma slot, glow and pill (A.1.4), the Frame cell highlight for every drop target (A.3.1), and DockSlot (A.2).

| Type | Gains | Visual changes |
| :-- | :-- | :-- |
| testcard | nothing; it is the reference | none |
| widget | labFold (unify with `collapsed`), docking through the same solver as linkset | the fold bar looks like the testcard folded bar; needs design check |
| sticky | glue (new; needs a decision, since stickies were kept out of CONNECTABLE), port arrows unchanged | join slot and pill appear when joining stickies |
| sticky steps | generic `parentId`; possibly depth > 1 (decision) | none |
| note / result / link / image / voice / pagethumb | engine resize handles (today 'grab' only when glued, [UNVERIFIED]), drop into widget files for all | corner arcs on hover |
| doc / media | unchanged, BoxHandles path removed | none |
| conn / slack | unchanged; dock moves to registry | none |
| table / viz / web / player / prompt | dock (new), fold (already lab) | DockSlot preview |
| linkset | drop-over highlight (new) | Frame-style hot highlight on the whole body plus a "Drop in Links" pill |
| frame | unchanged | none |
| area | min size reconciled (240x160 vs 160x120) | none |
| calendar / archive | drop protocol; archive gains preview [UNVERIFIED today] | highlight |
| matrix | stays custom | none |

---

## E. Risks and open questions

### E.1 Stable vs experimental

| Feature | Gate | Status |
| :-- | :-- | :-- |
| Jody cursors, edge handles | `flag('cursors.jody')` true, D-78 | stable |
| Cursor lab panel | `flag('cursors.lab')` false | experimental, do not port |
| Lab card look | `flag('look.labCards')` true, D-84 | stable |
| Widget tabs | `flag('widgets.tabs')` true, D-33 | stable |
| Dock widgets / floating docks | `plan.dockWidgets`, `docks.floating` true | stable |
| Guides | `canvas.guides` true, D-37 | stable |
| Fixed sticky sizes | `cards.fixedSizes` true, D-70 | stable |
| Glue/link, join preview, safe area, friction, seam, fold, split handles, sticky ports, selPriority | `lab()` keys `connect`, `safeArea`, `seam`, `fold`, `splitHandles`, `stickyPorts`, `selPriority`, all true in TUNED (labState.js:168) | lab but shipped on via TUNED (D-91). Treat as **stable defaults** in the kit, configurable |
| Card tabs | `lab('tabsOn')` false | experimental, exclude |
| `showZones`, `joinShow`, `hoverTools` | false in TUNED | debug, exclude |

### E.2 Risks

- **The imperative engine is the hardest port.** 2152 lines with DOM queries and a capture-phase listener. Port it as a contained renderer with a typed input (item boxes, radii, intent), not as hooks.
- **Undo semantics change** from checkpoint/record:false to transactions. jody-app's history (`HISTORY` 60) and debounced persistence (`FLUSH_MS` 180) must accept `Txn`. Remote edits (`applyExternal`) mid-gesture need a rebase rule.
- **Transient drag breaks consumers that read the store mid-drag** (live counts, the minimap, live sharing). [UNVERIFIED] who reads positions during drag.
- **The field renames** (`stepOf`/`inSet`/`archivedIn` to `parentId`) touch persistence and sync (`SHARED_TYPES`, live.js). Use adapters first.
- **Two resize systems** (engine and ZoneHandles/BoxHandles) disagree on minimums. Pick the engine's `KIND` values or the ZoneHandles values per type, with design sign-off.
- **The testcard is a mock.** The kit's demo must not ship it as a real widget.

### E.3 Open questions for the owner

1. Should stickies glue? They are deliberately not in `CONNECTABLE`.
2. Should nesting go deeper than one level for steps?
3. Should areas own their children (reparent) or stay geometric?
4. Should widget `collapsed` and card `labFold` merge into one fold?
5. Is keyboard parity (link/unlink/resize) in scope for v1?
6. Docking for every widget, or a curated list?

### E.4 Not read (unverified)

`widgets/WidgetFrame.jsx`, `tasks/Sections.jsx`, `widgets/tabOps.js`, `lib/tabs.js`, `board/dragExtras.js` (only its use), `lib/geom.js`, `lib/grid.js`, `board/areas.js` (beyond :164), `StickyHandles.jsx`, `StickyActions.jsx`, `tasks/breakdown.js`, `styles.css` lab blocks (`jd-joining`, `data-held`, `lab-anim` 700ms, `jd-dockin`), `design/zoneHover.js`, `media/Edges.jsx`, `focus/itemActions.js` archive code, `templates/calendar.js` hover. Claims that depend on them are marked above.
