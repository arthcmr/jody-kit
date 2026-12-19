# 01. Inventory

Every component and UI pattern jody-app uses, where it comes from, where it lands in jody-kit, and the decision for each. Part A is organized by kit component. Part B is the reverse view: every jody-app source file and what happens to it.

Paths are relative to `jody-app/extension/src/` unless they start with `shared/` or `alvo-kit/`. Exact classes, values and line numbers for each item are in the [research reports](research/README.md).

## Decision codes

| Code | Meaning |
| :-- | :-- |
| **PORT** | Rebuild in the kit in TypeScript with the same look and behavior. App couplings (store, bus, `chrome.*`, network) become props and callbacks. |
| **UNIFY** | Port, and merge several near-duplicate implementations into one shared primitive. The winning look is named. |
| **CORE** | Pure logic with no React or DOM. Goes to a framework-free core module with unit tests. |
| **APPROX** | Rebuild from kit primitives with an approximate look (allowed for settings-like screens). |
| **NEW** | Does not exist in jody-app today. Added so the set is complete, styled from existing tokens. |
| **DEV** | Tuning and lab tooling. Ships in `jody-kit/devtools`, never in app bundles by default. |
| **STAY** | Stays in jody-app. The reason is given. The kit provides the visual shell where one exists. |
| **DROP** | Dead or superseded code. Not ported. |

## Part A. Components by category

### A1. Foundations

| Kit item | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `tokens.css` (light and dark) | `newtab/styles.css` `:root` blocks, `newtab/generated/kit-tokens.css` (copied from `alvo-kit/dist/tokens.css`), `lib/designVars.js` defaults | **UNIFY.** One file defines both token families with today's names and values: the alvo family (`--ink`, `--ink-2..4`, `--line`, `--paper`, `--gain`, `--loss`, RGB channels) and the board family (`--panel`, `--panel2`, `--pline`, `--chip`, `--mute`, `--acc*`, `--jody*`, `--canvas`, `--dot`, `--ok*`, `--viz-*`, `--rad-*`, `--card-*`, `--sh*`). Names stay because app code that is not moving still reads them. See JK-07. |
| Accent and canvas variants | `styles.css` `data-accent='orange'`, `data-canvas='warm'` | **PORT.** Default accent is Jody blue `#0B99FF` (D-31). Orange stays as the opt-in variant. |
| Tailwind preset | `alvo-kit/tailwind-preset.cjs`, `extension/tailwind.config.js` | **PORT.** Same color keys, the `rounded-*` to CSS variable mapping, `shadow-card`, `shadow-pop`, `hoverOnlyWhenSupported`, base classes (`focus-ring`, `tap`, `no-scrollbar`, sheet and modal keyframes), plus `jody` colors and the `sans`, `hand`, `logo` font families that the app config adds today. |
| Component CSS | `styles.css` `jd-*` classes (btn, mini, chip, seg, vt, ib, pop, range, tag, badge, panel, glass, kbd, skeleton), about 25 keyframes, lab card look (`html[data-cards='lab']`) | **PORT** into the preset's component layer as `jk-*` classes, so the app's Tailwind purges what a bundle does not use. A `jd-*` alias sheet is provided for the migration. See JK-08. |
| Squircle corners | `styles.css:385` (`corner-shape: squircle`, D-74) | **PORT** as an opt-in base rule in the preset (on by default, as today). |
| Theme helper | `lib/theme.js` | **PORT** (`resolveTheme`, `applyTheme`, `watchSystemTheme`). `data-theme` on `<html>`, no provider needed. |
| Design variables | `lib/designVars.js` | **CORE + PORT.** The variable schema and `applyDesignVars` move to the kit. Storage of the user's values stays with the app (passed in). |
| Type scale | Arbitrary px sizes from 8.5 to 46 across the chrome; lab scale `--ts-small/body/title/display/sticky` | **UNIFY.** Named text styles map to the exact px values in use (no visual change). |
| Motion | Durations 120 to 200 ms, 380 ms mode change, springs (Jody cursor K=150, D=20.5), one global reduced-motion rule | **PORT** as motion tokens. Reduced motion is honored in JS engines too (today only CSS honors it). |
| Fonts | `@fontsource` Libre Franklin 400/500/600, Caveat 500/600, Nothing You Could Do 400 | **STAY** for loading (the app owns its boot font preload). The kit documents the families and loads them only in Storybook and the playground. |
| Brand marks | `newtab/brand.jsx` (`Wordmark`, `JodyIcon`, `GoogleButton`, Gmail, Slack, Spotify logos) | **PORT** `Wordmark`, `JodyIcon`, `JodyOrb`, `GoogleButton` shell. Third-party logos take an `src` prop; the image files stay in the app. |
| Icons | 104 lucide-react names in use (68 in the chrome), about 40 custom inline SVGs, cursor glyphs (`cursors/glyphs.js`), `cmdIcon.js`, `RecordGlyph` | **UNIFY.** `jody-kit/icons` exports the custom SVGs as components with one size and stroke contract. lucide-react stays a peer dependency and is imported per icon. The kit's own internals use inline SVG for close, chevron, search and check so the core primitives do not need lucide at all. |

### A2. Primitives

