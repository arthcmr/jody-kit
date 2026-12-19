# 06. Testing and playground

How the kit is tested, and how you browse every component and scenario in the browser.

> Status, Dec 18, 2026 (PT): this doc is the plan. Parts of it are not built: golden fixtures, property tests, coverage thresholds, the matrix test, the performance checks, the Docker visual runner, `parity:capture`, `check:alvo-swap`, the docs gate script, most scenario pages and the compare view, event log and tuning panels in the playground. Each is marked below where it appears, and listed in [10-status.md](10-status.md).

## 1. The layers

| Layer | Tool | What it proves | Runs in |
| :-- | :-- | :-- | :-- |
| Unit tests | Vitest (jsdom for components, Node for core) | Logic, props, states, reducers, the pure board core, golden fixtures | Node |
| Story tests | Storybook 10 with the Vitest addon, in a real browser | Every story renders; interaction tests (`play` functions); accessibility checks with axe | Chromium |
| End-to-end | Playwright | Real pointer, touch and keyboard flows on the board and across components | Chromium, three device profiles |
| Visual | Playwright screenshots (tagged `@visual`) | Looks have not changed: components, widgets, scenarios, light and dark | Chromium, three device profiles |
| Scenarios | Playwright against scenario pages | jody-app's real screens, recreated with seeded data, work end to end | Chromium, three device profiles |
| Consumer | A script that packs and installs the module | The published package works in an app with jody-app's exact stack | Node plus Chromium |
| Package checks | publint, are-the-types-wrong, size-limit, dist scans | The package is well-formed, typed, within size budgets, CSP-safe, free of banned APIs | Node |

`npm run test:all` runs, in order: typecheck, lint, unit, stories, build, `lint:pkg`, `size`, `check:dist`, `build:storybook`, `build:play`, end-to-end, visual, scenarios, consumers. `check:fixtures` is not part of it. Scripts: `npm test` (unit project), `npm run test:stories`, `npm run test:e2e`, `test:visual` (`@visual`), `test:scenarios` (`@scenario`, passes with no tests today), `test:consumers`.

## 2. Unit tests

- One test file next to every source file that has logic. Components are tested for their states (loading, empty, error, ready), their callbacks and their keyboard behavior.
- **Ported tests.** jody-app has `node --test` suites for code that moves into the kit (geom, grid, docking, tabs, colors, designVars, typeIn, bootSnapshot, pack, steps, splits, cursor settings, preset files, formula, profile, urls, edge geometry, duration, planOps, the board store, safety core). They are converted to Vitest and kept, so existing expectations carry over.
- **Golden tests** for the handles engine and board core, recorded from the current implementation (04, section 9).
- **Legacy codec** round-trip tests: every item type goes `fromLegacyItem` then `toLegacyItem` and comes back identical.
- **Property tests** for the geometry that matters most (snapping, docking layout, split solver, flow layout): random seeded inputs, invariants such as "no two docked windows overlap" and "a split never produces a card below its minimum size".
- Coverage target: 90% lines on `board/core`, 80% elsewhere, reported, with core enforced. **Not wired**: `@vitest/coverage-v8` is installed, but no config or script sets it up.
- Golden tests, property tests and the legacy-codec round trip: only the codec tests (`board/compat/legacy.test.ts`) exist; golden and property tests are not built.

## 3. Storybook: stories, interaction tests, accessibility

- **One story file per component**, with a story per variant, size, tone and state. Every prop has a control.
- **Interaction tests** as `play` functions on the stories that have behavior: open and close, keyboard navigation, focus trap and return, typing, selection, drag within a component. They run in the Storybook UI (the Interactions panel, where you can step through them) and headless through the Vitest addon.
- **Accessibility checks** with `@storybook/addon-a11y` (axe) on every story, set to fail the test run on violations. Checked in light and dark.
- **Toolbar switches** on every story: theme (light, dark), accent (blue, orange), canvas (default, warm), viewport (desktop, tablet, phone), reduced motion, text direction.
- **Docs pages** generated from the TypeScript props, with a short usage note and a "where this came from in jody-app" line per component.
- Story groups follow the kit's modules: Foundations, Primitives, Forms, Filters, Overlays (which also holds CommandBar and Keys), Feedback, Navigation, Charts, Table, Chat, Board, Board chrome, Items, Widgets, Agent, Icons, Surfaces, Dev tools. There is no Scenarios group.
- The toolbar has theme, accent, canvas, motion and viewport (desktop, tablet, phone) switches; there is no text-direction switch.

