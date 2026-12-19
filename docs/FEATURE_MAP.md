# Feature map

Every public export group by subpath, with its story ids, its test files and its status. Derived from `src/*/index.ts`, `stories/` and the test files on Dec 18, 2026 (PT), and brought up to jody-app `12424b6` (D-93 to D-123) in the sync on the same day. A component missing here, or without a story or test, is a bug (docs/03 section 9). `npm run new:component` and `npm run new:widget` append a row (they write to the old table format, so fold new rows into the tables below).

How to read it:

- Story id is the Storybook id prefix (`primitives-button` stands for `primitives-button--default` and the other stories of that file). Files are under `stories/<module>/`.
- Test files are Vitest files next to the source (relative to the module folder) unless a path is given. "none found" means no test file names the export (it may be exercised indirectly; see docs/10-status.md).
- Status: **done** (source, story and test exist), **partial** (something is missing or approximated, the note says what), **not built**.
- A passing test or story is not claimed here: this map records that a test or story exists. Whether they pass on a given day is `npm test` and `npm run test:stories`.
- Totals: 176 story files (`*.stories.tsx` under `stories/`), 216 unit test files (`*.test.ts` and `*.test.tsx` outside `e2e/`), 564 source files in `src` (`.ts` and `.tsx`, tests excluded), counted with `git ls-files` on Dec 19, 2026 (PT), after the executive cards and the Figma specimens (158, 195 and 510 on Dec 18). The figures before the sync (152, 185 and 481) were counted another way, so not every difference is a new file. After the executive cards foundation (Dec 19, 2026 PT), counted on disk with `find`: 167 story files, 206 unit test files, 559 source files in `src`.

## Foundations

| Export | Import | Story | Tests | Status |
| :-- | :-- | :-- | :-- | :-- |
| Theme helpers (`resolveTheme`, `applyTheme`, `watchSystemTheme`) | `jody-kit/tokens` | toolbar in every story | `src/tokens/theme.test.ts` | done |
| Palettes and colors (sticky, section, matrix, google, slack, `colorOf`, `stickyColor`) | `jody-kit/tokens` | `foundations-colors`, `foundations-stickypalette` | `colors.test.ts` | done |
| Design variables (`DESIGN_DEF`, `cleanDesign`, `applyDesignVars`) | `jody-kit/tokens` | none | `designVars.test.ts` | partial (no story) |
| Motion, type scale | `jody-kit/tokens` | `foundations-motion`, `foundations-typography`, `foundations-radiishadows`, `foundations-tokenstable` | `tokens.test.ts` | done |
| State, attention, plan and heat tokens (`--state-good`, `-warn`, `-crit`, `-neutral` with `-soft` and `-ink`; `--attention-watch`, `--attention-act`; `--viz-plan`; `--heat-1` to `--heat-5`; `--figure-size`, `--figure-size-sm`), their names for TypeScript (`STATE_TONES`, `stateVar`, `ATTENTION_LEVELS`, `attentionVar`, `maxAttention`, `HEAT_STEPS`, `heatVar`, `VIZ_PLAN`) and Tailwind classes (`text-state-*`, `bg-state-*-soft`, `bg-attention-*`, `bg-heat-*`, `bg-viz-plan`, `text-figure`, `text-figure-sm`), JK-66 | `jody-kit/tokens`, `jody-kit/tokens.css` | `widgets-exec-displays`, `widgets-exec-parts-heatstrip`, `widgets-data-cardframe` (`AttentionLevels`) | `src/tokens/state.test.ts` (WCAG contrast computed from the CSS, both themes; the preset mapping) | done (no entry in the foundations token table story yet) |
| `tokens.css` | `jody-kit/tokens.css` | `foundations-tokenstable` | `tokens.test.ts`, consumer test | done |
| `styles.css` (prebuilt) | `jody-kit/styles.css` | none | consumer test (`no-tailwind`) | done |
| Tailwind preset, and `createPreset({ components: false })` for a boot stylesheet (JK-62) | `jody-kit/tailwind-preset` | none | `src/tokens/tailwind-preset.test.ts` (snapshot, and the lean preset: base layer kept, component files dropped, utilities identical), consumer test | done |
| `jd-*` alias sheet | none | none | none | not built into the package (`scripts/gen-aliases.mjs` runs on demand; output is not in `dist/`) |
| `KitProvider` (locale, storage, link renderer) | none | none | none | not built (components work without a provider; docs/03 section 4) |

## `jody-kit/primitives`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `Button` | `primitives-button` | `Button.test.tsx`, `e2e/components/button.spec.ts` (variants `@visual`, the only baselines) | done |
| `IconButton`, `CloseButton`, `ButtonGroup` | `primitives-iconbutton`, `-closebutton`, `-buttongroup` | one test file each | done |
| `Segmented`, `ViewToggle`, `Tabs` | `primitives-segmented`, `-viewtoggle`, `-tabs` | one test file each | done |
| `Chip`, `FilterChip`, `Tag`, `Badge`, `Count`, `StatusPill`, `Kbd`, `Spinner` | `primitives-<name>` | one test file each | done |
| `Input`, `Select` | `primitives-input`, `-select` | `Input.test.tsx` | done |
| `Toggle` (and `Switch`) | `primitives-toggle` | `Toggle.test.tsx` | done |
| `Avatar`, `JodyOrb`, `Skeleton`, `StreamingCaret` | `primitives-avatar`, `-jodyorb`, `-skeleton`, `-streamingcaret` | one test file each | done |
| `Progress` (with `segments`, `marker`, `valueText`, size `lg`, tone `muted`: a stacked bar and a target bar, JK-67), `ProgressRing` | `primitives-progress` (`SegmentsAndMarker`, `SegmentsEdge`), `-progressring` | `Progress.test.tsx` | done |
| `Surface`, `Card`, `Panel` | `primitives-surface`, `-card`, `-panel` | `Surface.test.tsx` | done |
| `ListRow`, `KeyValueRow`, `Divider` | `primitives-listrow`, `-keyvaluerow`, `-divider` | `ListRow.test.tsx`, `KeyValueRow.test.tsx` | done |
| `EmptyState`, `InlineEdit`, `Markdown`, `ScrollArea` | `primitives-emptystate`, `-inlineedit`, `-markdown`, `-scrollarea` | one test file each | done |
| `fmtTime`, `fmtUpdated` | none | `time.test.ts` | done |
| `ClockProvider`, `useClock`, `useNow` (implemented in `src/internal/clock.tsx`, also exported from `jody-kit/primitives`) | none | none found | partial (no story, no test) |

