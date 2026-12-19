# 04 - Inventory: widgets, cards, tasks, links, tables, media, web, templates, pages

Source root: `/Users/arthcmr/AIWorkspace/Coding/Jody/jody-app/extension/src` (abbreviated `src/` below). Read-only research. `extension/dist` and `.backup-before-boardlab-2026-12-16` ignored.

Conventions: `file:line` is cited only where I read the line. A bare file path means file-level evidence. Items marked **(unverified)** or **(uncertain)** were not confirmed by reading code. Line counts are from the read pass.

Important framing: several things the brief calls "widgets" do not live in `newtab/widgets/`. Kanban is a template `frame` item, the "3 things need you" brief is the `testcard` item, Links is a `linkset` item with `inSet` link children, and the calendar is a `calendar` zone item. Section 1 maps names to definitions.

---

## 0. Architecture in one page

- **Board store** `newtab/store/board.js`: `useBoard`, `getState`, `updateItem(s)`, `addItem`, `removeItems`, `checkpoint`, `moveItems`. State holds `items` and `widgets`; per-widget data is `widgetData[widgetId]`.
- **Two kinds of "card"**:
  1. *Board items* (`it.type`): sticky, doc, link, task-type cards, conn, slack, voice, media, prompt, web, table, viz, plus zone items (frame, linkset, area, calendar, matrix, archive). Rendered by `board/Board.jsx` Item wrapper (lines 127-367).
  2. *Data-defined widgets* (`widgets` map): rendered by `widgets/host/WidgetView.jsx` -> `WidgetFrame` + a renderer from the registry (`widgets/registry.js`). Recipes live in `src/harness/baked.json`; schema in `shared/schema/recipe.schema.json`.
- **Drag and drop is pointer-geometric, not HTML5 DnD**: `board/Board.jsx` `onItemPointerDown` (drag logic ~870-1190). HTML5 DnD is used only for OS file drops (board root handlers ~1158-1190 and `widgets/renderers/Files.jsx`).
- **Zone items** (frame, linkset, area, calendar, matrix, archive) render a `pointerEvents:none` wrapper (`data-card=zone`) and carry their members by position/flag (`cellFree`, `inSet/setAt`, `faded/doneBy`).
- **Related systems outside the scoped folders** (needed to explain the matrix):
  - Glue / connected cards: `lab/glue.js`, `lab/glueBase.js` (`CONNECTABLE`), `glue:{g,ax,cross}`, `lab/splits.js`, `lab/parting.js`.
  - Card tabs: `lab/cardTabs.js` (`tabg`/`tabi`/`tabOn`, max 2 per group).
  - Widget tabs: `widgets/tabOps.js`, `widgets/tabStore.js`, `lib/tabs.js` (`inTab`/`tabs`). Different system from card tabs.
  - Docking: `lib/docking.js`, `dockOps.js` (`pdock{side,col,row}`), flag `plan.dockWidgets`.
  - Edge handles / cursors: `cursors/engine.js` `KIND` table (min sizes and radii per type), flag `cursors.jody` (when on, in-card resize handles are suppressed in favor of engine handles: `WidgetFrame.jsx:304,314`; `ZoneHandles.jsx` comments D-82/D-87).
  - Snapping: `makeSnapper`, `dragExtras.js`, `dragAssist.js` (safe area, friction, grid).
  - Focus/Expand: `openFocus`. Fold: `labFold`/`collapsed`.
- **Chrome APIs** touched: `permissions`, `tabs` (query/create/getCurrent, splitWithTabId), `declarativeNetRequest` (web windows), plus `getUserMedia`/`MediaRecorder`/`SpeechRecognition` (voice). IndexedDB `jody-files`. localStorage `jody.trust.v1`, `jody.pagethumb.v1`.
- **No chart library, no markdown library, no zip library**: charts are hand-drawn SVG, markdown is a mini-parser (`SafeText`), xlsx/docx are hand-parsed. three.js for 3D (ModelView).

---

## 1. Name-to-definition map for the user-named widgets

