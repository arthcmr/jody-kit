# 10. Status

Where the build stands against [07-build-plan.md](07-build-plan.md), written Dec 18, 2026 (PT) from reading the code, the stories and the tests. Nothing was run to write it: no test, build or story pass is claimed, only that the file exists. "Unverified" means exactly that. The per-export view is [FEATURE_MAP.md](FEATURE_MAP.md).

Size of the tree: 481 source files in `src/`, 185 unit test files, 152 story files, 3 consumer apps, 4 Playwright spec files.

## 1. Against the phases

| Phase | State | What exists | What is missing or partial |
| :-- | :-- | :-- | :-- |
| 0. Scaffold and pipeline | built, with gaps | `package.json` with 24 JS subpaths (25 with `board/full`), Vite 6 library build (`preserveModules`, `chrome120`), `tsc` declarations, oxlint and prettier, `.nvmrc`, Storybook 10 on 6206, playground on 6210, Playwright with desktop, tablet and phone projects, three consumer apps, Button through the full chain, `scripts/check-src.mjs` (layering, banned APIs, hex colours, `alvo-kit` string) | Visual baselines are local (macOS), the Docker runner was not built. Size budgets are set for every subpath (measured plus 10%, no default; table in [size-baseline.md](size-baseline.md)), `npm run size` passes, and `board/boot` has an extra row for the painter path (1.06 kB) |
| 1. Foundations | built | `tokens.css`, preset (with a CSS snapshot test), component CSS in `src/styles`, theme helper, design variables, icons and brand marks, internal hooks, Foundations stories | The `jd-*` alias sheet is built into `dist/aliases.css` and exported as `jody-kit/aliases.css`. The token parity test (`src/tokens/tokens.test.ts`) reads jody-app read-only and skips when jody-app is not on disk. `KitProvider` was not built (docs/03 calls it optional; `ClockProvider` and per-component `labels`, `locale` and `storage` props cover its jobs) |
| 2. Primitives, forms, overlays, feedback, command bar | built | Every component in the plan's list, with stories and tests (FEATURE_MAP) | `npm run check:alvo-swap` reads jody-app's imports, props, CSS rules and tokens and fails on anything without a kit equivalent (docs/05 section 4); it passes. `tests/alvo-swap/alvo-swap.test.tsx` proves the overlay and shortcut behaviors, and `scripts/test-consumers.mjs` imports all 11 symbols strictly in a real build |
| 3. Board core and golden capture | core built, golden capture not built | `board/core` with a test file per concern (geometry, store, registry, glue, splits, resize, assist, intent, dock, tabs, nest, drop, edges, hit, place, five layouts), `board/compat` codec with `legacy.test.ts` | No golden fixtures recorded from jody-app's engine, so "reproduced exactly" is not demonstrated. No property tests. No coverage run or threshold (`@vitest/coverage-v8` is installed, no script uses it). Ported jody-app `node --test` suites are not tracked anywhere, so how many were converted is unknown |
| 4. Board and handles | built, thinly tested end to end | `Board`, camera, culling setting, selection, handles overlay, link, dock, drop-into, nesting, tabs, ports and arrows, keymap, touch code in `session.ts`, mini map, selection bar, zoom controls, context menu, edges layer, boot painter, `AgentCursor`, item error boundary | The matrix test (every widget type against every capability) does not exist. `e2e/board/board.spec.ts` has 4 flows (select and undo, wheel pan and zoom, drop into a column, two boards); the long flow list in docs/06 section 4 is mostly not written. No touch flow is tested. No frame-time or render-count check (docs/06 section 9) |
| 5. Items and widgets | built | 4 note types, 7 containers, 6 media types, 10 task and brief cards, `widget` plus 12 `widget-*` types, table and chart cards (the full list is in FEATURE_MAP), all with stories and sample factories | No per-type visual baselines. The `link` card does not draw as a Links member on its own; `allWidgets` in `jody-kit/board/full` (in progress) adds the wrapper (`withLinkTiles`) |
| 6. Charts, tables, filters, chat | built | Chart set with a data table fallback and `useChartNav`, `DataGrid` with formulas, sort, filter row, pinned column, virtualization, `SimpleTable`, filter components and `useFilters`, chat parts | See section 3 for the DataGrid limits. No DataGrid e2e flows. Charts: `ChartFrame`, `ChartTooltip` and `useChartNav` have no direct test |
| 7. Navigation and surfaces | built, with gaps | AppShell, TopBar parts, Dock, Gallery, sidebars, Inspector, timer panel, list view, pages panel, shortcuts modal, settings, updates panel, org, onboarding, popup, plan view, four devtools pieces | Floating `UpdatesWindow` not built. Planning to Focus transition not ported. Devtools tuning panels (handles, hover, design variables, presets) not built. Responsive rules (docs/03 section 7) are written into components; unit tests (`AppShell`, `TopBar`, `Dock`) mock the breakpoint, but no test or baseline renders them at the tablet or phone size |
| 8. Scenarios and fidelity | partial | Playground master board with every registered type, a capability panel, jump menu, theme and accent switches; a Scenarios page with 7 fixture boards; a Gallery; a Two boards page | 19 jody-app screen scenarios were planned; none exists as a page of kit-composed app screens. `e2e/scenarios/` is empty, so `test:scenarios` passes with no tests (`--pass-with-no-tests`). No reference screenshots, no parity capture, no fidelity report (section 3). No compare view or full event log panel in the playground |
| 9. Hardening and 0.1.0 | partial | `README.md`, `FEATURE_MAP.md`, `CHANGELOG.md`, `docs/10-status.md`. axe runs on stories (`a11y: { test: 'error' }`) | No migration guide for jody-app. No accessibility sweep record, no performance pass, budgets not tightened. `npm run test:all` has not been run for this report, so "green from a clean checkout" is unverified. The `jody-kit-0.1.0.tgz` was not produced here |