## 4. Playwright: end-to-end and visual

Three projects, used by every Playwright suite:

| Project | Viewport | Input |
| :-- | :-- | :-- |
| desktop | 1440 x 900 | mouse and keyboard |
| tablet | 834 x 1194 | touch |
| phone | 390 x 844 | touch |

### End-to-end flows

Board flows run on the playground's fixture boards with real pointer events:

> Built: `e2e/board/board.spec.ts` (select, move and undo; wheel pan and zoom; drop into a Kanban column; two boards), `e2e/playground/master-board.spec.ts` (loads with every registered type, jump to a region, drag a sticky), `e2e/playground/shell.spec.ts` and `e2e/components/button.spec.ts`. The rows below that are not in those files, including the matrix test and all touch flows, are not built.

| Area | Flows |
| :-- | :-- |
| Canvas | pan, zoom at the pointer, fit, zoom limits, marquee select, multi-select, undo and redo |
| Move and resize | drag with safe area and push, snap, guides on Shift, resize from each edge and corner, Option from center, Shift proportional, minimum sizes |
| Link and group | join preview appears, drop links, group resize, seam resize, step out to ungroup, Cmd tear-off, Cmd seam break, one undo step each |
| Dock | drag to the edge, preview, dock, new column, reorder in the column, dock resize, undock by header |
| Drop-into | sticky into each Kanban column (Done fades it), link into Links, card into Section, note onto a calendar day, link card into Files, drag back out |
| Nesting | add steps, check them, progress updates, fold, reorder, drag a step out, delete the parent |
| Tabs | merge two widgets, switch, drag a tab out |
| Keyboard | every row of the keymap table in 04, context menu alternatives for link, dock and move-into |
| Touch (tablet, phone) | pan, pinch, tap select, long-press drag, handle resize, selection bar actions, bottom sheets |
| **The matrix test** | One parameterized suite iterates over **every registered widget type** and runs each capability the registry says it has. A new widget is covered the moment it is registered, and a type that claims a capability it cannot perform fails |

Component flows cover overlays (stacking, Escape order, focus), the command bar (search, async providers, recents), toasts (queue, undo), forms (validation, keyboard), the data grid (range select, copy and paste, edit, sort, resize columns) and chat (compose, stream, actions).

### Visual tests

- Screenshots of every component story, every widget in each state, and every scenario, in light and dark, on all three projects.
- Baselines are local for now: macOS, platform-suffixed (`*-darwin.png`), and only the Button story has any. The Docker runner described in earlier drafts was not built, so baselines will not match on Linux or in CI.
- Animations are frozen and the clock is fixed (Thursday, January 15, 2026, 9:41 am Pacific) so screenshots are deterministic.

### Fidelity against jody-app

"Keep the look exactly" needs a reference. `npm run parity:capture` (not written; no such script exists) would take reference screenshots of jody-app's real screens and compares the kit's scenario pages to them, reporting pixel differences per region. It only reads jody-app. Running jody-app's dev server regenerates two git-ignored files inside jody-app (`src/config.js`, `generated/kit-tokens.css`), so this step is **not run until you say so** (JK-20). Until then, fidelity is checked against exact class and token values recorded in the research reports and by side-by-side review in the playground.

## 5. Scenario pages

Scenarios recreate jody-app's real screens from kit components only, with seeded synthetic data. **Built so far:** a Scenarios page in the playground (`playground/pages/Scenarios.tsx`) with 7 small fixture boards from `fixtures/boards/scenarios.ts` (empty, notes, drop-in, linking, docking, dense, legacy). The 19 app-screen scenarios in the table below, their Storybook group, `e2e/scenarios/` specs and baselines do not exist yet.

