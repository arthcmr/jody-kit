# 05. Inventory: app chrome / general UI (jody-app)

Source root: `jody-app/extension/src` (paths below are relative to it unless they start with `extension/`). Read date: 2026-12-18. Everything here was read from source; items I could not verify are marked **(uncertain)**.
Scope: `newtab/{focus,dock,chat,commands,overlays,settings,onboarding,org,lib}`, `popup/`, `content/`, `newtab/{brand.jsx,safety.jsx,styles.css,app.css}`, `lib/{ui.js,theme.js,colors.js,time.js}`, `extension/{index.html,popup.html}`.

Conventions used in the tables:
- **Kind**: C = component, H = hook, L = logic (pure or side-effect module), S = store (uses `createStore` from `lib/ui.js`), CSS.
- **kit** = `alvo-kit` (the Alvo shared library, `file:../alvo-kit`, v0.1.0, Tailwind 3.4). `Tests` = a `*.test.js` sits next to the file or covers it.
- "bus" = `lib/bus.js` / `shared/bus.js` port to the service worker. "ls" = localStorage. "idb" = IndexedDB.

---------------------------------------------------------------------------------------------------

## 0. Headline findings (read this first)

1. **alvo-kit is used in only 7 files**, all of them "late-loaded" surfaces (Settings, Updates, org, onboarding, command bar, `settings/bits.jsx`, `lib/theme.js` comment only). The board chrome (top bar, dock, docked panels, chat, inspector, overlays, toasts, menus, popovers, context bars) is **100% hand-rolled** with `jd-*` CSS classes plus ad-hoc Tailwind. The kit's `Toast`, `Menu`, `Popover`, `Drawer`, `BottomSheet`, `HoverTip`, `Kbd`, `EmptyState`, `Skeleton`, `StatusPill`, `Checkbox`, `NumberInput`, `Card` exist but are unused in this scope.
2. **Two parallel token systems** coexist: kit tokens (`--ink --ink-2..4 --paper --paper-2 --paper-3 --line --line-2`, space-separated RGB, used as `text-ink bg-paper border-line`) and board tokens (`--panel --panel2 --pline --mute --acc --acc-ink --acc-soft --canvas --inkp --track`, hex values, used as `bg-[color:var(--panel)]`). Their dark values differ (kit paper `#18181B` vs board panel `#2C2C2C`), so a `bg-paper` bar and a `jd-panel` sit side by side at different greys in dark mode.
3. **Accent changed from orange to blue (D-31)** but the docs, comments and some surfaces still say "Jody orange". Today: `--acc/--jody` = `#0B99FF` (ink `#0068BD`, soft `#E6F4FF`). `#FF5B14` survives in the toolbar popup, the page-cursor content script (plus a leftover purple `#6b49f2` / `#5438D6` palette there), sticky colour "Orange" (`teal` key), the question-sticker pulse (`q-color`), and the `STICKERS.question` colour.
4. **Toasts are bottom-centre (`bottom-[100px]`) dark pills**, not "top centre" as `lib/ui.js` and `DESIGN_SYSTEM.md` still say. API: `toast({title, body?, icon?, ms?, action?:{label,onClick}})`, max 3 stacked, 5.2 s default / 8 s with an action. No variants (no success/error), no pause-on-hover, the `icon` field is accepted but never rendered.
5. **No "writes ask first" approval card exists in this scope.** `ChatPanel` has no tool-call / approval cards, no suggestions, no stop button. The only approval-like UI here is the org-member approval `ConfirmDialog` (OrgPanel:107). The task cards with Approve/Open/Fix pills live outside the scope (`newtab/tasks/Cards.jsx`; the "Start my brief" / Approve / Open / Fix pills quoted in the brief are in `newtab/cursors/TestCard.jsx`, CSS-in-JS `.jd-tc .main` and `.jd-tc .act`).
6. **Dead / broken class names**: `anim-fade-in` on the Settings sheet (Settings.jsx:22) is defined nowhere (only `anim-fade-up/down/slide-in` exist), so the sheet has no entry animation. `Tip` in `Dock.jsx:21` is defined and never used. `var(--font-serif)` in ChatPanel:207 is never defined (falls back to Georgia). `Instrument Serif` is no longer loaded anywhere.
7. **Accessibility is partial**: lots of `aria-label`/`aria-pressed`/`aria-expanded`, but only 1 `focus-visible` rule in app CSS (`.gsi-btn`) plus one in PlanView, `outline-none` on ~14 files' inputs (focus shown only by a border colour change), only kit-built dialogs trap focus, hand-rolled dialogs (Settings, ShortcutsModal, Onboarding, Gallery) do not.
8. **Responsive**: effectively desktop-only. Only breakpoints in scope: Settings (`max-sm`/`sm`), PlanView (`max-[1100px]`, `max-[760px]`). Everything else is `fixed` with pixel offsets (e.g. Dock width `min(980px, max(440px, ...))`, chat panel 268+440 px, Inspector 320 px). No touch handling (pointer events only), no container queries.

---------------------------------------------------------------------------------------------------

## 1. File-by-file inventory