## 2. In progress right now

`jody-kit/board/full` (`FullBoard`, `DockLayer`, `allWidgets`) is being written by another agent. On Dec 18, 2026 (PT) `src/board/full/` held `index.ts`, `FullBoard.tsx`, `DockLayer.tsx` and `widgets.tsx`, and the subpath was in `package.json` `exports`, `ENTRIES` in `vite.config.ts` and `LAYERS` in `scripts/check-src.mjs` (so the package has 25 JS subpaths once it ships). It has no story, no unit test and no e2e spec of its own; whether it typechecks, lints and builds is unverified. The playground was also being edited (`PlaygroundBoard.tsx` now uses `FullBoard`; the earlier `registry.tsx` and `layers.tsx` are gone). Re-check this section before relying on either.

## 3. Known gaps and deviations

Each item below was checked against the code on Dec 18, 2026 (PT).

### Not built or partial

- **Floating UpdatesWindow not built.** `src/surfaces/UpdatesPanel.tsx` is an in-flow panel (it has a compact prop "for floating windows") with no drag, no fixed position and no viewport clamp. jody-app's `settings/UpdatesWindow.jsx` is a 460 px draggable window (research 05). The host has to place the panel.
- **LinkCard gallery view approximated.** `src/widgets/cards/LinkCard.tsx` draws a pill, a gallery card and a compact row from the app's `tasks/Cards.jsx` `LinkCard`, but the app delegates to `links/LinkViews.jsx`, which the research did not read (docs/research/04b, line 295). Sizes and type in the gallery and compact views are therefore not matched to the app.
- **DataGrid keyboard reorder and resize.** Column reorder and resize run only from pointer handlers (`resizeCol`, and the header drag that calls `moveColumn`). The grid has arrow-key cell navigation and roving tabindex, but no key command moves or resizes a column.
- **DataGrid virtualization needs a fixed height.** `virtualize` ("auto" above 200 rows) windows rows from the scroll area's measured height (`ResizeObserver`); the prop's own doc says it needs a height on the grid, so a grid with no fixed height gets no useful window. 
- **Filters look is derived.** jody-app has filter chips only, no filter bar (docs/08 section 1, decision 7). `FilterBar`, `SortMenu`, `DateRangePicker` and `RangeSlider` are styled from existing tokens, so there is no reference to be faithful to.
- **Planning/Focus mode transition not ported.** `ModeSwitch` renders the segmented control and calls `onChange`. Nothing in `src/navigation` or `src/board` ports `focus/transition.js` (anchor, depth and reveal with a ghost of the board). docs/01 lists it as "PORT"; the app has to animate the change itself.
- **3D model formats other than OBJ untested.** `MODEL_FORMATS` is glb, gltf, stl, obj, ply. The story loads an `.obj` (`items-modelview`). The unit tests check format detection, the unsupported state for `fbx` and `usdz`, and the WebGL-failure state (named `.stl`, no file loaded). No test or story loads a glb, gltf, stl or ply.
- **Voice recorder never run on a real microphone.** `VoiceRecorder.test.tsx` and the story use a fake engine. `createMediaRecorder()` (the default engine, `getUserMedia` and `MediaRecorder`) has no test. Permission prompts, codecs and level metering are unverified.
- **Touch gestures unverified.** Pinch, long-press and tap code exists in `src/board/react/session.ts`; no unit or e2e test drives touch.
- **Golden fixtures, property tests, coverage and the matrix test do not exist** (phases 3 and 4 above).
- **Scenario pages, compare view, parity capture, fidelity report** (phase 8 above).
- **Handles engine against jody-app.** Unit tests check the kit's own behaviour; no recording of jody-app's engine exists to compare against.
- **Stroke and Sticker have no unit test**, and `ColorGrid`, `GridMenu`, `ChromeMenu` and several hooks have no direct test (FEATURE_MAP marks each as partial).