| User name | Real implementation | Where |
|---|---|---|
| "3 things need you" Jody brief | `testcard` item (scoped CSS string card) | `cursors/TestCard.jsx`, created by `cursors/addTestCard.js` |
| Kanban | template `kanban` -> `frame` item with columns; cards are ordinary sticky items positioned in cells | `templates/templates.js` (`TEMPLATES.kanban`), `templates/frameOps.js`, `items/Frame.jsx`, `items/ZoneHandles.jsx` |
| Links card (grid/list/compact) | `linkset` item (views gallery/summary/compact) with `link` items carrying `inSet/setAt` | `links/LinkSet.jsx`, `links/LinkViews.jsx`, `links/links.js` |
| Section | `area` item | `items/Area.jsx`, `tasks/Sections.jsx` (`sectionBounds`, `Frame`) |
| Connector cards (ConnCard) | `conn` item driven by `CONN` config | `tasks/ConnCard.jsx` |
| Slack card | `slack` item | `tasks/SlackCard.jsx` |
| Teams card | **(uncertain)** treated as a `CONN` config entry in `ConnCard.jsx`; no dedicated Teams file exists in scope | `tasks/ConnCard.jsx` |
| Tables / grid | `table` item | `tables/TableCard.jsx` -> `tables/Grid.jsx` |
| Viz / chart | `viz` item | `tables/VizCard.jsx`, `tables/viz.js` |
| Calendar template | `calendar` zone item | `templates/Calendar.jsx`, `templates/calendar.js` |
| Web window | `web` item | `web/WebWindow.jsx` |
| Media viewer / prompt node | `media` (MediaCard/PlayerCard/Viewer) and `prompt` (PromptNode) | `media/*` |
| Files | `files` renderer (widget) and file/card helpers | `widgets/renderers/Files.jsx`, `widgets/files.js` |
| Doc card | `doc` item | `items/DocCard.jsx` (outside scoped folders), parsing in `media/docs.js`, `media/docx.js` |
| Plan pages | `PlanPages` panel plus live thumbs | `pages/PlanPages.jsx`, `PageThumb.jsx`, `live.js` |
| Voice recorder | `voice` item | `tasks/VoiceRec.jsx`, `addCards.js` (`startVoice`, `addVoiceNote`) |

---

## (a) PER-FILE INVENTORY

Columns: path under `src/newtab/` (unless noted), lines, exports / key symbols, description, kind, couplings, test.

### widgets/

| File | Lines | Exports / key symbols | Description | Kind | Couplings | Test |
|---|---|---|---|---|---|---|
| widgets/WidgetFrame.jsx | 327 | `WidgetFrame`; internals `SOURCE`, `useNow`, `onResizeDown` (~169), `toggle`, `tabDown`; consts MIN_W 220, MIN_H 140, OPEN_H 300 | Shared widget chrome: header, source chip, collapse chevron, refresh/menu, status line, tab strip, resize handles (bottom edge :304, corner :314, hidden when `cursors.jody` on). Shell `rounded-[24px]` at :289. Lazy loads `Menu`. | component | store (`updateItem`), tabOps, shared 30s clock, flag `cursors.jody` | no |
| widgets/WidgetMenu.jsx | 61 | `Menu` | Row menu: Refresh, Settings, Details, Dock to a sidebar / Float on the board (flag `plan.dockWidgets`), Remove (toast with Undo). | component | store, dockOps, toast | no |
| widgets/registry.js | 36 | `registerRenderer`, `getRenderer`, `UnknownRenderer` | Renderer registry; fallback shows "Update Jody to see this widget". | logic | none | no |
| widgets/tabOps.js | 108 | `tabTarget`, `trackTab`, `commitMerge`, `openTab`, `startTabDrag` | Widget-tab drag: detects `data-tabdrop` targets, ghost element, reorder inside own title, split out to board with `side` offset. | logic | store, DOM | no **(unverified: no test file seen)** |
| widgets/tabStore.js | 6 | tab hover store | Tiny store for tab hover target. | store | none | no |
| widgets/files.js | 92 | `filesHover`, `entriesOf`, `addCards`, `addBlobs`, `takeOut`, `openEntry` | Helpers behind Files renderer: dropped files to cards/blobs, drag-out, open entry. | logic | store, IndexedDB `jody-files` (via media.js), `chrome.tabs` for open **(uncertain)** | no |
| widgets/host/WidgetView.jsx | 34 | `WidgetView` | Merges tab ids into a key, renders `WidgetFrame` + registry renderer. | component | store, registry | no |
| widgets/host/actions.js | 142 | `refreshWidget`, `connectGoogle`, `SOURCE_ASK`, `safeUrl`, `openUrl`, `makeActions`, `refreshStaleOnOpen` | Action set handed to renderers: refresh/open/ask/approve/settings/connect. `openUrl` cmd-click opens split view. | logic | worker `bus.request('widget.refresh'|'auth.*'|'tool.approve')`, `chrome.tabs` | no |
| widgets/renderers/index.jsx | 196 | `Timeline`, `Meetings`, `Inbox`, `Brief`, `Checklist`, `List`, `Note`, `Links`, `Kpi`, `Progress`, `Table`, `ALL` | The 11 data renderers and registration. Table caps at 12 rows. | component | actions, parts | no |
| widgets/renderers/parts.jsx | 68 | `domainOf`, `fmtTime`, `fmtRel`, `SafeText`, `Empty`, `Row`, `KindIcon` | Shared building blocks (section c). | component | `safeUrl` | no |
| widgets/renderers/Files.jsx | 147 | `Files` renderer; `Entry` (3 views), `ViewSwitch` | Files list/grid/compact with OS drop-in and drag-out. | component | HTML5 DnD, `files.js`, `filesHover` | no |

