# Feature map

Every public export group by subpath, with its story ids, its test files and its status. Derived from `src/*/index.ts`, `stories/` and the test files on Dec 18, 2026 (PT). A component missing here, or without a story or test, is a bug (docs/03 section 9). `npm run new:component` and `npm run new:widget` append a row (they write to the old table format, so fold new rows into the tables below).

How to read it:

- Story id is the Storybook id prefix (`primitives-button` stands for `primitives-button--default` and the other stories of that file). Files are under `stories/<module>/`.
- Test files are Vitest files next to the source (relative to the module folder) unless a path is given. "none found" means no test file names the export (it may be exercised indirectly; see docs/10-status.md).
- Status: **done** (source, story and test exist), **partial** (something is missing or approximated, the note says what), **not built**.
- A passing test or story is not claimed here: this map records that a test or story exists. Whether they pass on a given day is `npm test` and `npm run test:stories`.
- Totals: 152 story files, 185 unit test files, 481 source files in `src` (non-test).

## Foundations

| Export | Import | Story | Tests | Status |
| :-- | :-- | :-- | :-- | :-- |
| Theme helpers (`resolveTheme`, `applyTheme`, `watchSystemTheme`) | `jody-kit/tokens` | toolbar in every story | `src/tokens/theme.test.ts` | done |
| Palettes and colors (sticky, section, matrix, google, slack, `colorOf`, `stickyColor`) | `jody-kit/tokens` | `foundations-colors`, `foundations-stickypalette` | `colors.test.ts` | done |
| Design variables (`DESIGN_DEF`, `cleanDesign`, `applyDesignVars`) | `jody-kit/tokens` | none | `designVars.test.ts` | partial (no story) |
| Motion, type scale | `jody-kit/tokens` | `foundations-motion`, `foundations-typography`, `foundations-radiishadows`, `foundations-tokenstable` | `tokens.test.ts` | done |
| `tokens.css` | `jody-kit/tokens.css` | `foundations-tokenstable` | `tokens.test.ts`, consumer test | done |
| `styles.css` (prebuilt) | `jody-kit/styles.css` | none | consumer test (`no-tailwind`) | done |
| Tailwind preset | `jody-kit/tailwind-preset` | none | `src/tokens/tailwind-preset.test.ts` (snapshot), consumer test | done |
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
| `Progress`, `ProgressRing` | `primitives-progress`, `-progressring` | `Progress.test.tsx` | done |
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
| `TopBar`, `TopBarBrand`, `ModeSwitch`, `ViewSwitch`, `ZoomControl`, `PageSwitcher`, `AvatarMenu`, `SidebarToggle`, `TimerChip`, `MusicChip`, `NavLink` | `navigation-topbar` | `TopBar.test.tsx` | partial (the Planning to Focus mode transition is not ported) |
| `Dock`, `Gallery`, `GalleryPanel` | `navigation-dock` | `Dock.test.tsx`, `Gallery.test.tsx` | done |
| `Sidebar`, `DockPanel` | `navigation-panels` | `DockPanel.test.tsx` | done |
| `Inspector`, `ListView` | `navigation-panels` | `Inspector.test.tsx`, `ListView.test.tsx` | done |
| `TimerPanel`, `PagesPanel`, `ShortcutsModal` | `navigation-panels` | `TimerPanel.test.tsx`, `PagesPanel.test.tsx`, `ShortcutsModal.test.tsx` | done |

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
| `Board` (store or controlled `items`, `order`, `onChange`) | `board-board`, `board-board-with-handles` | `Board.test.tsx`, `pressed.test.tsx`, `e2e/board/board.spec.ts`, `e2e/playground/*.spec.ts` | done |
| `useBoardRuntime`, `useCamera`, `useSelection` | `board-board`, `board-chrome-mini-map` | `Board.test.tsx` (`useSelection`) | done |
| `useBoardState`, `useItem`, `createControlledStore`, `createBoardRuntime`, `ItemErrorBoundary` | none direct | none found | partial |
| `createMemoryStore`, `defineWidget`, presets `card`, `zone`, `note`, `media`, `acceptKinds` | `board-board` | `Board.test.tsx`, `core/model/registry.test.ts` | done |
| Keymap (`DEFAULT_KEYMAP`, `matchKey`, `matchChord`) | none | none found for `keymap.ts` | partial |
| `MiniMap` | `board-chrome-mini-map` | `chrome/chrome.test.tsx` | done |
| `SelectionBar` | `board-chrome-selection-bar` | `chrome/chrome.test.tsx` | done |
| `ZoomControls` | `board-chrome-zoom-controls` | `chrome/chrome.test.tsx` | done |
| `BoardContextMenu` | `board-chrome-context-menu` | `chrome/chrome.test.tsx` | done |
| `EdgesLayer` | `board-chrome-edges` | `chrome/chrome.test.tsx` | done |
| `ChromeMenu` | `board-chrome-all-chrome` | `chrome/chrome.test.tsx` (not named directly) | partial |
| Touch (pan, pinch, tap, long press) | none | no touch e2e found (`e2e/board` runs on three projects, touch flows not written) | partial (code in `session.ts`, unverified) |

