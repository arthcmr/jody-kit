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
| JK-35 | The kit targets jody-app at commit `12424b6` (Dec 18, 2026 PT, which includes D-93 to D-123). The first cut targeted `ae1e4cd` (D-91 and D-92) | A fixed reference point; a drift check lists later changes | Track the working tree continuously |

## 3. Design system

| ID | Decision | Reason | Alternative |
| :-- | :-- | :-- | :-- |
| JK-07 | Keep both token families with today's names and values in one `tokens.css` | Path-only swap; app code that stays keeps reading the same variables; no visual change | Rename to one semantic set now: cleaner, but forces edits across jody-app at integration (listed as a later suggestion) |
| JK-08 | Kit classes use the `jk-` prefix, with a `jd-*` alias sheet for migration | Avoids two definitions of `.jd-btn` drifting apart while both exist | Keep `jd-` names in the kit |
| JK-09 | Every component works without a provider | jody-app mounts none today | Require a root provider |
| JK-10 | Browser storage only through a `storage` adapter prop, default in-memory. One exception: `CommandBar` recents default to `localStorage` under `jodykit.commandbar.recent`, as alvo-kit does under its own key | Keeps the kit free of hidden persistence while matching current command bar behavior. Recents reset once at the swap | Carry over the old key name |
| JK-11 | Focus ring is the accent color and always visible on keyboard focus | Accessibility; matches what the design doc already says | Keep ink rings |
| JK-26 | Accent is Jody blue `#0B99FF` by default (D-31). Orange is the `data-accent='orange'` variant. No component hard-codes a brand color | The code is blue; the docs and the popup lag behind | Orange default |
| JK-27 | Visual baselines are generated in the Playwright Docker image. Linux baselines (`*-linux.png`, 171: 3 for the button spec and 168 for the visual spec) sit beside the macOS ones (`*-darwin.png`, the same 171); the Linux set was made with the workspace's Chromium 158, not the Chromium the installed Playwright expects, so it may need regenerating in the Docker image | alvo-kit's Linux-only baselines do not match on a Mac | Per-platform baselines committed twice (which is now what the folder holds) |
| JK-36 | Known color mismatches are preserved (two dark surfaces, three blues, five reds) and listed in the fidelity report | You asked for exact fidelity; unifying them changes pixels | Unify now |
| JK-37 | Squircle corners (`corner-shape: squircle`, D-74) ship in the preset, on by default | The app applies it globally today | Leave it to the app |

## 4. Board