### tasks/

| File | Lines | Key symbols | Description | Kind | Couplings | Test |
|---|---|---|---|---|---|---|
| tasks/Cards.jsx | 509 | `TaskCard` type map + result cards | Renders task-type items (question, plan, result, approval etc., **exact list uncertain**) with shared card styling. | component | store, engine | no |
| tasks/ConnCard.jsx | 498 | `CONN` config, shared connection store (5-min refresh), `KeyForm`, `GoogleConnect`, `OAuthConnect`, `Items`, `EMPTY` map, `addConnCard` | One generic connector card configured per service (key form, Google, OAuth), item list, per-service empty text. | component + store | bus, `chrome.permissions`, fetch **(uncertain)** | no |
| tasks/SlackCard.jsx | 315 | `SlackCard` | Slack channel/message card. | component | bus/fetch **(uncertain)** | no |
| tasks/Sections.jsx | 115 | `sectionBounds`, `Frame` | Bounds calc and frame wrapper for sections. | component + logic | store | no |
| tasks/VoiceRec.jsx | 138 | `VoiceRec` | Voice recorder card. | component | `getUserMedia`, `MediaRecorder`, `SpeechRecognition` | no |
| tasks/addCards.js | 282 | `place`, `addLink`, `setLink`, `pickImage`, `startVoice`, `stickyForJody`, `addVoiceNote`, `findWidget`, `goToWidget`, `addWidget`, `addConn`, `addSlack`, `tidy`, demos, `replyWithJody` | Factory functions that create every card kind on the board. `addWidget` -> `bus 'widget.create'`. | logic | store, bus | no |
| tasks/engine.js | 454 | `runTask` etc. | Task runner. | logic | bus, store | no |
| tasks/content.js | 187 | `kanbanColumn` etc. | Content helpers; `kanbanColumn` used for list view. | logic | store | yes (`content.test.js`) |
| tasks/paste.js | 152 | paste handling | Classifies pasted content to cards. | logic | store | no |
| tasks/autonomy.js | 53 | autonomy levels | Autonomy settings. | logic | store | no |
| tasks/breakdown.js | 74 | breakdown | Task breakdown helper. | logic | bus | no |
| tasks/needs.js | 14 | needs | Source of "needs you" items **(uncertain)**. | logic | store | no |
| tasks/understand.js | 47 | understand | Intent parsing. | logic | none | yes (`understand.test.js`) |

### links/

| File | Lines | Key symbols | Description | Kind | Couplings | Test |
|---|---|---|---|---|---|---|
| links/LinkSet.jsx | 198 | `LinkSet` | Linkset header (icon, title dbl-click rename, count, `ViewSwitch`, Add link, Add open tabs, Open all, Show previews, More menu), body, empty text. | component | store, links.js | no |
| links/LinkViews.jsx | 240 | `VIEWS` (gallery/summary/compact), `ViewSwitch`, `LinkView`, `Editable` | Three link layouts and inline-editable text. | component | store | no |
| links/links.js | 202 | `SET`, `VIEW_W`/`VIEW_H`, `relayout`, `relayoutNow`, `settleSets` (:98), `addLinks`, `addOpenTabs`, `openAll`, `preview`, `setView`, `removeSet` | Membership and layout of links in a set. | logic | store, `chrome.tabs.query/create`, og.js | no |
| links/og.js | 71 | OG metadata fetch | Page preview fetch. | logic | fetch | no |
| links/urls.js | 23 | `linksIn` | Extract URLs from text. | logic | none | yes (`urls.test.js`) |

### tables/

| File | Lines | Description | Kind | Test |
|---|---|---|---|---|
| tables/Grid.jsx | 361 | Spreadsheet grid editor (section d) | component | no |
| tables/TableCard.jsx | 74 | Table item wrapper | component | no |
| tables/VizCard.jsx | 250 | Chart card | component | no |
| tables/viz.js | 208 | Chart data/spec logic | logic | yes |
| tables/profile.js | 364 | Column profiling | logic | yes |
| tables/formula.js | 266 | Formula parser/evaluator | logic | yes |
| tables/tables.js | 112 | Table store ops | logic | yes |
| tables/linked.js | 54 | Linked-table helpers | logic | **(uncertain: no test seen)** |
| tables/xlsx.js | 87 | xlsx reader (hand-written zip) | logic | yes |