## `jody-kit/board/core`

Pure TypeScript, no React or DOM. One folder per concern.

| Folder | Holds | Tests | Status |
| :-- | :-- | :-- | :-- |
| `geometry` | camera, grid, snapping, spatial index | `camera`, `geom`, `grid`, `snap`, `spatial` | done |
| `model` | registry and presets, settings, store with undo | `registry`, `settings`, `store` | done |
| `glue`, `splits`, `resize`, `assist`, `intent` | link and group, split solver, resize, drag assist, move intent | one test file each | done |
| `dock`, `tabs`, `nest`, `drop`, `edges`, `hit`, `place` | docking, tabs, nesting, drop protocol, arrows and ports, hit testing, placement and packing | one test file each (`docking`, `tabs`, `nest`, `protocol`+`convert`, `edges`, `hitTest`, `place`) | done |
| `layout` | Kanban cells, flow (Links), stack (steps), free, calendar, matrix | `cells`, `flow`, `stack`, `free`, `calendar`, `matrix` | done |
| Golden fixtures recorded from jody-app's engine, property tests | | none | not built |

## `jody-kit/board/handles`, `boot`, `compat`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `HandlesOverlay`, `createOverlay`, `HandlesRuntimeProvider`, cursor cache, `createFakeRuntime` | `board-handles`, `board-board-with-handles` | `HandlesOverlay.test.tsx`, `overlay.test.ts`, `dom.test.ts`, `core/*.test.ts`, `testing/fakeRuntime.test.ts` | done (the engine is not checked against jody-app goldens) |
| `paintBoot`, `parseBootSnapshot`, `buildBootSnapshot`, `serializeBootSnapshot` | `board-chrome-boot-painter` | `boot.test.ts` | done |
| `fromLegacyItem`, `toLegacyItem`, `fromLegacyBoard`, `toLegacyBoard`, `legacyCellRects` | none (playground Scenarios page "legacy") | `legacy.test.ts` | done |

## `jody-kit/board/full` (in progress)

