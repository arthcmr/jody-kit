# 07. Build plan

The order of work after you approve the plan, what each phase delivers, how it is accepted, and which model does which part. Nothing in this doc has started.

## 1. Principles

1. **Prove the pipeline before the components.** Phase 0 ships one button through the whole chain (build, types, pack, install in the jody-stack sample, Storybook, Playwright). Every later phase adds to a pipeline that already works.
2. **The importable module exists from phase 0.** `npm pack` produces an installable tarball at the end of every phase, so integration can start as soon as a phase is useful.
3. **Capture before rewriting.** Golden fixtures of the current board engine are recorded before any engine code is ported.
4. **Every component is finished when it lands.** No "tests later".
5. **jody-app is read-only throughout.** The kit reads its source for reference and for golden capture. It never writes there.
6. **Docs move with the code.** `FEATURE_MAP.md` and `CHANGELOG.md` in the kit are updated in the same change.

### Definition of done for a component

- TypeScript source with documented props, following the conventions in 03, section 5.
- States covered: loading, empty, error, ready (where it shows data).
- Unit test. Story file with every variant and state. Interaction test where it has behavior. Accessibility check passes in light and dark.
- Visual baselines on desktop, tablet and phone.
- Row in `FEATURE_MAP.md` with its jody-app source files.
- Within its subpath's size budget.

### Definition of done for a widget

Everything above, plus: declared with `defineWidget`, no interaction code inside, passes the matrix test for every capability it declares, placed on the everything board, and present in at least one scenario.

## 2. Phases

### Phase 0. Scaffold and pipeline

| Deliver | Detail |
| :-- | :-- |
| Repository | `package.json`, `exports` map, TypeScript config, Vite 6 library build with `preserveModules`, `tsc` declarations, oxlint and prettier, `.nvmrc` |
| Tooling proven together | Vite 6.4.6 + plugin-react 4.7.0 + Vitest 5 + Storybook 10 + Playwright on this machine. Fallback to Vitest 4 if needed |
| Storybook on 6206, playground shell on 6210 | With theme, accent and viewport switches |
| Playwright | Three projects, Docker runner for visual baselines |
| Consumer test | The three sample apps, the pack-and-install script, all assertions wired (most trivially passing) |
| One component end to end | `Button`, through every gate |
| Baselines measured | jody-app's current boot bundle and chunk sizes read from `extension/dist`, recorded as the size budgets |
| Lint rules | Layering, banned imports and globals, no hex outside tokens |

**Accept:** `npm run test:all` is green; the tarball installs in `jody-stack` and renders the button.

### Phase 1. Foundations

Tokens (both families, light and dark, accent and canvas variants), the Tailwind preset, component CSS, the `jd-*` alias sheet, theme helper, design variables, type scale, motion tokens, icons and brand marks, internal hooks (focus trap, focus return, scroll lock, presence, ids, media queries, outside press).

**Accept:** preset snapshot matches alvo's preset output for the classes jody-app uses; token values match jody-app's `styles.css` and generated tokens exactly (a test compares them, read-only); a Foundations section in Storybook shows every token.

### Phase 2. Primitives, forms, overlays, feedback, command bar

Everything in inventory sections A2, A3, A5, A6 and the command bar, including the 11 alvo-compatible symbols and their subtle behaviors.

**Accept:** the swap check reports 100%; the swap fixtures pass; the jody-stack consumer has no alvo-kit, recharts or second lucide.

> **Milestone 1: alvo-kit is replaceable.** jody-app could switch its six importing files, preset and tokens to jody-kit at this point.

### Phase 3. Board core and golden capture

The golden capture harness and fixtures. Then `board/core`: geometry, camera math, grid, snapping and guides, glue, splits, docking, drop resolution, nesting layouts, tabs, placement and packing, clipboard codec, settings schema, hit testing, resize solver, the legacy item codec, the reference store.

**Accept:** all ported unit tests pass; every golden fixture is reproduced exactly; 90% line coverage on core; core runs in Node with no DOM.

### Phase 4. Board and handles

`Board`, camera, grid, culling, `BoardItem`, the pointer session, selection and marquee, the handles and cursors overlay, move with drag assist, resize, link and ungroup with the join preview, dock with the dock preview, drop-into with highlights, nesting, tabs, fold, ports and arrows, keyboard, touch, minimap, boot painter, agent cursor, context menu and selection bar generation, item error boundaries.

Built against the brief card and a plain test widget first, since the brief card is the reference for hover, link and resize.

**Accept:** the matrix test passes for the reference widgets in both profiles; board end-to-end flows pass on desktop, tablet and phone; frame-time budget met on the heavy board; two boards on one page work.

### Phase 5. Items and widgets

All board items (A12) and all widgets and cards (A13), each declared through the registry. Order: stickies and sub-notes, Section, Kanban and templates, Links, the 12 data widgets and `CardFrame`, connector and Slack cards, task cards, calendar, doc and media cards, prompt node, web window, table and chart cards, matrix, archive, 3D view.

**Accept:** every type passes the matrix test for its declared capabilities; visual baselines for every type and state; the everything board loads them all.

### Phase 6. Charts, tables, filters, chat

Chart set, `DataGrid` with its extensions, formulas, chart picking, filter components and `useFilters`, chat panel parts and the send row.

**Accept:** done criteria for each; data grid end-to-end flows; chart accessibility fallbacks present.

