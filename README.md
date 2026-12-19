# jody-kit

React components, board primitives and design tokens extracted from the Jody board app. TypeScript in, ESM JavaScript plus `.d.ts` out, zero runtime dependencies. Built for jody-app's stack (React 18.3, Vite 6, Tailwind 3.4, plain JS) and also tested with React 19 and TypeScript (see `consumers/`).

Status: version 0.1.0, not published, matching jody-app at commit `12424b6` (Dec 18, 2026 PT, decisions D-93 to D-123). The plan is in [docs/](docs/README.md), what exists and what does not is in [docs/10-status.md](docs/10-status.md), and every export with its story and test is in [docs/FEATURE_MAP.md](docs/FEATURE_MAP.md). Contributors start with [docs/BUILD_GUIDE.md](docs/BUILD_GUIDE.md).

## Install

The package is not on a registry. Pack it (`npm pack`, which runs the build) and install the tarball, or depend on the folder with `file:`.

Peer dependencies (from `package.json`):

| Peer | Range | Required |
| :-- | :-- | :-- |
| `react`, `react-dom` | `^18.3.0 \|\| ^19.0.0` | yes |
| `lucide-react` | `>=0.460.0 <2` | optional in the metadata, but most components import icons from it |
| `tailwindcss` | `^3.4.0` | optional (only for the preset) |
| `three` | `>=0.160.0` | optional (only `jody-kit/media/model`) |

Node 22 or later for consumers (`engines`); contributors use the version in `.nvmrc` (24).

## Styling