## `jody-kit/forms`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `Field`, `ErrorLine`, `Notice` | `forms-field` | `Field.test.tsx` | done |
| `FieldContext`, `useFieldControl`, `useControlProps` | none | none found (used by `Field`) | partial |
| `Input`, `Select`, `Toggle`, `Switch` (re-exported from primitives) | `forms-field` | see primitives | done |
| `TextArea`, `SearchField` | `forms-field`, `forms-searchfield` | `TextInputs.test.tsx` | done |
| `Combobox` | `forms-combobox` | `Combobox.test.tsx` | done |
| `Checkbox`, `Radio`, `RadioGroup` | `forms-checkbox-and-radio` | `Choice.test.tsx` | done |
| `Range`, `RangeDual`, `NumberStepper` | `forms-range` | `Range.test.tsx` | done |
| `ColorSwatches`, `ColorPicker`, `CustomColor`, color math | `forms-color` | `Color.test.tsx`, `colorMath.test.ts` | done |
| `ColorGrid` | none | none found | partial (used inside `ColorPicker`) |
| `DurationField`, `SegmentClock`, duration helpers | `forms-duration-and-clock` | `Misc.test.tsx`, `duration.test.ts` | done |
| `DateField`, `TimeField`, `DateRange`, `MonthGrid`, date helpers | `forms-dates` | `Dates.test.tsx`, `dateMath.test.ts` | done (selected-day colour is an open question, JK-48) |
| `SecretField`, `PassphraseField`, `scorePassphrase` | `forms-secrets-files-and-form-state` | `Misc.test.tsx`, `passphrase.test.ts` | done |
| `FileDrop`, `useFormState` | `forms-secrets-files-and-form-state` | `Misc.test.tsx` | done |

## `jody-kit/filters`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `FilterBar` | `filters-filterbar` | `Filters.test.tsx` | partial (look is derived: the app has no filter bar) |
| `FilterChips`, `DebouncedSearchField`, `SortMenu`, `DateRangePicker`, `RangeSlider` | `filters-controls` | `Filters.test.tsx` | partial (same) |
| `DateRangePresets`, `DEFAULT_DATE_PRESETS` | none | none found | partial |
| `useFilters`, filter model (`applyFilters`, `applySort`, `facetCounts`, ...) | `filters-filterbar` | `useFilters.test.tsx`, `model.test.ts` | done |

## `jody-kit/overlays`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| Overlay stack (`createOverlayStack`, `useOverlayLayer`, `useOverlayFloor`, `useLayerEscape`, `layerZ`) | `overlays-alvoswap` | `stack.test.tsx`, `tests/alvo-swap/alvo-swap.test.tsx` | done (`useNextLayerZ` has no direct test) |
| `Modal`, `Dialog` | `overlays-modal` | `Modal.test.tsx` | done |
| `Confirm` | `overlays-confirm` | `Confirm.test.tsx` | done |
| `Sheet`, `Drawer`, `BottomSheet` | `overlays-sheet` | `Sheet.test.tsx` | done |
| `Popover` | `overlays-popover` | `Popover.test.tsx` | done |
| `Menu`, `DropdownMenu`, `MenuItem`, `MenuCheckboxItem`, `MenuSeparator`, `MenuHeading`, `MenuSub` | `overlays-menu` | `Menu.test.tsx` | done |
| `MenuList`, `MenuRadioItem`, `MenuGroup` | none direct | none found | partial |
| `ContextMenu` | `overlays-contextmenu` | `Menu.test.tsx` | done |
| `Tooltip` | `overlays-tooltip` | `Tooltip.test.tsx` | done |
| `Lightbox`, `LightboxButton` | `overlays-lightbox` | `Lightbox.test.tsx` | done |

## `jody-kit/feedback`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `createToaster`, `toast`, `Toaster` | `feedback-toaster` | `Toaster.test.tsx`, `toastQueue.test.ts` | done |
| `createBubbles`, `Bubble`, `Bubbles` | `feedback-bubble` | `Bubbles.test.tsx`, `bubbleStore.test.ts` | done |
| `Notice`, `Banner`, `ErrorLine` | `feedback-notice` | `Notice.test.tsx` | done |
| `Safe`, `ItemSafe`, `AppSafe`, crash log helpers | `feedback-errorboundaries` | `boundaries.test.tsx`, `safetyCore.test.ts` | done |

## `jody-kit/shortcuts`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `CommandBar` | `overlays-commandbar` | `CommandBar.test.tsx`, `tests/alvo-swap/alvo-swap.test.tsx` | done |
| `Keys`, `parseHotkey`, `matchHotkey`, `formatHotkey` | `overlays-keys` (`Keys` only) | `hotkeys.test.ts` | done (`Keys` has a story, no component test) |

## `jody-kit/navigation`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `AppShell`, `BreakpointProvider`, `useBreakpoint`, `useViewportBreakpoint` | `navigation-appshell` | `AppShell.test.tsx` | done (`BreakpointProvider` and `useViewportBreakpoint` have no direct test) |
| `TopBar`, `TopBarBrand`, `ModeSwitch`, `ViewSwitch`, `ZoomControl`, `PageSwitcher`, `AvatarMenu`, `SidebarToggle`, `TimerChip`, `MusicChip`, `NavLink` | `navigation-topbar` | `TopBar.test.tsx`, `TimerChip.test.tsx` | partial (the Planning to Focus mode transition is not ported) |
| `ChipDockSpot`, `inChipDockSpot`, `CHIP_DOCK_SPOT_H`, `CHIP_DOCK_SPOT_W`, `CHIP_DRAG_THRESHOLD`, `ChipKind`, `ChipDragPoint` (drag a timer or music chip onto the board, and the dashed spot that puts it back, D-122) | `navigation-topbar` (`ChipsDraggable`, `DockSpot`) | `TimerChip.test.tsx` | done |
| `Dock`, `Gallery`, `GalleryPanel` | `navigation-dock` | `Dock.test.tsx`, `Gallery.test.tsx` | done |
| `Sidebar`, `DockPanel` | `navigation-panels` | `DockPanel.test.tsx` | done |
| `Inspector`, `ListView` | `navigation-panels` | `Inspector.test.tsx`, `ListView.test.tsx` | done |
| `TimerPanel` (with +1, +5 and +10 minutes: `onAddMinutes`, labels `addMinutes`, `addMinutesAria`), `PagesPanel`, `ShortcutsModal` | `navigation-panels` (`TimerAndMusic`, `TimerOnly`, `MusicOnly`) | `TimerPanel.test.tsx`, `chipBodies.test.tsx`, `PagesPanel.test.tsx`, `ShortcutsModal.test.tsx` | done |

