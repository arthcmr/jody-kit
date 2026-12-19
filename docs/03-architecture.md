# 03. Architecture

How the kit is laid out, the rules that keep it modular and maintainable, and how styling, theming and responsive behavior work. The board's interaction system has its own doc: [04-board-primitives.md](04-board-primitives.md).

## 1. Goals, in order

1. **Self-sufficient.** jody-app can delete alvo-kit and import only jody-kit.
2. **Same look.** Resting visuals match jody-app exactly; settings-like screens approximately.
3. **One set of primitives.** Every widget gets every board interaction from shared code.
4. **Easy to extend.** A new widget is one declaration plus its content component.
5. **Cheap to load.** The new tab's boot budget is respected by construction.
6. **Proven.** Every claim above has a test that fails if it stops being true.

## 2. Repository layout

```
jody-kit/
  docs/                    this plan
  src/
    tokens/                tokens.css, theme helper, design variables, colors, motion
    styles/                component CSS (jk-* classes), keyframes, jd-* alias sheet
    icons/                 custom SVG icons, brand marks, cursor glyphs
    internal/              hooks and utilities not exported (focus trap, presence, ids, cls)
    primitives/            Button, IconButton, Segmented, Tabs, Chip, Badge, Avatar, ...
    forms/                 Field, Input, Select, Checkbox, Switch, Range, ColorPicker, ...
    filters/               FilterChips, FilterBar, FilterMenu, useFilters
    overlays/              stack, Modal, Confirm, Sheet, Popover, Menu, ContextMenu, Lightbox
    feedback/              toast, Toaster, Bubble, Notice, error boundaries
    shortcuts/             CommandBar, keymap helpers
    navigation/            AppShell, TopBar, Dock, Gallery, Sidebars, DockPanel, Inspector, ...
    charts/                Sparkline, KpiTile, LineChart, BarChart, Donut, chart picking
    table/                 DataGrid, SimpleTable, formula engine
    chat/                  ChatPanel, Message, Composer, SendRow
    board/
      core/                pure TypeScript: geometry, camera math, glue, docking, splits,
                           drop resolution, nesting, tabs, settings schema. No DOM, no React.
      react/               Board, BoardItem, hooks, store interface, reference store
      handles/             the handles and cursors overlay (imperative, lazy-loaded)
      boot/                boot painter (plain DOM, no React)
      compat/              legacy item codec for jody-app's stored data
      full/                FullBoard, DockLayer and allWidgets (the batteries-included layer, JK-46)
    items/                 Sticky, Section, Frame, LinkSet, Calendar, MediaCard, WebWindow, ...
    widgets/               CardFrame, 12 data widgets, table and chart cards, BriefCard, ConnectorCard, ... (the registry is in board/core)
    media/model/           3D view (optional three.js peer)
    agent/                 AgentCursor, JodyOrb
    surfaces/              settings, onboarding, org, popup, plan view (approximated)
    devtools/              lab panels, design chrome, preset files
  fixtures/                seeded synthetic data and fixture boards
  stories/                 Storybook stories, one file per component
  playground/              the browsable app: everything board, scenarios, gallery
  e2e/                     Playwright: components, scenarios, visual, a11y
  consumers/               sample apps for the consumer test
  tests/                   alvo swap proof (Vitest)
  scripts/                 build, consumer test, src and dist checks, fixture scan, scaffolding, servers
  tailwind-preset.cjs
```

## 3. Public entry points

One package, subpath imports. There is no catch-all root entry, so a consumer cannot pull the whole kit by accident.