| Scenario | Recreates |
| :-- | :-- |
| New tab, first run | Empty board, empty hint, "Set up my board" |
| New tab, working board | Top bar, dock, stickies with sub-notes, a Kanban, Links, a Section, linked brief cards, data widgets, minimap |
| Planning | Planning matrix, inbox, plan progress list |
| Focus | Focus mode with faded items, timer panel open |
| Docked sidebars | Links, Slack and a connector card docked left and right, one folded |
| Connected cards | Rows and columns of linked cards, a cross card, seam resize |
| Templates | Every template frame from the gallery |
| Tables and charts | A table card with formulas, its chart card, each chart type |
| Media and web | Image, video, audio, 3D model, a prompt node with arrows, a web window with device presets |
| Chat | Chat panel with history, a streaming reply, the send row in each autonomy mode |
| Command bar | Open with groups, async results, recents |
| Gallery | The plus gallery with all tabs |
| Settings | Each settings tab, a nested confirm dialog |
| Onboarding | All six steps |
| Organization | Org panel with members and the passphrase form |
| Popup | The toolbar popup |
| Error states | An item that crashed (dashed placeholder), a connector that failed, a widget loading |
| Heavy board | 500 items, for performance checks (pan and drag stay at 60 fps, measured) |
| Everything board | Every registered item and widget type on one board (section 6) |

### Seeded data, never real data

- `fixtures/` builds all data from a seeded pseudo-random generator, so every run produces the same people, companies, messages, links, numbers and dates.
- Names come from a fixed invented list. Emails use `example.com`. Links use `example.org` paths. Avatars are generated initials or gradients. Numbers are generated.
- The clock is fixed, so "Today, 9:41" is always the same.
- jody-app's mock content is not copied where it names real people. The brief card's rows become, for example, "Budget sign-off, from Maya in Finance".
- A test scans `fixtures/`, `stories/` and `playground/` for real-looking email domains, phone numbers, tokens and keys, and fails on a hit.
- `jody-kit/fixtures` is exported, so jody-app's own tests can use the same generators later.

## 6. Browsing it: Storybook and the playground

Two servers, both on ports that do not clash with jody-app (5390, 5391), alvo-kit (6106, 6107, 6118, 6119) or the other local projects.

| Command | URL | What you get |
| :-- | :-- | :-- |
| `npm run dev` | http://localhost:6206 | **Storybook.** Every component in isolation with controls, the Interactions panel, the Accessibility panel, docs |
| `npm run play` | http://localhost:6210 | **The playground.** The master board (the "everything board"), the scenarios page, a gallery, two boards, device frames |
| `npm run preview` | http://localhost:6207 and 6211 | The built versions of both (what Playwright tests) |

### The playground

A small Vite app inside the kit (not shipped in the package) built only from the kit's public imports, which makes it a second consumer in practice.

- **Everything board** (built as the Master board; `e2e/playground/master-board.spec.ts` checks that every registered type is on it). One large board with every registered item and widget loaded from seeded data, laid out in labeled sections by category (notes, containers, widgets, connectors, media, tables and charts, linked groups, docked panels). You can pan and zoom around it and try every interaction on every type.
- **Capability panel.** Built: select an item to see its capabilities, and switch the board between the `unified` and `parity` profiles. Toggling each capability live was not checked.
- **Tuning panel** (not built). The lab panels from `devtools` (handles, hover and hold, design variables), wired to the interaction settings, with preset save and load.
- **Scenario gallery.** Thumbnails of every scenario; click to open it full screen.
- **Device frames.** View any scenario at desktop, tablet or phone size, with touch emulation.
- **Switches.** Built: theme, accent, canvas, device frame (desktop, tablet, phone) and reduced motion. Not built: slow motion, show hit zones, show layer names.
- **Two boards.** A page with two independent boards side by side, proving there are no singletons.
- **Event log** (partly: the Scenarios page shows the last few messages; no full transaction log). Every transaction the board emits, so you can see exactly what would be written to the app's store.
- **Compare view** (not built; needs reference capture). A component next to its jody-app reference screenshot, once reference capture is approved.

The playground has its own tiny view switch. The kit itself still contains no router.

## 7. Consumer test: compatibility proven, not assumed

`npm run test:consumers` (`scripts/test-consumers.mjs`):

