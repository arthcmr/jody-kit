# 08. Decisions and assumptions

You asked me to make good assumptions and not block. Every assumption is recorded here with its reason and the alternative, so any of them can be reversed before the build. IDs are `JK-nn`. All dated Dec 18, 2026 PT.

## 1. Seven decisions worth your attention

These change what users see or how wide the build is. Each has my recommendation; the plan is written as if you accept it.

### 1. Default interaction profile: unified (JK-13)

**Recommended: yes.** In the kit's default profile every card type gets every applicable capability (resize, link and group, fold, dock, drop-into, sub-items). The `parity` profile reproduces today's per-type behavior exactly and stays available.
**Why it matters:** this is the core of what you asked for, but it means cards in jody-app will gain behaviors they do not have today (a table card can dock, a link card can hold sub-notes).
**Alternative:** default to `parity` and switch types on one at a time.

### 2. Stickies do not link by default (JK-15)

**Recommended: keep them out, make it a setting.** Stickies are deliberately excluded from linking in the app today (`CONNECTABLE` in `lab/glueBase.js` leaves them out), and D-91 kept the sticky dots in the lab. The capability is built and can be turned on with one setting.
**Alternative:** stickies link like any card in the unified profile.

### 3. Sub-items on any card, one level deep (JK-14)

**Recommended: yes to any card, depth 1 by default, depth configurable up to 3.** The notes and sub-notes model (progress bar, checkboxes, connector line, fold) becomes available under any card, using the same visuals.
**Alternative:** keep nesting for stickies only.

### 4. Tabs: on for widgets, opt-in for other cards (JK-17)

**Recommended as stated.** The widget tabs system (D-33) becomes the single tabs capability. The lab's separate "tabs inside a card" experiment is disabled in the app and never rendered; it is not ported.
**Alternative:** turn tabs on for every card in the unified profile.

### 5. Small visible changes (JK-11, JK-26, JK-34)

The plan keeps looks the same, with these exceptions. Each can be reverted individually.

| Change | Why |
| :-- | :-- |
| Focus rings appear on every interactive element, in the accent color | Accessibility. Today about 14 inputs have `outline-none` and kit controls show an ink ring because `--focus` was never set |
| Links shows a highlight and an insertion line while you drag over it | The one gap in the Links gold standard; it uses the Kanban highlight |
| Every drop target shows the Kanban-style tint, ring and pill | Consistency (Section and Archive show nothing today) |
| The popup shell uses the accent token (blue by default) | The popup is still orange `#FF5B14` while the board moved to blue in D-31. Orange remains available through `data-accent` |
| Menus get arrow-key navigation, dialogs trap focus | Accessibility; no visual change |

### 6. Reference screenshots of jody-app need your OK (JK-20)

**Recommended: approve it.** To prove "the look is exactly the same" by pixels, the kit needs screenshots of the real app. Capturing them means running jody-app's dev server, which regenerates two git-ignored files inside jody-app (`src/config.js` and `generated/kit-tokens.css`). That is a write inside jody-app, so I will not do it without your say-so. Without it, fidelity is checked against exact recorded values and by eye in the playground.

### 7. Scope beyond what the app has today (JK-12, JK-33)

**Recommended: build them.** For the library to be complete, the plan adds components jody-app does not have yet, all styled from existing tokens:

| Added | Reason |
| :-- | :-- |
| `BriefCard` as a real widget | The "3 things need you" card is a mock item today ("not part of Jody"). It becomes a data-driven widget and the reference for interaction tests |
| `Tooltip`, `Combobox`, `DateField`, `TimeField`, `DateRange`, `RangeDual`, `ProgressRing`, `Breadcrumbs` | Common needs with no current implementation |
| `BarChart` (grouped, stacked), `Donut`, legends, tooltips, table fallbacks | The app has four chart types, one series each |
| `FilterBar`, `FilterMenu`, `SortMenu`, `useFilters` | You asked for filters; the app only has chips |
| DataGrid: sticky header, virtualization, column reorder, filter row | Missing in `Grid.jsx` |
| Kanban: add, remove and rename columns | Missing today |
| Toast tones, queue and `aria-live` | The app's toasts have no variants |
| Touch gestures and the keyboard map on the board | The app has neither |
| Off-screen culling | The app renders every item always |

**Alternative:** build only what exists and list the rest as suggestions.

## 2. Packaging and stack

