# Changelog

All notable changes to jody-kit. Dates in US Pacific Time. Semantic versioning; `0.x` until jody-app runs on the kit.

## Unreleased: Figma sync (Dec 19, 2026)

Decisions JK-77 and JK-78 in [docs/08-decisions.md](docs/08-decisions.md); method in [docs/figma-sync.md](docs/figma-sync.md). No runtime code changes.

### Added

- `stories/figma`: the specimens published to Figma (`figma-specimens--primitives`, `--components`, one story per person, `--cross`), generated from the card registry, each with a play function that checks the marking contract.
- `scripts/figma`: token export and check, the DOM serialiser and its preview, the chunker, and the builder library that runs inside Figma.
- Token export: names and scopes for the phase 3 tokens (`state/...`, `attention/...`, `viz/plan`, `heat/...`, `figure/size`).

## Unreleased: executive cards, shared follow-up (Dec 19, 2026)

Decisions JK-74 to JK-76 in [docs/08-decisions.md](docs/08-decisions.md). Nothing is removed; every new option is optional and the defaults draw as before except where noted.

### Added

- Views: series `yDomain` (`zero` default, `fit`); heat `domain`, `values` and a cell's own `text` (a value in its own unit or a word); table column `priority` and `Rich` toned cells, with `execTableColumns`; `ranked` and `people` `summary` (the answer when there are no rows); thumbs `layout: 'hero'` and a typed `ThumbBadge`; funnel stage `goodWhen` (JK-74, JK-75).
- Headlines: `ExecHeadline`, `defineExecHeadline`, `EXEC_HEADLINES`, `execHeadlineOf`; one per persona but the chief executive, read by the company panel (JK-76).
- Format: `minutes`, `localDayStart`, `sameLocalDay`. Charts: `LineChart` `yDomain`, `fitTicks`. Tokens: `--heat-ink-1` to `--heat-ink-5`, `heatInkVar`.
- Fixtures: a shared 1:1 schedule (`ONE_ON_ONE_SLOTS`, `lastOneOnOne`, `nextOneOnOne`, `oneOnOneCadence`, `weekOneOnOnes`; the chief executive's 1:1s of the week are meetings); `approvalsWaitingOn`; `promisesTo`, `customerPromises`; `spendByCategory(day, ids)` and `INFRA_SPEND_CATEGORIES`; deals carry `source` and `createdAt`; a promise state can set a new `due`; `WEEK_EVENTS.customersTold`; `auditPersona` checks for private details (`SENSITIVE_WORDS`).
- Stories: `widgets-exec-displays` `Options`, `OptionsDark`, `AgendaSizes`; `widgets-exec-parts-provenancerow` `ThreeWidths`.

### Changed

- `StatusTimeline`: marks on round hours (under two days), days and weeks, or months, in the zone; lane names on one line with a tooltip; a bar's done part is what is done inside the axis; bars at least 6 px wide.
- `ProvenanceRow`: on a narrow card the role goes first, then the time shortens ("9:28"), and only then is the owner's name cut.
- `HeatStrip`: shades by the data's own range by default (a strip of close values no longer reads all dark); the legend says the range.
- `execViewSize`: agenda items with a second line, one-line timeline lanes, summaries and the hero layout are estimated to the real layout.
- Week: `p-comp` is "Agree the level bands" and is agreed in a Thursday 1:1 with the head of people; the two customers waiting on single sign-on are told on Thursday and the promises move to the new date from Friday.
- Attention: the company panel acts at two numbers off track; unusual spend acts while a spike is still running; stalled deals watch a deal quiet over 21 days; the gallery acts at three pieces without review; deliveries step down once a customer accepts the new date.

## Unreleased: executive cards, own subpaths and persona boards (Dec 19, 2026)

Decisions JK-69 to JK-73 in [docs/08-decisions.md](docs/08-decisions.md). Sizes (gzip, `import *`): `widgets` 96.64 kB, `board/full` 245.27 kB, `fixtures` 12.61 kB, all back under their budgets; new `exec` 80.67 kB (budget 88.6), `fixtures/exec` 45.45 kB (budget 50.1).

### Changed (breaking for consumers of the foundation)

- The executive cards moved out of `jody-kit/widgets` into their own subpath, `jody-kit/exec`; their fixtures moved out of `jody-kit/fixtures` into `jody-kit/fixtures/exec` (JK-69). Change `from 'jody-kit/widgets'` to `from 'jody-kit/exec'` for every exec name, and the exec names of `jody-kit/fixtures` to `jody-kit/fixtures/exec`.
- The `exec` item type is no longer in `createAllWidgets` / `allWidgets`: pass `widgetOptions={{ extra: execWidgets }}` to `FullBoard` to show the cards (JK-70).

### Added

- `jody-kit/exec`: the cross-area card "Promise with impact" (`cross.promise-impact`, one take; `execCross`, `EXEC_CROSS_CARDS`, `execCrossCards`), `ExecCardSpec.scope: 'cross'` and `ExecTakes` (four takes, or one for a cross-area card; JK-73); `SourceCard`, `execSourceSize` and `ExecItemData.source` (a connector as a small board card with the empty logo slot; JK-72); `ExecItemData.caption` and `ExecCard`'s `caption` (a short visible caption after the title).
- `jody-kit/fixtures/exec`: persona boards, `execBoard(persona, day, opts)` and `execBriefingBoard(day)`, with `canShowExecCard`, `execBoardCards`, `execBoardSources`, `variantGrid`, `execVariantSize` (JK-71); `EXEC_CROSS_DATA`.
- Playground: the page "Exec cards" (`#/exec/<person>/<day>/<scenario>`), with person, day and scenario switches along the bottom. e2e: `e2e/playground/exec-cards.spec.ts`.
- Story: `widgets-exec-cards-cross-area`.

## Unreleased: executive cards, foundation (Dec 19, 2026)

The architecture for the executive dashboard cards, with one persona built as the worked example. Decisions JK-63 to JK-68 in [docs/08-decisions.md](docs/08-decisions.md); the guide for adding a persona is [docs/exec-cards.md](docs/exec-cards.md). Nothing existing changes its look or its markup.

### Added

- `jody-kit/widgets`: the executive cards module. The view-model union `ExecView` (fourteen kinds) and `ExecCardSpec`, `Take`, `defineExecCard`; `checkView`, `checkSpec`, `isEmptyView`; value builders and formatters (`money`, `months`, `say`, `fmt`, `rich` and more); `ExecCard`, `ExecDisplay` and one display per kind, `ExecSkeleton`; `ExecHostProvider`; the card registry (`EXEC_CARDS`, `execCard`, `execCardsOf`, one namespace per persona such as `execCfo`); the board item type `exec` (`execWidget`, `EXEC_KIND_SIZE`, `execCardSize`, and `execViewSize`: the size at which a card shows a view with nothing cut off), registered in `createAllWidgets`.
- The chief financial officer's five cards, each with four takes in two treatments (40 variants): `cfo.runway`, `cfo.spend`, `cfo.revenue`, `cfo.receivables`, `cfo.impact`. The other seven persona files exist and are empty.
- Generic parts: `DeltaChip`, `Funnel`, `HeatStrip`, `StatusTimeline`, `AttentionPill`, `RankedRow`, `PromiseRow`, `PersonPulseRow`, `ThumbGrid`, `ProvenanceRow` (owner, source tiles with an empty logo slot, "as of").
- `CardFrame`: `attention` (`'calm'`, `'watch'`, `'act'`) and `attentionLabel`; `skeleton` on the frame, `CardFrame.Body` and `CardFrameStateView` (a loading placeholder shaped like the content).
- `Progress`: `segments` (a stacked bar), `marker` and `markerLabel` (a reference tick), `valueText`, size `lg`, tone `muted`; `value` is optional with `segments`. `KpiTile`: `variant: 'plain'`, `size: 'lg' | 'xl'`, a `delta` slot, `sparkWidth`, `sparkHeight`.
- `jody-kit/charts`: `formatValue` units `minutes`, `days`, `months` and `ratio`; `formatDate` and `formatDelta`.
- Tokens: `--state-good`, `--state-warn`, `--state-crit`, `--state-neutral` with `-soft` and `-ink`; `--attention-watch`, `--attention-act`; `--viz-plan`; `--heat-1` to `--heat-5`; `--figure-size`, `--figure-size-sm`. `jody-kit/tokens`: `stateVar`, `attentionVar`, `maxAttention`, `heatVar` and their types. Tailwind: `text-state-*`, `bg-state-*-soft`, `bg-attention-*`, `bg-heat-*`, `bg-viz-plan`, `text-figure`, `text-figure-sm`.
- `jody-kit/fixtures`: an invented company and its week (`EXEC_WORLD`, `STORY`, `WEEK_PROMISES` and the selectors over them), mock connectors with monograms and no logos (`EXEC_CONNECTORS`), card data for any day and scenario (`execData`, `execState`, `execHost`), `auditPersona`, `sampleView`.
- Stories: `widgets-exec-cards-cfo`, `widgets-exec-displays`, `widgets-exec-parts-*`.

## Unreleased: sync to jody-app 12424b6 (Dec 18, 2026)

The kit now targets jody-app at commit `12424b6` (decisions D-93 to D-123; the first cut targeted `ae1e4cd`). The reasons and the alternatives are JK-50 to JK-61 and the updated rows JK-16, JK-27, JK-30, JK-35, JK-38, JK-39 and JK-46 in [docs/08-decisions.md](docs/08-decisions.md). Several removals below break consumers of the first cut.

### Added

- `jody-kit/widgets`: a recipe may carry the optional fields Jody's mind reads to know the widget library: `use_when`, `shows`, `tags` (`RECIPE_TAGS`, `RecipeTag`), `singleton`, `accepts` and `params`. `validateRecipe` accepts and checks them, in step with jody-app `shared/schema/recipe.schema.json` (app decision D-140). Recipes without them validate as before.
- Tailwind preset: `kitPreset.createPreset({ components: false })` for a boot stylesheet that draws no kit markup (JK-62). The default export is unchanged.
- `Board` props `dragMode` (`'select'` or `'pan'`, default `'select'`) and `wheelMode` (`'scroll'` or `'zoom'`, default `'scroll'`), applied at once; the board root carries `data-drag-mode`. The kit stores neither. Select cursor over the empty inside of a zone (`--cursor-select`). Stories `board-modes-and-moving-around` and `board-cursor-rules`.
- Capabilities `handles` (`{ set, minZoom }`), `solid` and `resize.noEdges`; `dock.width` is optional. Presets: `card()` and `media()` declare `dock: {}`, `note()` declares the sticky handle set with sizing handles hidden below 76% zoom (`STICKY_MIN_ZOOM`), sections declare `noEdges: ['n']` and the section handle set, `frame`, `linkset` and `calendar` are `solid`.
- `board/core`: `dockWidthFor`, `dockColumnCount`, `DOCK.maxCols`, `DOCK.autoMinW`, `DOCK.autoMaxW`, `floatOps`, `dockHitTest` and `dockBelow`; `placeIn`, `organizeOps` (section drop-in placement, on by default through `organizeOnDrop`); `PasteState`, `mainNoteOps`; mouse pan glide (`startGlide`, `glideStep`, `releaseVelocity`), edge pan (`edgeSpeed`, `edgePanVelocity`), `wheelIntent`, `WheelMode`; calendar views (`VIEWS`, `calViewOf`, `daysOf`, `stepAnchor`, `setViewOps`, `monthBox`); `NO_DOCK_TYPES`, `SOLID_TYPES`.
- Settings: the cursor look defaults of Guile's preset v02 (D-93), section corner keys (`aGap` to `aWidHeld`), section grip keys (`gripLen` to `gripMinZ`), pan inertia (`panInertia`, `panGlide`, `pi*`), edge pan (`dragEdge`, `deZone`, `deMin`, `deMax`, `deRamp`, `deCurve`), `organizeOnDrop`, `dblCenter`. Keys: E folds, C and double-click centre a card; `withHint`.
- Tokens: `--z-handles`, `--z-handles-dock`, `--z-carried`, `--grip`, `--jody-rainbow-1` to `-6`, `--jody-arrow-a`, `--jody-arrow-b`, `--cursor-select`, and the Slack group `--sk-*` with the font stack `--sk-font` in `src/styles/slack.css` (no font files).
- `jody-kit/widgets`: the timer and music cards (`TimerCard`, `MusicCard`, `TimerBody`, `MusicBody`, `chipWidgets`, `ChipsHostProvider`, `useChipsHost`, `ADD_MINUTE_STEPS`), story `widgets-cards-timer-and-music`. Both cards are drawn by `CardFrame`'s new `tile` variant (36 px icon tile, title over a subtitle, one trailing action, 22 px radius); `CardFrame` and `CardFrame.Header` gain `subtitle` and `action` (`CardFrameAction`), `CardFrame.Body` gains `scroll`. `jody-kit/navigation`: `ChipDockSpot`, `inChipDockSpot`, `CHIP_DOCK_SPOT_H`, `CHIP_DOCK_SPOT_W`, `CHIP_DRAG_THRESHOLD`; the timer panel adds +1, +5 and +10 minutes (`onAddMinutes`).
- Slack card: Slack's thread look for replies, with Jody's draft typing in. The public surface is unchanged in name (`SlackCard`, `SLACK_PRESET`, `SlackCardProps`, `SlackReplyHandlers`, `slackSample`); `SlackReplyHandlers.onDraft` now gets a third argument and may return an async iterable or call `ctx.onText`, and `SlackCard` takes the thread strings in `labels`. The thread view, its hooks, icons and default strings (`SlackThread`, `useSlackReply`, `useTypedText`, `SkIcon`, `SLACK_LABELS`, in `src/widgets/cards/slack/`) are internal and not exported from `jody-kit/widgets`.
- Inbox: Gmail account tabs (`InboxAccount`, `inboxAccountName`, `inboxAccountsSample`, `accounts` and `account` fields).
- Calendar: Year, Month, Week and Day views with a switcher. Section: grip strip (`useSectionGripLook`, `sectionGripColor`), `sectionBarPlace`. Items: `useZoomAtLeast`, `useLookNumber`, `useSoleSelected`, `CameraSource`.
- `jody-kit/board/full` now has a story (`board-full-fullboard`) and unit tests (`FullBoard.test.tsx`, `full.test.tsx`). `FullBoard` shows the mini map only when `minimap` is passed.
- Visual baselines for Linux (`*-linux.png`) beside the macOS ones.

### Changed

- Docking follows the app (D-94, D-97): any card docks except stickies and anything that carries cards, lines, stickers and children; width is the user's size, else the type's declared width (Links 420, Slack and connector cards 360), else the card's own width clamped to 280 to 480; two columns at most, both sides together. Undocking lands on the nearest free spot. `PARITY_TABLE` and `DOCKABLE_TYPES` mean `12424b6`.
- Cursor and handle look starts from preset v02; the arrow blue is read from the accent token. Grey corners follow the board lab rules only; handles are clipped round docked windows and sit at `--z-handles`.
- On a seam between linked cards the second card keeps its size by default; Cmd lets it give way and shows an open lock (D-123).
- Sticky: no "You" tag, and the text size no longer follows the card's height (D-95). A step drop is drawn like connecting. A copied sub-note pastes back into its thread.
- Section: top edge has no handle (the top corners size it), grip values are D-121 and accept 0, the name always sits above. A card dropped in from outside is placed beside or under what is there.
- Jody's cursor: orange to yellow arrow, a label with her status and a rainbow ring while she works.
- `DocCard` text scrolls only while the card is the only one selected; `WebWindow` ignores the pointer until clicked once; `PlayerCard` stops when deleted or archived (`playerStopped`).
- Signatures: `defaultCap(name)`, `asDockable(item, cap)`, `dockItems(items, canDock, capOf)`, `calendarDropTarget(today)`, `calDayRect(cal, i, view)`, `calDayAt(cal, p, data)`, `glyphLook(g, look, accent)`. `core/resize/rotate.ts` is now `dockResize.ts`; `Geo.rot` is `Geo.tilt` (the join lean of a held card).
- Edge pan is faster than the app (kit `deMin 0.3`, `deMax 3.6`; app 0.15, 2.4).
- The Slack formatting icons, tools row and schedule arrow are decoration only; "Put on board" and "Open in Slack" stay reachable while the thread is open.

### Removed

- Rotation: the `rotate` capability, `Item.rot` (a stored `rot` is ignored; the legacy codec neither reads nor writes it), `rotateStep`, `ROTATE_SNAP`, `RotateInput`, `rotZoneAt` and the `'rotate'` hit zone, `rotatedBounds`, `ROTATE` and `rotateSpec` (`board/handles`), the rotate zones, handle and cursor, and hover tilt.
- Settings keys: `rotateSnap`, `edgeOut`, `edgeIn` and `cornerZone` (from `InteractionSettings`; the hit test reads its bands from the look keyframes), and `rotStart`, `rotr`, `rotSpread`, `hovTiltOn`, `hovTilt` and `hovArcs` (cursor look).
- Exports: `DOCK_W`, `DOCK_W_DEFAULT`, `SECTION_INSIDE`, `faceScale`, `STICKY_TAG_LABELS.you`.
- The `chips` option of a section (`'auto'` or `'outside'`): the name always sits above.
- `TimerPanelLabels.addMinute`, replaced by `addMinutes` and `addMinutesAria` (`onAddMinute` stays as an alias for one minute).
- Not ported on purpose: the lab leftovers `inertiaPanel`, `piReadout`, `hovArcs` and `hovTilt`, the dead dock-hover branch, and the C2PA metadata in the select cursor.

### Fixed

- `Popover`: a scroll event on the document that did not move the page no longer closes a menu that just opened (the Column Menu story).
- The `PromptNode` test holds its fake stream open until Stop instead of a 20 ms timer.
- The phone e2e "drop a card into a column" waits for the story's own play and aims inside the viewport.
- The `CommandBar` focus test waits for the Modal's initial focus before moving to the launcher.

## 0.1.0 (unreleased, Dec 18, 2026)

First complete cut of the module set. Not published. Known gaps are in [docs/10-status.md](docs/10-status.md).

### Added

- Package: ESM-only library build (Vite 6.4.6, `preserveModules`, `chrome120`), `.d.ts` through `tsc`, `tokens.css`, prebuilt `styles.css`, Tailwind 3 preset. 25 JS subpaths plus the CSS files and the preset; no root barrel. Peers: React 18.3 or 19, `react-dom`, optional `lucide-react`, `tailwindcss`, `three`.
- `jody-kit/tokens`: theme helpers (`resolveTheme`, `applyTheme`, `watchSystemTheme`), palettes, design variables, motion and type scale.
- `jody-kit/primitives`: Button (alvo-compatible props), IconButton, CloseButton, ButtonGroup, Segmented, ViewToggle, Tabs, Chip, FilterChip, Tag, Badge, Count, StatusPill, Kbd, Spinner, Input, Select, Toggle, Avatar, JodyOrb, Skeleton, StreamingCaret, Progress, ProgressRing, Surface, Card, Panel, ListRow, KeyValueRow, Divider, EmptyState, InlineEdit, Markdown, ScrollArea.
- `jody-kit/forms`: Field, TextArea, SearchField, Combobox, Checkbox, Radio, Range, RangeDual, NumberStepper, color swatches and picker, DateField, TimeField, DateRange, MonthGrid, DurationField, SecretField, PassphraseField, FileDrop, `useFormState`.
- `jody-kit/filters`: FilterBar, FilterChips, SortMenu, DateRangePicker, RangeSlider, `useFilters` and the filter model.
- `jody-kit/overlays`: overlay stack, Modal, Dialog, Confirm, Sheet, Drawer, BottomSheet, Popover, Menu family, ContextMenu, Tooltip, Lightbox.
- `jody-kit/feedback`: Toaster and `toast`, Bubble, Notice, Banner, error boundaries and crash log.
- `jody-kit/shortcuts`: CommandBar and hotkey helpers.
- `jody-kit/navigation`: AppShell, TopBar and parts, Dock, Gallery, Sidebar, DockPanel, Inspector, TimerPanel, ListView, PagesPanel, ShortcutsModal, breakpoint helpers.
- `jody-kit/icons`: icon set, brand marks, cursor glyphs.
- `jody-kit/charts`: Sparkline, KpiTile, LineChart, AreaChart, BarChart, BarList, Donut, AutoChart, chart picking, table fallback, keyboard navigation.
- `jody-kit/table`: DataGrid (formulas, sort, filter row, pinned column, virtualization, copy and paste), SimpleTable, table model.
- `jody-kit/chat`: ChatPanel, ChatRail, ChatHistory, Conversation, Message, Composer, SendRow, autonomy modes.
- `jody-kit/board`: `Board` (store or controlled), `defineWidget` with the `card`, `zone`, `note` and `media` presets, memory store with undo, keymap, camera, selection, culling, touch gestures, board chrome (MiniMap, SelectionBar, ZoomControls, context menu, EdgesLayer).
- `jody-kit/board/core`, `board/handles`, `board/boot`, `board/compat`: pure board logic, the handles and cursors overlay, the boot painter, and the codec for jody-app's stored items.
- `jody-kit/items`: sticky with steps, text, drawing, sticker; Kanban frame, Links, Section, Calendar, Planning matrix, Archive; media card, player, prompt node, web window, document card, connectors.
- `jody-kit/widgets`: CardFrame, 12 data widgets (`widget` and `widget-<kind>` types), table and chart cards, BriefCard, connector and Slack cards, note, result, link, image, voice and page cards, VoiceRecorder.
- `jody-kit/media/model` (3D view), `jody-kit/agent` (AgentCursor, cursor engine), `jody-kit/surfaces` (settings, updates panel, org, onboarding, popup, plan view), `jody-kit/devtools` (dev panel, JSON viewer, capability table, profile switcher), `jody-kit/fixtures` (seeded synthetic data).
- Tooling: Storybook 10 on 6206 (152 story files), playground on 6210 with the master board, scenarios, gallery and two boards, Vitest unit and story projects, Playwright (desktop, tablet, phone), consumer test (`jody-stack`, `react19-ts`, `no-tailwind`), lint and dist gates, size budgets, scaffold scripts.
- Docs: `README.md`, `docs/FEATURE_MAP.md`, `docs/10-status.md`, decisions JK-44 to JK-49.

### Changed

- Focus rings use the accent colour; `--focus` follows the accent.
- The default interaction profile is `unified`; `parity` reproduces the app's per-type behaviour.

### Not included

- Floating UpdatesWindow, the Planning to Focus mode transition, devtools tuning panels, `KitProvider`, scenario pages for jody-app screens, golden fixtures and the matrix test (see docs/10-status.md).