### 1.1 `newtab/focus/**` (25 files, 4314 lines)

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| focus/TopBar.jsx | 839 | C (lazy chunk; also hosts 9 sub-components) | `default TopBar`, `fitFocus` | Whole board chrome root. Contains `Modes` (Planning/Focus/Design segmented tabs), `HistoryButton`, `TopRight` (view switch, History, Settings, timer chip, music chip), `HistoryDrawer`, `ZoomBar` (hide/shy toggle, shy list, zoom −/%/+/fit, view-options menu), `TimerChip`, `MusicChip`, legacy `Music`, `Placer` (sticky placer following pointer), `ChatButton`, `UpdatesButton`, `TabDropHint`. Mounts lazily: FocusBar, ListView, Inspector, DockedPanels, UpdatesWindow, ContextMenu, TimerPanel, ChatPanel, MusicHost, Pages, PlanPages, DesignChrome. | stores: `store/board.js` (useBoard, updateItem, getState, addItem, subscribe), `lib/ui.js` (selection, editing, useStoreValue, toast, openSettings), `focus/state.js`, `focus/music.js`, `focus/panels.js`, `chat/chatUi.js`, `settings/updatesOpen.js`, `widgets/tabStore.js`; flags (`useFlag`/`flag`/`setFlag`: chrome.musicChip, chrome.quietTop, chrome.timerTop, canvas.guides, canvas.minimap, docks.floating, plan.dockWidgets, plan.canvas, plan.pages, canvas.inspector, inspector.onRequest, chat.panel); camera (`lib/camera.js`); ls (history log via state.js); lucide `Eye, EyeOff`; `brand.jsx` SpotifyLogo; no chrome.* / fetch; no alvo-kit | none |
| focus/DockedPanels.jsx | 329 | C | `default DockedPanels`, `visibleWidgets` | Left/right sidebars: renders docked widgets/items as absolutely positioned windows, the track `<aside>`, fold buttons (`[`/`]` keys), drag-to-dock/undock with ghost chip, tab-merge, and `DockSlot` (blue dashed slot + seam + link pill preview). | `store/board.js`, `lib/docking.js`, `focus/{dockOps,panels,state}.js`, `chat/chatUi.js`, `widgets/{WidgetFrame,tabOps}`, `widgets/host/WidgetView.jsx`, `lab/labState.js`; sets CSS vars `--dock-l --dock-r --lbtn`; flag docks.floating | none |
| focus/Inspector.jsx | 281 | C | `default Inspector`, `inspects` | Right "Details" sidebar for a selected item: header, text edit, colour grid, key/value rows, "context Jody reads", actions (Jody figure it out, Focus on it, Keep visible, Hide, Delete). Multi-select summary variant. | `store/board.js`, `lib/ui.js`, `lib/camera.js`, `lib/geom.js`, `overlays/ColorPicker.jsx`, `items/Sticky.jsx`, `widgets/WidgetFrame`, `focus/{panels,state,ItemChrome,planOps}`; lucide `Eye, Trash2, Sparkles, Target, X`; sets `--insp-w` | none |
| focus/PlanView.jsx | 231 | C | `default PlanView` | Legacy Planning board (inbox, 4 quadrants, "Jody takes care of it" progress list, widget column). Kept behind the plan.canvas=off switch. HTML5 drag-and-drop. | store, `lib/geom.js`, `lib/colors.js`, `widgets/host/WidgetView`, `focus/planOps`, `items/{Sticky,StickyActions}`, lazy `tasks/Cards.jsx`; lucide `Check` | none |
| focus/TimerPanel.jsx | 399 | C | `default TimerPanel` | Timer + music dropdown panel (340 px, top right): "Focusing on", editable seven-segment clock (type `45`, `45:30`, `1h30`), +1 min, reset, play; music volume, station list, YouTube/Spotify player slot, drag player to board, Spotify link field. | `lib/ui.js`, `store/board.js`, `focus/{state,duration,music}`, `brand.jsx`; dynamic import `lib/camera`, `shared/ids`, `media/PlayerCard.jsx`, `tasks/engine.js`; lucide `X, Plus, RotateCcw, Volume1, Volume2, VolumeX` | duration.js tested |
| focus/BoardMenu.jsx | 167 | C | `default BoardMenu` | Right-click launcher on empty board: search field, 2x2 tiles (Note, Text, Voice note, Record), Widgets list, Board actions, ranked search results with arrow-key nav, "Everything for ..." row that opens the Gallery. | `lib/ui.js`, `brand.jsx` (GmailLogo, SlackLogo, JodyIcon), `dock/Gallery.jsx` (RecordGlyph, WIDGETS), `templates/templates.js`, `focus/itemActions`, window CustomEvent `jody:gallery`; lucide `Search, Type, Mic, Link2, Upload, Wand2, Eraser, CalendarDays, LayoutGrid, LayoutTemplate, Globe, SquareDashed, Table2` | none |
| focus/ContextMenu.jsx | 131 | C | `default ContextMenu` | Right-click menu shell: on empty board renders BoardMenu; on items: Details, Centre, Pin, Dock left/right/Float, Put in a section, Brain, Archive, Hide, Delete. Clamps to viewport. | store, `flag('inspector.onRequest','plan.dockWidgets')`, `focus/{panels,itemActions}` | none |
| focus/Pages.jsx | 186 | C | `default Pages`, `goToPage`, `addPage` | Figma-style page switcher (top-left button + dropdown with rename, add, delete + undo toast). | `lib/ui.js` (toast), `store/board.js`, `lib/camera.js`, `focus/{state,fit}`, `shared/ids`; ls via state/fit; lucide `MoreHorizontal, Plus, ChevronDown` | none |
| focus/FocusBar.jsx | 68 | C | `default FocusBar` | Old (pre D-35) focus goal bar: Focus tag, goal, timer button, hide-the-rest checkbox, "I'm stuck", close. Shown only when `chrome.timerTop` is off. | `lib/ui.js` (toast, say), `store/board.js`, `focus/state`, dynamic `tasks/engine.js` | none |
| focus/ItemChrome.jsx | 59 | C + L | `default ItemChrome`, `ShyIcon`, `HideIcon`, `hideOn`, `hideLabel`, `toggleShy`, `runTask` | Round ink badges at a card's top-left when a card is kept visible / hidden; helper functions for hide/shy toggle with Undo toast. | `store/board.js`, `lib/ui.js` (toast), `focus/state`, `lib/flags.js` (cards.hide); lucide `Eye, EyeOff` | none |
| focus/ItemPanel.jsx | 175 | C | `default ItemPanel` | A board thing (Links set, Slack, connector card) rendered as a docked window: 56 px header with icon, title, view switch, add, overflow menu, collapse chevron; resize handles. | `store/board.js`, `brand.jsx`, `tasks/{Cards,ConnCard}.jsx`, `links/{LinkViews,links}`, `lib/useOutside.jsx`, `focus/itemActions`; lucide `ChevronUp, Link2, MoreHorizontal, Plus` | none |
| focus/ListView.jsx | 113 | C + L | `default ListView`, `listRows` | Canvas alternative: left list by quadrant, 4-column kanban (To do / Jody is on it / Needs you / Done). Click row flies to card. | store, `lib/{camera,geom,colors}`, `tasks/content.js`, `focus/state`; lucide `Check`; kit-token classes (`bg-paper`, `border-line`, `text-ink-4`) | `listRows` indirectly? **(uncertain; none next to file)** |
| focus/MusicHost.jsx | 82 | C | `default MusicHost` | Invisible host: `<audio>` for NTS, YouTube-nocookie / Spotify iframes (move into the panel's player slot when open, off-screen at left:-10000 otherwise); postMessage control. | `lib/ui.js`, `focus/music.js`; network: iframes to youtube-nocookie.com, open.spotify.com, audio from ntslive.net | none |
| focus/state.js | 294 | S + L + H | `mode, view, hideShy, pinned, MODES, setMode, setView, toggleMode, togglePinned, focusSet, sectionsKey, currentFocus, isFaded, useMode, useView, useHideShy, usePinned, useFocusInputs, timer, startTimer, addMinute, resetTimer, setTimerLength, timerDone, fmtTimer, dropHint, focusNow, boardOf, currentBoard, MAIN_PAGE, pages, currentPage, isRemotePage, planPage, pageMe, pageOf, currentPlanPage, pageFor, DESIGN_PAGE, onBoard, placing, startPlacing, history, logEvent, seenHistory, voiceRec, setModeHook, boardFor` | Planning/Focus/Design mode, canvas/list view, timer, pages, history log, placing state. | ls keys `jody.focus.v1`, pages key, history key; `store/board.js`, `lib/flags.js`, `lib/designVars.js` | state.test.js |
| focus/itemActions.js | 223 | L | `centerOn, zoomTo100, togglePin, dockTo, floatOut, archiveOf, relayoutArchive, archive, unarchive, settleArchive, sweepEmpties, hideAll, deleteAll, addAt, updateItem(re-export)` | Right-click / C-key actions on board items. | store, camera, docking, `board/place.js`, `shared/ids`, toast | none |
| focus/planOps.js | 140 | L | `planQuadrant, planZone, guessQ, planStickies, planStatus, moveToQuadrant, addToPlan, sendToFocus, giveToJody, togglePlanDone` | Planning board operations on matrix stickies. | store, geom, ui | planOps.test.js |
| focus/transition.js | 181 | L (DOM side effects) | `transitionTo`, `currentMode` | Planning<->Focus transition (anchor / depth / reveal), clones the board DOM as a ghost, registers with `setModeHook`. Uses `aria` once. | camera, store, flags (`mode.transition`) | none |
| focus/music.js | 65 | S + L | `STATIONS, stationById, musicState, DEFAULT_SPOTIFY, parseSpotify, play, stop, togglePlay, setVolume, panelOpen, playerSlot, hideRest` | Stations (NTS 1, NTS 2, Lofi Girl, Spotify) and player state. | ls (volume, spotify); only fixed URLs | none |
| focus/panels.js | 43 | S | `dockFold, toggleFold, toggleAllFolds, unfold, details, openDetails, ctxMenu` | Small stores for sidebars folds, details target, context menu. | ls `jody.dockfold.v1` | none |
| focus/dockOps.js | 92 | L + S | `dockWidgets, dockOpts, DOCKABLE, DOCK_W, asDockable, dockItems, dockRec, dockPreview, commitDock, trackDock` | Dock operations shared by board and panels. | store, `lib/docking.js`, `chat/chatUi.js` | none (docking.js tested) |
| focus/fit.js | 73 | L | `readCams, saveCam, savedCam, boardBounds, fitBoard, makeRoomForPlan` | Per-board camera memory and fit. | ls (cams) | none |
| focus/duration.js | 40 | L | `MAX, parseDuration` | Parse timer input. | none | duration.test.js |
| focus/duration.test.js | 24 | test | - | - | - | - |
| focus/planOps.test.js | 35 | test | - | - | - | - |
| focus/state.test.js | 44 | test | - | - | - | - |

### 1.2 `newtab/dock/**` (3 files, 791 lines)

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| dock/Dock.jsx | 280 | C | `default Dock`, `newSticky`, `nextStickyColor`, `newText`, `newMatrix` | The bottom bar ("Jody bar"): toolbar (Select, Pan, Draw, Sticky, Section, +), prompt input with context chip, send button, mic button, record button. Also owns type-straight-in focus capture and the speech flow. Defines an unused `Tip` tooltip. | `lib/ui.js` (tool, dock, micState, dockContext, say, toast, selection, editing), `jody/{ask,speech,cursor}.js`, `store/board.js`, `lib/{camera,geom,colors,flags,typeIn}.js`, `focus/state`, `record/recState`, `board/place`, `window.__jodyEarlyKeys` (boot buffer), Web Speech API (via speech.js); dynamic: `focus/planOps`, `tasks/addCards`, `record/recorder`; lucide `MousePointer2, Hand, PenLine, Mic, ArrowUp, Type, Square, LayoutGrid, X` (MousePointer2/Hand/PenLine/Type/LayoutGrid imported but the toolbar uses inline SVG paths) | none |
| dock/Gallery.jsx | 440 | C + data | `default Gallery`, `WIDGETS`, `SOON`, `BASICS`, `JODY`, `RecordGlyph` | "+" gallery (FigJam-like): 560 px dialog with search, tabs (All/Basics/Templates/Widgets/Jody), basic tiles, template + widget preview cards (drawn mini-previews), "Coming to Jody" cards, "See all N" links. | `lib/ui.js` toast, `focus/state` logEvent, `templates/templates.js`, `widgets/WidgetFrame`, `Dock.jsx`, dynamic imports of tasks/links/media/tables/record modules; lucide `Search, X, Type, Link2, Upload, Mic, Sparkles, Eraser, Wand2, Table2, ChartColumn, ListTodo, GitPullRequest, NotebookText, FileText, Sheet, MessagesSquare` | none |
| dock/PlusMenu.jsx | 71 | C | `default PlusMenu` | The old "+" menu (jd-pop list). Used when flag `plus.gallery` is off. | `Dock.jsx`, dynamic `tasks/addCards` | none |

### 1.3 `newtab/chat/**` (3 files, 522 lines)

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| chat/ChatPanel.jsx | 287 | C | `default ChatPanel` | Floating chat card (history column 268 + conversation 440, or a 52 px rail when both folded). History: New chat, Search, day groups, row menu (rename/delete), account footer. Conversation: bubbles (user grey right, Jody plain markdown), streaming caret, copy / retry, auto-growing composer. | `chat/{chatUi,chats}.js`, `lib/ui.js`, `brand.jsx` JodyIcon, `lib/bus.js` (`auth.status`), `lib/useOutside.jsx`, `lib/Markdown.jsx`; lucide `PanelLeft, SquarePen, Search, MoreHorizontal, ArrowUp, Copy, RotateCcw, X, MessageSquare, Pencil, Trash2` | none |
| chat/chats.js | 181 | S + L | `chats, loaded, select, newChat, rename, remove, grouped, begin, send, retry, copy` | Thread store, persisted in **IndexedDB `jody-chats`** (store `threads`), `ls jody.chat.current`; `send` -> `jody/ask.js` (source 'chat'). | idb, ls, `jody/ask.js` | none |
| chat/chatUi.js | 54 | S + L | `chatUi, HIST_W, CHAT_W, RAIL_W, GAP, chatInset, FRESH_AFTER, toggleChatPanel, setChatPart` | Panel open/fold state in ls `jody.chatui.v1`; widths; "new chat after 2 min idle" rule. | ls | none |

### 1.4 `newtab/commands/**` (2 files, 59 lines)

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| commands/Commands.jsx | 52 | C | `default Commands` | Command palette (⌘K). Builds command list (Board, Jody tasks, Jody, Widgets from harness recipes) and two async providers ("Ask Jody", "Your notes" scanning local repos). Wholly delegated to kit `CommandBar`. | **alvo-kit/shortcuts `CommandBar`** (props: commands, providers, open, onOpenChange, hotkey=false, placeholder); `lib/client.js` (getBus, getDb, loadBaked, friendly, setPrefs, getPrefs), bus calls `harness.status`, `board.setup`; idb via getDb; `jody/ask.js`; `dock/Dock.jsx` newSticky | none |
| commands/index.jsx | 7 | C (slot) | `default CommandSlot` | `registerSlot('commandbar', ...)`, lazy loads Commands only while open. | `newtab/slots.js` | none |

### 1.5 `newtab/overlays/**` (6 files, 1201 lines)

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| overlays/OnDemand.jsx | 434 | C | `ContextBar`, `ShortcutsModal`, `AvatarMenuList` | Lazy overlay bundle: selection context bar (sticky / section / generic / multi variants), `SectionBar`, `MultiBar`, swatch components, shortcuts modal (30 rows), avatar menu list (Settings, Updates, Keyboard shortcuts, Fit board, Show/Hide Jody cursor, Set up my board). | `lib/ui.js`, store, camera, geom, colors, `overlays/ColorPicker`, `board/{areas,steps}`, `jody/cursor`, `lab/{labState,glue,LabLayers}`, `tasks/autonomy`, `focus/{state,ItemChrome}`, `store/runtime.js` setPref, `lib/bus.js`; lucide `X, Keyboard, Maximize2, Trash2, Sparkles, Eye, EyeOff, Settings, Wand2, ChevronDown, Pencil, Brain, Lock, Unlock, LayoutGrid`; custom inline SVG (unlink) | none |
| overlays/StickyBar.jsx | 340 | C | `default StickyBar` | FigJam-style text bar over a selected sticky: colour, font, size (+ number field), bold, strike, link (form), bullets, alignment, Main/Small size radiogroup, +Step, Break it down, Take out, Hand to Jody + autonomy cycle, keep visible, hide, Ask Jody, delete. Plus `BreakdownPanel` (300 px dialog card: question bubble + answer chips + steps list). | `lib/ui.js`, store, camera, colors, `overlays/ColorPicker`, `focus/{state,ItemChrome}`, `tasks/{autonomy,breakdown}`, `items/stickyText`, `board/steps`, `lab/labState`; lucide `ChevronDown, Bold, Strikethrough, Link2, List, AlignLeft, AlignCenter, AlignRight, Plus, Sparkles, Trash2, Eye, ArrowUpLeft, Check, X` | none |
| overlays/Overlays.jsx | 194 | C | `JodyDot`, `Toasts`, `Bubbles`, `JodyCursor`, `AvatarMenu`, `setUpBoard`, `JodyLogo` | **Toast stack**, Jody reply bubbles, Jody cursor DOM (SVG arrow + status pill + tooltip), avatar button + menu host, wordmark. | `lib/ui.js` stores (toasts, bubbles, prefs, menuOpen), `jody/cursor.js`, `lib/bus.js` (`auth.status`, `board.setup`), `brand.jsx`, `__JODY_LOGO__` build constant; lucide `X, Keyboard, Maximize2, Trash2, Sparkles, Eye, EyeOff, Settings, Wand2` (only X is used here; the rest are stale imports) | none |
| overlays/ColorPicker.jsx | 188 | C + L | `ColorGrid`, `CustomColor`, `hexToHsv`, `hsvToHex`, `readHex` | Colour grid (6 + 4 + custom swatch) and a custom HSV picker (eyedropper, hex field, hue bar, S/B square). | `lib/colors.js`, `window.EyeDropper`; lucide `Pipette` | none |
| overlays/EmptyHint.jsx | 22 | C | `default EmptyHint` | Board-empty hint + "Set up my board" button. | store, `lib/ui.js` emptyHint, `Overlays.setUpBoard` | none |
| overlays/SettingsPlaceholder.jsx | 23 | C | `default` | Fallback when the settings slot has not registered. | lucide `X` | none |

### 1.6 `newtab/settings/**` (7 files, 737 lines)

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| settings/Settings.jsx | 256 | C | `default Settings` | Full-screen settings sheet with left tab list (mobile: native `<select>`), tabs Account, Models and keys, Connectors, Jody upgrades, Interruptions, Privacy and data, Organization, Appearance, Shortcuts. | **alvo-kit/primitives: `Button, Input, Select, Toggle`**; `settings/bits.jsx`; `lib/client.js` (useAuth, useKeys, usePrefs, useHarness, getBus, getDb, ...); `worker/scopes.js`; `shared/schema/events.json`; **chrome.permissions.request({origins:['<all_urls>']})** (Settings.jsx:144); bus `page.enable/disable`, `prefs.set`; idb (export/purge, `localStorage.removeItem('jody.boot')`); Blob download; lucide `X` | none |
| settings/bits.jsx | 99 | C | `Primary`, `Section`, `Row`, `Card`, `Notice`, `ErrorLine`, `useRaiseOverlays`, `Dialog`, `ConfirmDialog`, `downloadText` | Settings primitives layered on kit; Escape shield for nested kit dialogs. | **alvo-kit/primitives `Button`; alvo-kit/overlays `Modal, Confirm, useOverlayLayer`** | none |
| settings/Updates.jsx | 102 | C | `default Updates` | Update list with category chips, Now/Before copy, toggles / choice radiogroups / "Built in" badges. | **alvo-kit/primitives `Toggle`**; `newtab/flags.js` (useFlags, flag, setFlag, resetFlags, FLAG_DEFAULTS); `lib/client.js` usePrefs | none |
| settings/UpdatesWindow.jsx | 53 | C | `default UpdatesWindow` | Draggable floating "Updates" window (460 px, bottom-left). | `settings/updatesOpen`, lucide `X` | none |
| settings/updates.js | 214 | data | `CATEGORIES`, `UPDATES` | Changelog data with switch metadata. | none | none |
| settings/updatesOpen.js | 4 | S | `updatesOpen` | open flag | `lib/ui.js` | none |
| settings/index.jsx | 9 | C (slot) | `default SettingsSlot` | `registerSlot('settings', ...)`, lazy sheet. | `newtab/slots.js` | none |

### 1.7 `newtab/onboarding/**` (7 files, 557 lines)

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| onboarding/Onboarding.jsx | 303 | C | `default Onboarding`, `addChecklist` | Six-step flow as centred modal cards: Welcome, Google, Brain (API key paste with provider detection), Taps (role chips, focus input, voice tabs), First impression (top status card), Handoff; progress dots. | **alvo-kit/primitives `Button, Input, Tabs, Badge, Spinner`**; `settings/bits.jsx` Primary; `lib/client.js`; `lib/bus.js`; `shared/models/providers.js` detectProvider; `jody/cursor`; store; lucide `ArrowUpRight, Check, KeyRound`; network: link to openrouter.ai | none |
| onboarding/controller.js | 42 | L | `createController` | State machine controller with persistence + analytics. | `track` | none **(state.js pure; no test file found in dir)** |
| onboarding/state.js | 74 | L | `STEPS, initialState, isFinished, nextStep, complete, skipAll, back, resume` | pure state machine | none | none |
| onboarding/store.js | 22 | L | `loadState, saveState` | idb `onboarding` repo with ls fallback `jody.onboarding` | idb, ls | none |
| onboarding/taps.js | 35 | L | `VOICE_NOTES, tapsToMemory, tapsToPrefs, saveTaps` | Persist role/focus/voice | idb `memory` repo | none |
| onboarding/setup.js | 52 | L | `runFirstImpression, setupProblem` | bus `board.setup` stream or `run.start` fallback | bus | none |
| onboarding/index.jsx | 29 | C (slot) | `default Gate`, `getController` | `registerSlot('onboarding')`, lazy flow | slots, client | none |

### 1.8 `newtab/org/**` and `newtab/lib/**`

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| org/OrgPanel.jsx | 113 | C | `default OrgPanel`, `PassphraseForm` | Org create/invite/approve/remove/leave, shared knowledge editor, recovery passphrase form with strength bar. | **alvo-kit/primitives `Button, Input`**; `settings/bits` (Section, Row, Notice, ErrorLine, Primary, Dialog, ConfirmDialog); `lib/client.js` useOrg/useKeys; `shared/crypto/recovery.js` | none |
| lib/client.js | 299 | L + H | `setBus, getBus, createRemote, friendly, track, resetClient, getPrefs, setPrefs, useBus, useBusEvent, useAuth, ensureBackup, useKeys, usePrefs, useHarness, useOrg, loadBaked, requestGmail, getDb, setDb, PROVIDER_LABELS, PROVIDER_ORDER, TIER_LABELS` | Bus-backed "remote value" stores + React hooks for settings, onboarding, org, command bar, popup. Prefs fall back to ls `jody.prefs` in dev. | bus (`auth.status`, `keys.status`, `harness.status`, `org.list`, `auth.grant`, `prefs.get/set`), idb via `shared/data/index.js openDb()`, ls, dynamic `harness/baked.json` and `shared/analytics.js` | none |
| lib/Markdown.jsx | 52 | C | `Markdown`, `inline` | Tiny markdown to React (headings, lists, code, quotes, bold/italic/code). No HTML injection. | none | none |
| lib/useOutside.jsx | 39 | H + C | `useOutside`, `FloatingMenu` | Outside-press closer keyed by `data-pop`; `FloatingMenu` is the only **portal** menu (`jd-pop z-[80]`, flips above if no room). | react-dom portal | none |

### 1.9 `popup/`, `content/`, HTML entry points

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| popup/index.jsx | 56 | C | none (mounts) | Toolbar popup 300 px: logo text "jody" (Nothing You Could Do), "Open board" link, 3 status lines (signed in / model key / synced), "Ask Jody" input with streamed reply, pause/resume on host. | bus `auth.status, keys.status, sync.status, prefs.get/set, ask(stream)`; **chrome.tabs.query / chrome.tabs.create**; imports `newtab/generated/kit-tokens.css`; theme set from prefs + matchMedia | none |
| popup/popup.css | 13 | CSS | - | Plain CSS; accent `#FF5B14`; uses kit vars `--paper --ink --ink-2 --ink-3 --line --paper-2`. | | none |
| extension/popup.html | 2 | HTML | - | `<div id=root>` + module script | | |
| extension/index.html | 12 | HTML | - | New tab; inline boot background colours (`#f2f2f2` / `#1e1e1e`, prefers-color-scheme), viewport meta. | | |
| content/index.js | 346 | L (vanilla DOM) | none (IIFE) | **Injected UI**: Jody cursor + "Ask Jody about this page" card in a *closed shadow root* (`#jody-ext-root`, z 2147483647): arrow cursor, tip, ask box with chips ("Summarize this", "What should I do next here?"), mic, more menu (pause on host), answer card with "Put on my board" / "Close". Esc closes, outside pointerdown closes, events stopped from page. | bus (`page.context, ask(stream), page.toBoard, prefs.get/set, page.status`); chrome.storage.local + onChanged (page cfg); Web Speech; reads page text only on submit | content.test.js (rules/extract/motion/errors) |
| content/style.js | 54 | CSS-in-JS | `CSS` | Constructable stylesheet for the shadow root (own palette: white card, `#171717` text, `#FF5B14` primary, purple hover `#6b49f2`/`#5438D6`, Inter). Reduced-motion honoured. No dark mode. | | none |
| content/motion.js | 88 | L | `clamp, ease, pathPoint, createMotion, restPoint, placeLeft` | cursor physics | | content.test.js |
| content/rules.js | 100 | L | `PAGE_CFG_KEY, SCRIPT_ID, TEXT_CAP, BUILTIN_DENY, EXCLUDE_MATCHES, globToRegExp, matchesGlob, isDenied, isPaused, shouldRun, isPasswordField, cleanUrl, plainify, shortSummary` | | | content.test.js |
| content/extract.js | 77 | L | `extractPage, defaultIsHidden` | | | content.test.js |
| content/errors.js | 12 | L | `friendlyError` | | | content.test.js |
| content/content.test.js | 133 | test | | | | |

### 1.10 Root chrome files

| Path | Lines | Kind | Exports | Description | Couplings | Tests |
|---|---|---|---|---|---|---|
| newtab/brand.jsx | 30 | C | `Wordmark, JodyIcon, GmailLogo, SlackLogo, SpotifyLogo, GoogleG, GoogleButton` | PNG/SVG brand images from `public/brand/*` (relative `brand/...` paths), Google sign-in button per Google branding rules. | `<img>` of extension assets | none |
| newtab/safety.jsx | 139 | C | `Safe`, `ItemSafe`, `AppSafe` (+ re-exports `isStaleBuild, logCrash, crashLog, reloadForNewBuild, installSafety`) | **Error boundaries**: part-of-chrome (renders `fallback`/null + a "Part of Jody did not load" toast with Reload), board item (dashed placeholder "This card could not be shown" + Try again / Remove), whole app (centred card with Reload / Copy details). | `lib/ui.js` toast, `store/board.js` removeItems, `safetyCore.js`; ls `jody.crash.v1` (via core) | safetyCore.test.js (core only) |
| newtab/styles.css | 673 | CSS | - | Boot stylesheet: fonts, tokens, keyframes, `jd-*` component classes, lab card look (D-84..D-92 overrides), board lab and cursor-lab classes. | `@import generated/kit-tokens.css`, `@fontsource/*`, `@config tailwind.boot.config.js` | none |
| newtab/app.css | 4 | CSS | - | Tailwind `components` + `utilities` for everything loaded after first paint (uses full `tailwind.config.js`). | | none |
| lib/ui.js | 121 | S + L | `createStore, useStoreValue, selection, editing, tool, hovered, dropArea, dropDay, prefs, toasts, toast, dismissToast, bubbles, say, updateBubble, dismissBubble, clearBubbles, dock, micState, dockContext, modal, menuOpen, settingsUi, commandUi, emptyHint, openSettings, closeSettings, openCommandBar, closeCommandBar, markDragEnd, justDragged, pinchSpeed, setPinchSpeed, isPinch, wheelZoomRate` | The app's tiny external-store primitive and every UI store (toasts, bubbles, overlays, selection). `window` key listeners for ctrl tracking; ls `jody.pinchSpeed`. | useSyncExternalStore | none |
| lib/theme.js | 23 | L | `resolveTheme, applyTheme, watchSystemTheme` | `data-theme` light/dark on `<html>`; system follow via matchMedia. | | none |
| lib/colors.js | 65 | L | `STICKY_COLORS, STICKY_ORDER, isHex, colorOf, stickyKey, stickyColor, STICKERS` | Sticky + sticker palettes, hex colour derivation (edge/ink). | `lib/flags.js` (cards.stickyDefaults) | colors.test.js |
| lib/time.js | 12 | L | `fmtTime, fmtUpdated` | "just now / 3m ago / 2h ago / Nov 20" | | none |

---------------------------------------------------------------------------------------------------

## 2. UI pattern catalog

Notation: `jd-*` = class in `newtab/styles.css`. `panel` = `var(--panel)`, `pline` = `var(--pline)`, `mute` = `var(--mute)`, `acc` = `var(--acc)` (#0B99FF). All corners get `corner-shape: squircle` globally (styles.css:384) except `.rounded-full`, `.jd-ib`, `.jd-chip`, `.jd-range`, `.jd-round`.

### 2.1 Buttons

**Named classes (styles.css)**

| Variant | Spec | Where |
|---|---|---|
| `.jd-btn` (secondary) | inline-flex, gap 6, min-h 38, px 16, radius **10**, border 1px pline, bg panel, 14px / 600, nowrap; hover border = 35% ink mix; disabled `opacity .4 not-allowed`; **no focus style** (browser default) | styles.css:292-298 (used in cursors/TestCard? **(uncertain)**; within scope no JSX usage found) |
| `.jd-btn.pri` | bg `--inkp` (#141413 / dark #EEEDE8), text panel | :294 |
| `.jd-btn.jody` | bg acc, white text, inset `0 -2px 6px rgba(0,72,140,.35)`, hover brightness 1.04; orange variant = gradient `#ff7e29→#ff8d29` with ink text | :295-297 |
| `.jd-mini` (small secondary) | inline-flex, gap 5, min-h 30, px 10, radius **8**, border pline, bg panel, 13px/500 | TopBar:234,371,594, TimerPanel:241-265,288,379, FocusBar:42-64 |
| `.jd-ib` (round icon button) | 44x44 circle, panel bg, pline border, `--sh` shadow, `.on` = ink fill; `.jd-badge` child 18px acc count pill, top/right -3px | TopBar:159,170,599; Overlays AvatarMenu:164 (avatar initials, 15px/600) |
| `.gsi-btn` | Google rules: 40px high, pill, white, inset 1px `#747775`, Google Sans 14/20 500; hover `#f8fafe`, active `#eef1f6`, **the only `:focus-visible`** (2px `rgb(var(--jody))` offset 2); dark variant | brand.jsx:26 |
| `.lab-pill` / `.lab-tool` | lab panel; `.lab-tool` 28px round, hover acc fill | lab (out of scope, defined in styles.css:551,568) |

**Inline-Tailwind buttons (each is a separate string)**

| Role | Classes | Where |
|---|---|---|
| Round 40 panel icon button | `jd-panel fixed ... grid h-10 w-10 place-items-center rounded-full text-ink-2 hover:text-ink` (active: `text-[color:var(--acc-ink)]`) | TopBar:104 History, TopBar:717 Updates |
| 32 panel icon button | `jd-panel fixed ... grid h-8 w-8 place-items-center rounded-[9px]` | TopBar:698 Chat; DockedPanels:261 sidebar fold (`hover:bg-panel2`, `jd-panel` only when folded) |
| Plain icon (hover wash) | `grid h-8 w-8 place-items-center rounded-[8px] hover:bg-[color:var(--panel2)]` (+`X size 16-17`) | TimerPanel:224, Inspector:166/208, UpdatesWindow, ChatPanel `IconBtn`:17 (adds `text-ink-2 hover:text-ink`) |
| Toolbar tool (dock) | `grid h-11 w-11 place-items-center rounded-[11px]`; on: `bg-panel2 text-ink shadow-[inset_0_0_0_1px_var(--pline)]`; off: `text-mute hover:text-ink` | Dock:162 |
| Dock send | `grid h-10 w-10 rounded-[12px] bg-inkp text-panel` + `ArrowUp 17/2.4` | Dock:252 |
| Dock mic (round) | `h-11 w-11 rounded-full` idle `hover:bg-panel2`; live: `mic-live bg-[#E5484D] text-white` + `Square` icon (pulse ring keyframe) | Dock:258 |
| Record | `-ml-1.5 h-11 w-11 rounded-full`; recording: `bg-[#E5484D]/10` | Dock:268 |
| Chat send | `h-8 w-8 rounded-[9px] bg-acc text-white disabled:opacity-35` | ChatPanel:167 |
| Timer play (chip) | `h-8 w-8 rounded-full bg-acc text-white hover:brightness-110`; panel play: `h-11 w-11 rounded-full bg-acc text-white shadow-[0_0_0_3px_acc/25%]`; music play: `h-8 w-8 rounded-full bg-[#141413] text-white` | TopBar:464, TimerPanel:275, TopBar:517 |
| Zoom bar buttons | `grid h-[38px] w-[38px] text-[18px]`; `−` and `+` are text glyphs; % button `h-[38px] w-[50px] rounded-[9px] text-[12.5px] tabular-nums` | TopBar:289-319 |
| Zoom bar toggle (hide) | `flex h-[38px] items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold`; on: `bg-acc-soft text-acc-ink` (hide flag) or `bg-[#141413] text-white` (shy) | TopBar:295,300 |
| Inspector action row | `flex min-h-[34px] w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[13.5px] hover:bg-panel2`; danger `text-[#C2332B]` | Inspector:49 |
| Menu item | `.jd-pop .it` min-h 40 (ctx: 32) px 10 radius 9 14px, hover panel2, `.it.on` panel2 | styles.css:315 |
| Link-ish "See all N" | `ml-auto text-[12.5px] font-medium text-acc-ink hover:underline` | Gallery:336 |
| Link text button | `text-jody-ink hover:underline` inline anchor w/ `h-9 rounded-lg px-2 text-[13px]` | Onboarding:159; Updates "Turn everything back on": `min-h-[30px] rounded-full px-3 text-[12.5px] text-acc-ink hover:underline` |
| Primary (kit + override) | kit `Button variant=primary` + `!border-transparent !bg-jody !text-white hover:!bg-jody-ink` -> blue | bits.jsx:7 (`Primary`), used in Settings, Onboarding, OrgPanel |
| Kit Button | primary `bg-ink text-paper hover:bg-ink-2 border-ink`; secondary `bg-paper text-ink border-line hover:border-ink-4 hover:bg-paper-2`; ghost; danger `bg-paper text-loss ... hover:border-loss hover:bg-losssoft`; subtle. Sizes sm `h-7 px-2.5 text-xs` / md `h-9 px-3.5 text-sm` / lg `h-10 px-4`; `rounded-control` (0.5rem), `focus-ring`, `touch:h-10`, disabled `opacity-40 pointer-events-none`, optional `icon`, `kbd` | Settings (all rows), Onboarding, OrgPanel |
| Hand-rolled primaries (one-offs) | AppSafe Reload `rounded-[10px] bg-[#111] px-3.5 py-2 text-[13px] font-medium text-white`; EmptyHint `h-9 rounded-xl bg-jody px-4 text-[13.5px] font-medium text-white shadow-card hover:bg-jody-ink`; StickyBar Save `h-8 rounded-lg bg-ink px-3 text-[12.5px] font-semibold text-paper`; Breakdown Add `h-9 flex-1 rounded-lg bg-ink text-[13px] font-semibold text-paper`; "Hand to Jody" `h-7/8 rounded-lg bg-jody px-2.5 text-[12px] font-semibold text-white hover:bg-jody-ink` | safety.jsx:126; EmptyHint:17; StickyBar:156,328; OnDemand:82 |
| Content-script buttons | `.btn` 9px radius 12.5/500 white; `.btn.primary` bg `#FF5B14` hover `#6b49f2` (purple); `.ibtn` 32 round `#f4f4f1`; `.chip` pill | content/style.js |
| Popup | `.link` orange text button | popup.css |
| Reference (out of scope, from brief) | `.jd-tc .main` black pill 46px/15px 600, hover blue `#1180FF`; `.jd-tc .act` outlined pill 34px / 13px 600, hover `--acc-soft` + `#b9d8ff` border | cursors/TestCard.jsx:24-27 |

**Segmented / view switchers / toggles**

| Pattern | Spec | Where |
|---|---|---|
| `.jd-seg` (mode switch) | flex gap 4, panel bg, radius 20, p 5, shadow `0 10px 26px rgba(0,0,0,.08)`; buttons min-h 38, px 18, radius 14, 15px/500, gap 8, `.on` = inkp fill / panel text; roles tablist/tab, `aria-selected` | TopBar:62 (3 tabs: Planning, Focus, Design, custom 20px SVGs); TopBar:204 History/Deleted (`!p-0 !shadow-none`) |
| `.jd-vt` (view toggle) | gap 2, panel, 1px pline, radius 14, p 3, shadow; buttons 38x36 radius 9, mute, `.on` inkp fill; `role=group`, `aria-pressed` | TopBar:142 (Board / List) |
| kit `Tabs` | `inline-flex rounded-xl border-line bg-paper-3 p-1`; tab `h-8 px-3 text-sm rounded-lg`, selected `bg-paper shadow-card`; arrow/Home/End keys, roving tabindex | Onboarding:204 (voice) |
| Gallery tabs | `h-8 rounded-[9px] px-3 text-[13.5px]`; on `bg-panel2 font-semibold text-ink`; role=tablist/tab | Gallery:369 |
| Card size radiogroup | `h-8 rounded-lg bg-panel2 p-0.5`, items `h-7 rounded-md px-2.5`, on `bg-paper shadow-sm`, role radiogroup/radio | StickyBar:192 |
| Choice radiogroup (Updates) | `min-h-[30px] rounded-[8px] border px-2.5 text-[12.5px] font-medium`; on `border-acc bg-acc-soft` | Updates:13 |
| `.lab-seg`, `.lab-sw` | lab panel segmented (blue `#1180ff`) and 34x20 switch | styles.css:581-590 |
| Toggle (kit) | switch 36x20 (md) / 28x16 (sm), knob 16, on = `bg-ink`; role=switch, aria-checked | Settings, Updates |
| Menu check item | `role="menuitemcheckbox"` + 16px box `rounded-[4px]` acc fill with ✓ glyph | TopBar:337,345 |
| Native checkbox | unstyled `<input type=checkbox>` | TimerPanel:239, FocusBar:51 |

### 2.2 Chips, tags, badges, status

| Pattern | Spec | Where |
|---|---|---|
| `.jd-chip` | inline-flex, min-h 34, px 12, **pill**, pline border, panel bg, 13.5/500; `small` count 12px mute; `.on` inkp fill | StickyBar:301 (breakdown answer chips) |
| Category chips (Updates) | `min-h-[30px] rounded-full border px-3 text-[12.5px] font-medium`; on `border-ink bg-ink text-paper` | Updates:80 |
| Role chips (onboarding) | `h-8 rounded-full border px-3.5 text-[13px]`; on `border-jody bg-jody-soft text-jody-ink` (`aria-pressed`) | Onboarding:193 |
| Inbox pills (PlanView) | `min-h-[34px] rounded-full border pline bg-panel2 px-3 text-[13px]` with 10.5px uppercase source tag | PlanView:180 |
| Focus tag | `rounded-md bg-acc-soft px-2 py-[3px] text-[12px] font-bold text-acc-ink` | FocusBar:38 |
| Context chip (dock) | `max-w-[140px] rounded-md bg-jody-soft px-1.5 py-0.5 text-[12px] font-medium text-jody-ink` + X 11 | Dock:217 |
| `.jd-tag` | nowrap, bg `#141413`, white 12.5/600, px 10 py 4, radius 8 | PlanView:96 quadrant tag (background overridden per quadrant: now `#FF7E29`, delegate `#0B6FDB`, later inkp, eliminate `#6F6B65`) |
| Count pill (`<em>`) | `rounded-full border pline px-2 text-[12px]` | PlanView:100 |
| `.jd-badge` | 18px acc circle count (History unseen, 99+) | TopBar:168 |
| "Soon" badge | `rounded-full bg-inkp px-1.5 py-[1px] text-[10px] font-semibold text-panel` | Gallery:274 |
| "Built in" badge | `rounded-full border border-line px-2 py-0.5 text-[11.5px] text-ink-3` | Updates:57 |
| Kit `Badge` | `rounded-md px-1.5 py-0.5 text-2xs font-medium`, tones neutral/dark/gain/loss/outline/warn/info | Onboarding:145 ("Looks like OpenRouter") only |
| Status pill / dots | Planning progress: 6px bar + text "Working / Needs you / Ready for you / ✓ Done"; kanban column labels "To do / Jody is on it / Needs you / Done" are plain headings with counts (not pills); shy/pin badge = 28px ink round buttons | PlanView:204-211, ListView:12, ItemChrome:44 |
| Variable chip `.jd-var` | inline 6px radius, acc 14% bg | styles.css:339 |
| Tab-drop pill | `rounded-full bg-acc px-2.5 py-1 text-[12px] font-semibold text-white` "Add as a tab" | TopBar:745 |
| Placer hint | `rounded-md bg-[#141413] px-2 py-0.5 text-[11.5px] text-white` | TopBar:679 |

### 2.3 Form controls

| Control | Implementation(s) |
|---|---|
| Text input (kit) | `Input`: `rounded-lg border border-line bg-paper px-3 text-sm focus:border-focus focus:ring-2 focus:ring-focus/10`, h-9, mobile 16px/min-h 40; used Settings, Onboarding, OrgPanel |
| Text input (hand-rolled, bordered) | `h-9 rounded-[9px|10px] border border-pline bg-panel px-2.5|3 text-[13px|13.5px] outline-none focus:border-acc` -> TimerPanel:376 (red border `#C2332B` on error), ItemPanel:153 (always acc border), Pages:87 (h-7 rounded-[6px]), ChatPanel row rename:91 |
| Text input (hand-rolled, borderless) | `h-8|9 rounded-lg bg-panel2 px-2|2.5 text-[13px] outline-none` -> StickyBar:127,155,308; BreakdownPanel steps `bg-transparent` in an acc-soft row |
| Search field | label wrapper `flex h-9|11|... rounded-[10-12px]` with `Search` icon: BoardMenu:123 (36px, panel2 bg), Gallery:353 (44px, **2px acc border always**), ChatPanel:58 (bordered, closeable) |
| Prompt input | Dock:232 `min-h-[40px] bg-transparent text-[15px]` inside `rounded-[16px] border pline bg-panel2` form; `/` kbd hint when idle and empty; mic wave (5 bars, keyframe `wave`) when listening |
| Textarea | Chat composer: auto-grow to 220px, `rounded-[20px] border pline bg-panel p-2.5`, focus-within border acc 50% mix; Inspector TextEdit `rounded-[10px] border pline bg-panel2 px-3 py-2 text-[14px] focus:border-acc`; Org: `h-48 rounded-lg border border-line bg-paper p-2` (kit-token styled); Placer textarea in a sticky |
| Select | kit `Select` (appearance-none, chevron icon) in Settings; raw `<select>` styled `h-8 rounded-lg border border-line bg-paper px-2 text-[13px]` Onboarding:149 and Settings:31 (mobile section picker) |
| Checkbox | see 2.1: native or custom menu check |
| Radio | role="radio" buttons (card size, Updates Choice, swatches) - no native radios |
| Switch | kit `Toggle` only (Settings, Updates). `.lab-sw` in lab |
| Slider / range | `.jd-range` (`input[type=range]`, gradient track via `--v`, 18px white thumb, round) TopBar:538 volume (h-2), TimerPanel:297. Custom HSV pad + hue bar (ColorPicker:164-185) with `role=slider` on hue only |
| Number | `<input type=number min max>`: Settings:116,119 (kit `Input w-24`), StickyBar font size field (`h-8 flex-1 rounded-lg bg-panel2`, Enter commits). No stepper control (kit `NumberInput` unused) |
| Time | `<input type=time>` via kit Input `w-28` Settings:187 |
| Colour picker / swatches | `ColorGrid` (6 cols `gap-2.5`, 28px swatches, selected `ring-2 ring-acc ring-offset-2`, hover scale 1.1, last = conic rainbow swatch) ColorPicker:13; `CustomColor` 236px dark panel `#1E1E1E`, radius 18, eyedropper 36px, mono hex field `rounded-[10px] border-white/15 bg-white/5`, hue bar h-4 with 20px thumb, 180px S/B square; `Swatches` (OnDemand:135, 5-col, `h-7 w-7`, `role=radiogroup`/`radio`); quick `Swatch` 24px (OnDemand:323) |
| Date picker | none in scope |
| File input / dropzone | none in scope (file pickers live in `media/`); Settings export is a download only |
| Key / secret input | `Input type=password autoComplete=off` (Settings:94, Onboarding:142, OrgPanel passphrase) + provider auto-detect Badge; "Remove" button per saved key; no show/hide eye |
| Inline-editable text | Page rename (Pages:76), chat rename (ChatPanel:82), timer clock click-to-type (TimerPanel `SetClock`, shake `jd-shake` on invalid), Inspector TextEdit commit on blur/Enter |
| Form rows / labels / help / error | `Row` (bits.jsx:22): min-h 52, label 13.5/500, hint 12.5 ink-3, control right, border-b `line-2`; `Section` (title 15/600, hint 13); kit `Field` unused; hints under inputs are ad-hoc `<p class="text-[12.5px] text-ink-3">`; error: `ErrorLine` (`role=alert text-loss text-[12.5px]`), Onboarding inline `role=alert text-loss`, TimerPanel invalid = red border + helper text colour `#C2332B`; `Notice` (tone info / warn) |
| Validation | Passphrase strength bar `h-1.5 rounded-full bg-paper-3` + inner `bg-gain/bg-warn` (OrgPanel:29); duration parse (`parseDuration`); `readHex`; Spotify link parse; `requireText="DELETE"` kit Confirm |

### 2.4 Navigation and chrome layout

All positions below are `fixed`. z = z-index.

| Element | Spec / behaviour | File:line |
|---|---|---|
| **Mode tabs** (top centre) | `left-1/2 top-[14px] z-[66] -translate-x-1/2`, `.jd-seg` with 3 tabs (Planning "layers" icon, Focus "target" icon, Design "palette" icon); under it in Focus a muted line "Heads down. Jody keeps the rest quiet." (13.5px, canvas 80% bg); in Design `DesignChrome` buttons | TopBar:57-97 |
| **Top-right cluster** | `right-[72px] top-[14px] z-[66] gap-2`: [MusicChip] [TimerChip] [`.jd-vt` Board/List] and (if `chrome.quietTop` off) History `.jd-ib` + Settings `.jd-ib`. Publishes its width to `--tr-w` via ResizeObserver so the folded right-sidebar button sits left of it | TopBar:121-177 |
| **Avatar** (top right edge) | `right-4 top-[14px] z-[70]`, `.jd-ib` with initials (up to 2 words); menu `AvatarMenuList` w-268 `rounded-2xl border-line bg-paper p-1.5 shadow-pop anim-fade-down`, rows h-9 icon + label + key; `aria-haspopup=menu` | Overlays:144, OnDemand:401 |
| **Chat button** (top left) | 32px `jd-panel` `left-12 top-12 z-64` publishes `--cbtn` 40px | TopBar:687 |
| **Pages switcher** | `top-[12px] z-[64]`, left offset `calc(12px + max(--dock-l, --cbtn + --lbtn))`; trigger `jd-panel h-10 rounded-[12px]` with two-page glyph showing page count + name (max 160px) + chevron; dropdown `jd-panel anim-fade-down w-[240px] rounded-[14px] p-2` with rows h-9, hover "..." menu | Pages:131 |
| **Left sidebar fold button** | 32px, at `left calc(12px + --cbtn)` top 12 | DockedPanels:245 |
| **Docked sidebars** | `<aside aria-label="Left/Right sidebar" z-57>` full-height track `var(--track)` (#E8E8E8/#161616) with pline hairline, windows `z-58` at computed rects (8px gaps), skipped when `docks.floating` | DockedPanels:276 |
| **Inspector** | right, 320px, floating variant `jd-panel anim-slide-in fixed bottom-[88px] top-[68px] z-[63] rounded-[20px]` or flush full-height; header 56/64 px min | Inspector:151 |
| **Dock** (bottom bar) | `data-dock jd-panel fixed bottom-4 z-[60] rounded-[24px] p-2`, width `min(880px, max(420px, 100%-600px))` (floating) or `min(980px, max(440px, 100% - 132px - sidebars))`, centred between sidebars via calc; sections: toolbar (`role=toolbar`, border-r), prompt form, mic, record | Dock:173 |
| **Bottom-left** | Updates 40px round button `bottom-[26px] z-[62]` (left 16 / `calc(16px + --dock-l)`), History 40px at left 64 when `chrome.quietTop` | TopBar:104,709 |
| **Zoom bar** (bottom right) | `jd-panel fixed z-[62] rounded-[14px] p-[3px]`; bottom 104 (or 27 floating); contents hide toggle, ▾ shy list, −, %, +, fit; `View` menu (`jd-pop w-250`: zoom steps + kbd, "Alignment guides", "Mini map"); shy list popover (`jd-pop w-300`) | TopBar:273-402 |
| **Timer/music chips** | `h-10 rounded-[12px]` acc-soft bg, acc-ink text, `ring-2 ring-acc` when its panel is open; timer text mono 17px/600 `tracking-[0.06em]` tabular; music chip: play + station name (max 150) + eq bars + volume popover (`jd-panel w-190`) | TopBar:425-555 |
| **History drawer** | `jd-panel anim-fade-up fixed z-[72] w-[min(380px,calc(100%-32px))] rounded-[18px]`, header seg + × glyph, rows grid `[44px_1fr(_auto)]`, Restore `.jd-mini`; deleted cards tracked (max 50) | TopBar:186 |
| **Chat panel** | `jd-panel anim-slide-in fixed bottom-[88px] left-3 top-[68px] z-[67] rounded-[20px]`; rail variant 40px wide at z 61 | ChatPanel:253 |
| **Gallery (+)** | anchored `absolute bottom-[64px] left-0 z-[70] w-[560px] max-w-[calc(100vw-32px)] rounded-[20px]`, height `min(640px, 100vh-150px)`; role=dialog | Gallery:344 |
| **Right-click menu** | `jd-pop jd-ctx fixed z-[95] w-[250|320px]`; clamped to 8px viewport margin; closes on outside press, Esc, wheel, blur | ContextMenu:127 |
| **Settings sheet** | `fixed inset-0 z-[80] bg-paper-2/95 backdrop-blur-sm`, left nav 220px (hidden under `sm` -> native select), content `max-w-[720px] px-10 py-8` | Settings:22 |
| **Updates window** | `jd-panel z-[70] w-[min(460px,100vw-32px)] rounded-[18px]`, draggable by header (pointer drag), clamped to viewport | UpdatesWindow:28 |
| **List view** | `fixed inset-0 z-[40] bg-canvas px-5 pb-24 pt-[84px]`, aside w-280 + 4-col grid | ListView:61 |
| Breadcrumbs / generic sidebars / tabs-in-page | none (widget tabs live in widgets/, out of scope; `.lab-tabs`/`.lab-ftabs` styles in styles.css) |
| Z-index ladder (observed in scope) | 10 hint, 20 plan, 40 list, 50 logo, 55 cursor, 57-58 sidebars+windows+context bars, 59-60 dock slot/dock, 61-64 chrome buttons+panels, 66 top bar, 67 chat, 70 popovers/avatar/panels, 71 music host, 72 history, 80 settings/onboarding/toasts/FloatingMenu, 85 settings placeholder, 90 modals/ghosts/linkhint, 95 context menu / drag ghosts, 9000 lab panel |

### 2.5 Overlays

| Overlay | Portal | Focus trap | Esc | Outside click | Animation | Notes / file |
|---|---|---|---|---|---|---|
| Kit `Modal` / `Confirm` (via `Dialog` / `ConfirmDialog`) | yes (createPortal to body) | yes (`useFocusTrap`, return focus) | yes via kit layer stack; `bits.jsx` Escape shield so only the dialog closes | backdrop mousedown (`closeOnBackdrop`) | kit `m-fade-in` 75ms, `m-sheet-in` 260ms | backdrop `bg-black/30 backdrop-blur-[1px]`, bottom-sheet on phone; stack z via `useRaiseOverlays` (4 dummy layers to reach z 90): bits.jsx:47. Used for passphrase, org knowledge, approve member, leave org, Delete local data |
| Settings sheet | no | no | window keydown -> `onClose` | none | `anim-fade-in` (**undefined**, no animation) | Settings:20-22; `role="dialog"` without `aria-modal` |
| `SettingsPlaceholder` | no | restores previous focus on unmount, `autoFocus` on close | none | none | anim-fade-up | |
| `ShortcutsModal` | no | no | via `keyboard.js` (modal.set(null)) | backdrop `onPointerDown` | `anim-fade-down` | `bg-black/25 backdrop-blur-[2px]`, card `w-[420px] rounded-2xl border-line bg-paper p-5 shadow-pop` OnDemand:372 |
| Onboarding cards | no | no (`aria-modal=true`, `data-onboarding`, blurs prompt) | none | none (pointer events stopped) | `anim-fade-down` | backdrop `bg-black/20 backdrop-blur-[2px] dark:bg-black/40`, card `rounded-3xl p-7 w-[460|520px] shadow-pop`; first-impression step is a non-blocking `role=status` card at `top-24` (Onboarding:238) |
| Command palette | kit portal | kit `useFocusTrap` + restore focus | kit layer Esc | kit | kit | `CommandBar` (kit), `hotkey={false}` (app handles ⌘K in `keyboard.js`) |
| Context menu | no | no | window keydown | capture `pointerdown`, wheel, blur | none | ContextMenu:20 |
| Popovers / dropdown menus (jd-pop) | no (except `FloatingMenu`) | no | per-component | per-component (see Inconsistencies) | `anim-fade-down/up` on some; none on `jd-pop` itself | `.jd-pop` is `position: fixed z 75` by default, but most uses override with `!absolute` |
| Gallery | no | no | window keydown | capture pointerdown (ignores its own opener `[aria-label="Add to board"]`) | `anim-fade-up` 260ms | Gallery:287 |
| Sheet / drawer | docked sidebar, Inspector, History drawer, Chat panel (all fixed, non-modal, `anim-slide-in` 220ms from right for inspector/chat) | no | TimerPanel/History/Updates: Esc via window | TimerPanel capture outside press | | kit `Drawer`/`BottomSheet` unused |
| Tooltip | native `title=` almost everywhere; hand-made: Dock `Tip` (unused), JodyCursor tooltip (OnDemand/Overlays:128 `rounded-xl bg-ink text-paper text-[12px]`), Placer hint, TabDrop pill; content-script `.tip` | no kit `HoverTip` |
| On-demand overlays | `ContextBar` / `ShortcutsModal` / `AvatarMenuList` are lazy chunks mounted in App (App.jsx:18-19) | | | | | |
| Sticky bar | not a modal: fixed `z-[58]` toolbar centred over the selected card, `anim-fade-up`, `role=toolbar aria-label="Sticky"`, sub-menus `absolute left-0 top-[calc(100%+8px)] z-20 rounded-xl border-line bg-paper p-1.5 shadow-pop`, closed by capture pointerdown outside the bar | StickyBar:23-65 |
| Breakdown panel | `fixed z-[59] w-[300px] rounded-[16px]`, `role=dialog` (not modal) | StickyBar:266 |
| Lightbox / viewer | none in scope (viewer slot in App.jsx:148, outside scope) |
| Error screen | AppSafe full-screen fixed centre card (safety.jsx:120) |

### 2.6 Feedback

| Pattern | Spec | File:line |
|---|---|---|
| **Toast system** | Store `toasts` in `lib/ui.js:30`. `toast({title, body?, icon?, ms?, action?})` returns id; keeps last **3** (`l.slice(-2)` + new); auto-dismiss `ms ?? (action ? 8000 : 5200)`; `dismissToast(id)`. Render `Toasts()` (Overlays:21): container `pointer-events-none fixed bottom-[100px] left-1/2 z-[80] -translate-x-1/2 flex-col gap-2 role=status aria-live=polite`; toast `rounded-[12px] bg-[#141413] py-2.5 pl-3 pr-2 text-[14px] text-white shadow-[0_8px_24px_rgba(0,0,0,.2)] max-w-[560px] anim-fade-up`, Jody icon (20, on-dark halo), title 600, body 12.5px `#C9C9C9`, action button `text-[13.5px] font-semibold text-[#6EC2FF] hover:underline` (auto-dismisses toast then runs `onClick`), × dismiss `text-[#8f8f8f] hover:text-white`. Not theme-aware. No success/error/warn variants. Undo pattern = `action: {label:'Undo', onClick: undo}`: Pages:55, ItemChrome:32, OnDemand:297,309. Error-boundary toast: safety.jsx:20 (12 s, Reload action, throttled 10 s) |
| Jody reply bubbles | `bubbles` store, `say(text,{ms=6500, streaming})`, `updateBubble`; render Overlays:54: `fixed bottom-[92px] right-5 z-[61] w-[380px]`, `rounded-2xl rounded-br-md border-line bg-paper px-3.5 py-2.5 shadow-pop`, Jody icon, text 13.5px scrollable max 40vh; thinking = 3 pulsing blue dots (`animate-pulse` stagger 160ms); dismiss × hidden while streaming | Overlays:54 |
| Streaming indicator (chat) | blinking blue block caret `ml-0.5 inline-block h-4 w-[7px] animate-pulse rounded-[2px] bg-acc` | ChatPanel:226; also `.caret::after` util in styles.css:226 |
| Banner / inline alert | `Notice` (`rounded-xl border px-3 py-2.5 text-[12.5px]`, tones info / warn with hard-coded `#fbf3e6 / #e6c9a0 / #7a5316` and dark variants) bits.jsx:36; `ErrorLine`; Onboarding problem card; `AppSafe` |
| Progress bars | PlanView step bar (`h-1.5 rounded-[3px] bg-panel2 shadow inset pline` fill acc or ok, `transition-[width] 500ms`) PlanView:207; passphrase strength; onboarding dots (`h-1.5` rounded, active `w-5 bg-jody`, past `w-1.5 bg-jody/50`, future `bg-line`, `role=img aria-label="Step n of 5"`) Onboarding:22 |
| Spinners | kit `Spinner` (14px border-r-transparent, `animate-spin`) only in Onboarding (Google wait, first impression); everywhere else text ("Jody is reading it…", "Checking your key") |
| Skeleton | `.skeleton` class exists (styles.css:236) - unused in scope |
| Empty states | text-only: History `px-2 py-3 text-[13.5px] mute`; PlanView quadrants "Drag cards here"; ListView per column; Chat empty = Jody icon + 26px serif "What is on your mind?" + big composer; Gallery "Nothing called that yet."; ItemPanel Links `px-5 py-8 text-center text-[13.5px]`; Board `EmptyHint` (text + "Set up my board" CTA) the only one with an action |
| Error boundaries | `Safe` (part), `ItemSafe` (card), `AppSafe` (app) - safety.jsx |
| Loading fallback | `Suspense fallback={null}` almost everywhere (chrome simply pops in); one placeholder `jd-panel rounded-[24px]` in DockedPanels:318 |

### 2.7 Data display

| Pattern | Spec | File:line |
|---|---|---|
| Avatar (user) | circle initials: AvatarMenu `.jd-ib` 44px; AvatarMenuList `h-9 w-9 bg-ink text-paper text-[13px]/600`; ChatPanel footer `h-8 w-8 bg-[#141413] text-white`. No photos in scope |
| Jody avatar / orb | `JodyIcon` = `brand/jody-icon.png` (the "J"), sizes 16/20/22/30, `onDark` adds white 1px drop-shadow; `JodyDot` wrapper 22; **no orb component in scope** (the Jody cursor arrow is the avatar-like mark: SVG arrow fill `rgb(var(--jody))`, white stroke 11, purple-ish drop-shadow `rgba(84,56,214,.35)`, 25x26) |
| List rows | History rows grid `[44px_1fr]` + `time` 12px mute, border-b pline; ChatPanel rows h-9 `rounded-[9px]`; Page rows h-9; Inspector `Row` grid `[92px_1fr]` 13px label mute + `divide-y pline`; ListView rows (`rounded-[10px]`, 10px colour dot, 12.5px text); Settings `Row` |
| Cards | `.jd-panel` (panel bg, 1px pline, `--sh`); kit-token cards `rounded-2xl border border-line bg-paper p-4 shadow-card` (`Card` bits.jsx:34, unused in scope); PlanCard sticky (rotated, coloured); Gallery `Card` (4:3 preview tile `rounded-[12px] bg-panel2 p-2.5`, title 13/600, 2-line blurb 11.5px mute) |
| Stat tiles | none in scope (kit `Stat` unused) |
| Key-value rows | Inspector `Row`, Privacy "Where your data lives" `<table>` (12.5px, `divide-y divide-line`), recent activity `<table>` 12px with tabular-nums right-aligned columns |
| Timer | `Clock`: four seven-segment SVG digits (`h-[64px] w-[36px]`, 7 paths, off segments opacity .09), colon dots, `role=timer`; click-to-edit shows 46px mono input; chip variant mono 17px; shake animation on invalid |
| Plan view | quadrant sections `rounded-[18px] border-[1.5px] border-dashed`, header `jd-tag` + hint + count; cards `min-h-[124px] rounded-[12px]` rotated ±1deg; actions fade in on hover (opacity + translate 3px, 200ms), also on focus-within |
| Inspector property rows | `grid-cols-[92px_1fr] py-1.5 text-[13px]` label `--mute` |
| Dividers | `hr` inside `.jd-pop` (1px pline, margin 6px 4px); vertical rules `mx-1 h-6 w-px bg-line` (StickyBar `sep`), `mx-0.5 h-[22px] w-px bg-pline` (zoom bar) |
| Kbd hints | `.kbd` (22px, `rounded-md border-line bg-paper px-1.5 text-[11px] font-medium text-ink-2`, 1px bottom shadow); `.jd-pop kbd` outlined `currentColor 12px/600 opacity .8`; `.jd-launch kbd` muted outlined; Tip keys `bg-paper/15` |
| Scroll areas | `data-scroll` attribute on every scroller (so the board does not hijack wheel); `onWheel={e => !(ctrl||meta) && e.stopPropagation()}` repeated on panels; custom scrollbar styling: none (browser default) |
| Time labels | `lib/time.js` fmtTime/fmtUpdated; `hhmm` TopBar:184; `ago` Inspector:25 (a third relative-time formatter) |

### 2.8 Chat (ChatPanel.jsx)

- **User bubble**: `max-w-[85%] rounded-[18px] bg-[color:var(--panel2)] px-3.5 py-2.5 text-[15px] leading-relaxed`, right-aligned, `whitespace-pre-wrap` (ChatPanel:220).
- **Jody message**: no bubble, plain text 15px / 1.65, markdown through `lib/Markdown.jsx` (never HTML), error messages in mute colour; hover row below: Jody icon 16, Copy, Retry (`opacity-60 -> 100` on `group-hover/msg`).
- **Composer**: `rounded-[20px] border pline bg-panel p-2.5 shadow-[0_2px_10px_rgba(0,0,0,.05)]`, `focus-within:border` = acc 50% mix; textarea auto-grow to 220px; Enter sends, Shift+Enter newline (and `stopPropagation` so board shortcuts do not fire); footer label "Jody" (no model picker), 32px acc send (`aria-label=Send`, disabled when empty).
- **Streaming**: caret (above); `streaming` flag on message; cut-off replies repaired on load ("This reply was cut off.").
- **History**: groups by day label (`grouped()`), search, rename inline, delete (no confirm, no undo), "Chats stay on this computer" footer.
- **Suggestions / tool-call / approval cards**: none in ChatPanel. Page-cursor popup has two suggestion chips (content/index.js:15). Breakdown panel (StickyBar:266) is the only Q&A-with-chips pattern: blue question bubble `rounded-[16px] rounded-bl-[5px] bg-[#0B6FDB] text-white` + `.jd-chip` answers + free-text + Send.
- Dock prompt also routes into chat (`ask()` source dock/chat).

### 2.9 Settings UI

- Shell: left list (220px) / native select on `<sm`; content column max 720px; heading 20px/600.
- `Section` (title 15/600 + hint 13 ink-3, mb-8), `Row` (label/hint left, control right), `Notice`, `ErrorLine`, `Primary`, `Card`.
- Key entry: kit `Input type=password` + `Primary` "Add key"; per-provider rows "Key saved / No key" with Remove; OpenRouter help link (`text-jody hover:underline`).
- "Connection cards": rows with Connect buttons (Drive, Calendar, Gmail, Backup to Drive) and a kit Toggle ("Jody on every page" triggers `chrome.permissions.request`); no card chrome.
- Models: per-tier kit `Select` (Thinking, Everyday, Quick, Review) with provider:model options; number inputs for daily spend/creativity.
- Updates: list `ul rounded-2xl border-line bg-paper px-4`, each `li` with title 14/600, date · D-ref 11.5px, **Now** (acc-ink label) / **Before** copy, toggle / choice / "Built in" badge; also in floating `UpdatesWindow`.
- Privacy: `<details>` (native), `<table>`s, `ConfirmDialog requireText="DELETE" danger`.
- Org: see 1.8.

### 2.10 Onboarding

- Steps (`STEPS` state.js:3): `install, google, brain, taps, first_impression, handoff` (first_impression skipped when signed out; hand-off has no dot).
- Progress: 5 dots (`Dots`), active pill 20px wide.
- Card: centred `rounded-3xl border-line bg-paper p-7 shadow-pop`, w-460 (w-520 for taps), `max-h-[calc(100vh-32px)] overflow-auto`, `anim-fade-down`, heading 26px/600 `tracking-[-0.02em]` `leading-[1.1]`, body 14px/relaxed `text-ink-2`; buttons stacked (Primary lg + Ghost lg) for welcome.
- First impression is a *small status card* over the live board (`top-24 w-[400px]`) while the Jody cursor performs setup (`cursor.begin/status/end`), `role=status aria-live=polite`.
- Side effects: writes a greeting sticky ("Hi, I'm Jody", violet=Ink colour) at 18%/28% of the viewport after 900ms; adds the "Getting started" widget via bus `widget.create`.

### 2.11 Typography and brand

| Font | Loaded how | Where used |
|---|---|---|
| **Libre Franklin** 400/500/600 | `@fontsource/libre-franklin` latin 400/500/600 (styles.css:2-4) | Everything: Tailwind `font-sans`, `--font-sans`; `.jd-pop kbd`, `.jd-tc`; lab tabs; dock/board UI |
| **Caveat** 500/600 | `@fontsource/caveat` (styles.css:5-6); Tailwind `font-hand` | handwriting stickies (font picker in `items/stickyText.js`, not in scope); no usage in this scope **(uncertain: StickyBar `FONTS` list lives in stickyText.js)** |
| **Nothing You Could Do** 400 | `@fontsource/nothing-you-could-do` (styles.css:7); Tailwind `font-logo` | `JodyLogo` fallback wordmark (Overlays:193, 30px, opacity .8, bottom-left) and popup `.logo` (22px). The real wordmark is `brand/jody-wordmark.svg` (`Wordmark`, `dark:invert`) / `brand/jody-logo.svg` when `__JODY_LOGO__` |
| **Inter** | not loaded as a webfont; kit tokens declare `--font-sans: Inter...` but `styles.css` redefines it to Libre Franklin after the import; content script and popup list Inter first (system fallback, since page/shadow root cannot use extension fonts), `--font-mono: 'JetBrains Mono'` in kit tokens (not loaded) | content/style.js, popup.css |
| **Instrument Serif** | removed (D-23 note in DESIGN_SYSTEM says "replaces Instrument Serif"); ChatPanel:207 uses `var(--font-serif, Georgia, serif)` for the empty-chat headline => Georgia |
| Others (outside scope) | DM Sans / Inter in `.lab-ftabs`; Google Sans in `.gsi-btn` (not loaded; falls to Roboto) |
| Type scale in use (px) | 8.5 (tags), 9, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16, 17 (timer), 18, 20, 22, 24, 26, 30 (logo), 46 (clock input). Sizes are `text-[Npx]` arbitrary values; there is **no Tailwind size scale** in chrome. `body {letter-spacing:-.005em}`. Design-lab multipliers `--ts-small/body/title/display` rescale any `.board-root [class*='text-[Npx]']` |
| Weights | 400/500/600 only (+ `font-bold` in a few tags: FocusBar:38, StickyBar none, PlanView tags) |
| Colours | See 3 (tokens). Jody blue `--jody: 11 153 255` (rgb triplet for `rgb(var(--jody) / a)`), `--acc: #0b99ff`, `--acc-ink: #0068bd` (dark `#6ec2ff`), `--acc-soft: #e6f4ff` (dark `#0e2a40`); ink `--inkp #141413` (dark `#eeede8`); `--ok #1f7a45` (dark `#62c98f`); canvas `#f2f2f2` (dark `#1e1e1e`); track `#e8e8e8`/`#161616`; panel `#fff`/`#2c2c2c`; panel2 `#f7f7f7`/`#252525`; pline `#e3e3e3`/`#3d3d3d`; mute `#5c5c5c`/`#ababab`. Orange variant via `:root[data-accent='orange']`, warm canvas via `[data-canvas='warm']` (Updates switches) |
| **Orange `#FF5B14` today** | popup `.link`, `.status li.ok::before`, `input:focus`; content/style.js primary button, cursor arrow fill, `.hit:focus-visible`; `colors.js` sticky "Orange" (`teal` key: bg `#FF5B14`, edge `#E04A08`, ink white), `STICKERS.question`; `q-color` keyframe (styles.css:283); Tailwind `colors.jody` falls back to the rgb var which is blue now, so `bg-jody` = **blue** |
| Brand marks | `Wordmark`, `JodyIcon`, Gmail/Slack/Spotify PNG logos (`brand/*.png`), `GoogleG` inline 4-colour SVG, `GoogleButton` |
| Dark mode | `data-theme="dark"` on `<html>` (tailwind `darkMode: ['selector','[data-theme="dark"]']`); `applyTheme/watchSystemTheme` (lib/theme.js); popup applies its own; `index.html` inline boot background for flash prevention incl. `prefers-color-scheme`. Hard-coded non-adaptive colours: toast `#141413`, tooltips `bg-ink` (adaptive) vs `#1C1C1C` cursor pill, colour picker panel `#1E1E1E`, music buttons `#5E8A3E`/`#141413`, `Notice` warn (has dark variants), AppSafe Reload `#111`, many `#C2332B`. Content-script UI: light only |

### 2.12 Motion

Keyframes in `styles.css` (all easing `cubic-bezier(0.2,0.8,0.2,1)` unless noted): `pop-in` 420ms overshoot, `sticker-in` 520ms, `poof` 240ms, `fade-up` 260ms (`.anim-fade-up`), `fade-down` 320ms (`.anim-fade-down`; includes scale .98->1), `slide-in` 220ms (`.anim-slide-in`, translateX 14px), `row-in` 520ms, `shimmer` 1.2s (skeleton), `pulse-ring` / `pulse-ring-warn` / `mic-live` 1.4-1.8s rings, `wave` (mic bars 0.7-1.2s), `grow-x` 900ms, `click-ripple` 560ms, `cursor-in` 800ms blur, `caret` 1s step-end, `q-color` 1.8s, `eq` (`@keyframes eq` defined inline on jd-tag line 320; equaliser bars 0.9s infinite), `jd-shake` 220ms x2, `lab-in` 160-180ms, `lab-zoom` 260ms, `lab-wash-in`, `jd-dockin` 260ms `cubic-bezier(.26,1.17,.42,1.08)`, `mode-item-in` 380ms, `mode-rise` 440ms, `fade-out` 280ms. Transitions: `.item-body` opacity 200ms, `.item-anim` transform 820ms `(0.45,0.05,0.2,1)`, `.lab-anim` 340ms, hover/hold lab variables (`--jd-hov-in` 160ms etc.), `.jd-ib` etc. none (colour changes are instant), Tailwind `transition` default on chips.
Orchestrated: Planning<->Focus transitions (anchor/depth/reveal) in `focus/transition.js`.
**Reduced motion**: one global rule (styles.css:256) sets all `animation-duration`/`transition-duration` to 1ms and disables `.jody-cursor` transition; `.jd-shake`, `.jd-dockin` re-disabled; content script has its own `@media (prefers-reduced-motion)`. The `transition.js` DOM-clone animations use JS Web Animations and may not be covered **(uncertain)**.

### 2.13 Responsive behaviour

- Viewport meta only in `index.html`. No container queries.
- Breakpoints present: Settings `sm` (640): left nav hidden, `<select>` shown, padding 10->4, Row wraps (`max-sm:flex-wrap`); PlanView `max-[1100px]` single column, `max-[760px]` quadrant 1-col and progress bar hidden; kit components include `touch:`/`phone:` variants (Button heights, Modal bottom-sheet) which apply only to kit-built surfaces.
- Fixed pixel geometry that breaks narrow widths (tablet/phone): top bar (mode tabs centred 3x~110px + top-right cluster `right-[72px]` + avatar overlap below ~900px; `--tr-w` mitigates only the sidebar button), dock (`min(980px, max(440px, 100%-132px-sidebars))` -> overflows below 440px+), chat panel 268+440+12 = 720px fixed, Inspector 320px, Gallery 560px (capped by `max-w-[calc(100vw-32px)]`), History drawer `w-[min(380px,100%-32px)]` (OK), Updates window (OK, capped), onboarding cards (capped), ListView grid-cols-4 with 280px aside (no breakpoint), zoom bar 300+ px at bottom right overlapping the dock below ~1100px.
- Touch: pointer events only, no `touch-action`, no 44px target policy outside kit (`jd-ib` 44, dock tools 44, many icon buttons 28-32px); the board hijacks wheel/pointer.

### 2.14 Accessibility state

Good: `aria-label` on nearly all icon buttons; `aria-pressed` / `aria-expanded` on toggles and disclosure buttons; `role=tablist/tab` on mode tabs and gallery tabs; `role=toolbar` on dock tools and sticky bar; `role=status/aria-live=polite` on toasts, bubbles and onboarding status; `role=timer` on the clock; `role=dialog` with labels on Gallery, Settings, Shortcuts, Breakdown, Onboarding (`aria-modal`); radio semantics on swatch lists; `role=img aria-label="Step n of 5"`; kit dialogs trap focus, restore focus and have labelled titles; `data-prompt` focus handling; `ItemSafe` buttons.
Gaps:
- Almost no visible keyboard focus: only `.gsi-btn` and PlanCard (`focus-visible:outline`); kit buttons have `focus-ring`; every hand-rolled button relies on the UA default outline, which `outline-none` removes on inputs (replaced by a border colour change, which is not a ring). Tab order is unmanaged on the board.
- Hand-rolled dialogs (Settings sheet, ShortcutsModal, Onboarding, Gallery, Breakdown) have no focus trap and often no initial-focus / return-focus (SettingsPlaceholder does restore). Settings sheet lacks `aria-modal`.
- Menus: `.jd-pop` containers often carry `role="menu"` but `.it` children lack `role="menuitem"` (TopBar view menu, PlusMenu, ItemPanel menu, ChatPanel row menu, Pages row menu), no arrow-key navigation except BoardMenu search results; Pages dropdown `role="menu"` contains inputs and non-menuitem buttons; `aria-haspopup` only on the avatar.
- Hover-only reveals (chat message actions, row "..." buttons `opacity-0 group-hover`, PlanCard actions have `focus-within` but chat/page rows do not).
- Colour-only state (acc-soft vs panel2 for "on"), small text 8.5-11.5px, mute `#5c5c5c` on `#f7f7f7`/#fff passes AA but `text-ink-4` (`163 163 163`) used for hints (ListView, shortcuts note) does not; contrast not tested in scope.
- Icon-only glyph buttons use text characters (`−`, `+`, `×`, `▾`, `✓`, `❚❚`, `▶`, `↺`) with aria-labels but visually inconsistent with the 1.8 stroke icons.
- `title=` used as the sole tooltip (not keyboard-visible).
- Reduced motion handled globally; no `prefers-contrast` / forced-colors handling.
- Live regions: toasts OK; chat stream no `aria-live`; popup reply no `aria-live`.
- `autoFocus` on Primary buttons in onboarding (intentional).

### 2.15 Icons

**lucide-react (^0.460) used in scope** (union, 68): AlignCenter, AlignLeft, AlignRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Bold, Brain, CalendarDays, ChartColumn, Check, ChevronDown, ChevronUp, Copy, Eraser, Eye, EyeOff, FileText, GitPullRequest, Globe, Hand, KeyRound, Keyboard, LayoutGrid, LayoutTemplate, Link2, List, ListTodo, Lock, Maximize2, MessageSquare, MessagesSquare, Mic, MoreHorizontal, MousePointer2, NotebookText, PanelLeft, PenLine, Pencil, Pipette, Plus, RotateCcw, Search, Settings, Sheet, Sparkles, Square, SquareDashed, SquarePen, Strikethrough, Table2, Target, Trash2, Type, Unlock, Upload, Volume1, Volume2, VolumeX, Wand2, X (and in Overlays/Dock some imported-but-unused: see per-file).
Sizes used: 11, 12, 13, 14, 15, 16, 17, 18, 21, 22 (no standard); strokeWidth 1.9 / 2.2 / 2.4 / 2.6 on a few. The kit's own icon set (`alvo-kit/icons`) is **not** used.

**Custom inline SVG icons (hand-drawn, 24x24, `.jd-i` stroke 1.8 round caps)**:
- TopBar `I` helper (size 20): layers (Planning), target (Focus), palette (Design), history (counter-clockwise arrow + hands), 2x2 grid (Board view), bullet list (List view), sliders (Settings), zoom-fit corners, speaker volume (3 states: muted / low / high), chat bubble, two sparkles (Updates), music note x2 (legacy Music button).
- TopBar: `PauseGlyph` (pause bars / play triangle, filled), `NoteGlyph` (music note, stroke 2.2).
- DockedPanels: sidebar-left / sidebar-right (rect + divider), link icon (`LINK_D` from lab) in `DockSlot`.
- Dock: select arrow, hand, pen, section (table-ish rect), plus, record (ring + red dot or stop square), plus sticky swatch square.
- ItemChrome: `ShyIcon` (face over wall). Gallery: `RecordGlyph`, `SlackMark` (4 coloured pills), widget preview mini-sketches (timeline, meetings, inbox, files, checklist, metrics sparkline, pipeline, travel, links, slack, brief).
- TimerPanel: seven-segment digit paths (a-g), `PlayIcon` (stroke triangle / filled pause), grip-dots 3x2.
- ItemPanel: diagonal resize grip. Pages: two overlapping CSS squares as a "pages" icon.
- OnDemand: unlink icon (MultiBar). Overlays: Jody arrow cursor path (136x141 viewBox). brand.jsx: `GoogleG` (4 paths).
- content/index.js: `ARROW`, `MIC`, `DOTS` strings (vanilla SVG templates).
- Duplicates: close X as lucide `X` (many), text `×` (TopBar:212, FocusBar:64); two different play/pause glyphs (TopBar `PauseGlyph` vs TimerPanel `PlayIcon`); two equaliser bar implementations (TopBar:522 and :587, TimerPanel `Eq`); eye vs shy icon duality.

---------------------------------------------------------------------------------------------------

## 3. alvo-kit vs hand-rolled

| Need | alvo-kit used (exact symbols) | Hand-rolled |
|---|---|---|
| Button | `Button` (Settings, Onboarding, OrgPanel, bits `Primary`) | `.jd-btn`, `.jd-mini`, `.jd-ib`, ~25 inline button strings in board chrome |
| Input / Select | `Input`, `Select` (Settings, Onboarding, OrgPanel) | ~12 raw inputs/textareas/selects with `var(--pline)` styling |
| Toggle | `Toggle` (Settings, Updates) | checkbox menu items, native checkboxes |
| Tabs | `Tabs` (Onboarding voice) | `.jd-seg`, `.jd-vt`, Gallery tabs, radiogroups |
| Badge / Spinner | `Badge`, `Spinner` (Onboarding only) | tags, counts, pills |
| Modal / Confirm | `Modal`, `Confirm`, `useOverlayLayer` (via `Dialog`, `ConfirmDialog`, `useRaiseOverlays`) | Settings sheet, ShortcutsModal, Onboarding shell, Gallery, Breakdown, UpdatesWindow |
| Command bar | `CommandBar` (shortcuts) | none (fully kit) |
| Tokens/Tailwind preset | `alvo-kit/tailwind-preset` + generated `kit-tokens.css` + `theme` comment | board tokens (`--panel*`, `--acc*`) layered on top |
| Toast, Menu, Popover, Drawer, BottomSheet, HoverTip, Kbd, EmptyState, Skeleton, StatusPill, Checkbox, NumberInput, Card, Stat, Identity, ActiveDot | **not used in scope** | all re-implemented (toasts, menus, popovers, drawers/panels, tooltips (native title), kbd, empty states, cards) |
| Icons | **not used** | lucide-react + ~40 inline SVGs |
| Shortcuts provider / help | not used (own `keyboard.js` + `SHORTCUTS` array in OnDemand:336 and `KEYS` array in Settings:253, two separate lists) | |

Bundling note: `tailwind.boot.config.js` only scans `{board,items,dock,overlays,jody,store}` + kit `Button.js` for the boot CSS; everything else (`focus`, `chat`, `settings`, ...) gets its utilities from `app.css` loaded later (main.jsx), so chrome in `focus/` flashes unstyled until `app.css` loads **(uncertain; inferred from tailwind.boot.config.js:5-9 and app.css)**. That is why `jd-*` classes are plain CSS "so they are not purged".

---------------------------------------------------------------------------------------------------

## 4. Inconsistencies (same pattern, different implementation)

1. **Two colour systems for the same surfaces.** Floating bars: `ContextBar` / `StickyBar` / `SectionBar` / `MultiBar` use kit tokens (`border-line bg-paper shadow-pop`, OnDemand:62, StickyBar:65) while neighbours `TimerPanel:218`, `Inspector:152`, `ChatPanel:277`, `FocusBar:35` use `jd-panel` (board tokens). Same for `ListView:62` (kit) vs `PlanView:171` (board), `AvatarMenuList:417` (kit) vs `jd-pop` menus (board). Dark values differ (`#18181B` vs `#2C2C2C`).
2. **Close button, 8+ variants**: TimerPanel:224 `h-8 w-8 rounded-[8px] X17`; Inspector:166 `X16`; ChatPanel `IconBtn` h-8 w-8 `rounded-[8px] X17`; Gallery:365 `h-10 w-10 rounded-[10px] X18`; Settings:33 `h-8 w-8 rounded-full hover:bg-paper-3 X18`; ShortcutsModal OnDemand:376 `rounded-md p-1 text-ink-4 X16`; SettingsPlaceholder:11 `rounded-lg p-2 X18`; Toasts:44 `rounded-md p-1 text-[#8f8f8f] X14`; Bubbles:73 `rounded-md p-0.5 X13`; HistoryDrawer TopBar:212 `h-9 w-9 rounded-[9px] text-[20px]` with a `×` character; FocusBar:64 `.jd-mini` with `×`; kit Modal close button.
3. **Popover / menu containers, 6 shapes**: `.jd-pop` (TopBar:323, PlusMenu:27, ItemPanel:111, ChatPanel:102, Pages:104, ContextMenu:127; default is `position:fixed`, 5 of 6 override with `!absolute`); `FloatingMenu` portal (`useOutside.jsx`, z-80); `pop` const in StickyBar:21 (`rounded-xl border-line bg-paper shadow-pop`); inline copies in OnDemand:73,140,275,417; `jd-panel` dropdown Pages:164 and volume popover TopBar:537; kit `Menu`/`Popover` unused. Item rows: `.jd-pop .it` min-h 40 / ctx 32 vs StickyBar menu rows `h-9 rounded-lg px-2` vs AvatarMenuList Row `h-9 rounded-lg px-2.5` vs Inspector `Act` `min-h-[34px] rounded-[9px]`.
4. **Outside-click closing, 8 implementations**: `usePop` TopBar:47 (capture, ref); an inline duplicate of the same in `MusicChip` TopBar:491; `useOutside` (capture pointerdown + capture wheel, `data-pop` key) ItemPanel:73 / ChatPanel:28; ContextMenu:21 (capture + wheel + blur + Esc); Gallery:288 (capture, opener-exclusion by aria-label); **PlusMenu:10 (bubble phase `pointerdown`, no capture: the board stops pointer propagation, so clicks on the board will not close it)**; **AvatarMenu Overlays:152 (bubble phase, same issue)**; Pages:138 (capture + Esc); StickyBar:35; TimerPanel:200 (capture + chip exclusion + Esc). Esc handling is likewise per component (window `keydown`) vs kit layer stack vs `keyboard.js` vs `bits.jsx` shield.
5. **Mode/segmented controls, 8 looks**: `.jd-seg` (ink active, radius 14 in 20), `.jd-vt` (ink active, 9 in 14), kit `Tabs` (paper thumb on paper-3, radius lg in xl), Gallery tabs (panel2 text-only), StickyBar size group (panel2 container, paper thumb), Updates `Choice` (bordered acc-soft), Updates category chips (ink fill pills), `.lab-seg` (blue). ViewSwitch for links (`links/LinkViews.jsx`, outside scope) is a ninth (`size="sm"`).
6. **Primary button, 9 looks**: kit primary (`bg-ink`, h-9, rounded 8px); `Primary` override (`!bg-jody` blue); `.jd-btn.pri` (inkp, 10px radius, 38px); `.jd-btn.jody` (acc + inset shadow); AppSafe Reload (`bg-[#111]`, `rounded-[10px]`, py-2); EmptyHint (`bg-jody rounded-xl h-9`); StickyBar Save/Add (`bg-ink rounded-lg h-8|9`); Dock send (`bg-inkp rounded-[12px] h-10 w-10`); Chat send (`bg-acc rounded-[9px] h-8 w-8`); TestCard `.main` (black pill 46px). Secondary: kit secondary, `.jd-btn`, `.jd-mini`, StickyBar:289 `h-9 rounded-lg border border-line px-3 text-[13px]`, `.jd-tc .act`.
7. **Reds**: `#C2332B` (Inspector:49, ContextMenu:119, Pages:116, TimerPanel:92,376), kit `text-loss` (`185 28 28` light; OnDemand:116, ErrorLine, Onboarding), `#E5484D` (Dock mic/record, calendar today), `#EF4444` (`mic-live` keyframe), `bg-loss` (Dock wave bars:228), `#F24822` (section stroke). Destructive buttons are text-colour only; there is no filled destructive variant except kit `danger` in `ConfirmDialog`.
8. **Switch / checkbox**: kit `Toggle` (Settings) vs `.lab-sw` vs menu `menuitemcheckbox` with custom square (TopBar:338) vs unstyled native checkbox (TimerPanel:239, FocusBar:51) vs radio-buttons-as-chips.
9. **Text inputs**: kit `Input` (ring on focus) vs bordered panel inputs (acc border on focus) vs always-acc-bordered (ItemPanel:153, Gallery:353 `border-2`) vs borderless panel2 (StickyBar). Also native select styled by hand (Onboarding:149) beside kit `Select`. Heights 28/32/34/36/40/44/46.
10. **Modal/dialog**: kit `Modal` (portal, trap, bottom-sheet on phone) vs hand-rolled Settings / Shortcuts / Onboarding / Gallery (see 2.5); backdrop opacities `black/20`, `/25`, `/30`, `/40` with blur 1px, 2px, `backdrop-blur-sm`, and the Settings backdrop is `paper-2/95`. Entry animations: kit 75ms fade + 260ms sheet, `anim-fade-down` 320ms, `anim-fade-up` 260ms, `anim-fade-in` (broken).
11. **Toasts**: `ui.js` header comment and DESIGN_SYSTEM say "top centre"; code is bottom 100px. Toast always uses the dark pill (not themed) and ignores `icon`; kit `Toast` unused. The popup/content script have their own inline-text/`note` feedback instead.
12. **Panel/header geometry**: header heights 52 (Chats, Updates window), 56 (TimerPanel, ItemPanel, floating Inspector), 64 (flush Inspector); panel radii 14 (FocusBar, Pages dropdown), 16 (rail, Breakdown), 18 (History, Timer, Updates), 20 (Chat, Inspector, Gallery), 24 (ItemPanel, DockedPanels placeholder, dock bar), 28 (lab card var); border colour `--pline` vs `border-line`. The lab-card look re-maps some of them only through `!important` attribute selectors (styles.css:457-460), so `rounded-[Npx]` on a `.jd-panel` is silently overridden when `data-cards='lab'` (default on).
13. **Avatars/initials**: AvatarMenu takes 2 initials of the name, ChatPanel footer 1 char; backgrounds `bg-ink text-paper` vs `bg-[#141413] text-white` vs `jd-ib` panel.
14. **Relative-time formatters**: `lib/time.js fmtUpdated` ("3m ago"), Inspector `ago` ("3 min ago", "2 h ago"), TopBar `hhmm`.
15. **Swatches, 3 implementations + duplicated constants**: `ColorGrid` (ColorPicker:13, 28px, `role=listbox/option`), `Swatches` (OnDemand:135, 28px, `role=radiogroup/radio`, 5 cols vs 6), quick `Swatch` (OnDemand:323, 24px). `RAINBOW` and `isHex` are duplicated (ColorPicker:7 vs OnDemand:131; colors.js:23 vs OnDemand:132).
16. **Kbd**: `.kbd`, `.jd-pop kbd`, `.jd-launch kbd`, `.lab-focus-bar kbd`, Tip keys, kit `Kbd` (unused); two shortcut tables (`OnDemand SHORTCUTS` 30 rows vs `Settings KEYS` 18 rows; they disagree, e.g. Settings lacks "Chats with Jody ⌘.").
17. **Brand accent drift**: board blue (`--acc`), popup/content orange (#FF5B14, content hover purple), kit primary ink; `DESIGN_SYSTEM.md` text still names orange as primary, `bits.jsx` comment says "Jody purple". Popup uses kit tokens and `Nothing You Could Do`, content script uses Inter and its own white card palette. Three visual identities for "Jody UI".
18. **Empty states**: five different text treatments, one with a CTA; kit `EmptyState` unused.
19. **Loading**: `Suspense fallback={null}` pop-in everywhere; text-only waiting states; kit `Spinner` only in onboarding; `.skeleton` unused.
20. **Helper duplication**: `stop = (e) => e.stopPropagation()` (TopBar, Inspector, ItemChrome, plus inline in ~30 places); `onWheel` stopper pasted on every panel; `e.stopPropagation()` on every `onKeyDown` of every input (to keep board shortcuts out) - ~20 copies; `useViewport`; `usePop`.
21. **Tooltips**: native `title=` vs unused `Tip` vs bespoke cursor tooltip vs content-script `.tip`.
22. **Play/pause + equaliser** duplicates (see 2.15).
23. **`role`/aria patterns**: `role=menu` without `menuitem` children; some radiogroups use `aria-checked` on buttons, others `aria-pressed`; Gallery tabs lack `tabpanel` and keyboard arrows (kit `Tabs` has them).
24. **Config split**: boot Tailwind (`tailwind.boot.config.js`) vs full (`tailwind.config.js`) means utility availability depends on which directory a component lives in (`focus/*` is not in the boot content globs).

---------------------------------------------------------------------------------------------------

## 5. Candidate primitives for jody-kit (derived from the above)

Strictly derived from duplication; not a design decision.
- **Tokens**: unify `--panel/--panel2/--pline/--mute/--acc*/--canvas/--inkp/--ok` and kit `ink/paper/line` into one layer; decide the accent (blue) and retire orange outside the brand mark and "Orange" sticky.
- **Button** (primary/secondary/ghost/danger/icon/round-icon/pill/link) with sizes 28/30/32/34/38/40/44; unify focus-visible ring.
- **IconButton** (28/32/40/44) incl. `close`.
- **Segmented** (ink-fill and thumb variants), **Tabs**, **Chip**, **Tag/Badge/Count**.
- **TextField / TextArea / SearchField / Select / Switch / Checkbox / Range / Swatch / ColorPicker / InlineEdit / KeyField**.
- **Popover / Menu (items, check items, kbd, hr, heading) / ContextMenu / Tooltip / Dialog / Sheet / Panel (header 52/56)** with one outside-click + Esc + focus implementation and an optional portal.
- **Toast** (stack, action/undo, variants, themed) + **Bubble** + **Banner/Notice**.
- **Avatar (initials, Jody icon)**, **ListRow**, **KeyValueRow**, **Kbd**, **EmptyState**, **Spinner/Skeleton**, **ErrorBoundary trio**.
- **Chat**: Message (user/jody), Composer, StreamingCaret, MessageActions, ChatRail; **Approval/Tool card** is missing from the app chrome and needs to be designed from `tasks/Cards.jsx` (not inventoried here).

---------------------------------------------------------------------------------------------------

## 6. Things I could not verify

- Whether `.jd-btn` is used by any JSX in this scope (no occurrences found; it may be used under `tasks/`, `cursors/`, or `widgets/`).
- Real contrast ratios; whether `Safe` placeholders show during the boot flash.
- Exact visibility of `focus/*` utilities before `app.css` loads (boot-vs-app Tailwind split).
- Whether `transition.js` ghost animations respect reduced motion.
- Where Caveat is applied (font list in `items/stickyText.js`, outside scope).
- Number of files outside scope that import the `jd-*` classes, `FloatingMenu`, `useOutside` (known: web/WebWindow, links/LinkSet, media/PromptNode, tasks/{Cards,SlackCard,ConnCard}).