| ID | Decision | Reason | Alternative |
| :-- | :-- | :-- | :-- |
| JK-01 | One package, `jody-kit`, with subpath imports. No catch-all root entry | Mirrors alvo-kit (so the swap is a name change), one version to manage, tree-shaking by subpath | A multi-package workspace (`@jody-kit/core`, `/react`, ...): more overhead for one consumer |
| JK-02 | TypeScript source; ESM-only JavaScript plus `.d.ts`; no CommonJS | The app is ESM on Vite. One format avoids the dual-package hazard | Dual ESM and CJS |
| JK-03 | No router in the kit; navigation through callbacks, `href` and `renderLink` | You required it, and jody-app has no router to match | None |
| JK-04 | No chart library. Charts are hand-drawn SVG, extended | "Match the chart library" means matching none; it also keeps zero runtime dependencies and the boot budget | Adopt recharts as alvo-kit does: heavier, and a new dependency for the app |
| JK-05 | Zero runtime dependencies. react, react-dom and lucide-react are peers; tailwindcss and three are optional peers | jody-app's rule 9 (dependency-light) and removal of the duplicate lucide copy | Bundle lucide icons into the kit |
| JK-06 | Styling through a Tailwind 3 preset plus utility classes in components, scanned by the consumer's Tailwind. A prebuilt `styles.css` as the secondary option | It is how jody-app consumes alvo-kit today and it works with the boot and full config split | Prebuilt CSS only: breaks the boot CSS split |
| JK-24 | TypeScript 5.9.3, Storybook 10.6.x, Vitest 5.1.x | Proven in alvo-kit; compatible with Vite 6.4.6 by peer ranges | TypeScript 7, Storybook 11 (both viable later) |
| JK-28 | jody-kit is its own git repository, like alvo-kit and jody-app. Not initialized until you approve the plan; nothing is committed without you asking | Your workspace keeps one repo per project | A folder inside jody-app |
| JK-35 | The kit targets jody-app at commit `ae1e4cd` (Dec 18, 2026, which includes D-91 and D-92) | A fixed reference point; a drift check lists later changes | Track the working tree continuously |

## 3. Design system

| ID | Decision | Reason | Alternative |
| :-- | :-- | :-- | :-- |
| JK-07 | Keep both token families with today's names and values in one `tokens.css` | Path-only swap; app code that stays keeps reading the same variables; no visual change | Rename to one semantic set now: cleaner, but forces edits across jody-app at integration (listed as a later suggestion) |
| JK-08 | Kit classes use the `jk-` prefix, with a `jd-*` alias sheet for migration | Avoids two definitions of `.jd-btn` drifting apart while both exist | Keep `jd-` names in the kit |
| JK-09 | Every component works without a provider | jody-app mounts none today | Require a root provider |
| JK-10 | Browser storage only through a `storage` adapter prop, default in-memory. One exception: `CommandBar` recents default to `localStorage` under `jodykit.commandbar.recent`, as alvo-kit does under its own key | Keeps the kit free of hidden persistence while matching current command bar behavior. Recents reset once at the swap | Carry over the old key name |
| JK-11 | Focus ring is the accent color and always visible on keyboard focus | Accessibility; matches what the design doc already says | Keep ink rings |
| JK-26 | Accent is Jody blue `#0B99FF` by default (D-31). Orange is the `data-accent='orange'` variant. No component hard-codes a brand color | The code is blue; the docs and the popup lag behind | Orange default |
| JK-27 | Visual baselines are generated in the Playwright Docker image | alvo-kit's Linux-only baselines do not match on a Mac | Per-platform baselines committed twice |
| JK-36 | Known color mismatches are preserved (two dark surfaces, three blues, five reds) and listed in the fidelity report | You asked for exact fidelity; unifying them changes pixels | Unify now |
| JK-37 | Squircle corners (`corner-shape: squircle`, D-74) ship in the preset, on by default | The app applies it globally today | Leave it to the app |

## 4. Board