### Phase 7. Navigation and app surfaces

`AppShell`, TopBar and its parts, page switcher, Dock, Gallery (generated from the registry), sidebars and `DockPanel`, Inspector, timer panel, list view, plan pages panel, shortcuts modal, avatar menu. Then the approximated surfaces: settings, updates, org, onboarding, popup, plan view. Then devtools.

**Accept:** responsive rules from 03, section 7 verified on all three device profiles.

### Phase 8. Scenarios and fidelity

All scenario pages with seeded data, their end-to-end tests and visual baselines. The everything board with the capability, tuning and event-log panels. Reference capture and the fidelity report against jody-app, if approved (JK-20).

**Accept:** every scenario passes on desktop, tablet and phone; the fidelity report lists every known difference with a reason.

### Phase 9. Hardening and 0.1.0

Full accessibility sweep, performance pass, size budgets tightened, docs site in Storybook complete, `README.md`, `FEATURE_MAP.md`, `CHANGELOG.md`, a migration guide for jody-app (the detailed version of 05, section 5, and the board adoption steps), final `npm pack`.

**Accept:** `npm run test:all` green from a clean checkout; tarball `jody-kit-0.1.0.tgz`.

> **Milestone 2: jody-kit is complete.** jody-app can adopt the rest area by area, starting in the `parity` profile.

## 3. Dependencies between phases

```
0 -> 1 -> 2 (Milestone 1)
          |
          +-> 3 -> 4 -> 5 --+
          |                 +-> 7 -> 8 -> 9 (Milestone 2)
          +-> 6 ------------+
```

Phase 6 can run alongside 3 to 5 since it depends only on phase 2. Within phase 5, widgets are independent of each other once `CardFrame` exists.

## 4. Who does what

Same split you asked for in the planning work: the strongest model for architecture and for the parts where a subtle mistake is expensive, faster models for the wide, repetitive parts.

| Work | Model | Why |
| :-- | :-- | :-- |
| Architecture, the registry and store contracts, the pointer session, the handles engine port, review of every phase, final integration of each phase | Fable 5.2 (lead) | Order-sensitive, high-risk, defines contracts others build against |
| Board core modules from golden fixtures, overlay stack and focus management, data grid, drop and nesting protocols, complex widgets (Links, Kanban, sticky with sub-notes, connector card) | Opus 5.5 | Needs careful reasoning against a spec, well-bounded by tests |
| Primitives, forms, filters, charts, simple widgets, stories, interaction tests, fixtures, scenario pages, visual baselines, docs rows, ported unit tests | Sonnet 5.5 | High volume, clear patterns, each checked by the gates |
| File mapping, class and token extraction from jody-app, coverage audits | Sonnet 5.5 | Read-only lookups |

Each delegated unit gets: the relevant research report sections, the component conventions, the done criteria, and one finished component as the pattern to follow. The lead reviews every unit against the gates before it merges.

## 5. Risks

| Risk | Likelihood | Effect | Mitigation |
| :-- | :-- | :-- | :-- |
| The handles engine port changes feel or visuals | High | The best interactions get worse | Golden fixtures before porting; keep it imperative; port module by module with the old path as reference; visual tests of the overlay in each state |
| Unified capabilities expose cases the app never hit (a rotated card in a dock, a folded card in a Kanban cell) | Medium | Odd behavior on new combinations | The matrix test exercises every type against every capability; `caps` can exclude combinations per item; the `parity` profile is always available |
| Transient gestures break app code that reads positions mid-drag | Medium | Minimap or live sharing lags during drags | The `onGesture` stream; documented in the migration guide |
| Boot budget exceeded once the board comes from the kit | Medium | jody-app's perf gate fails at integration | Budgets measured in phase 0, enforced per subpath from then on; the jody-stack consumer has a boot entry and a size assertion |
| Toolchain combination misbehaves (Vitest 5 or Storybook 10 on Vite 6) | Low to medium | Lost time in phase 0 | It is the first thing proven; fallbacks named (Vitest 4, Storybook 11) |
| Fidelity drift across about 150 ported files | Medium | Small visual differences accumulate | Exact values from the research reports; visual baselines per component; the fidelity report in phase 8 |
| jody-app keeps changing while the kit is built (the board lab was tuned as recently as Dec 16 and D-92 is from Dec 18) | High | The kit matches an older app | Record the jody-app commit the kit targets (`ae1e4cd` today; now `12424b6`, JK-35); a `npm run check:drift` script diffs the mapped source files against that commit and lists what changed |
| The app's legacy fields do not round-trip through the codec | Low | Data loss at integration | Round-trip tests on every type; the app's adapter can be tested against real exported boards by the developers before switching |
| Scope: the plan is large | Medium | It takes long to reach a usable state | Milestone 1 lands early and is independently useful; every phase ends with an installable tarball |

## 6. What you get at each milestone

| Point | You can |
| :-- | :-- |
| End of phase 0 | Open Storybook on 6206 and the playground on 6210; install the tarball in a test app |
| Milestone 1 (end of phase 2) | Remove alvo-kit from jody-app |
| End of phase 4 | Try every board interaction on the reference card in the playground, in both profiles, on desktop and touch |
| End of phase 5 | Browse the everything board with every widget |
| Milestone 2 (end of phase 9) | Adopt the kit across jody-app |