The batteries-included layer (JK-46), being written by another agent. On Dec 18, 2026 (PT) `src/board/full/` holds `index.ts`, `FullBoard.tsx`, `DockLayer.tsx` and `widgets.tsx`, and the subpath is in `package.json` `exports`, `vite.config.ts` `ENTRIES` and `LAYERS` in `scripts/check-src.mjs`. No story, unit test or e2e spec names it yet (the playground's `PlaygroundBoard.tsx` imports it). Whether it builds and passes lint is unverified. Re-read this section when the work lands.

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `FullBoard` (Board plus every kit widget, handles overlay, context menu, selection bar with sticky bar, edges, mini map, zoom, dock layer, and the providers the widgets read) | none yet | none yet (used by the playground master board, so `e2e/playground/master-board.spec.ts` exercises it) | in progress |
| `DockLayer`, `floatToCenter`, `DOCK_LAYER_LABELS` (docked windows as sidebars, or bottom sheets below 900 px) | none yet | none yet | in progress |
| `allWidgets`, `createAllWidgets`, `withLinkTiles` | none yet | none yet | in progress |
| `OverlaysBoardMenu`, `toOverlayEntries`, `dayOf`, `fullBoardTypes`, clock re-exports | none yet | none yet | in progress |

## `jody-kit/items` (board items)

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `Sticky`, `SubNote`, `StickyBar`, `StickyActions`, `TextEditor` | `items-notes-sticky`, `-stickybar`, `-sub-notes` | `Sticky.test.tsx`, `stickyText.test.ts`, `stickyActionList.test.ts` | done |
| `StepConnector`, `AddStep`, `DropSlot`, note ops | `items-notes-sub-notes` | `noteOps.test.ts` | done |
| `TextItem`, `Stroke`, `Sticker`, `StickerGlyph`, `PortDots` | `items-notes-text-ink-and-stickers` | `Sticky.test.tsx` (`TextItem`) | partial (`Stroke`, `Sticker`: story only, no unit test) |
| `Frame` (Kanban, templates) | `items-containers-frame` | `Frame.test.tsx` | done |
| `LinkSet`, `LinkTile`, `LinkMember`, `LinkSetProvider` | `items-containers-links` | `LinkSet.test.tsx`, `urls.test.ts` | done |
| `Section`, `SectionBar` | `items-containers-section`, `items-containers-board` | `widgets.test.tsx` | done |
| `Calendar`, `Matrix`, `ArchiveZone` | `items-containers-planning` | `widgets.test.tsx` | done |
| `ContainerViewProvider`, `useDropPreview`, `useZoom`, `useToday` | `items-containers-board` | none direct | partial |
| `MediaCard`, `MediaBody`, `AudioBody`, `MediaLightbox` | `items-mediacard` | `media.test.tsx`, `kinds.test.ts` | done |
| `PlayerCard`, `PromptNode`, `WebWindow`, `DocCard` | `items-playercard`, `-promptnode`, `-webwindow`, `-doccard` | `media.test.tsx`, `devices.test.ts`, `vars.test.ts` | done |
| `ItemBadges`, `HideIcon`, `ShyIcon`, `EdgeLayer` | `items-itembadges`, `items-edgelayer` | `media.test.tsx` | done |

## `jody-kit/widgets`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `CardFrame` and parts (`CardFrameHeader`, `Tabs`, `Body`, `Footer`, `Skeleton`, `Notice`, `StateView`) | `widgets-data-cardframe` | `CardFrame.test.tsx` | done |
| `WidgetView`, recipes (`validateRecipe`, renderers registry, actions) | `widgets-data-*` | `WidgetView.test.tsx`, `recipe.test.ts`, `widgetMenu.test.tsx` | done |
| `Timeline`, `Meetings`, `Inbox`, `Brief`, `Checklist`, `ListWidget`, `NoteWidget`, `LinksWidget`, `Kpi`, `ProgressWidget`, `TableWidget` | `widgets-data-<kind>` | `widgets.test.tsx` | done |
| `FilesWidget` | `widgets-data-files` | `FilesWidget.test.tsx` | done |
| `TableCard`, `VizCard` | `widgets-data-tablecard`, `widgets-data-vizcard` | `tableViz.test.tsx` | done |
| Board declarations (`createDataWidgets`, `dataWidgets`, `widgetDef`) | `widgets-cards-board-declarations` | `boardDefs.test.tsx` | done |
| `BriefCard` and variants | `widgets-cards-briefcard`, `-briefcard-variants` | `BriefCard.test.tsx` | done |
| `ConnectorCard`, `SlackCard` | `widgets-cards-connectorcard`, `-slackcard` | `ConnectorCard.test.tsx` | done |
| `NoteCard`, `ResultCard`, `ImageCard`, `VoiceCard`, `PageThumbCard` | `widgets-cards-task-cards` | `TaskCards.test.tsx` | done |
| `LinkCard` | `widgets-cards-task-cards` | `TaskCards.test.tsx` | partial (gallery view approximated) |
| `VoiceRecorder`, `createMediaRecorder` | `widgets-cards-voicerecorder` | `VoiceRecorder.test.tsx` (fake engine) | partial (never run on a real microphone) |
| `cardWidgets`, `CardsHostProvider`, `useCardsHost` | `widgets-cards-board-declarations` | `widgets.test.tsx` | done |

## `jody-kit/media/model`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `ModelView`, `MODEL_FORMATS`, `isSupportedModel`, `extOf` | `items-modelview` (loads an `.obj`) | `model.test.tsx` (format check, unsupported state, WebGL failure with a `.stl` name) | partial (only OBJ is loaded in a story; glb, gltf, stl, ply untested) |

## `jody-kit/agent`

| Export | Story id | Tests | Status |
| :-- | :-- | :-- | :-- |
| `AgentCursor`, `CursorSim`, path helpers, `shouldPlay`, `targetPoint` | `agent-agentcursor` | `AgentCursor.test.tsx`, `cursorEngine.test.ts`, `targets.test.ts` | done |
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

## Board items and widget types

One row per registered type. "Def file" is where the `defineWidget` call is. "Preset" is the capability preset from `board/core/model/registry.ts` (`card`, `zone`, `note`, `media`, or custom). "Key caps" are the capabilities resolved for a sample item in the default `unified` profile (`corner` is the corner radius for handles). `sample(seed)` is on each def.

| Type | Title | Def file | Preset | Key caps | Sample factory |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `sticky` | Sticky | `src/items/notes/widgets.tsx` | `note` | move, resize (aspect kept, min 120 by 84), rotate (15 degrees), nest (steps, depth 1), ports | `stickySample` |
| `text` | Text | same | custom | move | `textSample` |
| `stroke` | Drawing | same | custom | move | `strokeSample` |
| `sticker` | Sticker | same | custom | none (sits on a sticky) | `stickerSample` |
| `frame` | Kanban | `src/items/containers/widgets.tsx` | `zone` | move, zone, resize (cell reflow), drop, nest, corner | `sampleFrame` (templates: `templateItem`) |
| `linkset` | Links | same | `zone` plus dock (420, compact) and fold (58) | move, zone, resize, drop, nest, dock, fold, corner | `sampleLinks` |
| `area` | Section | same | `zone` | move, zone, resize, drop, nest, corner (locked: no move or resize) | `sampleSection` |
| `section` | Task section | same | `zone` | same as `area` | `sampleSection` |
| `calendar` | Calendar | same | `zone` | move, zone, resize, drop, corner | `sampleCalendar` |
| `matrix` | Planning matrix | same | `zone` | move, zone, resize, drop | `sampleMatrix` |
| `archive` | Archive | same | `zone` | move, zone, resize, drop, nest, corner | `sampleArchive` |
| `media` | File | `src/items/media/widgets.tsx` | `media` | move, resize (aspect kept for pictures), rotate, link, corner | `sampleMedia` |
| `player` | Player | same | `card` (min 260 by 160) | move, resize, link, fold, dock, tabs, corner | `samplePlayer` |
| `prompt` | Text (prompt node) | same | `card` (min 160 by 72) | card caps plus ports on west and east | `samplePrompt` |
| `web` | Web page | same | `card` (min 300 by 300) | card caps, corner | `sampleWeb` |
| `doc` | Document | same | `card` (min 260 by 160) | card caps plus rotate | `sampleDoc` |
| `edge` | Connector | same | custom | none (drawn by `EdgeLayer`) | `sampleEdge` |
| `brief` | Brief | `src/widgets/cards/widgets.tsx` | `card` (min 260 by 300) | card caps plus rotate and drop (notes become rows) | `briefSample` |
| `testcard` | Test card (legacy brief) | same | same as `brief` | same | `briefSample` |
| `conn` | Connector card | same | `card` (min 300 by 160, auto height) | move, resize, link, fold, dock, tabs, corner | `connSample` |
| `slack` | Slack mentions | same | `card` (min 300 by 160, auto height) | same | `slackSample` |
| `note` | Note card | same | `card` (min 200 by 80, auto height) | same | `noteSample` |
| `result` | Task result | same | `card` (min 320 by 120, auto height) | same | `resultSample` |
| `link` | Link card | same | `card` (min 240 by 72, auto height) | same | `linkSample` |
| `image` | Image card | same | `card` (min 120 by 80, aspect kept) | same | `imageSample` |
| `voice` | Voice note | same | `card` (min 240 by 100, auto height) | same | `voiceSample` |
| `pagethumb` | Page preview | same | `card` (min 280 by 260, auto height) | same | `pagethumbSample` |
| `widget` | Widget (generic, renderer in `data.kind`) | `src/widgets/data/boardDefs.tsx` | `card` | move, resize, link, fold, dock, tabs | `sampleWidgetData` through `def.sample` |
| `widget-timeline`, `widget-meetings`, `widget-inbox`, `widget-brief` | Timeline, Meetings, Inbox, Brief | same | `card` | card caps | same |
| `widget-kpi`, `widget-progress`, `widget-note`, `widget-table` | Number, Progress, Note, Table | same | `card` | card caps | same |
| `widget-list`, `widget-checklist`, `widget-links`, `widget-files` | List, Checklist, Links, Files | same | `card` plus drop | card caps plus drop (notes and links become rows, files are added) | same |
| `table` | Table card | `src/widgets/data/tableVizDefs.tsx` | `card` (min 320 by 200, fold to header, no dock or tabs) | move, resize, link, fold, corner | `sampleTableCard` |
| `viz` | Chart card | same | `card` (min 360 by 260, fold to header, no dock or tabs) | same | `sampleVizCard` |

Story ids per type: notes `items-notes-*`, containers `items-containers-*`, media `items-<name>`, cards `widgets-cards-*`, data `widgets-data-<kind>`. `widgets-cards-board-declarations` and `items-containers-board` render the declarations on a real `Board`. The `link` card does not render as a Links member by itself; `allWidgets` in `jody-kit/board/full` (in progress) wraps it with `withLinkTiles`; the playground now uses `FullBoard`. With `jody-kit/widgets` alone, the app has to do the wrapping.

## Playground, e2e and package gates

| Piece | Where | Status |
| :-- | :-- | :-- |
| Master board (every registered type, jump menu, capability panel, theme and accent) | `playground/pages/MasterBoard.tsx`, `e2e/playground/master-board.spec.ts` | done |
| Scenarios page (7 fixture boards: empty, notes, drop-in, linking, docking, dense, legacy) | `playground/pages/Scenarios.tsx`, `fixtures/boards/scenarios.ts` | partial (docs/06 lists 19 scenarios of jody-app screens; `e2e/scenarios/` is empty) |
| Gallery, Two boards | `playground/pages/Gallery.tsx`, `TwoBoards.tsx`, `e2e/board/board.spec.ts` ("two boards stay independent") | done |
| Alvo swap proof | `tests/alvo-swap/`, story `overlays-alvoswap` | partial (covers overlays and shortcuts only) |
| Consumer test (`jody-stack`, `react19-ts`, `no-tailwind`) | `consumers/`, `scripts/test-consumers.mjs` | done (script and apps exist; not run for this report) |
| Visual baselines | `e2e/components/button.spec.ts-snapshots/` | partial (Button only, macOS) |

## Known fidelity issues (kept on purpose, docs/03 section 8)

| Where | Issue | Handling |
| :-- | :-- | :-- |
| Button `primary` and other accent fills | White on `--acc` `#0B99FF` is 2.99:1, under WCAG AA 4.5:1 (same in jody-app's `.jd-btn.jody`). | axe `color-contrast` disabled only on the stories that show it (`ACCENT_CONTRAST_KNOWN` and similar constants, listed in docs/10-status.md). Decide in a later cleanup (docs/09). |
| Faint text on the grey canvas | `--ink-3` hints are 4.23:1 | Same, on the settings, org, plan and onboarding stories |