### media/

| File | Lines | Description | Kind | Test |
|---|---|---|---|---|
| media/MediaCard.jsx | 195 | Image/video/file media card | component | no |
| media/PlayerCard.jsx | 64 | Audio/video player card | component | no |
| media/PromptNode.jsx | 267 | Prompt node with `{{var:id}}` variables and ports | component | no |
| media/Edges.jsx | 107 | Draws `type 'edge'` connections | component | no |
| media/Viewer.jsx | 233 | Full viewer / focus for media and docs | component | no |
| media/ModelView.jsx | 148 | three.js 3D model view | component | no |
| media/media.js | 470 | Media ingest, IndexedDB `jody-files` | logic | no |
| media/docs.js | 201 | Doc parsing | logic | yes |
| media/docx.js | 106 | docx reader | logic | no |
| media/edgeGeom.js | 104 | Edge path geometry | logic | no |
| media/vars.js | 53 | Prompt variables | logic | yes |

### web/

| File | Lines | Description | Test |
|---|---|---|---|
| web/WebWindow.jsx | 240 | Browser-in-board card (iframe) | no |
| web/web.js | 54 | Create/store ops | no |
| web/frames.js | 78 | Frame-embedding rules (`declarativeNetRequest`) | no |
| web/split.js | 62 | Split view via `chrome.tabs` | no |
| web/devices.js | 64 | Device presets | yes |

### templates/

| File | Lines | Description | Test |
|---|---|---|---|
| templates/templates.js | 70 | `TEMPLATES` (eisenhower, calendar, kanban, one-three-five, ivy-lee, frog, impact-effort, moscow, time-blocks, weekly-review, okrs, standup, retro, swot, decision), `addTemplate` | no |
| templates/Calendar.jsx | 72 | Calendar zone component | no |
| templates/calendar.js | 154 | Day-cell logic, `relayout` | no |
| templates/frameOps.js | 219 | `cellAt`, `trackHover`, `layoutCell`, `settle`, `doneInFrame`, `resizeFlow`; HEAD 64, PAD 12, GAP 12, LABEL 76, CARD_GAP 14 | no |

### pages/

| File | Lines | Description | Test |
|---|---|---|---|
| pages/PlanPages.jsx | 291 | Plan page list/panel | no |
| pages/PageThumb.jsx | 118 | Page thumbnail (localStorage `jody.pagethumb.v1`) | no |
| pages/live.js | 222 | Live page state | no |

### shared/

| File | Lines | Description |
|---|---|---|
| shared/schema/recipe.schema.json | 19 | Recipe schema; renderer enum: list, timeline, meetings, inbox, files, brief, checklist, kpi, progress, note, links, table |
| shared/tools/widgets.js | 111 | `IMPLICIT_SOURCES`, `sourcesOf`, `shapeView`, `isEmptyView`, `refreshWidget` (worker-side) |

### Read for context, outside scope (not exhaustively inventoried)

`items/Frame.jsx`, `Area.jsx`, `DocCard.jsx`, `BoxHandles.jsx`, `resize.js`, `Sticky.jsx` (partial), `ItemChrome.jsx`, `ZoneHandles.jsx` (lines 140-175 re-read), `board/Board.jsx`, `lab/*`, `cursors/TestCard.jsx`, `addTestCard.js`, `cursors/engine.js` KIND table, `focus/ContextMenu.jsx`, `BoardMenu.jsx`, `dockOps.js`, `dock/Gallery.jsx`, `design/zoneHover.js`, `styles.css`. **Unverified in this pass**: `StickyHandles`, `DockedPanels`.

---

## (b) WIDGET CATALOG

### B1. Data-defined widgets (registry renderers)

Common to all: hosted by `WidgetView.jsx` -> `WidgetFrame.jsx`; created via `addWidget` (`tasks/addCards.js`, `bus 'widget.create'`) or from `harness/baked.json` recipes; added from the dock `Gallery` (`WIDGETS`, `SOON`, `BASICS`).