| Import | Contents | Typical load in jody-app |
| :-- | :-- | :-- |
| `jody-kit/tokens.css` | Light and dark tokens only (small) | boot |
| `jody-kit/tailwind-preset` | Tailwind 3 preset: colors, radii, shadows, base and component classes | build time |
| `jody-kit/styles.css` | Prebuilt full CSS for consumers without Tailwind | not used by jody-app |
| `jody-kit/primitives` | Buttons, chips, tabs, badges, avatars, rows, empty state, markdown | boot (Button), rest lazy |
| `jody-kit/forms` | Inputs, selects, switches, ranges, color picker, fields | lazy |
| `jody-kit/filters` | Filter chips, bar, menus, `useFilters` | lazy |
| `jody-kit/overlays` | Modal, Confirm, Sheet, Popover, Menu, ContextMenu, Lightbox, overlay stack | lazy |
| `jody-kit/feedback` | `toast`, `Toaster`, `Bubble`, notices, error boundaries | boot (boundaries), rest lazy |
| `jody-kit/shortcuts` | `CommandBar`, keymap helpers | lazy |
| `jody-kit/navigation` | AppShell, TopBar and parts, Dock, Gallery, Sidebar, DockPanel, Inspector, ListView, TimerPanel, PagesPanel, ShortcutsModal | lazy (as TopBar is today) |
| `jody-kit/icons` | Custom icons, brand marks | per icon |
| `jody-kit/charts` | Chart components and chart picking | lazy |
| `jody-kit/table` | DataGrid, SimpleTable, formulas | lazy |
| `jody-kit/chat` | Chat panel parts | lazy |
| `jody-kit/tokens` | `resolveTheme`, `applyTheme`, `watchSystemTheme`, palettes, design variables, motion | boot |
| `jody-kit/board` | `Board`, hooks, `defineWidget` and presets, store interface, memory store, board chrome (`MiniMap`, `SelectionBar`, `ZoomControls`, `BoardContextMenu`, `EdgesLayer`) | boot |
| `jody-kit/board/core` | Pure logic, usable without React (tests, workers, tools) | boot (what Board uses) |
| `jody-kit/board/handles` | Handles and cursors overlay | lazy (idle callback, as today) |
| `jody-kit/board/boot` | Boot painter | boot, before React |
| `jody-kit/board/compat` | `fromLegacyItem`, `toLegacyItem`, `fromLegacyBoard`, `toLegacyBoard` | boot |
| `jody-kit/board/full` | `FullBoard` (a `Board` with every widget, the handles overlay, chrome and dock sidebars; the mini map on request), `DockLayer`, `allWidgets`, `createAllWidgets`. Sits above `board`; nothing in `board` imports it | lazy, or boot for apps that want the whole board |
| `jody-kit/items` | Board items (notes, containers, media) | boot for sticky, section, frame; rest lazy |
| `jody-kit/widgets` | CardFrame, registry, widgets, cards, the timer and music cards (`chipWidgets`, `ChipsHostProvider`) | lazy |
| `jody-kit/exec` | The executive cards (`ExecCard`, the card registry, `execWidgets`, `ExecHostProvider`). Code in `src/widgets/exec`, entry `src/exec/index.ts`; not in `allWidgets`: a host passes `execWidgets` through `widgetOptions.extra` (JK-69, JK-70) | lazy, opt-in |
| `jody-kit/media/model` | 3D model view | lazy |
| `jody-kit/agent` | `AgentCursor`, `JodyOrb` | lazy |
| `jody-kit/surfaces` | Settings, onboarding, org, popup shells | lazy |
| `jody-kit/devtools` | Lab and design tooling | never in production |
| `jody-kit/fixtures` | Seeded data generators (useful for the app's own tests later) | tests only |
| `jody-kit/fixtures/exec` | The executive cards' invented company, week, card data and persona boards (JK-69) | tests and test environments only |

alvo-kit's subpath names `primitives`, `overlays` and `shortcuts` are kept with the same export names for the 11 symbols jody-app imports, so the swap in those files is a change of package name only.

## 4. Layering rules

```
tokens  ->  internal  ->  primitives  ->  forms, filters, overlays, feedback, shortcuts
                                              |
                 charts, table, chat  <-------+
                                              |
board/core  ->  board/react  ->  board/handles
                     |
                 items, widgets, agent  ->  navigation  ->  surfaces
                                                               |
                                                           devtools
```

- A module may import only from layers to its left or above it. `scripts/check-src.mjs` (its `LAYERS` table, run by `npm run lint`) enforces this. There is no test that walks the built import graph; `npm run check:dist` scans the built files for banned APIs.
- `board/core` imports nothing from React or the DOM. It runs in Node.
- Nothing in `src/` imports from `stories/`, `playground/`, `fixtures/` or `devtools/` (devtools may import anything).
- No module has top-level side effects. Engines expose `enable()` and `dispose()`.
- No module-level singletons for state (the app's camera and UI stores are singletons today, which blocks two boards on one page). State lives in a board instance or a provider with a working default.
- **Provider-less by default.** jody-app mounts no kit providers today. Every component works without one. Optional providers (`KitProvider` for locale, storage adapter, link renderer, motion preference) only override defaults.

## 5. Component conventions

Every exported component follows the same contract, which is what makes the set feel like one library:

| Convention | Rule |
| :-- | :-- |
| Props | Controlled by default (`value` plus `onChange`); an uncontrolled `defaultValue` where it is natural. Native attributes pass through. `className` is merged last. |
| Refs | `forwardRef` on anything that renders a single interactive or positioned element. |
| Variants | `variant`, `size`, `tone` as string unions, never booleans that fight each other. |
| Slots | Complex components expose named parts (`CardFrame.Header`, `CardFrame.Body`) and accept `slots`/`renderX` props instead of growing boolean props. |
| Data | Arrives as props. Async lookups are callbacks that take an `AbortSignal`. |
| States | Each data-driven component has `loading`, `empty`, `error` and `ready`, with the same anatomy. |
| Accessibility | Correct roles, labels required by the type system where there is no visible text, full keyboard support, visible focus ring, 44 px touch targets on coarse pointers. |
| Motion | Uses motion tokens. Honors `prefers-reduced-motion` in CSS and in JS. |
| Text | Sentence case, short, no exclamation marks except success toasts, no long dashes, no uppercase supertext in copy (author tags are styled uppercase by CSS, as today). All visible strings are props or come from one `labels` object per component, so the app can localize. |
| Test ids | `data-jk="component-name"` on the root and `data-jk-part` on parts. Stable across versions. |
| Types | Every prop documented with a TSDoc line; Storybook reads them for the controls panel. |

## 6. Tokens, styling and theming

### 6.1 One token file, both families

jody-app mixes two token families: alvo's (`--ink`, `--paper`, `--line`, RGB channels used as `rgb(var(--ink) / <alpha>)`) and the board's (`--panel`, `--pline`, `--mute`, `--acc`, hex values). `jody-kit/tokens.css` defines both, with the names and values in use today, for `:root` and `:root[data-theme='dark']`. Keeping the names is what allows a path-only swap: app code that stays in the app keeps reading the same variables.

The file is small on purpose. Today a script (`scripts/gen-config.mjs`) cuts the `:root` blocks out of alvo-kit's tokens to protect first paint. With the kit, the app imports `jody-kit/tokens.css` directly and that script's token step can go.

Token groups: color (surfaces, text, lines, accent, status, viz), radius (`--rad-card 28px`, `--rad-small 20px`, `--rad-zone 32px`, `--rad-sticky 16px`, `--rad-chrome 20px`, `--rad-pop 18px`), spacing (`--card-pad 20px`), shadow (`--shadow-card`, `--shadow-pop`, `--sh`, `--card-out`), type (`--font-sans`, text scale variables), motion (durations, easings), layers (the z-index ladder as named variables).

Groups added in the sync to jody-app `12424b6` (Dec 18, 2026 PT):

| Tokens | Where | What |
| :-- | :-- | :-- |
| `--z-handles` (54), `--z-handles-dock` (59), `--z-carried` (5600) | `tokens.css`, layers | The board's handles layer, over the cards and under the bars, sidebars and panels (D-107); the same layer while the pointer is on a docked window's own handles; a moving zone and what it carries (D-110) |
| `--grip` | `tokens.css` | The section grip on a white section (`#C9C9C9`, D-121). A coloured section tints it from its fill with the `gripTint` setting |
| `--jody-rainbow-1` to `--jody-rainbow-6`, `--jody-arrow-a`, `--jody-arrow-b` | `tokens.css` | Jody's cursor: the conic ring of her thinking label, and the arrow's vertical gradient (D-96) |
| `--cursor-select` | `tokens.css` | The select cursor shown over the empty inside of a zone where a drag selects, as a data URI with the crosshair as fallback |
| `--sk-*`, `--sk-font` | `src/styles/slack.css` | The Slack thread look: colours for light and dark (`--sk-bg`, `--sk-ink`, `--sk-link`, `--sk-green` and more), and the font stack, with no font files (JK-54) |

The cursor look defaults (`CURSOR_DEF` in `board/core/model/settings.ts`) are Guile's preset v02 (D-93); the arrow blue is read from the accent token, not a literal.

Known mismatches in the app are preserved for fidelity and listed for a later cleanup (see 09): two dark surfaces (`#18181B` from the alvo family next to `#2C2C2C` from the board family), three blues (`#0B99FF`, `#65ADFF`, `#1180FF`), five reds.

### 6.2 Tailwind preset plus component classes

- Components are written with Tailwind utilities and a small set of `jk-*` component classes for things utilities express badly (the ported `jd-btn`, `jd-chip`, `jd-seg`, `jd-pop`, `jd-range` and similar, plus keyframes).
- The preset registers those classes in Tailwind's component layer. The consuming app's Tailwind build scans `node_modules/jody-kit/dist/**` and emits only what is used. This is the same mechanism jody-app uses with alvo-kit today, and it works with the app's boot and full config split without changes to how the app builds.
- The preset reproduces the parts of alvo's preset that silently shape jody-app today: the `rounded-md` to `rounded-2xl` mapping to CSS variables, `future.hoverOnlyWhenSupported`, thin scrollbars, the global reduced-motion rule. Dropping any of these would change the app's look, so they are kept and covered by a visual test.
- A rule with no class in its selector (the board's `[data-jk=board] ...` rules, about a hundred) cannot be dropped by that scan. A boot stylesheet that renders no kit markup takes the preset without the component files: `kitPreset.createPreset({ components: false })` (JK-62). jody-app's boot config does this; its app stylesheet uses the full preset.
- `jody-kit/styles.css` is the same CSS prebuilt, for a consumer that has no Tailwind (one of the sample consumers).
- Class prefix is `jk-`. A generator (`scripts/gen-aliases.mjs`, not part of the build) can emit a sheet that maps the old `jd-*` names for the migration period; none ships in `dist/` yet.
- The engine's DOM contract (attributes it writes such as `data-hov`, `data-held`, `data-docked`, and the item wrapper structure) is documented and tested, because CSS depends on it.

### 6.3 Theming

- Light and dark through `data-theme` on `<html>`, exactly as today. `resolveTheme`, `applyTheme` and `watchSystemTheme` are exported.
- Accent through `data-accent` (blue default, orange variant). Canvas through `data-canvas` (default, warm).
- Card look through `data-cards='lab'` (the shipped look, D-84) with the design variables schema from `lib/designVars.js`, so the Design area keeps working.
- Components never hard-code a brand color. A lint rule bans hex colors in `src/` outside `tokens/`.

## 7. Responsive layout

jody-app is effectively desktop-only today: only Settings and PlanView have breakpoints, and the board has no touch gestures. The kit keeps the desktop look unchanged and adds tablet and phone behavior, because you asked for responsive layouts tested on all three.

| Size | Width | Pointer |
| :-- | :-- | :-- |
| Phone | under 640 | coarse |
| Tablet | 640 to 1023 | coarse |
| Desktop | 1024 and up | fine |

Two mechanisms:

- **Viewport rules** for the app chrome (`AppShell`, TopBar, Dock, sidebars, overlays).
- **Container queries** for cards and widgets. On a board a widget's width is set by the user, not by the viewport, so each card responds to its own width. Written as plain `@container` CSS (Chrome 120 supports it; no plugin).

| Component | Tablet | Phone |
| :-- | :-- | :-- |
| TopBar | Mode switch stays; secondary controls move into an overflow menu | Single compact bar, title and overflow |
| Dock | Same bar, larger targets | Full-width bottom bar with safe-area padding; prompt input expands on focus |
| Sidebars and docked panels | One side at a time, overlays the board | Bottom sheet with drag-to-dismiss |
| Modal, Confirm | Centered | Bottom sheet |
| CommandBar | Centered | Full screen |
| Menus, popovers | Anchored | Action sheet |
| Board | Touch pan, pinch zoom, tap to select, long-press to drag, large handles on the selected item | Same, plus `ListView` offered as the default view |
| Widgets and cards | Reflow by container width | Reflow by container width |
| DataGrid | Horizontal scroll with a pinned first column | Same |
| Settings sheet | Tab list on the left | Tabs become a native select (as today) |

Touch support on the board is additive and off the desktop code path; details in 04, section 8.

## 8. Accessibility baseline

The inventory found almost no `focus-visible` styles, `outline-none` on about 14 inputs, menus without `menuitem` roles, and focus traps only in the alvo dialogs. The kit's baseline, checked by axe in every story:

- Visible focus ring on every interactive element (the ring color is the accent; today kit controls show an ink ring because `--focus` was never set).
- Dialogs, sheets and the command bar trap focus and return it on close.
- Menus, listboxes, tabs and segmented controls implement the standard keyboard patterns.
- Every icon-only button has a label, enforced by types.
- Board items are reachable by keyboard: Tab moves between items in reading order, arrows nudge, and every pointer gesture has a keyboard or menu alternative (04, section 8).
- Color contrast is checked in light and dark. Where a ported color fails contrast, it is logged in the fidelity report, not silently changed.

## 9. Versioning and maintenance

- Semantic versioning. `0.x` until jody-app runs on it; `1.0.0` when alvo-kit is removed from jody-app.
- `CHANGELOG.md` updated in the same change as the code. `FEATURE_MAP.md` in the kit lists every component with its files, stories and tests, mirroring jody-app's rule that a stale map is a bug.
- A scaffold script, `npm run new:widget -- <Name>` and `npm run new:component -- <Name> [module]`, creates the source file, story, test and docs stub, so new work starts consistent.
- Deprecations keep working for one minor version with a console warning in development builds only.