| Kit component | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `Button` | `alvo-kit` `Button` (settings, org, onboarding); `.jd-btn`, `.jd-mini`; about 25 inline button class strings with 9 different "primary" looks (`dock/Dock.jsx`, `focus/TopBar.jsx`, `tasks/Cards.jsx`, `tasks/ConnCard.jsx`, `cursors/TestCard.jsx` and others) | **UNIFY.** Variants: `primary` (accent), `ink` (the black pill, "Start my brief"), `secondary`, `outline` (white pill with border, "Approve / Open / Fix"), `ghost`, `subtle`, `danger`, `link` ("See all"). Sizes 28, 30, 32, 34, 38, 40, 44. Shapes `rounded` and `pill`. alvo-kit's props are kept so the import swap is a path change. |
| `IconButton` | `.jd-ib` (44 round), 8 or more close-button variants (some are a text `×`), round chevron in the brief card | **UNIFY.** Sizes 28, 32, 40, 44, shapes round and squircle, required `label`. One `CloseButton`. |
| `ButtonGroup`, `Segmented`, `ViewToggle` | `.jd-seg` (mode switch), `.jd-vt`, two separate `ViewSwitch` components (`widgets/renderers/Files.jsx`, `links/LinkViews.jsx`), Gallery tabs, about 8 looks in total | **UNIFY.** `Segmented` with two variants: ink fill and sliding thumb. `ViewToggle` is the icon-only form (Gallery / Summary / Compact in Links). |
| `Tabs` | `alvo-kit` `Tabs` (settings), widget tab strip (`widgets/WidgetFrame.jsx`), Gallery tabs | **UNIFY.** Roving tabindex, arrows, Home and End. The widget tab strip is a variant. |
| `Chip`, `FilterChip` | `.jd-chip` (34 px pill), 5 other chip styles, the All / Email / Calendar chips in the brief card, role chips in onboarding, category chips in Updates | **UNIFY.** Selected is ink fill, idle is white with border (the brief card look). Single and multi select. |
| `Tag`, `Badge`, `Count`, `StatusPill` | `.jd-tag`, `.jd-badge`, alvo-kit `Badge`, Kanban column labels ("To do", "Doing", "Done"), "Built in" badge | **UNIFY.** `StatusPill` takes a tone; the Kanban label pills are tones `neutral`, `blue`, `green`. |
| `Avatar`, `JodyOrb` | Orb gradient in `cursors/TestCard.jsx`, `JodyDot` in `overlays/Overlays.jsx`, initials avatars in chat and Slack card, photos in Slack card | **UNIFY.** `Avatar` (photo, initials, icon) and `JodyOrb` (the gradient orb). |
| `Kbd` | `.kbd` in styles.css (wins over the alvo preset's), shortcut hints in menus | **PORT** jody's version. |
| `Spinner`, `Skeleton`, `StreamingCaret` | alvo-kit `Spinner` (onboarding), `.skeleton`, the chat caret | **PORT.** |
| `Progress` (bar and ring) | Sub-note "0 of 3 done" bar (`items/Sticky.jsx`), widget `progress` renderer, passphrase strength bar (`org/OrgPanel.jsx`), plan progress list | **UNIFY.** One bar with sizes; ring is **NEW**. |
| `Card`, `Panel`, `Surface` | `jd-panel`, settings `Card` (`settings/bits.jsx`), lab card look tokens | **UNIFY.** Surfaces read `--rad-card`, `--card-pad`, `--card-in`, `--card-out`. |
| `ListRow`, `KeyValueRow`, `Divider` | Row patterns in the brief card, widget list renderers, Inspector property rows, settings `Row` | **UNIFY.** The brief card row (grey fill, title, subtitle, trailing action) is the reference. |
| `EmptyState` | `widgets/renderers/parts.jsx` `Empty`, the `EMPTY` map in `tasks/ConnCard.jsx`, the one-off sentence in Links, `overlays/EmptyHint.jsx` | **UNIFY.** Text-only by default (as today), optional icon and action. |
| `InlineEdit` | Rename in Pages, Section title, widget title, sticky text editor (`TextEditor` in `items/Sticky.jsx`) | **UNIFY** for single-line rename. The sticky editor stays its own component. |
| `Markdown` | `newtab/lib/Markdown.jsx` | **PORT.** No HTML injection (rule 4 of jody-app). |
| `ScrollArea` | Thin scrollbars from the alvo preset base, `no-scrollbar`, `--fade-h` edge fades (`design/fade.js`) | **PORT.** |
| `Tooltip` | Unused `Tip` in `dock/Dock.jsx`, title attributes, alvo-kit `HoverTip` (unused by the app) | **NEW** (built on the popover layer). |

### A3. Forms and ranges

| Kit component | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `Field` (label, help, error) | `settings/bits.jsx` `Row`, `ErrorLine`, `Notice`; alvo-kit `Field` | **UNIFY.** |
| `Input`, `TextArea` | alvo-kit `Input`; about 12 hand-styled inputs in the chrome (dock prompt, link form, gallery search, chat composer), `outline-none` on about 14 of them | **UNIFY.** alvo's props kept, including the `w-*` and `h-*` class detection. Visible focus ring everywhere. |
| `SearchField` | Gallery search, BoardMenu search, chat history search, command bar input | **UNIFY.** |
| `Select`, `Combobox` | alvo-kit `Select` (native `<select>`), custom dropdowns for font and size in `overlays/StickyBar.jsx`, device presets in `web/WebWindow.jsx` | **PORT** native `Select` with alvo's props. `Combobox` (searchable listbox) is **NEW**. |
| `Checkbox`, `Radio`, `RadioGroup` | Native checkboxes, sub-note checkboxes, checklist widget rows, Main / Small radiogroup in StickyBar, choice radiogroups in Updates | **UNIFY.** The sub-note checkbox look is the reference. |
| `Switch` (`Toggle`) | alvo-kit `Toggle` (settings, updates) | **PORT**, exported under both names. |
| `Range`, `RangeDual` | `.jd-range`, music volume in `focus/TimerPanel.jsx`, lab panel sliders | **PORT** `Range`. Two-thumb `RangeDual` and tick marks are **NEW**. |
| `NumberStepper` | Font size field with plus and minus in StickyBar, zoom bar | **UNIFY.** |
| `ColorSwatches`, `ColorPicker` | `overlays/ColorPicker.jsx` (`ColorGrid`, `CustomColor`, HSV square, hue bar, hex field, eyedropper), 3 separate swatch rows (StickyBar, Inspector, Section bar), `lib/colors.js` palettes | **UNIFY.** One swatch component; ColorPicker ported as is. |
| `DurationField`, `SegmentClock` | `focus/TimerPanel.jsx` seven-segment editable clock, `focus/duration.js` | **PORT** (parser to core, with its tests). |
| `DateField`, `TimeField`, `DateRange` | No date picker in the app; calendar month grid in `templates/Calendar.jsx` | **NEW**, built on the calendar month grid. |
| `SecretField` | API key paste with provider detection (`onboarding/Onboarding.jsx`), key rows in settings | **UNIFY.** Reveal toggle, paste detection callback. Never logs its value. |
| `PassphraseField` | `org/OrgPanel.jsx` `PassphraseForm` with strength bar | **PORT.** |
| `FileDrop` | Files widget (`widgets/renderers/Files.jsx`), paste and drop handling in `tasks/paste.js` | **PORT** the drop surface. File reading and parsing stay in the app. |
| `Form` helpers | Ad hoc validation in settings, org and onboarding | **NEW** (small): `useFormState` with field errors and submit state, no schema library. |

### A4. Filters

| Kit component | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `FilterChips` | All / Email / Calendar in the brief card, category chips in `settings/Updates.jsx`, Gallery tabs | **UNIFY** on `FilterChip`. |
| `FilterBar`, `FilterMenu`, `SortMenu` | Column type and sort menus in `tables/Grid.jsx`; nothing else | **NEW**, carried over as a pattern from alvo-kit's `filters` module in Jody styling. |
| `useFilters` | None | **NEW, CORE.** Pure filter state (facets, ranges, text), no URL handling. The app decides where state lives. |

### A5. Overlays

| Kit component | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| Overlay stack | alvo-kit `useOverlayLayer` and its global z-index stack (z = 50 + 10 per layer); 8 separate outside-click implementations; `newtab/lib/useOutside.jsx` | **UNIFY.** One stack for z-order, Escape (top layer only), outside press and focus return. Same arithmetic as alvo so `useRaiseOverlays` keeps working. |
| `Modal`, `Dialog` | alvo-kit `Modal`; `settings/bits.jsx` `Dialog`; ShortcutsModal (`overlays/OnDemand.jsx`); Gallery dialog (`dock/Gallery.jsx`); onboarding cards. Only the alvo ones trap focus today | **UNIFY.** Portal, focus trap, focus return, scroll lock. Becomes a bottom sheet on phones. |
| `Confirm` | alvo-kit `Confirm`; `bits.jsx` `ConfirmDialog` | **PORT** with the exact async contract (stays open on throw, busy state, `requireText`). |
| `Sheet`, `Drawer`, `BottomSheet` | Settings full-screen sheet (`settings/Settings.jsx`), Inspector sidebar, docked sidebars | **UNIFY.** Sides left, right, bottom and full. |
| `Popover` | `.jd-pop` (fixed, z 75, radius 14), TimerPanel dropdown, link form in StickyBar | **UNIFY.** Anchored, flips and shifts to stay on screen. |
| `Menu`, `DropdownMenu` | About 6 menu shapes: `widgets/WidgetMenu.jsx`, Links More menu, `AvatarMenuList`, `dock/PlusMenu.jsx`, Pages row menu, chat row menu, `FloatingMenu` (`lib/useOutside.jsx`). `role=menu` without `menuitem`, no arrow keys | **UNIFY.** Items, check items, shortcut hint, divider, heading, danger item. Full keyboard support. |
| `ContextMenu` | `focus/ContextMenu.jsx` (per item type), `focus/BoardMenu.jsx` (empty board launcher with search and tiles) | **PORT.** Items come from the widget registry (each capability contributes its entries) plus app-supplied entries. |
| `CommandBar` | alvo-kit `CommandBar` used by `commands/Commands.jsx` | **PORT** with alvo's props (groups, keywords, async providers with debounce and abort, recents, fuzzy search). |
| `Lightbox` | `media/Viewer.jsx` (fit and 100% toggle) | **PORT.** Zoom and pan are **NEW** (off by default to keep today's behavior). |
| `SelectionBar` | `overlays/OnDemand.jsx` `ContextBar` (sticky, section, generic, multi variants), `overlays/StickyBar.jsx` | **PORT.** Bars are assembled from registry capabilities, so new widgets get a selection bar without writing one. |

### A6. Feedback and toasts

| Kit component | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `toast()`, `Toaster` | `lib/ui.js` (`toast`, `dismissToast`), `overlays/Overlays.jsx` `Toasts`: dark pills at `bottom-[100px]`, no variants, undo action on some | **PORT + extend.** Same look and placement by default. Adds tones (success, error, info), an action button (undo), a queue with a maximum of 3, pause on hover, `aria-live`. Works without a provider. |
| `Bubble` | Jody reply bubbles (`Bubbles` in `Overlays.jsx`, `say` in `lib/ui.js`) | **PORT.** |
| `Notice`, `Banner`, `ErrorLine` | `settings/bits.jsx`; five different reds across the app | **UNIFY** on one danger token. |
| `ErrorBoundary` set | `newtab/safety.jsx` (`Safe`, `ItemSafe`, `AppSafe`), `safetyCore.js` | **PORT.** `ItemSafe` (dashed placeholder with Try again and Remove) wraps every board item automatically. Crash logging is a callback. |

### A7. Navigation and app chrome

| Kit component | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `AppShell` | `newtab/App.jsx` layout, z-index ladder 10 to 95 | **NEW shell, PORT layers.** Named slots: top bar, board, dock, left and right sidebars, chat, overlays. Responsive rules in 03-architecture. |
| `TopBar` | `focus/TopBar.jsx` (839 lines, 9 sub-components: `Modes`, `HistoryButton`, `TopRight`, view switch, zoom bar and more) | **PORT**, split into `TopBar`, `ModeSwitch`, `HistoryButtons`, `ViewSwitch`, `ZoomBar`, `TopRight`. |
| `PageSwitcher` | `focus/Pages.jsx` (dropdown with rename, add, delete with undo toast) | **PORT.** |
| `Dock` (the Jody bar) | `dock/Dock.jsx` (tools Select, Pan, Draw, Sticky, Section, plus; prompt input with context chip; send; mic), `dock/PlusMenu.jsx` | **PORT.** Tool list and prompt handlers are props. |
| `Gallery` | `dock/Gallery.jsx` (560 px dialog, search, tabs All / Basics / Templates / Widgets / Jody, tiles) | **PORT.** Tiles are generated from the widget registry. |
| `Sidebars`, `DockPanel` | `focus/DockedPanels.jsx`, `focus/ItemPanel.jsx` (56 px header, view switch, add, menu, collapse, resize) | **PORT.** One `DockPanel` renders any registered widget when docked. |
| `Inspector` | `focus/Inspector.jsx` | **PORT.** Property rows are built from the registry. |
| `TimerPanel`, `MusicPanel` | `focus/TimerPanel.jsx`, `focus/music.js`, `focus/MusicHost.jsx` | **PORT** the panel UI. The audio and iframe host stays in the app. |
| `FocusBar` | `focus/FocusBar.jsx` (old bar, behind a flag) | **PORT** (small). |
| `MiniMap` | `board/MiniMap.jsx` (canvas 2D) | **PORT** into `jody-kit/board`. |
| `ListView` | `focus/ListView.jsx` (list by quadrant, 4-column kanban) | **PORT.** Also serves as the phone-width alternative to the canvas. |
| `Breadcrumbs`, `NavLink` | None in the app | **NEW** (small). `NavLink` takes a `renderLink` prop so any router can be plugged in by the app. |
| `ShortcutsModal`, `AvatarMenu` | `overlays/OnDemand.jsx`, `overlays/Overlays.jsx` | **PORT.** |

### A8. Charts

jody-app has no chart library. Charts are hand-drawn SVG in `tables/VizCard.jsx`. The kit keeps that approach (JK-04).

| Kit component | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `Sparkline` | `tables/VizCard.jsx:27` | **PORT.** |
| `KpiTile` | `tables/VizCard.jsx:39`, widget `kpi` renderer | **UNIFY.** |
| `LineChart`, `AreaChart` | `tables/VizCard.jsx:70` (one series, no legend) | **PORT + extend.** Multiple series, hover tooltip, legend, width from a ResizeObserver. |
| `BarList` (ranking) | `tables/VizCard.jsx:139` (HTML bars) | **PORT.** |
| `BarChart` (vertical, grouped, stacked), `Donut`, `ProgressRing` | None | **NEW**, drawn the same way with `--viz-*` tokens. |
| `ChartFrame`, `Axis`, `Legend`, `ChartTooltip`, table fallback | Inline in VizCard | **UNIFY + NEW.** Every chart has an accessible data table fallback and respects locale (hardcoded en-US today). |
| Chart picking | `tables/profile.js`, `tables/viz.js` | **CORE.** Deterministic column profiling and rule-based chart choice move to the kit. The model call that proposes a spec stays in the app. |

### A9. Tables

| Kit component | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `DataGrid` | `tables/Grid.jsx` (range selection, TSV copy and paste that grows the table, inline editor, per-column types and sort, column resize) | **PORT + extend.** Adds sticky header, row virtualization, column reorder, a filter row, and full keyboard navigation. |
| `SimpleTable` | Widget `table` renderer (`widgets/renderers/index.jsx`, 12-row cap) | **PORT** (static, compact). |
| Formula engine | `tables/formula.js` (17 functions) | **CORE**, with its tests. The `-2^2 = 4` quirk is kept and documented. |
| Table model | `tables/tables.js`, `tables/linked.js` | **CORE** for the pure parts. |
| xlsx import | `tables/xlsx.js`, `media/docx.js`, `media/docs.js` | **STAY** (file parsing is app logic). |

### A10. Chat

| Kit component | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `ChatPanel`, `ChatRail`, `ChatHistory` | `chat/ChatPanel.jsx` (history 268, conversation 440, rail 52), `chat/chatUi.js` | **PORT.** Thread data and send handlers are props. |
| `Message`, `Composer`, `MessageActions` | `chat/ChatPanel.jsx` | **PORT.** |
| `SendRow` (approval) | The send row in `tasks/Cards.jsx` driven by `tasks/autonomy.js` (Ask first, Just do it with 5 second undo, Suggest only) | **PORT.** This is the "writes ask first" UI. |
| Thread store | `chat/chats.js` (IndexedDB) | **STAY.** |

### A11. The board

Detail in [04-board-primitives.md](04-board-primitives.md).

| Kit item | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `Board` | `board/Board.jsx` (1,314 lines: render switch, pointer handling, drop rules) | **PORT, restructured.** The type switch and the per-type drop rules are replaced by the registry and the drop protocol. |
| Camera (pan, zoom, fit, per-board memory) | `lib/camera.js`, `lib/cameraMath.js`, `focus/fit.js` | **CORE + PORT.** One camera per board instance (module singleton today). Zoom from 40% to 150% as displayed (a scale of 0.9 is shown as 100%; constants in `lib/cameraMath.js`), pinch boost 2.5, trackpad pan over cards. |
| Grid and dots | `lib/grid.js` | **CORE.** |
| Selection, marquee, guides, snapping | `board/Board.jsx`, `board/dragExtras.js`, `lib/geom.js` | **CORE + PORT.** |
| Handles and cursors overlay | `cursors/engine.js` (2,152 lines), `cursors/glyphs.js`, `cursors/settings.js`, `cursors/timeline.js` | **PORT**, split into pure core plus an imperative overlay renderer. Lazy-loaded as today. |
| Drag assist (safe area, friction, join zones) | `lab/dragAssist.js`, `lab/parting.js` | **CORE + PORT.** |
| Link, group, ungroup (glue) | `lab/glue.js`, `lab/glueBase.js`, `lab/LabLayers.jsx` (`JoinPreview`, join slot, glow, pills) | **CORE + PORT.** |
| Group and seam resize | `lab/splits.js` | **CORE.** |
| Docking | `lib/docking.js`, `focus/dockOps.js`, dock slot visuals | **CORE + PORT.** |
| Drop-into | `templates/frameOps.js`, `links/links.js` `settleSets`, `widgets/files.js`, `board/areas.js`, `templates/calendar.js`, archive code in `focus/itemActions.js` (six separate implementations) | **UNIFY** into one typed drop protocol. |
| Nesting | `board/steps.js`, `board/stepsCore.js`, `tasks/breakdown.js` | **UNIFY** into a generic parent and children model. |
| Tabs | `lib/tabs.js`, `widgets/tabOps.js`, `widgets/tabStore.js` | **PORT** as the single tabs capability. |
| Card tabs (lab) | `lab/cardTabs.js`, `TabRow` | **DROP.** Disabled in the app, never rendered. Superseded by the tabs capability. |
| Fold | Widget `collapsed`, `labFold`, sticky step fold (three versions) | **UNIFY** into one capability with per-type visuals. |
| Ports and connector arrows | `lab/StickyPorts.jsx`, `media/Edges.jsx`, `media/edgeGeom.js` | **UNIFY** as a ports capability. |
| Clipboard, placement, packing | `board/clip.js`, `board/place.js`, `board/pack.js` | **CORE.** The system clipboard call is injected. |
| Keyboard | `newtab/keyboard.js` | **PORT** as a keymap the app can extend. Adds arrow nudge, select all, duplicate, zoom keys, link and unlink (missing today). |
| Boot paint | `board/bootPaint.js`, `lib/bootSnapshot.js` | **PORT** as `jody-kit/board/boot`, plain DOM, no React, with a strict size budget. |
| Jody cursor | `jody/cursor.js`, `JodyCursor` in `overlays/Overlays.jsx` | **PORT** as `AgentCursor` with an imperative handle (`moveTo`, `click`, `say`, `setStatus`). |
| Board store | `store/board.js` | **PORT** as an optional reference store (`createBoardStore`) with undo. Persistence stays in the app. |

### A12. Board items

| Kit item | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `Sticky` (main and small), `TextEditor`, author tag | `items/Sticky.jsx`, `items/stickyText.js`, `lib/colors.js` (10 colors) | **PORT.** |
| Sub-notes (steps) | `items/Sticky.jsx` (`AddStep`, `DropSlot`, `FoldButton`), `board/steps.js` | **PORT** on the generic nesting model. |
| `StickyActions`, `StickyBar` | `items/StickyActions.jsx`, `items/stickyActionList.js`, `overlays/StickyBar.jsx` | **PORT.** |
| `Text` | `items/Text.jsx` | **PORT.** |
| `Stroke` (ink) | `items/Stroke.jsx`, `lib/path.js` | **PORT.** |
| `Sticker` | `items/Sticker.jsx` | **PORT.** |
| `Section` (area) | `items/Area.jsx`, `board/areas.js`, `tasks/Sections.jsx` | **UNIFY.** The board section (title chip above a rounded box) and the Jody task section share one container shell. |
| `Frame` and templates (Kanban and 13 more) | `items/Frame.jsx`, `templates/templates.js`, `templates/frameOps.js` | **PORT.** Sizes come from `sizeFor` (the `w`, `h` literals in templates.js are dead). Add, remove and rename column are **NEW**. |
| `Calendar` | `templates/Calendar.jsx`, `templates/calendar.js` | **PORT** (month view). |
| `Matrix` (planning quadrants) | `items/Matrix.jsx`, `focus/planOps.js` | **PORT** as a custom zone widget, not generalized. |
| `ArchiveZone` | `items/ArchiveZone.jsx` | **PORT.** |
| `LinkSet` (Links card) | `links/LinkSet.jsx`, `links/LinkViews.jsx`, `links/links.js`, `links/urls.js` | **PORT.** Gains a drag-over highlight (the one gap in this gold standard). |
| Link preview fetch | `links/og.js` | **STAY.** Becomes the injected `fetchPreview(url)` callback. |
| `DocCard` | `items/DocCard.jsx` | **PORT.** |
| `MediaCard`, `PlayerCard` | `media/MediaCard.jsx`, `media/PlayerCard.jsx` | **PORT.** |
| `ModelView` (3D) | `media/ModelView.jsx` | **PORT** behind its own lazy subpath; three.js is an optional peer. |
| `PromptNode`, variable chips | `media/PromptNode.jsx`, `media/vars.js` | **PORT** the shell. The model call is a callback. |
| `WebWindow` | `web/WebWindow.jsx`, `web/devices.js` | **PORT** the window shell and device presets. Header stripping rules stay in the app. |
| `TableCard`, `VizCard` | `tables/TableCard.jsx`, `tables/VizCard.jsx` | **PORT** on `DataGrid` and the chart set. |
| Handles (legacy) | `items/BoxHandles.jsx`, `items/StickyHandles.jsx`, `items/ZoneHandles.jsx`, `items/resize.js` | **UNIFY** into the engine's handle system. One min-size table (today duplicated in five places, with a conflict for area). |
| Item badges | `focus/ItemChrome.jsx` | **PORT.** |

### A13. Widgets and cards

| Kit item | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `WidgetFrame`, `WidgetMenu` | `widgets/WidgetFrame.jsx`, `widgets/WidgetMenu.jsx` | **UNIFY.** One `CardFrame` (header with icon, title, count, actions, chevron, menu; body; states) used by widgets, Links, connector cards and docked panels. |
| Widget registry and recipes | `widgets/registry.js`, `shared/schema/recipe.schema.json`, `widgets/host/WidgetView.jsx`, `widgets/host/actions.js` | **PORT.** Recipe-to-props rendering moves in. Dispatching actions to the bus stays in the app (one `onAction` callback). |
| 12 data widgets: timeline, meetings, inbox, brief, checklist, list, note, links, kpi, progress, table, files | `widgets/renderers/index.jsx`, `widgets/renderers/parts.jsx`, `widgets/renderers/Files.jsx` | **PORT.** Checklist becomes interactive when `onToggle` is passed (read-only today). |
| `BriefCard` ("3 things need you") | `cursors/TestCard.jsx` (a mock marked "not part of Jody", with variants default, state, buttons, credit, flight) | **PORT and promote** to a real, data-driven widget. It is the reference card for interaction tests. See JK-12. |
| `ConnectorCard` | `tasks/ConnCard.jsx` (Linear, GitHub, Notion, Google Docs, Google Sheets, Teams) | **PORT** the shell and per-connector presets. Connect, refresh and fetch are callbacks. |
| `SlackCard` | `tasks/SlackCard.jsx` | **UNIFY** onto `ConnectorCard` with a Slack preset (photos, Important ranking shown from props). |
| Task cards: note, result, link, image, voice, page thumb | `tasks/Cards.jsx`, `pages/PageThumb.jsx` | **PORT.** |
| `VoiceRecorder` | `tasks/VoiceRec.jsx` | **PORT** the UI. MediaRecorder access is behind a small injected recorder interface with a default browser implementation. |
| `PlanPages` | `pages/PlanPages.jsx` | **PORT** the panel UI. Live sync (`pages/live.js`) stays. |
| Task engine | `tasks/engine.js`, `needs.js`, `understand.js`, `content.js`, `addCards.js`, `paste.js`, `autonomy.js` | **STAY** (app logic). `autonomy.js` constants that drive the send row are passed as props. |

### A14. App surfaces (approximated)

| Kit item | Sources in jody-app | Decision |
| :-- | :-- | :-- |
| `SettingsSheet`, `SettingsSection`, `SettingsRow` | `settings/Settings.jsx`, `settings/bits.jsx` | **APPROX.** Layout and rows from kit primitives. Tab content is app-supplied. |
| `UpdatesList`, `UpdatesWindow` | `settings/Updates.jsx`, `settings/UpdatesWindow.jsx`, `settings/updates.js` | **APPROX.** The changelog data stays in the app. |
| `OrgPanel` pieces | `org/OrgPanel.jsx` | **APPROX.** |
| `OnboardingFlow`, `StepCard` | `onboarding/Onboarding.jsx`, `onboarding/state.js` | **APPROX** for visuals. The pure step machine moves to core with tests. |
| `PopupShell` | `popup/index.jsx`, `popup/popup.css` | **APPROX.** Uses the kit accent (the popup is still orange today). |
| `PlanView` | `focus/PlanView.jsx` (legacy, behind a switch) | **APPROX.** |
| Design area chrome | `design/DesignChrome.jsx`, `design/designFile.js`, `design/seed.js` | **DEV.** |
| Lab panels | `lab/LabPanel.jsx`, `lab/dialpanel.js`, `lab/labHints.js`, `cursors/panel.js`, `cursors/presetFile.js` | **DEV.** The playground uses them as its tuning UI. |

### A15. Stays in jody-app entirely

| Area | Files | Why |
| :-- | :-- | :-- |
| Screen recorder and page ink | `record/recorder.js`, `record/ink.js`, `record/recState.js` | Bound to `chrome.scripting`, `chrome.tabs`, Document Picture-in-Picture. |
| Content script UI | `content/*` | Vanilla DOM in a closed shadow root on other sites. It cannot share a React tree. The kit offers `tokens.css` values for it to copy. |
| Worker, offscreen, harness | `worker/*`, `offscreen/*`, `harness/*` | Not UI. |
| Bus and client | `lib/bus.js`, `lib/devBus.js`, `newtab/lib/client.js` | App transport. |
| Persistence | `store/persistence.js`, `openPersistence.js`, `snapshotWriter.js`, `runtime.js`, `fakeDb.js` | App data. The kit's board talks to a store interface. |
| Flags | `lib/flags.js`, `newtab/flags.js` | App feature flags. The kit takes settings as props. |
| Entry points | `main.jsx`, `boot.js`, `slots.js`, `App.jsx` | App wiring. `AppShell` in the kit gives the layout. |

## Part B. Every jody-app file

`L` is the line count. `Target` is the kit subpath (see 03-architecture for the module list).

### `newtab/board`, `newtab/items`

| File | L | Target | Decision |
| :-- | --: | :-- | :-- |
| board/Board.jsx | 1314 | `board` | PORT, restructured onto the registry |
| board/MiniMap.jsx | 161 | `board` | PORT |
| board/areas.js | 210 | `board/core` | CORE |
| board/bootPaint.js | 344 | `board/boot` | PORT (plain DOM) |
| board/clip.js | 135 | `board/core` | CORE, clipboard injected |
| board/dragExtras.js | 201 | `board/core` | CORE (snapper, guides) |
| board/pack.js | 46 | `board/core` | CORE, test ported |
| board/place.js | 101 | `board/core` | CORE |
| board/steps.js | 148 | `board/core` | CORE, on generic nesting |
| board/stepsCore.js | 60 | `board/core` | CORE, test ported |
| items/Sticky.jsx | 341 | `items` | PORT |
| items/StickyActions.jsx | 76 | `items` | PORT |
| items/StickyHandles.jsx | 104 | `board/handles` | UNIFY into engine handles |
| items/BoxHandles.jsx | 79 | `board/handles` | UNIFY into engine handles |
| items/ZoneHandles.jsx | 227 | `board/handles` | UNIFY (live re-flow kept as a capability) |
| items/resize.js | 38 | `board/core` | CORE |
| items/stickyActionList.js | 18 | `items` | CORE, test ported |
| items/stickyText.js | 44 | `items` | CORE |
| items/Area.jsx | 112 | `items` | UNIFY (Section) |
| items/Frame.jsx | 108 | `items` | PORT |
| items/Matrix.jsx | 96 | `items` | PORT (custom zone) |
| items/ArchiveZone.jsx | 22 | `items` | PORT |
| items/DocCard.jsx | 36 | `items` | PORT |
| items/Sticker.jsx | 128 | `items` | PORT |
| items/Stroke.jsx | 14 | `items` | PORT |
| items/Text.jsx | 9 | `items` | PORT |

### `newtab/lab`, `newtab/cursors`, `newtab/jody`, `newtab/design`, `newtab/record`

| File | L | Target | Decision |
| :-- | --: | :-- | :-- |
| lab/glue.js | 294 | `board/core` | CORE |
| lab/glueBase.js | 41 | `board/core` | CORE (type list replaced by registry) |
| lab/parting.js | 37 | `board` | PORT |
| lab/dragAssist.js | 363 | `board/core` | CORE |
| lab/splits.js | 382 | `board/core` | CORE, tests extended |
| lab/StickyPorts.jsx | 162 | `board` | UNIFY (ports capability) |
| lab/cardTabs.js | 121 | none | DROP |
| lab/labState.js | 221 | `board` | PORT: the `TUNED` values become the typed default `InteractionSettings` |
| lab/LabLayers.jsx | 755 | `board` | PORT the shipped layers (join preview, slot, glow, pills, fold, focus layer). `TabRow` DROP |
| lab/LabPanel.jsx | 539 | `devtools` | DEV |
| lab/dialpanel.js | 589 | `devtools` | DEV |
| lab/labHints.js | 608 | `devtools` | DEV |
| cursors/engine.js | 2152 | `board/core`, `board/handles` | PORT, decomposed (see 04, section 9) |
| cursors/glyphs.js | 9 | `board/handles` | PORT |
| cursors/index.js | 28 | `board/handles` | PORT (lazy entry) |
| cursors/settings.js | 203 | `board/core` | CORE, test ported |
| cursors/timeline.js | 218 | `devtools` | DEV |
| cursors/panel.js | 572 | `devtools` | DEV |
| cursors/presetFile.js | 254 | `devtools` | DEV (format codec to core, test ported) |
| cursors/TestCard.jsx | 275 | `widgets` | PORT as `BriefCard` |
| cursors/addTestCard.js | 18 | none | STAY (app action) |
| cursors/cmdIcon.js | 2 | `icons` | PORT |
| jody/cursor.js | 271 | `agent` | PORT (`AgentCursor`), tests ported |
| jody/player.js | 73 | `agent` | CORE (`targetPoint`, `shouldPlay`); store watching STAY |
| jody/events.js | 29 | none | STAY (bus mapping) |
| jody/ask.js | 82 | none | STAY |
| jody/answer.js | 19 | none | STAY |
| jody/speech.js | 67 | none | STAY (the kit's mic button takes callbacks) |
| design/DesignChrome.jsx | 351 | `devtools` | DEV |
| design/designFile.js | 177 | `devtools` | DEV |
| design/seed.js | 202 | `fixtures` | PORT as a seeded fixture board |
| design/seedLayout.js | 22 | `fixtures` | PORT |
| design/fade.js | 48 | `primitives` | PORT (edge fade in `ScrollArea`) |
| design/linkHint.js | 46 | `board` | PORT |
| design/zoneHover.js | 51 | `board` | PORT |
| record/recorder.js | 710 | none | STAY |
| record/ink.js | 183 | none | STAY |
| record/recState.js | 6 | none | STAY |

### `newtab/widgets`, `newtab/tasks`, `newtab/links`, `newtab/templates`

| File | L | Target | Decision |
| :-- | --: | :-- | :-- |
| widgets/WidgetFrame.jsx | 327 | `widgets` | UNIFY (`CardFrame`) |
| widgets/WidgetMenu.jsx | 61 | `widgets` | UNIFY (`Menu`) |
| widgets/registry.js | 36 | `widgets` | PORT |
| widgets/tabOps.js | 108 | `board/core` | CORE |
| widgets/tabStore.js | 6 | `board` | PORT |
| widgets/files.js | 92 | `widgets` | CORE (drop conversion) |
| widgets/host/WidgetView.jsx | 34 | `widgets` | PORT |
| widgets/host/actions.js | 142 | none | STAY (bus dispatch); the action name list is exported as types |
| widgets/renderers/index.jsx | 196 | `widgets` | PORT |
| widgets/renderers/parts.jsx | 68 | `primitives` | UNIFY |
| widgets/renderers/Files.jsx | 147 | `widgets` | PORT |
| tasks/Cards.jsx | 509 | `widgets` | PORT |
| tasks/ConnCard.jsx | 498 | `widgets` | PORT (`ConnectorCard`) |
| tasks/SlackCard.jsx | 315 | `widgets` | UNIFY onto `ConnectorCard` |
| tasks/Sections.jsx | 115 | `items` | UNIFY (Section) |
| tasks/VoiceRec.jsx | 138 | `widgets` | PORT |
| tasks/breakdown.js | 74 | `board/core` | CORE (step layout part); the model call STAY |
| tasks/autonomy.js | 53 | none | STAY (labels passed as props) |
| tasks/addCards.js | 282 | none | STAY |
| tasks/engine.js | 454 | none | STAY |
| tasks/needs.js | 14 | none | STAY |
| tasks/content.js | 187 | none | STAY |
| tasks/paste.js | 152 | none | STAY |
| tasks/understand.js | 47 | none | STAY |
| links/LinkSet.jsx | 198 | `items` | PORT |
| links/LinkViews.jsx | 240 | `items` | PORT |
| links/links.js | 202 | `board/core` | CORE (flow layout, absorb) |
| links/urls.js | 23 | `items` | CORE, test ported |
| links/og.js | 71 | none | STAY (injected `fetchPreview`) |
| templates/templates.js | 70 | `items` | PORT |
| templates/frameOps.js | 219 | `board/core` | CORE |
| templates/Calendar.jsx | 72 | `items` | PORT |
| templates/calendar.js | 154 | `board/core` | CORE |

### `newtab/tables`, `newtab/media`, `newtab/web`, `newtab/pages`

| File | L | Target | Decision |
| :-- | --: | :-- | :-- |
| tables/Grid.jsx | 361 | `table` | PORT + extend (`DataGrid`) |
| tables/TableCard.jsx | 74 | `items` | PORT |
| tables/VizCard.jsx | 250 | `charts`, `items` | PORT |
| tables/formula.js | 266 | `table` | CORE, tests ported |
| tables/profile.js | 364 | `charts` | CORE, tests ported |
| tables/viz.js | 208 | `charts` | CORE (rule-based pick); model spec call STAY |
| tables/tables.js | 112 | `table` | CORE |
| tables/linked.js | 54 | `table` | CORE |
| tables/xlsx.js | 87 | none | STAY |
| media/MediaCard.jsx | 195 | `items` | PORT |
| media/PlayerCard.jsx | 64 | `items` | PORT |
| media/ModelView.jsx | 148 | `media/model` | PORT (lazy, optional three.js peer) |
| media/PromptNode.jsx | 267 | `items` | PORT (shell) |
| media/Viewer.jsx | 233 | `overlays` | PORT (`Lightbox`) |
| media/Edges.jsx | 107 | `board` | PORT |
| media/edgeGeom.js | 104 | `board/core` | CORE, test ported |
| media/vars.js | 53 | `items` | CORE |
| media/media.js | 470 | none | STAY (file handling, model stream) |
| media/docs.js | 201 | none | STAY |
| media/docx.js | 106 | none | STAY |
| web/WebWindow.jsx | 240 | `items` | PORT (shell) |
| web/devices.js | 64 | `items` | PORT |
| web/frames.js | 78 | none | STAY (`declarativeNetRequest`) |
| web/split.js | 62 | none | STAY |
| web/web.js | 54 | none | STAY |
| pages/PlanPages.jsx | 291 | `navigation` | PORT (panel UI) |
| pages/PageThumb.jsx | 118 | `widgets` | PORT |
| pages/live.js | 222 | none | STAY |

### `newtab/focus`, `newtab/dock`, `newtab/chat`, `newtab/commands`, `newtab/overlays`

| File | L | Target | Decision |
| :-- | --: | :-- | :-- |
| focus/TopBar.jsx | 839 | `navigation` | PORT, split into parts |
| focus/DockedPanels.jsx | 329 | `navigation`, `board` | PORT |
| focus/ItemPanel.jsx | 175 | `navigation` | UNIFY (`DockPanel`) |
| focus/Inspector.jsx | 281 | `navigation` | PORT |
| focus/ContextMenu.jsx | 131 | `overlays` | PORT |
| focus/BoardMenu.jsx | 167 | `overlays` | PORT |
| focus/Pages.jsx | 186 | `navigation` | PORT |
| focus/TimerPanel.jsx | 399 | `navigation` | PORT |
| focus/FocusBar.jsx | 68 | `navigation` | PORT |
| focus/ItemChrome.jsx | 59 | `board` | PORT |
| focus/ListView.jsx | 113 | `navigation` | PORT |
| focus/PlanView.jsx | 231 | `surfaces` | APPROX |
| focus/MusicHost.jsx | 82 | none | STAY |
| focus/music.js | 65 | none | STAY (station list passed as props) |
| focus/state.js | 294 | none | STAY (mode stores); `isFaded` rule to core |
| focus/itemActions.js | 223 | `board/core` | CORE for geometry helpers; store actions STAY |
| focus/planOps.js | 140 | `board/core` | CORE (quadrant math), tests ported |
| focus/transition.js | 181 | `board` | PORT (mode transition), honoring reduced motion |
| focus/panels.js | 43 | none | STAY (small stores) |
| focus/dockOps.js | 92 | `board/core` | CORE |
| focus/fit.js | 73 | `board/core` | CORE; camera memory storage injected |
| focus/duration.js | 40 | `forms` | CORE, test ported |
| dock/Dock.jsx | 280 | `navigation` | PORT |
| dock/Gallery.jsx | 440 | `navigation` | PORT |
| dock/PlusMenu.jsx | 71 | `navigation` | UNIFY (`Menu`) |
| chat/ChatPanel.jsx | 287 | `chat` | PORT |
| chat/chatUi.js | 54 | `chat` | CORE (width constants); storage STAY |
| chat/chats.js | 181 | none | STAY |
| commands/Commands.jsx | 52 | none | STAY (builds the command list); uses kit `CommandBar` |
| commands/index.jsx | 7 | none | STAY |
| overlays/OnDemand.jsx | 434 | `overlays` | PORT (`SelectionBar`, `ShortcutsModal`, `AvatarMenu`) |
| overlays/StickyBar.jsx | 340 | `overlays` | PORT |
| overlays/Overlays.jsx | 194 | `feedback`, `agent`, `navigation` | PORT (`Toaster`, `Bubble`, `AgentCursor`, `AvatarMenu`) |
| overlays/ColorPicker.jsx | 188 | `forms` | PORT |
| overlays/EmptyHint.jsx | 22 | `primitives` | UNIFY (`EmptyState`) |
| overlays/SettingsPlaceholder.jsx | 23 | none | STAY |

### `newtab/settings`, `newtab/onboarding`, `newtab/org`, `newtab/lib`, `popup`, `content`

| File | L | Target | Decision |
| :-- | --: | :-- | :-- |
| settings/Settings.jsx | 256 | `surfaces` | APPROX |
| settings/bits.jsx | 99 | `surfaces`, `overlays` | UNIFY (`Dialog`, `ConfirmDialog`, `Section`, `Row`, `Card`, `Notice`) |
| settings/Updates.jsx | 102 | `surfaces` | APPROX |
| settings/UpdatesWindow.jsx | 53 | `surfaces` | APPROX (floating draggable window) |
| settings/updates.js | 214 | none | STAY (data) |
| settings/updatesOpen.js | 4 | none | STAY |
| settings/index.jsx | 9 | none | STAY |
| onboarding/Onboarding.jsx | 303 | `surfaces` | APPROX |
| onboarding/state.js | 74 | `surfaces` | CORE, tests added |
| onboarding/controller.js | 42 | none | STAY |
| onboarding/store.js | 22 | none | STAY |
| onboarding/taps.js | 35 | none | STAY |
| onboarding/setup.js | 52 | none | STAY |
| onboarding/index.jsx | 29 | none | STAY |
| org/OrgPanel.jsx | 113 | `surfaces` | APPROX |
| newtab/lib/Markdown.jsx | 52 | `primitives` | PORT |
| newtab/lib/useOutside.jsx | 39 | `overlays` | UNIFY (overlay stack) |
| newtab/lib/client.js | 299 | none | STAY |
| popup/index.jsx | 56 | `surfaces` | APPROX (`PopupShell`) |
| popup/popup.css | 13 | `surfaces` | APPROX |
| content/* (6 files) | 677 | none | STAY |

### `lib`, `newtab` root, `newtab/store`

| File | L | Target | Decision |
| :-- | --: | :-- | :-- |
| lib/camera.js | 101 | `board` | PORT (per-instance) |
| lib/cameraMath.js | 35 | `board/core` | CORE |
| lib/geom.js | 171 | `board/core` | CORE, tests ported |
| lib/grid.js | 33 | `board/core` | CORE, tests ported |
| lib/docking.js | 137 | `board/core` | CORE unchanged, tests ported |
| lib/path.js | 12 | `board/core` | CORE |
| lib/tabs.js | 70 | `board/core` | CORE, tests ported |
| lib/colors.js | 65 | `tokens` | CORE, tests ported |
| lib/designVars.js | 159 | `tokens` | CORE, tests ported |
| lib/theme.js | 23 | `tokens` | PORT |
| lib/time.js | 12 | `primitives` | CORE |
| lib/typeIn.js | 38 | `board/boot` | PORT, test ported |
| lib/ui.js | 121 | `feedback`, `board` | UNIFY: toast and bubble queues to `feedback`; selection, tool and hover state to the board instance |
| lib/bootSnapshot.js | 110 | `board/boot` | PORT (reader and painter input); writing STAY |
| lib/flags.js | 100 | none | STAY |
| lib/bus.js, lib/devBus.js | 17 | none | STAY |
| newtab/App.jsx | 167 | `navigation` | STAY; `AppShell` is the kit's layout equivalent |
| newtab/main.jsx, boot.js, slots.js, flags.js | 210 | none | STAY |
| newtab/keyboard.js | 201 | `board` | PORT (keymap) |
| newtab/brand.jsx | 30 | `icons` | PORT |
| newtab/safety.jsx, safetyCore.js | 191 | `feedback` | PORT, test ported |
| newtab/styles.css | 673 | `tokens`, preset, component CSS | PORT |
| newtab/app.css | 4 | none | STAY (the app's own Tailwind entry) |
| newtab/generated/kit-tokens.css | 115 | `tokens` | Replaced by `jody-kit/tokens.css` |
| store/board.js | 417 | `board` | PORT as the reference store, tests ported |
| store/persistence.js and 4 siblings | 320 | none | STAY |

### alvo-kit symbols jody-app imports

| Symbol | alvo-kit source | Used in jody-app | Kit target |
| :-- | :-- | :-- | :-- |
| `Button` | `src/primitives/Button.tsx` | settings, org, onboarding, `bits.jsx` `Primary` | `jody-kit/primitives` |
| `Input`, `Select` | `src/primitives/Input.tsx` | settings, org, onboarding | `jody-kit/primitives` (also in `forms`) |
| `Toggle` | `src/primitives/Toggle.tsx` | settings, updates | `jody-kit/primitives` |
| `Tabs` | `src/primitives/Tabs.tsx` | settings | `jody-kit/primitives` |
| `Badge` | `src/primitives/Badge.tsx` | onboarding | `jody-kit/primitives` |
| `Spinner` | `src/primitives/Spinner.tsx` | onboarding | `jody-kit/primitives` |
| `Modal`, `Confirm`, `useOverlayLayer` | `src/overlays/*` | `settings/bits.jsx` | `jody-kit/overlays` |
| `CommandBar` | `src/shortcuts/CommandBar.tsx` | `commands/Commands.jsx` | `jody-kit/shortcuts` |
| Tailwind preset | `tailwind-preset.cjs` | `extension/tailwind.config.js` | `jody-kit/tailwind-preset` |
| Tokens | `dist/tokens.css` (copied by `scripts/gen-config.mjs`) | `newtab/styles.css:1`, `popup/index.jsx:5` | `jody-kit/tokens.css` |

Full detail in [05-alvo-kit-replacement.md](05-alvo-kit-replacement.md).

## Totals

Counted over the rows of Part B (a few rows group several small files).

| Decision | Rows |
| :-- | --: |
| PORT, UNIFY or CORE into the kit | 157 |
| APPROX | 8 |
| DEV | 8 |
| STAY in the app | 49 |
| DROP | 2 (`lab/cardTabs.js`, and the generated token file that `jody-kit/tokens.css` replaces) |