## `jody-kit/icons`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `createIcon`, the `Icon*` set (about 80), `ICONS`, `ICON_GROUPS` | `icons-gallery` | `createIcon.test.tsx`, `icons.test.tsx` | done |
| Brand marks (`Wordmark`, `JodyIcon`, `JodyDot`, `JodyLogo`, `GoogleG`, `GoogleButton`, `GmailLogo`, `SlackLogo`, `SpotifyLogo`, `ConnectorLogo`, cursor arrows) | `icons-brand` | `icons.test.tsx` | done |
| `CursorGlyph`, `CURSOR_GLYPHS` | `icons-cursor-glyphs` | `icons.test.tsx` | done |

## `jody-kit/charts`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `Sparkline`, `KpiTile`, `LineChart`, `AreaChart`, `BarChart`, `BarList`, `Donut`, `AutoChart` | `charts-<name>` | `charts.test.tsx` | done |
| `KpiTile` `variant: 'plain'`, `size: 'lg' \| 'xl'`, the `delta` slot and a sizable trend line (JK-67) | `charts-kpitile` (`PlainFigure`, `Sizes`) | `KpiTile.test.tsx` | done |
| `formatValue` units `minutes`, `days`, `months`, `ratio`; `formatDate` (`DateStyle`), `formatDelta` | none | `core/format.test.ts` | done |
| `ProgressRing` (also in primitives), `Legend`, `ChartTable` | `primitives-progressring`, `charts-donut` | `charts.test.tsx` | done |
| `ChartFrame`, `ChartTooltip`, `useChartNav` | via chart stories | none found | partial (the keyboard stop per chart is `useChartNav`; no direct test) |
| Chart core (`pickChart`, `profileColumns`, scales, paths, `evalFormula`) | none | `core/geometry.test.ts`, `core/profile.test.ts` | done |

## `jody-kit/table`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `DataGrid` | `table-datagrid` | `DataGrid.test.tsx` | partial (no keyboard column reorder or resize; virtualization needs a fixed height) |
| `SimpleTable` | `table-simpletable` | `DataGrid.test.tsx` | done |
| `GridMenu` | via `DataGrid` | none found | partial |
| Table model, formulas, selection, sizing, filters | none | `core/formula.test.ts`, `core/grid.test.ts`, `core/model.test.ts` | done |

## `jody-kit/chat`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `ChatPanel`, `ChatRail` | `chat-chatpanel`, `chat-chatrail` | `ChatPanel.test.tsx` | done |
| `ChatHistory`, `Conversation` | `chat-chathistory`, `chat-conversation` | `ChatHistory.test.tsx`, `Conversation.test.tsx` | done |
| `Message`, `MessageActions`, `TypingIndicator` | `chat-message`, `-messageactions`, `-typingindicator` | `Message.test.tsx` | done |
| `Composer`, `SendRow` | `chat-composer`, `chat-sendrow` | `Composer.test.tsx`, `SendRow.test.tsx`, `autonomy.test.ts` | done |
| `ChatIconButton`, `useStickToBottom` | none | none found (`chatUi.test.ts` covers the layout helpers, not these) | partial |

## `jody-kit/board` (React layer)

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `Board` (store or controlled `items`, `order`, `onChange`; `dragMode` `'select'` or `'pan'` and `wheelMode` `'scroll'` or `'zoom'`, applied at once; the root carries `data-drag-mode`) | `board-board`, `board-board-with-handles`, `board-modes-and-moving-around`, `board-cursor-rules` | `Board.test.tsx`, `pressed.test.tsx`, `session.test.tsx`, `e2e/board/board.spec.ts`, `e2e/playground/*.spec.ts` | done |
| `useBoardRuntime`, `useCamera`, `useSelection` | `board-board`, `board-chrome-mini-map` | `Board.test.tsx` (`useSelection`) | done |
| `useBoardState`, `useItem`, `createControlledStore`, `createBoardRuntime`, `ItemErrorBoundary` | none direct | none found | partial |
| `createMemoryStore`, `defineWidget`, presets `card`, `zone`, `note`, `media`, `acceptKinds` | `board-board` | `Board.test.tsx`, `core/model/registry.test.ts` | done |
| Keymap (`DEFAULT_KEYMAP` with E to fold and C to centre, `matchKey`, `matchChord`, `parseChord`, `hintFor`, `withHint`) | none | `withHint` in `Board.test.tsx`; none found for the rest of `keymap.ts` | partial |
| `MiniMap` | `board-chrome-mini-map` | `chrome/chrome.test.tsx` | done (off by default in `FullBoard`, JK-59) |
| `SelectionBar` | `board-chrome-selection-bar` | `chrome/chrome.test.tsx` | done |
| `ZoomControls` | `board-chrome-zoom-controls` | `chrome/chrome.test.tsx` | done |
| `BoardContextMenu` | `board-chrome-context-menu` | `chrome/chrome.test.tsx` | done |
| `EdgesLayer` | `board-chrome-edges` | `chrome/chrome.test.tsx` | done |
| `ChromeMenu` | `board-chrome-all-chrome` | `chrome/chrome.test.tsx` (not named directly) | partial |
| Touch (pan, pinch, tap, long press) | none | `e2e/scenarios/touch.spec.ts` (seven touch flows: pan, pinch, tap, long-press drag, drop in a Kanban column, docked sheet, zoom buttons; tagged `@scenario`) | partial (code in `session.ts`; no unit test drives touch) |

## `jody-kit/board/core`

Pure TypeScript, no React or DOM. One folder per concern.