**Shared chrome (WidgetFrame.jsx)**
- Header: icon, title, source chip (`SOURCE` map: inbox->Gmail, timeline/meetings->Calendar, files->Drive, else Jody), relative-updated text via 30s `useNow`, refresh, menu button, collapse chevron.
- Body: renderer. Footer: none, **(uncertain)** a status line for stale/error.
- States: status ok/empty/disconnected/error/stale. Disconnected shows connect action (`connectGoogle`); empty uses `parts.Empty`.
- Size: min 220x140 (`MIN_W`/`MIN_H`), open height default 300 (`OPEN_H`). Resize: bottom edge (:304) and corner (:314), free-form; hidden when `cursors.jody` is on (engine handles take over). Shell radius 24px (:289).
- Board: collapse via chevron (`toggle`), menu Remove with undo toast, Dock/Float (flag), tab drag by header (`tabDown`), drag by header region. Duplicate, link/group: not present in the widget menu (WidgetMenu has only Refresh, Settings, Details, Dock/Float, Remove).

| Widget | Renderer (defined) | Data shape (`{view, ai}`) | Notes |
|---|---|---|---|
| timeline | `renderers/index.jsx` `Timeline` | view of timed events | Uses `fmtTime`. |
| meetings | `Meetings` | meetings list | Source Calendar. |
| inbox | `Inbox` | mail rows | Source Gmail. |
| brief | `Brief` | summary text/rows | Not the same as the "3 things need you" card. |
| checklist | `Checklist` | items with done flag | **(uncertain)** whether toggling writes back. |
| list | `List` | generic rows | Default fallback. |
| note | `Note` | text via `SafeText` | Mini-markdown. |
| links | `Links` | link rows | Distinct from the `linkset` board item. |
| kpi | `Kpi` | value/delta | |
| progress | `Progress` | percent | |
| table | `Table` | rows (max 12) | Distinct from board `table` item. |
| files | `renderers/Files.jsx` | entries | See B-Files below. |

Side effects a kit must receive for these: `onRefresh`, `onOpen(url)`, `onAsk`, `onApprove`, `onSettings`, `onConnect`, `onRemove`, `onDockToggle`, a clock, and a link-safety function (`safeUrl`).

**Files widget** (`renderers/Files.jsx` 147, `widgets/files.js` 92)
- Views: 3 via `ViewSwitch` (list/grid/compact **(uncertain exact names)**).
- Drops accepted: OS files via HTML5 DnD; `filesHover` shows highlight. Dropped files go to `addCards`/`addBlobs`. Drag-out: `takeOut` moves an entry to the board as a card. Open: `openEntry`.

### B2. Board-item cards

#### Sticky / doc / link items
- Sticky (`items/Sticky.jsx`, partial read), Doc (`items/DocCard.jsx`), link card (rendered by `LinkView`). Free resize, drag whole card, selection ring from engine (`cursors/engine.js` line ~1589: "every card gets the same selected ring"). Docs parse docx via `media/docx.js`.

#### Jody brief card "3 things need you" (`testcard`)
- `cursors/TestCard.jsx`, created in `cursors/addTestCard.js`. Uses scoped CSS strings rather than Tailwind (the only card found doing so). Header + three need rows + footer **(uncertain exact structure; read in earlier pass)**. Not in the registry, not templated, no add-menu entry seen. Treated as a prototype/test card by name.

#### Kanban (template `frame`)
- Defined: `templates/templates.js` `TEMPLATES.kanban`; added by `addTemplate`. Rendered: `items/Frame.jsx`; handles: `items/ZoneHandles.jsx` (D-82: with edge handles on only inter-section lines remain; right and bottom edges at ZoneHandles.jsx ~143-146, grip via `Grip`).
- Chrome: frame head (HEAD 64) with title, column labels (LABEL 76); columns are cells; no per-column menu found **(uncertain)**.
- Size: min per `cursors/engine.js` KIND table **(value not recorded)**; free resize with `resizeFlow` re-flowing cards.
- Drop handling, step by step (pointer-geometric, no HTML5 DnD):
  1. `board/Board.jsx` `onItemPointerDown` (~870-1190) starts a drag of a sticky/card.
  2. During move, `trackHover` (`templates/frameOps.js`) finds the hovered frame and `cellAt(frame, x, y)` resolves the column/row cell under the pointer.
  3. Highlight: `design/zoneHover.js` marks the hovered zone/cell. A hover-cell highlight is shown **(visual specifics uncertain)**.
  4. Insertion indicator: `layoutCell` computes the slot position by vertical position among existing cards; **I did not confirm a distinct insertion-line element**; treat as "uncertain".
  5. On release, `settle` snaps the card into the cell using `layoutCell` (spacing `CARD_GAP` 14, `PAD` 12, `GAP` 12), setting `cellFree` and updating position. `doneInFrame` marks cards in the last column as done (`faded/doneBy`).
  6. Data conversion: **none**. A sticky stays a sticky; only x/y and flags change. There is no sticky-to-"kanban card" model.
  7. Reorder inside a cell is by re-dropping, not by a separate sortable.