| ID | Decision | Reason | Alternative |
| :-- | :-- | :-- | :-- |
| JK-13 | Two profiles, `unified` default and `parity` | See section 1 | |
| JK-14 | Generic nesting, depth 1 default | See section 1 | |
| JK-15 | Stickies link is opt-in | See section 1 | |
| JK-16 | Section membership stays geometric (a card is in a section when its middle is inside), with the highlight added | Sections behave as today; reparenting would change drag behavior | Sections own their children |
| JK-17 | One tabs capability from widget tabs; lab card tabs dropped | See section 1 | |
| JK-18 | Touch support is additive: pan, pinch, tap, long-press drag, large handles on the selection | You asked for tablet and phone tests; the engine disables handles on touch today | No touch on the board |
| JK-19 | Keyboard map adds nudge, resize, select all, duplicate, link, unlink, zoom, item focus order | Accessibility and completeness; none exist today | Keep the current shortcut list only |
| JK-21 | The kit talks to a `BoardStore` interface; a legacy codec maps today's field names. No data migration | jody-app keeps its persistence, sync and live sharing untouched | Change the app's stored format |
| JK-22 | Gestures are transient; one transaction on release | Removes per-frame store writes; one undo step per gesture | Keep per-frame writes |
| JK-23 | The handles engine stays imperative, split into a pure core and an overlay renderer | It is fast because it avoids React; a rewrite as hooks risks the feel | Rewrite as React components |
| JK-30 | Docking is available to every card type in the unified profile, at 420 wide | You named docking as something a new widget should get easily | A curated list |
| JK-31 | One fold capability with two looks kept (`header` for widgets, `bar` for cards) | No visual change | One look for all |
| JK-34 | The Kanban Done column is marked by a column property, not by matching the label "done" or "shipped" | Renaming a column should not change behavior. Existing boards map through the codec | Keep label matching |
| JK-38 | Settings values come from `TUNED` in `lab/labState.js`, not `BOARD_LAB.md` | The doc contradicts itself on several values; the code is what ships (D-91) | |
| JK-39 | Rotation stays a per-widget choice; the planning matrix stays a custom zone widget | Unifying them adds risk for no user benefit | |
| JK-40 | The minimum size conflict for Section (240x160 in `ZoneHandles`, 160x120 in the engine's `KIND`) resolves to 240x160 | It is the value users hit when resizing a section by its edges today | 160x120 |

## 5. Scope

| ID | Decision | Reason | Alternative |
| :-- | :-- | :-- | :-- |
| JK-12 | The test card becomes `BriefCard`, a real widget | See section 1 | |
| JK-25 | Lab and design tooling ships in `jody-kit/devtools`. The recorder, page ink and the content script stay in the app | They are bound to extension APIs or run in other sites' pages | Port the content script UI to a kit web component (a later suggestion) |
| JK-29 | The Slack card is built on `ConnectorCard` with a Slack preset | It is a near-duplicate of the connector card with its own 315 lines | Keep two components |
| JK-32 | Settings, updates, org, onboarding, popup and the legacy plan view are approximated from kit primitives | You allowed it | Pixel-match them too |
| JK-33 | Components beyond what exists are added for completeness | See section 1 | |
| JK-41 | File parsing (xlsx, docx), link preview fetching, model calls, auth, connectors, sync and the task engine stay in the app | They are data and platform logic, and the kit must not fetch | |
| JK-42 | Fixtures replace any real names in jody-app's mock content with invented ones | You asked for synthetic data only | |
| JK-43 | Checklist widget becomes interactive when `onToggle` is passed | It is read-only today, which is the odd one out among list widgets; behavior is unchanged if the prop is absent | Keep read-only |

## 6. Open questions that do not block

Answers improve the result but I have a working assumption for each.

| # | Question | Assumption |
| :-: | :-- | :-- |
| 1 | Is the Design area (third mode) user-facing or internal? The research could not confirm | Internal; its chrome goes to `devtools` |
| 2 | D-91 says sticky dots (ports) stay in the lab, but `Board.jsx:1230` renders them and `stickyPorts` is on in the tuned defaults | The code wins: ports are on for stickies |
| 3 | Do the kpi, progress, links and table data widgets have live data sources? `shared/tools/widgets.js` fills only 8 of 12 | Render from props either way |
| 4 | Is the legacy `voice` card still on real boards? | Ported, low priority |
| 5 | Is `@fontsource/inter` or `instrument-serif` still used anywhere? `var(--font-serif)` is referenced but never defined, so the chat empty state falls back to Georgia | The kit defines `--font-serif` with the same fallback so nothing changes; flag for you |
| 6 | Should jody-kit be published to a registry, or stay a local `file:` dependency and tarball? | Local for now, publishable later (name availability on npm not checked) |
| 7 | Phone support for the board: is the list view an acceptable default on small screens? | Yes, with the canvas one tap away |

## 7. Findings you may want to act on in jody-app

Not part of the kit; noticed during research.

- `docs/DESIGN_SYSTEM.md` section 2 overstates what comes from alvo-kit and still says the brand is orange and that toasts are top-center (they are at the bottom).
- `anim-fade-in` is undefined, so the Settings sheet has no entry animation. `Tip` in `Dock.jsx` is never used.
- `PlusMenu` and `AvatarMenu` close on bubble-phase clicks, so clicking the board does not close them.
- Template sizes in `templates.js` (`w`, `h`) are dead values, overwritten by `sizeFor` at load.
- `fbx` and `usdz` files are classified as 3D models but fail to load.
- `SECURITY.md` says `object-src 'none'` while the manifest says `'self'`. `npm run lab` and `npm run supabase:start` are documented but do not exist. The README says `../../alvo-kit`; `package.json` says `../alvo-kit`.
- Playwright is not installed on this machine, so jody-app's `perf` and `e2e` scripts cannot run here as written.
- Neither the handles engine nor the Jody cursor checks `prefers-reduced-motion`.

## 8. Decisions made during the build

Added Dec 18, 2026 (PT), after the code was written, continuing the numbering. Each records what the code does now. Status of the work they refer to is in [10-status.md](10-status.md).

| ID | Decision | Reason | Alternative |
| :-- | :-- | :-- | :-- |
| JK-44 | `sample()` factories are self-contained seeded data inside `src` (`src/items/*/samples.ts`, `src/widgets/*/samples.ts`), not imports of `fixtures/` | `scripts/check-src.mjs` forbids `src` importing `fixtures/` (rule 4), and `fixtures/` is its own subpath (`jody-kit/fixtures`) built from public imports, so layering would loop. Each def can still seed a board by itself (`def.sample(seed)`) | Move the generators into `src` and have `fixtures/` re-export them: one data source, but the generators would ship inside every subpath that uses a sample. Cost today: two seeded data sources that can drift |
| JK-45 | Data widget item types carry a `widget-` prefix (`widget-list`, `widget-kpi`, `widget-table` ...), next to the generic `widget` type that takes its renderer from `data.kind` | The app's task cards already own `note` and `table` (and `brief`), so unprefixed names would collide in one registry. `table` and `viz` stay as the table and chart card types, as in the app | Name the card types differently (breaks the legacy codec) or ship only the generic `widget` type |
| JK-46 | Chrome pieces (top bar, dock, sidebars, gallery, mini map, selection bar) take app components through props and render slots (`TopBar` `start`, `center`, `end`, `account`; `AppShell` `topBar`, `leftSidebar`; `Dock` `renderGallery`; `NavLink` `renderLink`). A batteries-included layer, `jody-kit/board/full`, composes them with the full widget registry (`allWidgets`), `FullBoard` and `DockLayer`. The layer is in progress: `src/board/full/` has `FullBoard`, `DockLayer` and `allWidgets`, with no story or test yet | The chrome must not import the app's data or routing; apps that want their own layout use the pieces, apps that want a working board in one import use `full`. It also removes the glue the playground wrote by hand (`withLinkTiles`) | Bake the app's components into the chrome (breaks the no-fetch, no-router rule) or ship no composed layer |
| JK-47 | Board items render as `role="group"` with `aria-roledescription` "card" and the selection in the label (`"<name>, selected"`) rather than `aria-selected` or `option` | The board is a free canvas, not a listbox or grid, so `aria-selected` is not valid on a group; the state in the label is read when the item gets focus (not tested with a screen reader). One roving tab stop (`tabIndex` 0 on the focused item, -1 on the rest) | `role="listbox"` and `option` (implies a linear list and arrow-key navigation the canvas does not have) |
| JK-48 | **Open.** The selected day in the date picker (`MonthGrid` in `jody-kit/forms`) is an ink fill (`bg-inkp`, `text-panel`); today is an accent outline with `text-acc-ink`. The board's `Calendar` item draws today as a red fill (`reds.today`) and its drop highlight in the accent. Which of these the app's own colour is, and whether `MonthGrid` should follow it, is not decided | The app has no date picker to copy; the Calendar item is the nearest reference and it uses a different colour for a different meaning. | Accent fill for the selected day (white on `#0B99FF` is 2.99:1, the known contrast issue), or the Calendar's red |
| JK-49 | Each chart has one keyboard tab stop (`useChartNav`: `tabIndex` 0 over the plot, arrow keys, Home, End and Escape move between positions), not one stop per point | A line chart with 90 points would otherwise cost 90 tabs. Focus selects the first position and the chart announces the value; `ChartTable` is the screen-reader fallback | One stop per series, or per point with roving tabindex |