| ID | Decision | Reason | Alternative |
| :-- | :-- | :-- | :-- |
| JK-13 | Two profiles, `unified` default and `parity` | See section 1 | |
| JK-14 | Generic nesting, depth 1 default | See section 1 | |
| JK-15 | Stickies link is opt-in | See section 1 | |
| JK-16 | Section membership stays geometric (a card is in a section when its middle is inside), with the highlight added. A card dropped in from outside is placed in the first free spot lined up with what is already there, and what is inside never moves (D-96, D-99, D-100). On by default (`organizeOnDrop`) | Sections behave as today; reparenting would change drag behavior. The drop-in rule is the app's, and the setting lets a host turn it off | Sections own their children; repack everything on every drop (what D-96 did before D-99 and D-100) |
| JK-17 | One tabs capability from widget tabs; lab card tabs dropped | See section 1 | |
| JK-18 | Touch support is additive: pan, pinch, tap, long-press drag, large handles on the selection | You asked for tablet and phone tests; the engine disables handles on touch today | No touch on the board |
| JK-19 | Keyboard map adds nudge, resize, select all, duplicate, link, unlink, zoom, item focus order | Accessibility and completeness; none exist today | Keep the current shortcut list only |
| JK-21 | The kit talks to a `BoardStore` interface; a legacy codec maps today's field names. No data migration | jody-app keeps its persistence, sync and live sharing untouched | Change the app's stored format |
| JK-22 | Gestures are transient; one transaction on release | Removes per-frame store writes; one undo step per gesture | Keep per-frame writes |
| JK-23 | The handles engine stays imperative, split into a pure core and an overlay renderer | It is fast because it avoids React; a rewrite as hooks risks the feel | Rewrite as React components |
| JK-30 | Docking follows the app's rule (D-94, D-97): any card docks except stickies and anything that carries cards (sections, templates, the calendar, the planning matrix, the Archive), lines, stickers and children. Width is the user's own size (`item.dock.w`), else the type's declared width (Links 420, Slack and connector cards 360), else the card's own width clamped to 280 to 480 (`dockWidthFor`). At most two columns, both sides together (`DOCK.maxCols`). Docked windows stay resizable, 260 to 560. One exception: text items and pen drawings (`text`, `stroke`) do not dock in the kit, because their widget definitions declare no `dock` capability, although the app's `canDockItem` lets them dock (the app's list excludes only stickies, sections, templates, the calendar, the planning matrix, the Archive, connector lines and stickers). The kit's parity table (`PARITY_TABLE`, `DOCKABLE_TYPES`) follows the app and lists both as dockable. Whether the kit should dock them too is a question for the owner. Superseded: every card type at 420 wide | You named docking as something a new widget should get easily, and a card's own capability declares it (`dock`), so a new widget needs no list. The rule is the app's, so the kit and the app do not disagree about what docks | A curated list; every card at 420 (the earlier rule, which docked stickies and zones) |
| JK-31 | One fold capability with two looks kept (`header` for widgets, `bar` for cards) | No visual change | One look for all |
| JK-34 | The Kanban Done column is marked by a column property, not by matching the label "done" or "shipped" | Renaming a column should not change behavior. Existing boards map through the codec | Keep label matching |
| JK-38 | Settings values come from `TUNED` in `lab/labState.js`, not `BOARD_LAB.md`. The cursor and handle look defaults now come from the Cursor lab preset v02 (D-93), with the arrow blue read from the accent token | The doc contradicts itself on several values; the code is what ships (D-91). v02 is what Jody starts with since D-93, and reading the blue from the token keeps the accent switch working | The first cut's `DEF` values (black arrows, static handles) |
| JK-39 | **Superseded.** Rotation is removed from the kit: no `rotate` capability, no rotate zones, handle or cursor, no hover tilt, no `Item.rot`, no `rotateSnap` or `rotateStep`. Items draw straight; a stored `rot` is ignored and the legacy codec neither reads nor writes it. The gesture leans stay (a held card tilts when it sits in a join, dock, step or section slot, and the agent cursor leans), because they are not object rotation. The planning matrix stays a custom zone widget | jody-app stopped rotating objects in D-94 (every object drawn straight, old turned ones too), and the owner chose to follow it. The options considered were: off by default with the primitive kept, removed, or kept as a per-widget choice (the earlier rule) | Off by default with the primitive kept; kept per widget |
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

Found while porting to 12424b6 (Dec 18, 2026 PT). The kit did not copy any of these.

- Section grip fallbacks in `items/Area.jsx` disagree with the lab defaults: 34 px, 3 lines, 73% and 30% against 26, 2, 59% and 35% (D-121). The `|| 73` also makes a minimum zoom of 0 impossible to set, because 0 is falsy.
- The Slack thread hides "Put on board" and "Open in Slack" while it is open, so the two actions cannot be reached from the card until the thread closes.
- `aria-live="polite"` on the typing draft in `tasks/SlackCard.jsx` announces every letter as Jody's draft types itself in.
- A comment in `board/Board.jsx` says a dragged section sits at z-index 5599, while the code uses 5600 plus its order.
- The calendar year view uses fixed pixel offsets that overlap on small calendars.
- `MediaCard` double-click does not claim the event, which the board's double-click centre (D-109) relies on when a card handles its own double-click.
- Edge pan schedules two animation frames per tick: `edgeTick` and the move handler both reschedule, so the pan runs faster than its settings say while the pointer moves. Fixed in the kit.
- With preset v02 the inner resize band is 14 px, so a press within 14 px of a card's edge (the left end of a widget header included) starts a resize instead of a move, and on a card that cannot change size on that edge the press does nothing.

Found while putting the kit into jody-app (Dec 19, 2026 PT; jody-app D-126 to D-128).