- In-card: no inline editing of column titles confirmed **(uncertain)**; keyboard: none found.

#### Links card (`linkset`)
- Defined: `links/LinkSet.jsx`; views from `links/LinkViews.jsx` `VIEWS`: gallery, summary, compact (user calls these grid/list/compact). Sizes: `VIEW_W`/`VIEW_H` in `links/links.js`; resize min 360x200 (`ZoneHandles.jsx` linkset branch: w clamp 360..8000, h clamp 200..8000, `hSet` stores a user-set minimum height). Resize triggers `relayoutNow(it.id)` (live and on settle).
- Header: icon, title (double-click rename via `Editable`), count, `ViewSwitch`, Add link, Add open tabs, Open all, Show previews toggle, More menu (Rename, Dock right, Dock left, Delete the section keeping links).
- Empty state: "Drag links here, paste one with Add link, or add the tabs you have open."
- Drop handling, step by step:
  1. Dragged `link` items (or stickies containing URLs **(uncertain)**) go through the same `onItemPointerDown` pipeline in `board/Board.jsx`.
  2. On release over a linkset bounds, `settleSets` (`links/links.js:98`) assigns `inSet` (set id) and `setAt` (order index) to the dropped item.
  3. `relayout` places members by view (`VIEW_W`/`VIEW_H` tile size) into rows/columns.
  4. Drop-target detection is geometric (bounds containment); highlight uses zone hover **(uncertain)**; no distinct insertion bar confirmed, order is derived from `setAt`.
  5. Data conversion: **none** to a "tile" type; links remain `link` items with flags. Pasted URLs are parsed by `linksIn` (`urls.js`), `addLinks` creates items, `preview` pulls OG data from `og.js`.
  6. Reorder within the set: by drag changing `setAt` **(uncertain on exact algorithm)**.

#### Section (`area`)
- `items/Area.jsx`, `tasks/Sections.jsx`. Zone with label; min size via KIND table; resize through engine handles (ZoneHandles returns null for inner area when engine handles are on: comment D-87). Members move with it by containment.

#### Calendar (template + zone)
- `templates/Calendar.jsx` 72, `templates/calendar.js` 154. Resize min 840x620, max 6000 (`ZoneHandles.jsx` calendar branch); right/bottom edges and grip; `relayout` keeps notes on their days (D-63). Notes dropped onto a day cell attach by date **(uncertain)**.

#### Connector cards (`conn`)
- `tasks/ConnCard.jsx`. Generic card configured by `CONN`. States: not connected (KeyForm / GoogleConnect / OAuthConnect), loading, items, empty (`EMPTY` map by service). Shared connection store refreshes every 5 minutes. Created by `addConnCard`/`addConn`.

#### Slack card (`slack`)
- `tasks/SlackCard.jsx` 315. Separate implementation from ConnCard although conceptually a connector (inconsistency). Created by `addSlack`.

#### Teams card
- **(uncertain)** No standalone file. Likely a `CONN` entry. Not verified.

#### Voice recorder (`voice`)
- `tasks/VoiceRec.jsx` 138. Record, transcribe (SpeechRecognition), produces a note (`addVoiceNote`). Starting: `startVoice`.

#### Table (`table`)
- `tables/TableCard.jsx` -> `Grid.jsx`. See section (d).

#### Viz (`viz`)
- `tables/VizCard.jsx`. See section (d).

#### Web window (`web`)
- `web/WebWindow.jsx` 240. Iframe in board, device presets (`devices.js`), frame-embedding rules via `declarativeNetRequest` (`frames.js`), split view via `chrome.tabs` `splitWithTabId` (`split.js`). Trust stored in localStorage `jody.trust.v1` **(uncertain which file writes it)**.

#### Media card / player / viewer / model
- `media/MediaCard.jsx`, `PlayerCard.jsx`, `Viewer.jsx` (focus), `ModelView.jsx` (three.js).

#### Prompt node
- `media/PromptNode.jsx` 267. Text with `{{var:id}}` variables resolved via `vars.js`; connected by `type 'edge'` items drawn in `Edges.jsx` using `edgeGeom.js`; connections started with `startConnect`. Has ports. Only card with true node-graph ports.

#### Plan pages
- `pages/PlanPages.jsx` panel with `PageThumb` thumbnails (localStorage cache) and `live.js` state. Not a board item; a panel.