1. Builds the kit and runs `npm pack` to produce the real tarball.
2. For each sample app in `consumers/`, copies it to a temp folder, installs the tarball there, builds it, serves it and runs a Playwright smoke test.
3. Asserts on the installed tree and the built output.

| Sample app | Stack | Proves |
| :-- | :-- | :-- |
| `jody-stack` (the important one) | **jody-app's exact stack**: plain JS and JSX, ESM, React 18.3.1, Vite 6.4.6, `@vitejs/plugin-react` 4.7.0, Tailwind 3.4.19 with **two configs** (boot and full), PostCSS 8.5.33, autoprefixer 10.7.0, lucide-react 0.460.0, target `chrome120`, a boot entry that paints before React, lazy chunks for everything else | A JS app imports the kit unchanged, with the app's build setup |
| `react19-ts` | React 19, TypeScript strict, latest Vite | The types work for a TS consumer and the React 19 peer range is real |
| `no-tailwind` | React 18, no Tailwind, imports `jody-kit/styles.css` | The prebuilt CSS is complete |

Assertions for `jody-stack`:

| Check | How |
| :-- | :-- |
| Installs from the tarball with no missing peers | `npm install` exit code and `npm ls` |
| No TypeScript needed | The sample has no `typescript` package and no `tsconfig` |
| One copy of react, react-dom and lucide-react | `npm ls` |
| No `alvo-kit`, no `recharts` | `npm ls` |
| Every subpath in `exports` resolves and imports | A generated file imports each one |
| The 11 alvo symbols exist with the same names | Import check |
| The Tailwind preset loads in both configs; boot CSS contains only boot classes | Build output scan |
| Boot bundle within budget | gzip size of the boot entry compared to the budget from phase 0 |
| Lazy subpaths are separate chunks | Build manifest |
| CSP-safe | Served with `script-src 'self'; object-src 'self'` headers; the page works; dist scanned for `eval` and `new Function` |
| No network requests before first paint | Playwright request log |
| No banned APIs in the kit's dist | Scan for `fetch(`, `XMLHttpRequest`, `chrome.`, `indexedDB`, router packages |
| Smoke | The board renders, a card drags and resizes, a modal opens and traps focus, the command bar searches, a toast shows, dark mode switches |

The sample apps listen on ports 6218 (`jody-stack`), 6219 (`react19-ts`) and 6220 (`no-tailwind`).

## 8. Package and quality gates

| Gate | Tool | Fails when |
| :-- | :-- | :-- |
| Types | `tsc --noEmit` | Any type error |
| Lint | `npm run lint`: oxlint, `scripts/check-src.mjs`, prettier | Layering rule broken, a banned import or global, a hex color outside tokens, `dangerouslySetInnerHTML`, the string `alvo-kit` in `src/` |
| Package shape | publint, `attw --profile esm-only` | Bad `exports`, missing types |
| Size | `npm run size` (size-limit) | A subpath exceeds its gzip budget (only `primitives`, `tokens` and `fixtures` have explicit budgets; the rest use a 2 kB placeholder) |
| Dist scan | `npm run check:dist` | Banned API, eval, side effects at module top level |
| Swap check | not built as a script; `tests/alvo-swap` runs under `npm test`, and `scripts/test-consumers.mjs` checks the 11 symbols | An alvo symbol is missing (consumer test, with `STRICT_ALVO=1`) |
| Fixture scan | `npm run check:fixtures` | Real-looking personal data in fixtures, stories or playground |
| Docs | not built | (planned: a component missing from `FEATURE_MAP.md`, or without a story or test) |

## 9. Performance checks

None of these exist yet (no frame-time test, no render-count profiler test, no boot painter timing); `docs/size-baseline.md` holds the sizes the budgets will come from.

- Frame time while panning and dragging on the heavy board (500 items), measured in Playwright with tracing; budget 16.7 ms at the 95th percentile on desktop.
- React render counts during a drag: siblings of the dragged item must not re-render (asserted with a profiler wrapper in tests).
- Boot painter time on a 200 KB snapshot.
- Bundle sizes per subpath, tracked in a table in the repo so regressions show in review.