- The legacy codec leaves a sticker with no place: jody-app stores a sticker as `parent` plus an offset (`dx`, `dy`), with no `x`, `y`, `w` or `h`, and the kit's `sticker` item is placed by `x` and `y`. Through `fromLegacyItem` alone it draws at the world origin. The app's adapter gives it a view-only position from its card for now (`newtab/kit/KitBoard.jsx` `viewOf`). The codec should map `dx` and `dy` itself (a `parent.offset`, or a `sticker` preset that places by its parent), so moving a sticker on the kit board can be saved.
- The data widget reads its renderer from `data.kind`, its rows from `data.data` and its state from `data.status` and `data.dataAt`. jody-app keeps the renderer on the record as `renderer` and the rows in a second store (`widgetData`). The app's adapter joins them as view-only fields. A `createDataWidgets` option that reads them from a callback would remove that join.
- A media card needs `data.url`; jody-app keeps the file in IndexedDB and makes an object URL on demand (`media/media.js` `fileUrl`). The adapter resolves it and passes it as a view-only field. `MediaWidgetContext` has no `urlFor(item)`.
- Seen once in an automated run and not looked into: the first drag right after resizing a Text box did not start until the selection was cleared with a click on the empty board. Worth a session test.
- `npm run check:alvo-swap` reads jody-app's `alvo-kit` imports. jody-app has none since its D-126, so the check now needs the app at `12424b6` (or it reports zero imports); it has done its job and can be retired or pointed at a saved copy.

## 8. Decisions made during the build

Added Dec 18, 2026 (PT), after the code was written, continuing the numbering. Each records what the code does now. Status of the work they refer to is in [10-status.md](10-status.md).

| ID | Decision | Reason | Alternative |
| :-- | :-- | :-- | :-- |
| JK-44 | `sample()` factories are self-contained seeded data inside `src` (`src/items/*/samples.ts`, `src/widgets/*/samples.ts`), not imports of `fixtures/` | `scripts/check-src.mjs` forbids `src` importing `fixtures/` (rule 4), and `fixtures/` is its own subpath (`jody-kit/fixtures`) built from public imports, so layering would loop. Each def can still seed a board by itself (`def.sample(seed)`) | Move the generators into `src` and have `fixtures/` re-export them: one data source, but the generators would ship inside every subpath that uses a sample. Cost today: two seeded data sources that can drift |
| JK-45 | Data widget item types carry a `widget-` prefix (`widget-list`, `widget-kpi`, `widget-table` ...), next to the generic `widget` type that takes its renderer from `data.kind` | The app's task cards already own `note` and `table` (and `brief`), so unprefixed names would collide in one registry. `table` and `viz` stay as the table and chart card types, as in the app | Name the card types differently (breaks the legacy codec) or ship only the generic `widget` type |
| JK-46 | Chrome pieces (top bar, dock, sidebars, gallery, mini map, selection bar) take app components through props and render slots (`TopBar` `start`, `center`, `end`, `account`; `AppShell` `topBar`, `leftSidebar`; `Dock` `renderGallery`; `NavLink` `renderLink`). A batteries-included layer, `jody-kit/board/full`, composes them with the full widget registry (`allWidgets`), `FullBoard` and `DockLayer`. The layer has a story (`board-full-fullboard`) and unit tests (`FullBoard.test.tsx`, `full.test.tsx`); its mini map is off unless asked for (JK-59) | The chrome must not import the app's data or routing; apps that want their own layout use the pieces, apps that want a working board in one import use `full`. It also removes the glue the playground wrote by hand (`withLinkTiles`) | Bake the app's components into the chrome (breaks the no-fetch, no-router rule) or ship no composed layer |
| JK-47 | Board items render as `role="group"` with `aria-roledescription` "card" and the selection in the label (`"<name>, selected"`) rather than `aria-selected` or `option` | The board is a free canvas, not a listbox or grid, so `aria-selected` is not valid on a group; the state in the label is read when the item gets focus (not tested with a screen reader). One roving tab stop (`tabIndex` 0 on the focused item, -1 on the rest) | `role="listbox"` and `option` (implies a linear list and arrow-key navigation the canvas does not have) |
| JK-48 | **Open.** The selected day in the date picker (`MonthGrid` in `jody-kit/forms`) is an ink fill (`bg-inkp`, `text-panel`); today is an accent outline with `text-acc-ink`. The board's `Calendar` item draws today as a red fill (`reds.today`) and its drop highlight in the accent. Which of these the app's own colour is, and whether `MonthGrid` should follow it, is not decided | The app has no date picker to copy; the Calendar item is the nearest reference and it uses a different colour for a different meaning. | Accent fill for the selected day (white on `#0B99FF` is 2.99:1, the known contrast issue), or the Calendar's red |
| JK-49 | Each chart has one keyboard tab stop (`useChartNav`: `tabIndex` 0 over the plot, arrow keys, Home, End and Escape move between positions), not one stop per point | A line chart with 90 points would otherwise cost 90 tabs. Focus selects the first position and the chart announces the value; `ChartTable` is the screen-reader fallback | One stop per series, or per point with roving tabindex |