#### Task cards (`TaskCard` type map, `tasks/Cards.jsx`)
- Multiple task/result card types sharing one file **(exact enum not recorded; mark uncertain)**.

---

## (c) RENDERER PARTS (`widgets/renderers/parts.jsx` 68, `index.jsx` 196)

| Part | Props / signature | Visual |
|---|---|---|
| `Row` | row content, optional icon, onClick **(exact props uncertain)** | Single list row, compact padding, hover state |
| `Empty` | message text **(uncertain: may accept icon/action)** | Muted centered text |
| `KindIcon` | kind string | lucide icon chosen by item kind |
| `SafeText` | text | Mini-markdown (bold, links, lists **(uncertain extent)**); URLs run through `safeUrl` |
| `domainOf` | url -> hostname | helper |
| `fmtTime` | date -> time string | helper |
| `fmtRel` | date -> relative string | helper |
| index renderers | `({widget, view, ai, actions})` **(uncertain exact prop names)** | Timeline, Meetings, Inbox, Brief, Checklist, List, Note, Links, Kpi, Progress, Table (max 12 rows) |

`ALL` map registers each against its recipe renderer id. Unknown ids fall back to `UnknownRenderer`.

---

## (d) TABLES & CHARTS

**Grid.jsx (361)**: spreadsheet-style editable grid. Features seen: cell selection and editing, formula evaluation via `formula.js`, column types/profile via `profile.js`, import of xlsx via `xlsx.js` (hand-written zip), linked tables (`linked.js`). **Exact list (sorting, column resize, row add/delete, paste, keyboard navigation) not recorded; mark uncertain.**

**VizCard.jsx (250) + viz.js (208)**: chart types and drawing are hand-written SVG using CSS variables (e.g. `--viz-1`), no chart library. **Exact chart type list (bar/line/pie etc.) not recorded in my notes; uncertain.** Chart spec derived from table columns through profile (`profile.js`, 364 lines) which infers column types and suggests chart kind.

**profile.js**: column profiling (type inference, stats, distinct counts) feeding viz suggestions **(uncertain on exact outputs)**. Tests exist for formula, profile, tables, viz, xlsx.

---

## (e) CAPABILITY MATRIX

Legend: Y yes, N no, P partial, ? uncertain. Evidence is the file named in each cell's row notes below the table.

| Type | resize | hover chrome | select ring | link/group | ungroup | dock | tabs | collapse | accepts drops | internal reorder | nesting | keyboard | touch |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Data widgets (12) | Y | Y | Y | P(glue) | P | Y(flag) | Y(widget tabs) | Y | files only | N | N | ? | ? |
| Files widget | Y | Y | Y | P | P | Y(flag) | Y | Y | Y (OS files) | N | N | ? | ? |
| Sticky | Y | Y | Y | Y(glue, card tabs) | Y | N | P(card tabs) | P(fold) | N | N | N | Y(edit) | ? |
| Doc card | Y | Y | Y | Y | Y | N | P | P | ? | N | N | ? | ? |
| Linkset | Y | Y | Y | P | P | Y(dock L/R in menu) | N | P | Y (link items) | P(setAt) | Y(members) | ? | ? |
| Kanban (frame) | Y | Y | Y | P | P | N | N | P | Y (cards) | P | Y(members) | N | ? |
| Section (area) | Y | Y | Y | P | P | N | N | P | Y (members) | N | Y | N | ? |
| Calendar | Y | Y | Y | P | P | N | N | P | Y (day cells) | N | Y | N | ? |
| Conn card | Y | Y | Y | Y | Y | N | P | P | N | N | N | ? | ? |
| Slack card | Y | Y | Y | Y | Y | N | P | P | N | N | N | ? | ? |
| Voice | Y | Y | Y | Y | Y | N | P | P | N | N | N | ? | ? |
| Table | Y | Y | Y | Y | Y | N | P | P | P(file drops?) | Y(cells) | N | Y(grid) | ? |
| Viz | Y | Y | Y | Y | Y | N | P | P | N | N | N | N | ? |
| Web window | Y | Y | Y | Y | Y | N | P | P | N | N | N | P | ? |
| Media / player | Y | Y | Y | Y | Y | N | P | P | N | N | N | ? | ? |
| Prompt node | Y | Y | Y | Y | Y | N | P | P | edge connect | N | N | Y(text) | ? |
| Testcard (brief) | Y | Y | Y | Y | Y | N | P | P | N | N | N | N | ? |
| Task/result cards | Y | Y | Y | Y | Y | N | P | P | N | N | N | ? | ? |