### Test and tooling decisions that affect trust

- **Contrast rule disabled on some stories.** White on the app's accent blue `#0B99FF` is 2.99:1 (AA needs 4.5:1), and faint text (`--ink-3` on the grey canvas) is 4.23:1. Both are the app's values, kept for fidelity. axe `color-contrast` is switched off, and only that rule, on these stories: `primitives-button`, `-iconbutton`, `-count`, `-emptystate`, `-listrow` (dimmed rows), `overlays-modal`, `-confirm`, `-alvoswap`, `foundations-stickypalette`, `board-handles` (pills), `items-containers-board`, `-frame`, `-links`, `-planning`, `items-notes-text-ink-and-stickers`, `-sticky`, `-stickybar`, `-sub-notes`, `widgets-data-brief`, `-cardframe`, `-meetings`, the Cards stories that use `stories/widgets/_cardsShared.tsx` and `widgets-cards-briefcard-variants`, and the settings, org, plan view and onboarding stories. Other stories run the rule.
- **`sample()` factories live in `src`, not `fixtures/`.** `src` may not import `fixtures/` (rule 4 in `scripts/check-src.mjs`), so each item and widget ships its own seeded, synthetic sample (`stickySample`, `sampleFrame`, `sampleWidgetData`, and so on, with their own small seeded generators). The same invented-data rule applies, but there are two seeded data sources (`src/**/samples.ts` and `fixtures/`) and they can drift. `jody-kit/fixtures` serves the stories, the playground and tests.
- **Reference screenshots of jody-app were never captured.** It needs jody-app's dev server, which regenerates two git-ignored files inside jody-app, so it waits for the owner's OK (JK-20). `npm run parity:capture` was never written. Fidelity rests on recorded class and token values, the token parity test, and review by eye.
- **Visual baselines are local macOS.** Only `e2e/components/button.spec.ts-snapshots/` has images (`*-darwin.png`, three projects). They will not match on Linux or in CI.
- **`npm run check:fixtures` and `check-src`.** `check:fixtures` and `check:alvo-swap` are part of `test:all`; `check-src` is part of `lint`.

### Deviations from jody-app (deliberate)

- The default interaction profile is `unified` (JK-13); `parity` reproduces today's per-type behaviour. Types that had no resize, dock or fold in the app get them.
- Focus rings use the accent colour, and `--focus` follows the accent (the only intentional token difference in the parity test).
- Checklist widget toggles when `onToggle` is passed (JK-43).
- Data widget item types are `widget` (generic, as in the app) plus `widget-<kind>`; the app has only `widget` with `data.kind`. Prefixed so they cannot collide with the `note` and `table` card types (JK-45).
- The brief card is a real widget (`brief`), with the app's mock type kept as `testcard`.
- Surfaces (settings, updates, org, onboarding, popup, plan view) are approximations built from kit primitives (JK-32).
- Lab "tabs inside a card" is not ported (D-91; a comment in `src/styles/board.css` says so).
- The calendar date picker's selected day is an ink fill, not an app colour; see JK-48 (open).

### Packaging

- `board/full` builds, packs and renders in the jody-stack consumer (headless, `allWidgets`, four items, no console errors).
- `npm run test:consumers` packs the kit and builds three sample apps (jody-stack pinned to jody-app's installed versions, React 19 with TypeScript, no Tailwind); see docs/06.
- `handles.css` moved from `src/board/handles` to `src/styles` so the preset and `styles.css` ship it (a CSS import in the JS had left a dangling `./handles.css` in the types and the rules out of every consumer's CSS).