| Folder | Holds | Tests | Status |
| :-- | :-- | :-- | :-- |
| `geometry` | camera, grid, snapping, spatial index; mouse pan glide (`startGlide`, `glideStep`, `releaseVelocity`, `trimTrail`, `cubicBezier`), edge pan (`edgeSpeed`, `edgePanVelocity`), wheel intent (`wheelIntent`, `mouseLike`, `isPinch`, `WheelMode`) | `camera`, `geom`, `grid`, `snap`, `spatial`, `glide`, `wheel` | done |
| `model` | registry and presets (`card`, `zone`, `note`, `media`, `STICKY_MIN_ZOOM`, `NO_DOCK_TYPES`, `DOCKABLE_TYPES`, `SOLID_TYPES`, `PARITY_TABLE` at 12424b6), settings (preset v02 look, glide, edge pan, section grip and corner keys), store with undo | `registry`, `settings`, `store` | done |
| `glue`, `splits`, `resize`, `assist`, `intent` | link and group, split solver (the second card keeps its size on a seam, Cmd opens the lock, D-123), resize and docked-window resize (`dockResize.ts`), drag assist (`solid` zones), move intent | one test file each | done |
| `dock`, `tabs`, `nest`, `drop`, `edges`, `hit`, `place` | docking (`DOCK.maxCols`, `dockWidthFor`, `dockColumnCount`, `floatOps` to the nearest free spot), tabs, nesting, drop protocol, arrows and ports, hit testing (`dockHitTest`, `hitBandsAt`), placement and packing (`placeIn`, `PasteState`, `mainNoteOps`) | one test file each (`docking`, `tabs`, `nest`, `protocol`+`convert`, `edges`, `hitTest`, `place`) | done |
| `layout` | Kanban cells, flow (Links), stack (steps), free (with `organizeOps`, the drop-in placement for sections), calendar (year, month, week and day views: `VIEWS`, `calViewOf`, `daysOf`, `stepAnchor`, `setViewOps`), matrix | `cells`, `flow`, `stack`, `free`, `calendar`, `matrix` | done |
| Golden fixtures recorded from jody-app's engine, property tests | | none | not built |

## `jody-kit/board/handles`, `boot`, `compat`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `HandlesOverlay`, `createOverlay`, `HandlesRuntimeProvider`, cursor cache, `createFakeRuntime`. The overlay draws the corner set a card declares (`caps.handles.set`: card, fold, sticky, section), grey corners, the held card's blue corners and the open lock on a seam under Cmd; it honours `resize.noEdges` and `handles.minZoom`, and clips round docked windows (`dockClipPath`, internal to `overlay.ts`). No rotate zone, handle or cursor | `board-handles` (`GreyCorners`, `CornerSets`, `Held`, `Seams`), `board-board-with-handles`, `board-handles-fullboard-strictmode` | `HandlesOverlay.test.tsx`, `overlay.test.ts`, `dom.test.ts`, `core/*.test.ts` (`cursor`, `cursorPick`, `geometry`), `testing/fakeRuntime.test.ts` | done (the engine is not checked against jody-app goldens) |
| `paintBoot`, `parseBootSnapshot`, `buildBootSnapshot`, `serializeBootSnapshot` | `board-chrome-boot-painter` | `boot.test.ts` | done |
| `fromLegacyItem`, `toLegacyItem`, `fromLegacyBoard`, `toLegacyBoard`, `legacyCellRects` | none (playground Scenarios page "legacy") | `legacy.test.ts` | done |

## `jody-kit/board/full`

The batteries-included layer (JK-46). `src/board/full/` holds `index.ts`, `FullBoard.tsx`, `DockLayer.tsx` and `widgets.tsx`; the subpath is in `package.json` `exports`, `vite.config.ts` `ENTRIES` and `LAYERS` in `scripts/check-src.mjs`. It has a story file (`stories/board-full/FullBoard.stories.tsx`) and two unit test files; the playground master board uses it.

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `FullBoard` (Board plus every default kit widget (the executive cards join through `widgetOptions.extra`, JK-70), handles overlay, context menu, selection bar with sticky bar, edges, zoom, dock layer, and the providers the widgets read; the mini map only when `minimap` is passed) | `board-full-fullboard` (`Default`, `WithMiniMap`, `NoMiniMapByDefault`, `Dark`, `NarrowSheets`, `Lean`), `board-fullboard-drag-live-strictmode`, `board-handles-fullboard-strictmode` | `FullBoard.test.tsx` (registry, mini map off by default), `e2e/playground/master-board.spec.ts` | done |
| `DockLayer`, `floatToCenter`, `DOCK_LAYER_LABELS` (docked windows as sidebars, or bottom sheets below 900 px) | `board-full-fullboard` (`NarrowSheets`) | `full.test.tsx` | done |
| `allWidgets`, `createAllWidgets`, `withLinkTiles` (the registry now includes `timer` and `music`) | `board-full-fullboard` | `full.test.tsx`, `FullBoard.test.tsx` | done |
| `OverlaysBoardMenu`, `toOverlayEntries`, `dayOf`, `fullBoardTypes`, clock re-exports | `board-full-fullboard` | `FullBoard.test.tsx` (`fullBoardTypes`) | partial (`OverlaysBoardMenu`, `toOverlayEntries` and `dayOf` have no direct test) |

## `jody-kit/items` (board items)

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `Sticky`, `SubNote`, `StickyBar`, `StickyActions`, `TextEditor` | `items-notes-sticky`, `-stickybar`, `-sub-notes` | `Sticky.test.tsx`, `stickyText.test.ts`, `stickyActionList.test.ts` | done |
| `StepConnector`, `AddStep`, `DropSlot` (a step drop drawn like connecting: the held sticky sits in the slot, smaller and tilted, and the steps below move one place down, D-95), note ops | `items-notes-sub-notes` (`DropTarget`, `DropTargetFirstStep`, `DropTargetShiftsSteps`, `ReorderInsideThread`) | `DropSlot.test.tsx`, `noteOps.test.ts` | done |
| `TextItem`, `Stroke`, `Sticker`, `StickerGlyph`, `PortDots` | `items-notes-text-ink-and-stickers` | `Sticky.test.tsx` (`TextItem`) | partial (`Stroke`, `Sticker`: story only, no unit test) |
| `Frame` (Kanban, templates) | `items-containers-frame` | `Frame.test.tsx` | done |
| `LinkSet`, `LinkTile`, `LinkMember`, `LinkSetProvider` | `items-containers-links` | `LinkSet.test.tsx`, `urls.test.ts` | done |
| `Section` (grip strip, name above at every zoom, drop-in placement), `SectionBar` (`SECTION_BAR_PLACE`, `sectionBarPlace`), `useSectionGripLook`, `sectionGripColor` | `items-containers-section` (`GripSelected`, `GripOnWhite`, `GripOnColour`, `GripLookFromBoard`, `ZoomedOutChipsAbove`, `BarPinned`), `items-containers-board` | `widgets.test.tsx` | done |
| `Calendar` (Year, Month, Week and Day views with a switcher, D-118), `Matrix`, `ArchiveZone` | `items-containers-planning` (`CalendarYear`, `CalendarWeek`, `CalendarDay`, `CalendarYearSmall`, `CalendarSwitchView`) | `widgets.test.tsx`, `core/layout/calendar.test.ts` | done |
| `ContainerViewProvider`, `useDropPreview`, `useZoom`, `useToday`, `useZoomAtLeast`, `useLookNumber`, `useSoleSelected`, `CameraSource` | `items-containers-board` | none direct (`useSoleSelected` through the `DocCard` test in `media.test.tsx`) | partial |
| `MediaCard`, `MediaBody`, `AudioBody`, `MediaLightbox` | `items-mediacard` | `media.test.tsx`, `kinds.test.ts` | done |
| `PlayerCard` (stops when deleted or archived through `playerStopped`, D-122), `PromptNode`, `WebWindow` (the page ignores the pointer until clicked once, "Click to use the page", D-113), `DocCard` (the text scrolls only while the card is the only one selected, D-115) | `items-playercard`, `-promptnode`, `-webwindow`, `-doccard` | `media.test.tsx`, `devices.test.ts`, `vars.test.ts` | done |
| `ItemBadges`, `HideIcon`, `ShyIcon`, `EdgeLayer` | `items-itembadges`, `items-edgelayer` | `media.test.tsx` | done |