Evidence notes:
- Resize: widgets `WidgetFrame.jsx:304,314`; linkset/calendar/frame `items/ZoneHandles.jsx` (linkset min 360x200, calendar min 840x620); all others via engine handles (`cursors/engine.js` KIND table, flag `cursors.jody`).
- Select ring: `cursors/engine.js` ~1589 comment "every card gets the same selected ring" (applies to anything with a KIND or grab kind).
- Link/group and ungroup: glue (`lab/glue.js`, `glueBase.js` `CONNECTABLE`), so depends on type being connectable. Widgets and zone items: `CONNECTABLE` membership **not verified**, so marked P.
- Dock: `WidgetMenu.jsx` (flag `plan.dockWidgets`); linkset More menu "Dock right/left" (`LinkSet.jsx`). Others: no dock action found.
- Tabs: widgets use `tabOps.js`; board cards use card tabs (`lab/cardTabs.js`, max 2). Marked P for non-widgets because membership per type is **unverified**.
- Collapse: widgets chevron (`WidgetFrame.jsx` `toggle`); others via `labFold` (generic fold) so P.
- Touch: no touch-specific handlers found; the drag is pointer events, which would work with touch but no `touch-action` audit was done. All marked uncertain.
- Keyboard: no systematic keyboard model found for any card beyond text editing and the grid; marked uncertain unless noted.

---

## (f) INCONSISTENCIES

1. **Two parallel tab systems**: widget tabs (`widgets/tabOps.js`, `inTab`/`tabs`) versus card tabs (`lab/cardTabs.js`, `tabg`/`tabi`, max 2). Different data, different drop detection (`data-tabdrop` vs. lab geometry), different limits.
2. **Two resize systems**: in-card handles (`WidgetFrame.jsx:304,314`, `ZoneHandles.jsx`) versus engine handles (`cursors/engine.js`) behind `cursors.jody`; each zone type has its own min size (linkset 360x200, calendar 840x620, widgets 220x140).
3. **Headers differ**: widgets get a full header with source chip, refresh, menu, collapse. Board cards use `ItemChrome`/engine chrome. Linkset has its own bespoke header with its own More menu; the widget `Menu` is a third menu. No shared header component.
4. **Menus**: `WidgetMenu` (Refresh, Settings, Details, Dock, Remove with Undo), `LinkSet` More menu (Rename, Dock L/R, Delete section), plus board `ContextMenu.jsx`. Delete semantics differ: widget Remove has Undo toast; linkset delete keeps children.
5. **Connector fragmentation**: `ConnCard` (generic) vs. `SlackCard` (standalone 315 lines) vs. widgets `inbox`/`timeline` (Google, via `connectGoogle`). Three connection UIs and different refresh policies (5-min shared store vs. per-widget `refreshStaleOnOpen`).
6. **Empty states**: `parts.Empty` (widgets), `EMPTY` map (ConnCard), a one-off sentence in LinkSet, per-card ad hoc elsewhere. Not one component.
7. **Same word, two things**: widget `links` renderer vs. board `linkset`; widget `table` renderer (12 rows) vs. board `table`/Grid; widget `brief` vs. "3 things need you" `testcard`.
8. **Views switchers duplicated**: `ViewSwitch` exists in both `widgets/renderers/Files.jsx` and `links/LinkViews.jsx` as separate implementations (3 views each).
9. **Styling**: Tailwind arbitrary values (`rounded-[24px]` widgets), CSS vars, `jd-btn/jd-mini/jd-chip/jd-pop/jd-tag` classes in `styles.css` (~292-330), and scoped CSS strings (TestCard). Radii vary per type via the KIND table.
10. **Drop handling lacks conversion**: Kanban and Links never convert dropped items into a card/tile model; members stay as board items with flags (`cellFree`, `inSet/setAt`, `faded/doneBy`), so moving the container relies on geometric membership and re-layout (`settleSets`, `settle`). A kit needs an explicit membership model.
11. **Drop highlight and insertion indicators are zone-hover based** (`design/zoneHover.js`); no shared insertion-line primitive confirmed.
12. **Dock availability**: only widgets (flag) and linksets expose docking.
13. **Keyboard and touch**: no consistent story.

---

## Open questions / unverified list

- Teams card existence and exact `CONN` entries.
- Exact `TaskCard` type list.
- Exact chart types in `VizCard`/`viz.js` and Grid feature list.
- Kanban insertion-indicator element and per-column menus.
- `CONNECTABLE` membership per type; per-type card-tab eligibility.
- `StickyHandles`, `DockedPanels`, and test status of `tabOps.js`, `files.js`.
- Touch support and keyboard navigation per type.
- Exact prop names of renderers.