## 9. Decisions made in the sync to 12424b6

Added Dec 18, 2026 (PT), when the kit moved from jody-app `ae1e4cd` to `12424b6` (D-93 to D-123), continuing the numbering. Each records what the code does now. Items the owner chose between options for are marked in the reason. The rows that this sync changed in earlier sections are JK-16, JK-27, JK-30, JK-35, JK-38, JK-39 and JK-46.

| ID | Decision | Reason | Alternative |
| :-- | :-- | :-- | :-- |
| JK-50 | A `handles` capability (`{ set, minZoom }`) says which corner-handle set the overlay draws (`'card'`, `'fold'`, `'sticky'`, `'section'`) and the camera zoom, in percent, below which sizing handles hide. `note()` declares set `sticky` with minimum zoom 76 (D-100); sections declare set `section` (D-120). `handles.set === 'section'` is also what the board uses today to tell a section from other zones for click-to-select, drop-in placement, the held look and the section bar; a dedicated capability for those would be cleaner and is a follow-up | Rule 2: shared board code does not check `item.type`. The app keys its sticky and section behavior on the type (`kindOfItem`, `STICKY_MINZ`); a capability lets a new widget choose a set without editing the overlay | A type check in the overlay, as the app has |
| JK-51 | `resize.noEdges` lists edges that offer no resize handle; their corners still resize. Sections declare `['n']` (D-96, D-122) | The app removed the top edge of a section and then gave the top corners back (D-122). Both facts fit one declaration | A separate "no top edge" flag for sections; a per-type branch in the hit test |
| JK-52 | A `solid` capability marks a zone that keeps the safe distance from cards and other zones when moved, and never links or breaks through. `frame`, `linkset` and `calendar` declare it (D-105) | The app has a `SOLID` type list in `lab/dragAssist.js`; the registry replaces type lists | Keep a list of types in the drag assist |
| JK-53 | Click-and-drag mode and mouse wheel mode are `Board` props, `dragMode` (`'select'` or `'pan'`, default `'select'`) and `wheelMode` (`'scroll'` or `'zoom'`, default `'scroll'`), applied at once. The board root carries `data-drag-mode`. The kit stores neither (JK-10) | The app keeps them in `localStorage` (`lib/dragMode.js`). The kit has no hidden persistence; the app reads its setting and passes it in. Owner decision C4 | A setting inside `InteractionSettings`, or storage in the kit behind the `storage` adapter |
| JK-54 | The Slack thread look takes its font from a token stack, `--sk-font`, in `src/styles/slack.css` (`'Jody Lato'`, then Lato, `'Slack-Lato'` and system fonts). The kit ships no font files. An app that has Lato loads it under the name `Jody Lato` | JK-05: zero runtime dependencies, and font files are a licensing and size cost the kit should not carry. Owner decision C3 | Bundle Lato in the kit; fall back to the system stack only |
| JK-55 | In the Slack thread, the formatting icons, the tools row and the schedule arrow are decoration only (`aria-hidden`, nothing happens on click). "Put on board" and "Open in Slack" stay reachable while the thread is open. This is a deliberate difference from the app | Icons that look like buttons and do nothing mislead keyboard and screen reader users; the app hides the two real actions while the thread is open (see section 7). Owner decision A1 | Port as the app has it (icons with no action, the two actions hidden) |
| JK-56 | The timer and music cards are `defineWidget` types (`timer`, `music`, in `chipWidgets`) with the `card` preset (header drag, no link, no tabs, radius 22). Live state comes from a `ChipsHostProvider` above the board; without one they draw their `item.data`. Their bodies (`TimerBody`, `MusicBody`) are shared with the top bar panel. Both cards are drawn by `CardFrame`'s `tile` variant (36 px icon tile, title over a subtitle, one trailing action, 22 px radius): there is no second card shell | D-122. One body, two places, so the card and the panel cannot drift (rule 1). The host owns the clock and the player; the kit stores nothing. The look is a variant of the one shell for the same reason. Owner decision A4 | A card with its own copy of the controls; state held in the kit; a separate card shell for the two cards |
| JK-57 | Edge pan while holding a card is on by default and faster than the app: kit `deMin 0.3` and `deMax 3.6` px a ms (app: 0.15 and 2.4), with `deZone 48`, `deRamp 160` and `deCurve 1.6` as in the app (D-117). This is a deliberate difference | The owner found the app's pan too slow. Owner decision A5 | The app's values; off by default |
| JK-58 | The section grip uses the D-121 values (`gripLen 26`, `gripLines 2`, `gripGap 5`, `gripStroke 2`, `gripX 20`, `gripY 16`, `gripTint 35`, `gripOp 100`, `gripStrip 40`, `gripFollow 0.15`, `gripMinZ 59`), and every one of them accepts 0. The grey is the `--grip` token, not a setting | The app has two sets of values (section 7). The decided set is D-121, and a `0` should mean 0, not a fallback. Owner decision A2 | The app's fallbacks (34, 3, 73, 30) |
| JK-59 | `FullBoard` shows the mini map only when `minimap` is passed (`true` or its props); off by default | D-109 turns it off by default for now. Owner decision A3 | On by default, as the first cut had it |
| JK-60 | Lab leftovers are not ported: `inertiaPanel`, `piReadout`, `hovArcs`, `hovTilt` and the dead dock-hover branch, and the C2PA metadata in `select.svg` | They are lab panels and switches that no kit behavior reads (the engine never read `hovArcs`), or code for a state that cannot happen after D-94 and D-97. Owner decision A6 | Port them as the app has them |
| JK-61 | Four checks that failed on main before the sync were fixed in the kit: the `Popover` ignores a document scroll that did not move the page, so the Column Menu story no longer closes on mount; the `PromptNode` test holds its fake stream open until Stop instead of waiting 20 ms; the phone e2e "drop a card into a column" waits for the story's own play and aims inside the viewport; the `CommandBar` focus test waits for the Modal's initial focus before moving to the launcher | Each was a race or a missing guard, not a behavior change the owner chose | Skip the checks |
| JK-62 | The Tailwind preset has an option: `kitPreset.createPreset({ components: false })` gives the same preset without the component files (`src/styles/*.css`); the base layer (keyframes, animation classes, global rules) and every theme key stay. `createPreset` hangs off the exported preset as a non-enumerable property, and the base and component layers are two plugins | Found while putting the kit into jody-app (Dec 19, 2026 PT, app D-126). Tailwind drops a component rule only when its class is missing from `content`; about a hundred kit board rules have no class in their selector (`[data-jk=board] ...`, `html[data-cards=lab] [data-jk=board] ...`), so they were emitted into the app's boot stylesheet, which renders no kit markup: 22 KB more render-blocking CSS (92.2 to 114.1 KB). With the option the app's boot sheet grows by 2.9 KB (the base layer) and the stylesheet loaded with the app carries the component rules. Two plugins, because Tailwind caches a context by a hash of the config in which a function counts by its source text: one plugin with a flag hashed the same either way and returned the full CSS | A second preset file (`tailwind-preset-boot.cjs`: one more export to keep in step); prefix every classless rule with a class (changes the DOM contract of the board); leave it (the boot sheet carries board CSS the first paint never uses) |