## `jody-kit/widgets`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `CardFrame` and parts (`CardFrameHeader`, `Tabs`, `Body`, `Footer`, `Skeleton`, `Notice`, `StateView`); variants `card`, `docked`, `flat` and `tile` (the timer and music look: icon tile, subtitle, one `action`) | `widgets-data-cardframe` (`Tile`) | `CardFrame.test.tsx` | done |
| `WidgetView`, recipes (`validateRecipe`, `RECIPE_TAGS`, renderers registry, actions) | `widgets-data-*` | `WidgetView.test.tsx`, `recipe.test.ts`, `widgetMenu.test.tsx` | done |
| `Timeline`, `Meetings`, `Inbox` (an account tab strip: `InboxAccount`, `inboxAccountName`, `inboxAccountsSample`), `Brief`, `Checklist`, `ListWidget`, `NoteWidget`, `LinksWidget`, `Kpi`, `ProgressWidget`, `TableWidget` | `widgets-data-<kind>` (`widgets-data-inbox`: `TwoAccounts`, `AccountActions`) | `widgets.test.tsx`, `CardFrame.test.tsx` (inbox accounts) | done |
| `FilesWidget` | `widgets-data-files` | `FilesWidget.test.tsx` | done |
| `TableCard`, `VizCard` | `widgets-data-tablecard`, `widgets-data-vizcard` | `tableViz.test.tsx` | done |
| Board declarations (`createDataWidgets`, `dataWidgets`, `widgetDef`) | `widgets-cards-board-declarations` | `boardDefs.test.tsx` | done |
| `BriefCard` and variants | `widgets-cards-briefcard`, `-briefcard-variants` | `BriefCard.test.tsx` | done |
| `ConnectorCard`, `SlackCard` (the reply opens Slack's thread look, `SlackThread`, with Jody's draft typing in: `useSlackReply`, `useTypedText`, `Rich`, `SkIcon`, `SLACK_LABELS`; font from `--sk-font`) | `widgets-cards-connectorcard`, `-slackcard` (`ThreadOpen`, `ThreadDirectMessage`, `Drafting`, `Sent`, `ReplyFlow`) | `ConnectorCard.test.tsx`, `SlackCard.test.tsx` | done (formatting icons are decoration only, JK-55) |
| `NoteCard`, `ResultCard`, `ImageCard`, `VoiceCard`, `PageThumbCard` | `widgets-cards-task-cards` | `TaskCards.test.tsx` | done |
| `LinkCard` | `widgets-cards-task-cards` | `TaskCards.test.tsx` | partial (gallery view approximated) |
| `VoiceRecorder`, `createMediaRecorder` | `widgets-cards-voicerecorder` | `VoiceRecorder.test.tsx` (fake engine) | partial (never run on a real microphone) |
| `cardWidgets`, `CardsHostProvider`, `useCardsHost` | `widgets-cards-board-declarations` | `widgets.test.tsx` | done |
| `TimerCard`, `MusicCard`, `TimerBody`, `MusicBody`, `chipWidgets`, `ChipsHostProvider`, `useChipsHost`, `ADD_MINUTE_STEPS`, `formatTimer` (the timer and music chips as board cards, D-122; bodies shared with the top bar panel; drawn by `CardFrame`'s `tile` variant) | `widgets-cards-timer-and-music` (`Idle`, `RunningAndPlaying`, `Dark`, `Selected`) | `src/widgets/chips/chips.test.tsx`, `src/navigation/chipBodies.test.tsx` | done |

## `jody-kit/exec` (executive cards: `src/widgets/exec`, phase 3, JK-63 to JK-76)

Exported from its own subpath, `jody-kit/exec` (entry `src/exec/index.ts`, which re-exports `src/widgets/exec`; JK-69), not from `jody-kit/widgets`. The `exec` item type is not in the default registry (`allWidgets`, `createAllWidgets`): a host opts in with `widgetOptions={{ extra: execWidgets }}` (JK-70). The worker guide is `docs/exec-cards.md`.

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| The contract: `ExecView` (14 kinds, `EXEC_VIEW_KINDS`), `ExecCardSpec`, `Take`, `Fmt`, `Rich`, `Tone`, `Who`, `PersonaId`, `SourceCategory`, `ExecSource`, `ExecCardState`, `ExecVariant` and the row and shape types; `defineExecCard`; `checkView`, `checkSpec`, `isEmptyView` | none (types and pure functions) | `exec/exec.test.ts` | done |
| Formatting: `fmt`, `fmtFull`, `fmtValue`, `fmtDelta`, `deltaTone`, `rich`, `say`, the builders `money`, `count`, `percent`, `months`, `minutes`, `days`, `ratio`, `date`, `monthYear`, `shareOf`, `sum`; the zone-aware day helpers `localDayStart`, `sameLocalDay`; `EXEC_LABELS`, `resolveExecLabels` | none | `exec/exec.test.ts`, `exec/displays/displays.test.tsx` | done |
| View options added after the persona cards (JK-74, JK-75): series `yDomain` (`zero` default, `fit`) and `partial`; heat `domain`, `values`, cell `text`; table column `priority` and rich toned cells (`execTableColumns`); `ranked` and `people` `summary`; thumbs `layout: 'hero'` and `ThumbBadge`; funnel stage `goodWhen` | `widgets-exec-displays` (`Options`, `OptionsDark`, `AgendaSizes`) | `exec/displays/displays.test.tsx` | done |
| Headlines (JK-76): `ExecHeadline`, `defineExecHeadline`, `EXEC_HEADLINES`, `execHeadlineOf`; one `<P>_HEADLINE` per persona but the chief executive, read by the company panel | `widgets-exec-cards-ceo` (`Company`) | `fixtures/exec/data/ceo.test.ts` (panel equals each headline, seven people, five days) | done |
| `ExecCard` (tile frame, take as subtitle, attention from the spec, shaped loading placeholder, empty and error copy from the spec, provenance row, optional take and treatment switch) | `widgets-exec-cards-cfo` (`States`, `Week`, `Switch`) | `exec/ExecCard.test.tsx` | done |
| `ExecDisplay` and the fourteen displays (`exec/displays/`: stat, target, ranked, promises, people, timeline, funnel, stacked, heat, series, table, thumbs, agenda, split); `ExecSkeleton` | `widgets-exec-displays` (one story per kind, each in nine states; `AllDark`, `EdgeDark`) | `exec/displays/displays.test.tsx` | done |
| Row parts: `RankedRow`, `PromiseRow` (`promiseStatusLabel`), `PersonPulseRow`, `ThumbGrid`, `ProvenanceRow` (owner, `ConnectorLogo` monogram tiles with an empty logo slot, "as of"; on a narrow card the role goes, then the time shortens, then the name truncates) | `widgets-exec-parts-rows`, `-thumbgrid`, `-provenancerow` (`ThreeWidths`) | `exec/parts/parts.test.tsx` | done |
| Chart-like parts (in `src/widgets/data`): `DeltaChip` (`readDelta`), `Funnel` (stage `goodWhen`), `HeatStrip` (`domain`, `showValues: 'auto'`, cell `text`), `StatusTimeline` (hour, day and month marks in the zone, `timelineTicks`; one-line lane names; done part clipped with the bar; a 6 px least width); `AttentionPill` | `widgets-exec-parts-deltachip`, `-funnel`, `-heatstrip`, `-statustimeline`; `widgets-data-cardframe` (`AttentionLevels`) | `data/chartParts.test.tsx`, `data/CardFrame.test.tsx` | done |
| `CardFrame` `attention`, `attentionLabel` and `skeleton` (JK-65) | `widgets-data-cardframe` (`AttentionLevels`, `AttentionLevelsDark`) | `data/CardFrame.test.tsx` (absent and calm are the same HTML on all four variants) | done |
| Card registry: `EXEC_CARDS`, `EXEC_CARDS_BY_PERSONA`, `execCard`, `execCardsOf` (a persona's own cards), `EXEC_CROSS_CARDS`, `execCrossCards`, and one namespace per persona (`execCeo`, `execCfo`, `execCro`, `execCto`, `execCpo`, `execCmo`, `execDesign`, `execPeople`) plus `execCross` | `widgets-exec-cards-cfo` (one story per card: eight variants, light and dark) | `exec/exec.test.ts`, `fixtures/exec/data/cfo.test.ts` | done: 34 cards, eight personas |
| Cross-area card "Promise with impact" (`cross.promise-impact`, `execCross.promiseWithImpact`, schema `PromiseWithImpactData`, helpers `promiseImpact`, `impactRows`, `revenueAtRiskShare`): one take, built once (`ExecCardSpec.scope: 'cross'`, `ExecTakes`; JK-73) | `widgets-exec-cards-cross-area` (`PromiseWithImpact`, `PromiseWithImpactDark`, `Week`) | `exec/cards/cross.test.ts`, `fixtures/exec/data/cross.test.ts` | done |
| The `exec` board item: `execWidget`, `execWidgets`, `ExecItem`, `ExecItemData` (with `label`, a visible `caption`, and `source` for a source card), `ExecSourceItem`, `EXEC_KIND_SIZE`, `execViewSize` (the size at which a view fits, `EXEC_MAX_H`), `execCardSize`, `execKindOf`; `ExecHostProvider`, `useExecHost`, `ExecHost` | none of its own (drawn through `ExecCard`); on the playground page "Exec cards" | `exec/widgets.test.tsx`, `board/full/full.test.tsx` (out of the default registry, in through `extra`) | done (opt-in through `extra`, JK-70; not on the master board) |
| `SourceCard` (a connector as a small card: monogram tile with an empty logo slot, name, category, status pill, the cards it feeds; JK-72), `execSourceSize`, `EXEC_SOURCE_W` | none of its own; the "Connected sources" row of every persona board | `exec/widgets.test.tsx` | done |

## `jody-kit/media/model`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `ModelView`, `MODEL_FORMATS`, `isSupportedModel`, `extOf` | `items-modelview` (loads an `.obj`) | `model.test.tsx` (format check, unsupported state, WebGL failure with a `.stl` name) | partial (only OBJ is loaded in a story; glb, gltf, stl, ply untested) |

## `jody-kit/agent`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `AgentCursor` (Jody's cursor since D-96: the orange to yellow arrow from `--jody-arrow-a` and `--jody-arrow-b`, a black label with her status, and a rainbow ring from `--jody-rainbow-1` to `-6` while she works), `CursorSim`, path helpers, `shouldPlay`, `targetPoint` | `agent-agentcursor` (`Thinking`) | `AgentCursor.test.tsx`, `cursorEngine.test.ts`, `targets.test.ts` | done |
| `JodyOrb` (re-export of the primitive) | `primitives-jodyorb` | `JodyOrb.test.tsx` | done |

## `jody-kit/surfaces`

All approximated from kit primitives by plan (JK-32); props and callbacks only.

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `SettingsPage`, `SettingsSection`, `SettingsRow` | `surfaces-settingspage` | `SettingsPage.test.tsx` | done |
| `UpdatesPanel` | `surfaces-updatespanel` | `UpdatesPanel.test.tsx` | partial (the floating, draggable `UpdatesWindow` is not built) |
| `OrgPage`, `OrgPassphraseForm` | `surfaces-orgpage` | `OrgPage.test.tsx` | done |
| `Onboarding` and state helpers | `surfaces-onboarding` | `Onboarding.test.tsx`, `onboardingState.test.ts` | done |
| `PopupSurface` | `surfaces-popupsurface` | `PopupSurface.test.tsx` | done |
| `PlanView` | `surfaces-planview` | `PlanView.test.tsx` | done |

## `jody-kit/devtools`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `DevPanel`, `JsonViewer`, `CapabilityTable`, `ProfileSwitcher` | `dev-tools-devpanel`, `-jsonviewer`, `-capabilitytable`, `-profileswitcher` | `devtools.test.tsx`, `jsonTree.test.ts` | done |
| Tuning panels for handles, hover and design variables, preset files | none | none | not built (only the four pieces above exist) |

## `jody-kit/fixtures`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `createRng`, clock, people, companies, text, `createSeed`, generators | none | `fixtures/rng.test.ts`, `fixtures/fixtures.test.ts` (snapshot) | done |
| Fixture boards (master, scenarios) | none | `fixtures/boards/boards.test.ts` | done (used by the playground, not exported) |

## `jody-kit/fixtures/exec`

The executive cards' fixtures, a subpath of their own (entry `fixtures/exec/index.ts`, JK-69) so `jody-kit/fixtures` stays small.

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| The fixtures (JK-68): the company (`EXEC_WORLD`, `STORY`, `execOf`, `reportsOf`, `whoOf`), the week (`EXEC_DAYS`, `WEEK_MEETINGS`, `WEEK_PROMISES`, `WEEK_EVENTS`, `dayNow`), the 1:1 schedule (`ONE_ON_ONE_SLOTS`; selectors `lastOneOnOne`, `nextOneOnOne`, `oneOnOneCadence`, `oneOnOneTimes`, `weekOneOnOnes`), work waiting for sign-off (`approvalsWaitingOn`), the selectors (`promisesOn`, `promisesByOwner`, `promisesTo`, `customerPromises`, `promisesDueOn`, `promisesMoving`, `dealsOn`, `dealsByStage`, `projectsOn`, `spendByCategory`, `meetingsFor`, `cashOn`, `burnOn`, `runwayOn`, `revenueOn`, `invoicesOn` and more), mock connectors (`EXEC_CONNECTORS`, `execSources`, `cardsUnlockedBy`; monograms, no logos), card data (`execData`, `execState`, `execEdges`, `execOwner`, `execAsOf`, `execHost`), `auditPersona` (also checks no data names anything private: `SENSITIVE_WORDS`, `sensitiveText`), `attentionArc`, `variantsOf`, `sampleView`; `INFRA_SPEND_CATEGORIES` and `spendByCategory(day, ids)`; `EXEC_CROSS_DATA` (the cross-area cards' data) | used by `widgets-exec-*` | `fixtures/exec/exec.test.ts`, `fixtures/exec/data/*.test.ts` | done: data for all 34 cards and the cross-area card |
| Persona boards (JK-71): `execBoard(persona, day, opts)` (a "Connected sources" row, then a section per card with its question and its eight variants in a 4 by 2 grid, captioned, sized by `execViewSize`; restricted cards only on their owner's and the chief executive's board), `execBriefingBoard(day)` (the chief executive's morning, default variants, skips cards not registered yet), `execBoardCards`, `canShowExecCard`, `execBoardSources`, `variantGrid`, `execVariantSize`, `BRIEFING_CARDS`, `SOURCE_CATEGORY_LABELS`, `EXEC_BOARD_GAP`, `EXEC_SECTION_GAP`, types `ExecBoardOptions`, `BoardFixture` | playground page "Exec cards" | `fixtures/exec/boards.test.ts` (eight variants per card with take, treatment and caption; no overlaps; sizes from `execViewSize`; restricted cards; briefing with and without the chief executive's cards) | done (generic over the registry) |

## Board items and widget types

One row per registered type. "Def file" is where the `defineWidget` call is. "Preset" is the capability preset from `board/core/model/registry.ts` (`card`, `zone`, `note`, `media`, or custom). "Key caps" are the capabilities resolved for a sample item in the default `unified` profile (`corner` is the corner radius for handles). `sample(seed)` is on each def.

| Type | Title | Def file | Preset | Key caps | Sample factory |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `sticky` | Sticky | `src/items/notes/widgets.tsx` | `note` | move, resize (aspect kept, min 120 by 84), nest (steps, depth 1), ports, handles (sticky set, no sizing handles below 76% zoom); no dock, no rotation | `stickySample` |
| `text` | Text | same | custom | move | `textSample` |
| `stroke` | Drawing | same | custom | move | `strokeSample` |
| `sticker` | Sticker | same | custom | none (sits on a sticky) | `stickerSample` |
| `frame` | Kanban | `src/items/containers/widgets.tsx` | `zone` | move, zone, solid, resize (cell reflow), drop, nest, corner | `sampleFrame` (templates: `templateItem`) |
| `linkset` | Links | same | `zone` plus dock (420, compact) and fold (58) | move, zone, solid, resize, drop, nest, dock, fold, corner | `sampleLinks` |
| `area` | Section | same | `zone` | move, zone, resize (no top edge, the top corners size it), handles (section set), drop, nest, corner (locked: no move or resize) | `sampleSection` |
| `section` | Task section | same | `zone` | same as `area` | `sampleSection` |
| `calendar` | Calendar | same | `zone` | move, zone, solid, resize, drop, corner (no dock) | `sampleCalendar` |
| `matrix` | Planning matrix | same | `zone` | move, zone, resize, drop | `sampleMatrix` |
| `archive` | Archive | same | `zone` | move, zone, resize, drop, nest, corner | `sampleArchive` |
| `media` | File | `src/items/media/widgets.tsx` | `media` | move, resize (aspect kept for pictures), link, dock, corner | `sampleMedia` |
| `player` | Player | same | `card` (min 260 by 160) | move, resize, link, fold, dock, tabs, corner | `samplePlayer` |
| `prompt` | Text (prompt node) | same | `card` (min 160 by 72) | card caps plus ports on west and east | `samplePrompt` |
| `web` | Web page | same | `card` (min 300 by 300) | card caps, corner | `sampleWeb` |
| `doc` | Document | same | `card` (min 260 by 160) | card caps | `sampleDoc` |
| `edge` | Connector | same | custom | none (drawn by `EdgeLayer`) | `sampleEdge` |
| `brief` | Brief | `src/widgets/cards/widgets.tsx` | `card` (min 260 by 300) | card caps plus drop (notes become rows) | `briefSample` |
| `testcard` | Test card (legacy brief) | same | same as `brief` | same | `briefSample` |
| `conn` | Connector card | same | `card` (min 300 by 160, auto height) | move, resize, link, fold, dock (360 wide), tabs, corner | `connSample` |
| `slack` | Slack mentions | same | `card` (min 300 by 160, auto height) | same | `slackSample` |
| `note` | Note card | same | `card` (min 200 by 80, auto height) | same | `noteSample` |
| `result` | Task result | same | `card` (min 320 by 120, auto height) | same | `resultSample` |
| `link` | Link card | same | `card` (min 240 by 72, auto height) | same | `linkSample` |
| `image` | Image card | same | `card` (min 120 by 80, aspect kept) | same | `imageSample` |
| `voice` | Voice note | same | `card` (min 240 by 100, auto height) | same | `voiceSample` |
| `pagethumb` | Page preview | same | `card` (min 280 by 260, auto height) | same | `pagethumbSample` |
| `widget` | Widget (generic, renderer in `data.kind`) | `src/widgets/data/boardDefs.tsx` | `card` | move, resize, link, fold, dock (own width), tabs | `sampleWidgetData` through `def.sample` |
| `widget-timeline`, `widget-meetings`, `widget-inbox`, `widget-brief` | Timeline, Meetings, Inbox, Brief | same | `card` | card caps | same |
| `widget-kpi`, `widget-progress`, `widget-note`, `widget-table` | Number, Progress, Note, Table | same | `card` | card caps | same |
| `widget-list`, `widget-checklist`, `widget-links`, `widget-files` | List, Checklist, Links, Files | same | `card` plus drop | card caps plus drop (notes and links become rows, files are added) | same |
| `timer` | Timer card | `src/widgets/chips/widgets.tsx` | `card` (min 300 by 220, moved by the header, no link, no tabs, radius 22) | move (by the header), resize, fold, dock, corner | `def.sample` (seeded `item.data`) |
| `music` | Music card | same | `card` (min 300 by 260, same options) | same | same |
| `exec` | Executive card | `src/widgets/exec/widgets.tsx` | `card` (smallest size by the kind of view the variant draws, `EXEC_KIND_SIZE`; radius 22) | move, resize, link, fold, dock, tabs, corner; menu: the four takes and the other treatment | `execWidget.sample()` (the first registered card, no data: its empty state). Which card and variant is `item.data` (`card`, `take`, `display`), JK-64 |
| `table` | Table card | `src/widgets/data/tableVizDefs.tsx` | `card` (min 320 by 200, fold to header, no tabs) | move, resize, link, fold, dock, corner | `sampleTableCard` |
| `viz` | Chart card | same | `card` (min 360 by 260, fold to header, no tabs) | same | `sampleVizCard` |

Story ids per type: notes `items-notes-*`, containers `items-containers-*`, media `items-<name>`, cards `widgets-cards-*` (timer and music: `widgets-cards-timer-and-music`), data `widgets-data-<kind>`. `widgets-cards-board-declarations` and `items-containers-board` render the declarations on a real `Board`. The `link` card does not render as a Links member by itself; `allWidgets` in `jody-kit/board/full` wraps it with `withLinkTiles`; the playground uses `FullBoard`. The `timer` and `music` types need a `ChipsHostProvider` above the board for live state; without one they draw their `item.data`. With `jody-kit/widgets` alone, the app has to do the wrapping.

## Playground, e2e and package gates

| Piece | Where | Status |
| :-- | :-- | :-- |
| Master board (every registered type, jump menu, capability panel, theme and accent) | `playground/pages/MasterBoard.tsx`, `e2e/playground/master-board.spec.ts` | done |
| Scenarios (22 ids in `e2e/scenarios/ids.ts`: 16 board scenarios and 6 screen pages) | `playground/scenarios/registry.tsx`, `playground/pages/Scenarios.tsx`, `fixtures/boards/scenarios.ts`, `fixtures/boards/screens.ts`, `e2e/scenarios/scenarios.spec.ts` (a loop over the ids), `e2e/scenarios/touch.spec.ts` | partial (docs/06 lists 19 scenarios of jody-app screens; whether each matches the app was not checked) |
| Gallery, Two boards | `playground/pages/Gallery.tsx`, `TwoBoards.tsx`, `e2e/board/board.spec.ts` ("two boards stay independent") | done |
| Exec cards (`#/exec/<person>/<day>/<scenario>`: a persona board or the briefing on `FullBoard` with `extra: execWidgets` and `ExecHostProvider` fed by `execHost`; person, day and scenario switches along the bottom; a section jump) | `playground/pages/ExecCards.tsx`, `e2e/playground/exec-cards.spec.ts` | done |
| Figma sync (phase 4, JK-77, JK-78): tokens to variables, specimens to component sets in the file Jody_Adme | `scripts/figma/` (`export-tokens.mjs`, `check-tokens.mjs`, `run.mjs`, `inpage.js`, `preview.mjs`, `chunk.mjs`, `wrap.mjs`, `libcall.mjs`, `tokcall.mjs`, `lib1.js`, `lib2.js`, `generated/tokens.{json,md}`), `stories/figma/` (`figma-specimens--primitives`, `--components`, one story per person, `--cross`; 571 marked specimens), `docs/figma-sync.md` | done (published Dec 19; sending needs a session with the Figma MCP) |
| Alvo swap proof | `tests/alvo-swap/`, story `overlays-alvoswap` | partial (covers overlays and shortcuts only) |
| Consumer test (`jody-stack`, `react19-ts`, `no-tailwind`) | `consumers/`, `scripts/test-consumers.mjs` | done (script and apps exist; not run for this report) |
| Visual baselines | `e2e/components/button.spec.ts-snapshots/` (3 `*-darwin.png`, 3 `*-linux.png`), `e2e/visual/visual.spec.ts-snapshots/` (168 `*-darwin.png`, 168 `*-linux.png`). The 171 Linux images were made with the workspace's Chromium 158 and not the Chromium the installed Playwright expects, so they may need regenerating in the Playwright Docker image (JK-27) | partial (the files were not compared in this sync) |

## Known fidelity issues (kept on purpose, docs/03 section 8)

| Where | Issue | Handling |
| :-- | :-- | :-- |
| Button `primary` and other accent fills | White on `--acc` `#0B99FF` is 2.99:1, under WCAG AA 4.5:1 (same in jody-app's `.jd-btn.jody`). | axe `color-contrast` disabled only on the stories that show it (`ACCENT_CONTRAST_KNOWN` and similar constants, listed in docs/10-status.md). Decide in a later cleanup (docs/09). |
| Faint text on the grey canvas | `--ink-3` hints are 4.23:1 | Same, on the settings, org, plan and onboarding stories |