With Tailwind 3 (jody-app's setup), use the preset and let your build scan the kit:

```js
// tailwind.config.js (both the boot and the full config, if you have two)
import kitPreset from 'jody-kit/tailwind-preset';
export default {
  presets: [kitPreset],
  content: ['./src/**/*.{js,jsx,ts,tsx}', './node_modules/jody-kit/dist/**/*.js'],
};
```

```js
import 'jody-kit/tokens.css'; // light and dark tokens, import once on the boot path
```

A boot stylesheet that draws no kit markup can leave the kit's component files out (JK-62). The base layer and every theme key stay, so utilities resolve the same; the stylesheet loaded with the app uses the full preset:

```js
// tailwind.boot.config.js
import kitPreset from 'jody-kit/tailwind-preset';
export default { presets: [kitPreset.createPreset({ components: false })], content: ['./src/boot.js'] };
```

Without Tailwind, import `jody-kit/tokens.css` and `jody-kit/styles.css` (the prebuilt component CSS) instead of using the preset. Theme, accent and canvas are `data-theme`, `data-accent` and `data-canvas` on `<html>`; `applyTheme` from `jody-kit/tokens` sets them.

## Imports

There is no root barrel: `import ... from 'jody-kit'` does not resolve. Import from a subpath (table below), so a consumer only loads what it uses.

## The rule: the app passes in routing and data

The kit never fetches, never reads storage on its own, and has no router. The app owns data, auth, navigation and persistence and hands them in:

- Data arrives as props (or as a store you give the board). Lookups are callbacks that take an `AbortSignal`.
- Navigation is `href`, `onNavigate` or a `renderLink` prop. Host actions (refresh, open, dock, connect) come out as callbacks such as `onAction` or `callbacks.onOpen`.
- Storage is an optional adapter prop (`{ get, set, remove }`), in memory by default.
- Canvas settings are `Board` props: `dragMode` (`'select'` or `'pan'`) and `wheelMode` (`'scroll'` or `'zoom'`). The kit stores neither; the app reads its own setting and passes it in. Live state for the timer and music cards comes from a `ChipsHostProvider` above the board.
- Every component works with no provider mounted.

`scripts/check-src.mjs` (part of `npm run lint`) rejects `fetch`, `localStorage`, router packages, `chrome.*` and similar in `src/`.

## Quick start

A board with an in-memory store, one sticky and two data widgets. This is assembled from the real exports and from `stories/board/Board.stories.tsx`; it has not been run as written.

```jsx
import { Board, createMemoryStore } from 'jody-kit/board';
import { HandlesOverlay } from 'jody-kit/board/handles';
import { noteItems } from 'jody-kit/items';
import { createDataWidgets } from 'jody-kit/widgets';

const data = createDataWidgets({ onAction: (action) => console.log(action.name) }); // the app handles host actions
const widgets = [...noteItems, ...data];
const sample = (type) => data.find((w) => w.type === type).sample(1); // seeded { w, h, data }

const store = createMemoryStore([
  { id: 'n1', type: 'sticky', x: 0, y: 0, w: 220, h: 160, data: { text: 'Call the venue', color: 'butter' } },
  { id: 'k1', type: 'widget-kpi', x: 280, y: 0, ...sample('widget-kpi') },
  { id: 'c1', type: 'widget-checklist', x: 0, y: 220, ...sample('widget-checklist') },
]);

export function Demo() {
  return (
    <Board
      store={store}
      widgets={widgets}
      defaultCamera={{ x: 40, y: 40, z: 1 }}
      overlay={<HandlesOverlay />}
      aria-label="Demo board"
      className="h-screen w-full bg-[var(--canvas)]"
    />
  );
}
```

For your own data, pass `items`, `order` and `onChange` (controlled mode) instead of `store`, and apply each transaction to your store. `jody-kit/board/compat` converts jody-app's stored records (`fromLegacyBoard`, `toLegacyBoard`). New widget types are one `defineWidget({ type, title, render, caps })` call with a capability preset (`card`, `zone`, `note`, `media`).

## Run it

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Storybook on http://localhost:6206 |
| `npm run play` | Playground on http://localhost:6210 (master board with every item and widget type, scenarios, gallery, two boards) |
| `npm run build` | `build:lib` (Vite), `build:types` (tsc plus `scripts/fix-dts.mjs`), `build:css` into `dist/` |
| `npm run build:storybook`, `npm run serve:storybook` | Static Storybook in `storybook-static/`, served on 6207 |
| `npm run build:play`, `npm run serve:play` | Static playground in `playground-dist/`, served on 6211 |
| `npm run preview` | Both static builds, served on 6207 and 6211 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | oxlint, `scripts/check-src.mjs` (layering and banned APIs), prettier check on `src` |
| `npm test`, `npm run test:watch` | Vitest unit project (jsdom) |
| `npm run test:stories` | Vitest storybook project (Chromium, axe checks) |
| `npm run test:e2e` | Playwright on desktop, tablet and phone (needs the two static builds) |
| `npm run test:visual`, `npm run test:scenarios` | Playwright `@visual` and `@scenario` tags |
| `npm run test:consumers` | Packs the kit and builds the sample apps in `consumers/` (ports 6218 to 6220) |
| `npm run lint:pkg`, `size`, `check:dist`, `check:fixtures` | publint and attw, size-limit, dist scan, fixture data scan |
| `npm run test:all` | typecheck, lint, unit, stories, build, package checks, static builds, e2e, visual, scenarios, consumers |
| `npm run new:component -- Name [module]`, `npm run new:widget -- Name` | Scaffold source, test, story and a feature map row |
| `node scripts/shot.mjs <story-id> [--theme dark]` | Screenshot a story from the running Storybook |
| `node scripts/figma/export-tokens.mjs` and the other `scripts/figma` steps | Publish tokens and components to Figma from code (see `docs/figma-sync.md`) |

Visual baselines exist for macOS and Linux (`*-darwin.png` and `*-linux.png`). The Linux ones were made with the workspace's Chromium 158, not the Chromium the installed Playwright expects, so they may need regenerating in the Playwright Docker image. See [docs/10-status.md](docs/10-status.md).

## Subpaths

| Import | What it holds |
| :-- | :-- |
| `jody-kit/tokens.css` | Light and dark design tokens |
| `jody-kit/styles.css` | Prebuilt component CSS for apps without Tailwind |
| `jody-kit/tailwind-preset` | Tailwind 3 preset (CommonJS, with types) |
| `jody-kit/tokens` | `resolveTheme`, `applyTheme`, `watchSystemTheme`, palettes, design variables, motion and type scale |
| `jody-kit/primitives` | Buttons, tabs, chips, badges, avatar, cards, rows, empty state, markdown |
| `jody-kit/forms` | Field, inputs, checkbox, radio, range, color, date, time, duration, secret and file fields |
| `jody-kit/filters` | `FilterBar`, chips, sort menu, date range, `useFilters` |
| `jody-kit/overlays` | Overlay stack, Modal, Confirm, Sheet, Popover, Menu, ContextMenu, Tooltip, Lightbox |
| `jody-kit/feedback` | Toaster and `toast`, bubbles, notices, error boundaries |
| `jody-kit/shortcuts` | `CommandBar`, hotkey helpers |
| `jody-kit/navigation` | AppShell, TopBar parts (with draggable timer and music chips), Dock, Gallery, sidebars, Inspector, timer panel, list view, pages panel |
| `jody-kit/icons` | Icon set, brand marks, cursor glyphs |
| `jody-kit/charts` | Sparkline, KPI tile, line, area, bar, donut, auto chart, chart picking |
| `jody-kit/table` | `DataGrid`, `SimpleTable`, formula engine, table model |
| `jody-kit/chat` | Chat panel, conversation, message, composer, send row |
| `jody-kit/board` | `Board`, hooks, `defineWidget` and presets, stores, board chrome (mini map, selection bar, zoom, context menu, edges) |
| `jody-kit/board/core` | Pure logic with no React or DOM: geometry, camera, pan glide, docking, drops, placement, nesting, tabs, layouts |
| `jody-kit/board/handles` | Hover handles and cursors overlay |
| `jody-kit/board/boot` | Boot painter (plain DOM, before React) |
| `jody-kit/board/compat` | Codec between jody-app's stored records and the kit's items |
| `jody-kit/board/full` | `FullBoard` (Board with every kit widget, handles and chrome; the mini map only when asked for), `DockLayer`, `allWidgets` |
| `jody-kit/items` | Board items: notes, containers (Kanban, Links, Section, Calendar, Matrix, Archive), media, web window |
| `jody-kit/widgets` | `CardFrame`, 12 data widgets, table and chart cards, brief, connector, Slack and task cards, timer and music cards |
| `jody-kit/exec` | Executive cards: `ExecCard`, the card registry, the `exec` board item (`execWidgets`, opt in through `FullBoard`'s `widgetOptions.extra`), `ExecHostProvider`. Its own subpath so apps without them do not pay for them |
| `jody-kit/media/model` | 3D model view (needs `three`) |
| `jody-kit/agent` | `AgentCursor`, `JodyOrb`, cursor engine |
| `jody-kit/surfaces` | Settings, updates panel, org, onboarding, popup, plan view (approximations of app screens) |
| `jody-kit/devtools` | Dev panel, JSON viewer, capability table, profile switcher; never for production |
| `jody-kit/fixtures` | Seeded synthetic data generators for tests and stories |
| `jody-kit/fixtures/exec` | The executive cards' invented company and week, card data for any day (`execData`, `execHost`), persona boards (`execBoard`, `execBriefingBoard`) |