## 10. Decisions made for the executive cards (phase 3, Dec 19, 2026 PT)

| Id | Decision | Why | Alternatives considered |
| :-- | :-- | :-- | :-- |
| JK-63 | The contract of the executive cards is a view-model union, `ExecView` (fourteen kinds, `src/widgets/exec/types.ts`). A card is a spec (`ExecCardSpec<D>`): a typed, source-agnostic schema `D`, an attention rule and four takes, each with two treatments that are pure functions from `D` to an `ExecView`. One display component draws each kind. Specs hold no JSX, no provider names and no formatted numbers: values travel as `Fmt` (`{ value, unit }`) and sentences as `Rich` (text and values, built with the `say` tag), and the display formats them in the host's locale. Each take declares the kind of each treatment (`kinds: { a, b }`); `checkSpec` verifies that the two differ and that each treatment returns what it declares. Times are epoch ms, as everywhere in the kit | 34 cards in 8 variations are 272 things to draw. With the union they are 272 small data functions and 14 displays, so quality is fixed in 14 places, a host can fill a card from any backend, and seven workers can add cards in parallel without touching shared code. The frame needs the kind before there is data (the loading placeholder, the default size), which is why a take declares it. `Rich` exists because a note such as "$10.58M in the bank" must follow the locale and a treatment has none | A component per card (272 components, no shared quality bar); treatments that return JSX (not serialisable, a model or a host cannot produce or validate them); a `ctx` argument with the locale on every treatment (every spec would format by hand); ISO date strings for times, as the first sketch had (`today?: string`), against the kit's own convention |
| JK-64 | One board item type, `exec`, draws every card and every variant. `item.data` is `{ card, take, display }`; the data comes from the host through `ExecHostProvider` (`dataFor`, `stateFor`, `ownerOf`, `sourcesOf`, `asOf`, `now`, `onRetry`, `onVariantChange`, `specs`), and from `item.data.data` when there is no host. Capabilities are the `card` preset; the smallest size follows the kind of view the variant draws (`EXEC_KIND_SIZE`). A card on a board has a fixed size, so `execViewSize(view)` (and `execCardSize` when given the data) answers how tall a card must be to show a view without cutting anything off: arithmetic over its rows, legend and sentences, up to 640 px, where the body scrolls. Stories size cards with it, and the story tests of the eight-variant stories assert that no element in a card body leaves its card. The item menu offers the four takes and the other treatment. It is registered in `createAllWidgets`; it is not on the master board yet | A type per card, as the inventory proposed, would be 34 registrations (272 with variants) that all share one renderer, and adding a card would touch the board registry. With one type, which card is data, so a board of every variant registers one type and a host can add cards (`host.specs`) without a new type. The master board has a visual baseline per region; adding a card there belongs with the persona boards, which regenerate them | `exec-<persona>-<card>` types generated in a loop; adding executive cards as renderers of the generic `widget` type (its renderer list is closed and validated by `validateRecipe`) |
| JK-65 | Attention is a prop of the one card shell: `CardFrame` takes `attention` (`'calm'`, `'watch'`, `'act'`; default `calm`) and `attentionLabel`. `calm` sets no attribute and draws nothing, so every existing card is byte-identical (52 configurations of `CardFrame`, `Progress`, `KpiTile` and `BarList` rendered before and after: 0 differences). `watch` and `act` set `data-attention`, which draws a short state rail and a faint header tint from `--attention-watch` and `--attention-act`; the words come from `AttentionPill`. `CardFrame.Body` also takes `skeleton`, a loading placeholder shaped like the content, in place of the four bars | Brief rule 3: a card asks for attention only when something is off. It belongs on the shell so any card can use it, and there is no second shell (JK-56). Colour is never the only cue: the pill says the level | A wrapper component around `CardFrame` (a second shell); a `tone` on the header icon only (too quiet, and the tile header often has no icon); a coloured border (reads as selection, which the board already draws) |
| JK-66 | New tokens (`tokens.css` Part 7, both themes; names mirrored in `src/tokens/state.ts`; Tailwind classes `text-state-*`, `bg-state-*-soft`, `bg-attention-*`, `bg-heat-1` to `-5`, `bg-viz-plan`, `text-figure`, `text-figure-sm`): the state set `--state-good`, `-warn`, `-crit`, `-neutral`, each with `-soft` and `-ink`; `--attention-watch`, `--attention-act`; `--viz-plan`; the sequential ramp `--heat-1` to `--heat-5`; `--figure-size` (34 px) and `--figure-size-sm` (24 px), which follow the Design area's display scale. Existing values are aliased where they are right (good is `--ok`, warn is the alvo warning set, crit is the alvo loss set). Dark sets its own soft fills for warn and crit (deep, low chroma), its own neutral and plan greys and its own ramp. `src/tokens/state.test.ts` computes WCAG contrast from the CSS: every ink is 4.5:1 or more on its soft fill, on the panel and on the inner tile, every solid 3:1 or more on the panel, in both themes. A headline number takes a colour only at `crit`: at `warn` it stays ink and the pill and the change chip say it | The kit had three greens, two reds with other meanings (`--loss` is money down, `--danger` is destructive) and no name for "this needs you", no heat ramp and no plan colour. Aliasing keeps one source per hue; the dark values could not be aliases because the alvo dark warning fill is a saturated brown that glows next to a card. A bright amber headline number on the dark panel was louder than the card's own attention mark | Reuse `gain` and `loss` directly (wrong meaning, and `--tone-*` is not themed for dark); a categorical colour for the plan line (`--viz-2` is orange and reads as a warning) |
| JK-67 | Existing components were extended instead of adding parts that overlap them. `Progress` gains `segments`, `marker`, `markerLabel`, `valueText`, size `lg` and tone `muted`: it is the target bar and the stacked category bar, so there is no `TargetBar` and no `StackedCategoryBar`. `KpiTile` gains `variant: 'plain'`, `size: 'lg' \| 'xl'`, a `delta` slot and a sizable trend line: it is the number with label, change and sparkline, so there is no `SparkStat`. `formatValue` gains the units `minutes`, `days`, `months` and `ratio`; `formatDate` and `formatDelta` are new beside it. New, because nothing did the job: `DeltaChip` (arrow, sign and colour all read from the one signed number by `readDelta`, so they cannot disagree), `Funnel`, `HeatStrip`, `StatusTimeline` (in `src/widgets/data`, beside the chart cards) and `RankedRow`, `PromiseRow`, `PersonPulseRow`, `ThumbGrid`, `ProvenanceRow` (in `src/widgets/exec/parts`). `ProvenanceRow` draws each source with `ConnectorLogo`: a neutral monogram tile whose `src` is the logo slot. The kit draws no third-party logo | One bar and one number tile to keep right, not three of each. The defaults of the extended components are unchanged (same 52-configuration comparison as JK-65). `BarList` was left alone: its rows are one line with no second line, person or tone, and a ranked row needs all three, so `RankedRow` composes `ListRow`, `Avatar` and `Progress` instead. The existing `Timeline` widget is a vertical eight-hour day strip, a different job from bars on a date axis | The eleven new parts the first sketch listed; extending `BarList` with a second line, a person and a status (it would stop being a chart) |
| JK-68 | The executive fixtures are one invented company (`fixtures/exec/world.ts`) and one week (`week.ts`), read through selectors (`selectors.ts`); every card's data is derived from them per day (`execData(cardId, day)`), never typed per card. The figures the story turns on are named once (`STORY`). A fact carries the first morning whose board shows it (`from`): something that happened on Tuesday afternoon is `from: 'wed'`. Each persona has its own spec file and its own data file; their exports reach the public API under one name per persona (`execCfo.RunwayData`), and the pure `auditPersona` checks every card on every day and edge case | "The numbers must add up across cards": the deal value on the revenue chief's board, in the finance chief's promise impact and in the forecast is one constant read three ways, and a test proves it. Per-persona files and namespaces let seven workers add cards in parallel without touching a shared file or colliding on an export name | Per-card fixture literals (figures drift apart); a flat `export *` of every persona file (two personas exporting `revenue` would not compile) |
