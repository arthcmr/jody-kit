# jody-kit research 02: stack and dependencies

Researched Dec 18, 2026 (PT). Read-only: nothing was changed in `jody-app` or `alvo-kit`, no `npm install` was run. Registry data comes from `npm view` run on this machine (network was available), so "latest" below means latest on Dec 18, 2026. Items I could not verify are marked **UNVERIFIED**.

Paths: `APP` = `/Users/arthcmr/AIWorkspace/Coding/Jody/jody-app`, `AK` = `/Users/arthcmr/AIWorkspace/Coding/Jody/alvo-kit`. Extension source lives in `APP/extension/src`. `extension/dist` and `.backup-before-boardlab-2026-12-16` were ignored (I only listed `dist/assets` once to confirm there is no `manualChunks` chunk naming and that no chart library is bundled).

## 0. Headline findings (read this first)

1. **jody-app already consumes alvo-kit.** `APP/package.json:29` has `"alvo-kit": "file:../alvo-kit"` (devDependency). It is installed as a copy, not a symlink (`APP/node_modules/alvo-kit` is a real directory with `dist/`, built by Vite 8). The app imports `alvo-kit/primitives`, `alvo-kit/overlays`, `alvo-kit/shortcuts` (7 import sites: `settings/Updates.jsx:5`, `settings/bits.jsx:3-4`, `settings/Settings.jsx:5`, `org/OrgPanel.jsx:4`, `commands/Commands.jsx:2`, `onboarding/Onboarding.jsx:4`) and uses alvo-kit's Tailwind preset and generated token CSS. jody-kit will be the third library in this chain, so naming, token ownership and overlap with alvo-kit need a decision (see section 9).
2. **Two lucide-react copies are installed in jody-app**: top-level `0.460.0` and nested `node_modules/alvo-kit/node_modules/lucide-react` `1.94.0` (alvo-kit declares it as a hard `dependency`, `AK/package.json:146`). All 104 icon names jody-app imports exist in both versions (checked by `require`-ing both packages).
3. **jody-app is plain JS/JSX on Vite 6.4.6 + plugin-react 4.7.0 + React 18.3.1 + Tailwind 3.4.19.** alvo-kit is TypeScript on Vite 8.3.8 + plugin-react 6.3.0 + React 19.2 + Storybook 10 + Vitest 5. `@vitejs/plugin-react` 6 only supports Vite 8 (`peer vite ^8.0.0`), so the kit **cannot** copy alvo-kit's build stack if it must run on Vite 6. Vite 6 + plugin-react 4.7 + Vitest 5 + Storybook 10 is a verified-compatible combination on paper (section 7).
4. **There is no router, no chart library, no TypeScript, no ESLint/Prettier/oxlint in jody-app.** Navigation is store-driven view state; charts are hand-drawn SVG in one file (`VizCard.jsx`).
5. **Perf gate is JS-only plus FCP**: initial JS gzip <= 120 KB, 0 network requests before FCP, FCP median <= 110 ms (or within 20% of newtab-prototype). No CSS size budget exists, but boot CSS is deliberately minimal (D-22).
6. **Doc and config mismatches found**: `docs/SECURITY.md:67` says CSP `object-src 'none'`, the manifest says `'self'` (`extension/public/manifest.json:56`). `docs/BOARD_LAB.md:14` and `CLAUDE.md` mention `npm run lab` and `npm run supabase:start`, neither script exists in `package.json`. `AK/docs/TESTING.md` says phone project runs WebKit, `AK/playwright.config.ts` runs Chromium emulation unless `PW_WEBKIT=1`.
7. **Playwright is not installed anywhere reachable by jody-app's perf/e2e scripts on this machine**: scripts run with `NODE_PATH=$(npm root -g)` and `require('playwright')`; `npm root -g` here (`/Users/arthcmr/.nvm/versions/node/v24.21.0/lib/node_modules`) contains only `corepack` and `npm`. They would fail until `playwright` is installed globally (or they are run in the Linux build box the docs mention).
8. **Node versions**: `node -v` = `v24.21.0`. App `engines.node` = `>=22`. Vitest 5 needs `^22.12 || ^24 || >=26`, jsdom 31 needs `^22.22.2 || ^24.15.0 || >=26`, Vite 8 needs `^20.19 || >=22.12`. So `>=22` in the kit is too loose if it keeps Vitest 5 + jsdom 31 (section 7).

---

## Part A. jody-app exact stack

### A1. Declared vs installed versions

Source: `APP/package.json` (lockfileVersion 3 in `APP/package-lock.json`), installed versions read from `APP/node_modules/<pkg>/package.json` and confirmed in the lockfile.

| Package | Declared (package.json line) | Installed | Notes |
| :-- | :-- | :-- | :-- |
| react | `^18.3.1` (dep, :17) | **18.3.1** | |
| react-dom | `^18.3.1` (dep, :18) | **18.3.1** | |
| three | `^0.187.0` (dep, :19) | 0.187.0 | |
| minisearch | `^7.1.1` (dep, :16) | 7.2.0 | |
| vite | `^6.0.7` (dev, :36) | **6.4.6** | latest 6.x on registry is 6.4.6 |
| @vitejs/plugin-react | `^4.3.4` (dev, :28) | **4.7.0** | peer `vite ^4.2 || ^5 || ^6 || ^7` |
| tailwindcss | `^3.4.17` (dev, :35) | **3.4.19** | v3, not v4 |
| postcss | `^8.4.49` (dev, :34) | **8.5.33** | |
| autoprefixer | `^10.4.20` (dev, :30) | **10.7.0** | |
| lucide-react | `^0.460.0` (dev, :32) | **0.460.0** (top-level) + **1.94.0** (nested under alvo-kit) | see C3 |
| alvo-kit | `file:../alvo-kit` (dev, :29) | 0.1.0 (copy) | brings peer `recharts` 3.11.3 and `react-is` 19.3.1 into the tree (lock: `"peer": true, "dev": true`) although the app never imports them |
| @fontsource/caveat | `^5.2.5` | 5.3.0 | |
| @fontsource/instrument-serif | `^5.2.5` | 5.3.0 | |
| @fontsource/inter | `^5.2.5` | 5.3.0 | |
| @fontsource/libre-franklin | `^5.3.0` | 5.3.0 | |
| @fontsource/nothing-you-could-do | `^5.2.5` | 5.3.0 | |
| @electric-sql/pglite | `^0.6.0` | 0.6.0 | test-only (supabase tests) |
| fake-indexeddb | `^6.0.0` | 6.2.8 | test-only |
| pg | `^8.23.1` | 8.23.1 | test-only |
| rollup (transitive of vite) | n/a | 4.68.8 | |
| esbuild (transitive of vite) | n/a | 0.25.12 | |

Everything except `react`, `react-dom`, `three`, `minisearch` is a devDependency (the extension is bundled, so the split is cosmetic).

Not present in jody-app: typescript, any `@types/*`, vitest, jest, testing-library, jsdom, storybook, playwright (see A7), eslint, prettier, oxlint, any router, any chart lib.

**Node**: `engines.node` = `>=22` (`package.json:38-40`). No `.nvmrc`, no `.node-version`. `node -v` on this machine: `v24.21.0` (nvm; only 24.21.0 installed under `~/.nvm/versions/node`). npm 11.19.0.

### A2. Language, JSX, module format, lint/format

- **Plain JS and JSX, no TypeScript.** No `tsconfig.json` or `jsconfig.json` exists in the repo root or `extension/`. `find extension/src shared scripts -name '*.ts' -o -name '*.tsx'` returned nothing. Counts: 86 `.jsx` and 210 `.js` files in `extension/src`. Decision D-10 (`docs/DECISIONS.md:16`): "Plain JS ESM with JSDoc; `// @ts-check` in crypto, data and worker code." (No `tsc` is installed to run it.)
- **ESM**: `"type": "module"` (`package.json:5`). Config files use `import`/`export default`. Perf and e2e scripts are `.cjs` (CommonJS).
- **JSX runtime: automatic.** `extension/vite.config.js:42` uses `react()` with no options (plugin-react 4 defaults to the automatic runtime), and source files do not `import React` (e.g. `App.jsx:1` imports only `{ lazy, Suspense, useEffect, useState }`; grep for `import React` found none). The kit's `tsconfig` should use `"jsx": "react-jsx"`, and its build must emit `react/jsx-runtime` imports (externalize `react/jsx-runtime`).
- **Lint/format: none.** No `.eslintrc*`, `eslint.config.*`, `.prettierrc*`, `.oxlintrc.json` in `APP`. Some generated files carry `/* eslint-disable */` (`newtab/cursors/glyphs.js:4`) but there is no linter. Code style is informally 2-space, single quotes, semicolons, ~160+ column lines. alvo-kit has oxlint + prettier (`AK/.oxlintrc.json`, `AK/.prettierrc` = `singleQuote, printWidth 140, semi, trailingComma all`).

### A3. Router and navigation

There is **no router library and no URL routing**. `grep` for `react-router`, `wouter`, `hashchange`, `popstate`, `pushState`, `replaceState`, `location.hash`, `URLSearchParams(location` over `extension/src` finds nothing. The only `location` uses are the content script reading the host page URL (`content/index.js:170,201,328`), `record/ink.js:22` (metadata of the current page) and `dock/Dock.jsx:79` (`window.location.assign(url)` to open a link). (For comparison, the sibling `prompts-prototype` does use `react-router-dom ^6.28.1`; jody-app does not.)

How views and panels switch (all module-level stores, no URL):

- A tiny store library in `lib/ui.js` (`createStore`, `useStoreValue`) holds view state: `settingsUi` (`{open, tab, params}`), `commandUi`, `modal` (`'shortcuts'` or `{type:'viewer', id}`), `selection`, `prefs`, `voiceRec`.
- `newtab/focus/state.js:20-30` defines the board "mode" store (`MODES = ['plan','focus','design']`, line 28-31) and the "view" store (`'canvas'` or `'list'`, line 34), persisted to `localStorage['jody.focus.v1']` (line 11). `setMode`/`setView`/`toggleMode` mutate them.
- `newtab/App.jsx:47-160` renders the whole app as conditional JSX over those stores: `m === 'design'` mounts lazy `LabPanel` (:89-95), `m === 'plan' && v === 'canvas' && !planCanvas` mounts lazy `PlanView` (:96-103), `viewing` (modal object) mounts lazy `Viewer` (:146-152), `SettingsSheet` (:24-37, :140-142) shows a settings sheet from `settingsUi` with a `Slot` extension point (`slots.js`) or the lazy `SettingsPlaceholder`, `cmd.seen` mounts the command bar, `shortcuts` the shortcuts modal. Each part sits in a `<Safe>` error boundary (`safety.jsx`).
- Opening settings from anywhere: `window.dispatchEvent(new CustomEvent('ui.openSettings', { detail: { tab } }))` or `bus.on('ui.openSettings')` (`App.jsx:76-86`).
- Entry points are separate HTML pages, not routes: `index.html` (new tab), `popup.html`, `offscreen.html` (`vite.config.js:54-56`).

Implication: a UI kit for jody must be router-agnostic and take navigation as props or callbacks; nothing in it should need `react-router`. (alvo-kit already encodes this, `AK/.oxlintrc.json` bans `react-router` imports, D-07.)

### A4. Charts

**No chart library** (no recharts, d3, chart.js, visx, uPlot in `package.json` or imports; `recharts` 3.11.3 is only present as an auto-installed peer of alvo-kit and is not imported by app code or in `extension/dist/assets`). Charts are hand-drawn:

| Chart / visual | File:line | How |
| :-- | :-- | :-- |
| Sparkline (64x20, one `<polyline>`) | `extension/src/newtab/tables/VizCard.jsx:27-37` (`Spark`) | SVG polyline, `stroke="var(--viz-1)"` |
| KPI tile with delta and sparkline | `VizCard.jsx:39-68` (`Kpi`) | HTML; arrows from lucide |
| Line / area chart with y ticks, partial-period dashed segment, hover crosshair and tooltip | `VizCard.jsx:70-137` (`LineChart`; `ticks()` helper :20-25; `<path>` area at :114, line :115, dashed tail :116, hover :117-123) | SVG `<path d>`, `<line>`, `<circle>`, `<text>`; pointer-move nearest-point hover; tooltip is an absolutely positioned div |
| Ranked horizontal bar chart | `VizCard.jsx:139-169` (`BarChart`) | HTML divs with percentage widths (no SVG), role=list, hover row highlight |
| Card shell (title, insight, KPI row, charts, footer) | `VizCard.jsx:171-257` | chart type chosen by `c.type === 'line'` else bar (:225) |
| Data prep (pure) | `tables/profile.js` (`overTime`, `byCategory`, `fmt`, `ticks` inputs), `tables/viz.js` (spec, `VIZ` size constants :23) | |
| Tick hourglass icon | `focus/TimerPanel.jsx:27` (`<svg viewBox="0 0 40 72">`) | decorative |
| Minimap | `board/MiniMap.jsx:71` (`getContext('2d')`), `:158` (`<canvas>`) | canvas 2D |
| Page thumbnail | `pages/PageThumb.jsx:81` | SVG |
| Matrix guide lines | `items/Matrix.jsx:75` | SVG |
| Freehand stroke | `items/Stroke.jsx:8` | SVG path |
| Edge connectors | `media/Edges.jsx` (13 SVG matches) | SVG |
| Boot-time DOM paint | `board/bootPaint.js` | plain DOM |

`widgets/renderers/parts.jsx` has **no** SVG, canvas or chart code (exports `domainOf`, `fmtTime`, `fmtRel`, `SafeText`, `Empty`, `Row`, `KindIcon` at lines 6-65). Chart colors come from tokens `--viz-1`, `--viz-muted`, `--viz-grid` (`newtab/styles.css:38-40`, dark `:65-67`; "checked with the dataviz validator: 3:1 or more on the panel", comment :37). Docs say charts are lazy-loaded and never in the boot chunk (`docs/ARCHITECTURE.md:56`, `docs/DESIGN_SYSTEM.md` section 2 row "Charts (lazy)").

### A5. Styling

**Tailwind 3.4.19 via PostCSS** (not Tailwind 4, no Vite plugin).

`extension/tailwind.config.js` (full, 20 lines):
- `presets: [kitPreset]` where `kitPreset = import 'alvo-kit/tailwind-preset'` (that file is `alvo-kit/tailwind-preset.cjs`; it provides the `ink`, `paper`, `line`, etc. `rgb(var(--x) / <alpha-value>)` color tokens, base styles, keyframes, component classes `.focus-ring`, `.tap`).
- `darkMode: ['selector', '[data-theme="dark"]']`.
- `content`: `./extension/index.html`, `./extension/popup.html`, `./extension/src/**/*.{js,jsx}`, `./node_modules/alvo-kit/dist/{primitives,overlays,shortcuts}/**/*.js` (paths are relative to repo root; PostCSS is run with cwd = repo root).
- `theme.extend.fontFamily`: `sans` = `"Libre Franklin", ui-sans-serif, system-ui, sans-serif`; `hand` = `Caveat, cursive`; `logo` = `"Nothing You Could Do", cursive`.
- `theme.extend.colors.jody`: `DEFAULT: rgb(var(--jody) / <alpha-value>)`, `soft: rgb(var(--jody-soft) / ...)`, `ink: rgb(var(--jody-ink) / ...)`.
- No `prefix`, no plugins of its own (the preset has the `plugin()` calls), no custom screens.

`extension/tailwind.boot.config.js` (13 lines): spreads the full config and **overrides only `content`** to the boot-path files: `index.html`, `src/newtab/{boot.js,main.jsx,App.jsx,keyboard.js}`, `src/newtab/{board,items,dock,overlays,jody,store}/**`, `widgets/{WidgetFrame.jsx,host/**}`, `src/lib/**`, and `node_modules/alvo-kit/dist/primitives/Button.js`. **Why two** (D-22, comment line 2): the boot CSS (`styles.css`, imported by `boot.js:3`) contains only utilities used by first paint and board chrome; `app.css` (imported by `main.jsx:1`, after first paint) uses the full config for everything lazy (settings, onboarding, command bar, renderers, kit overlays). Selection is by the CSS-level `@config` directive: `styles.css:8` `@config '../../tailwind.boot.config.js'`, `app.css:2` `@config '../../tailwind.config.js'`.

`extension/postcss.config.js`: plugins `tailwindcss` (config `extension/tailwind.config.js`) and `autoprefixer`. No `postcss-import` (Vite handles `@import`).

**Global CSS files** (`find extension/src -name '*.css'`):

| File | Lines | What it defines |
| :-- | :-- | :-- |
| `newtab/styles.css` | 673 | Boot CSS. Imports `generated/kit-tokens.css`, Libre Franklin 400/500/600, Caveat 500/600, Nothing You Could Do 400 (`@fontsource/*/latin-*.css`) (:1-7), `@config` boot (:8), `@tailwind base/components/utilities`. `@layer base`: **tokens** (below), html/body/#root reset (`overflow: clip`, `overscroll-behavior: none`, `height: 100%`) (:106-113), `body { @apply font-sans text-ink antialiased; letter-spacing: -0.005em }`, `::selection` from `--jody`. `@layer components`: `.kbd`, `.glass`. **Keyframes** (:143-205): `pop-in`, `sticker-in`, `poof`, `fade-up`, `fade-down`, `row-in`, `shimmer`, `pulse-ring`, `pulse-ring-warn`, `mic-live`, `wave`, `grow-x`, `click-ripple`, `cursor-in`, `caret`, `slide-in`, `mode-item-in`, `mode-rise`, `fade-out`, `q-color`, `jd-shake`. **Utility classes** `.anim-pop/-sticker/-fade-up/-fade-down/-slide-in/-row-in/-grow-x/-poof/-fade-out`, `.pulse-jody`, `.pulse-warn`, `.mic-live`, `.caret`, `.skeleton`, `.item-*` states, `.no-select`, `.board-root.*` pan/drag states, and the **Guile component set**: `.jd-btn` (`.pri`, `.jody`), `.jd-mini`, `.jd-chip`, `.jd-panel`, `.jd-seg`, `.jd-ib`, `.jd-badge`, `.jd-vt`, `.jd-pop` (+ `.it`, `hr`, `h4`, `kbd`, `.jd-ctx`), `.jd-tag`, `.jd-range`, `.jd-var`, `.jd-textbox`, `.jd-launch`, `.gsi-btn` (Google sign-in). Also the `html[data-cards='lab']` card-look block (~:395-620) and `--ts-*` text-role scaling (`.board-root [class*='text-[13px]']` etc., ~:468+). Global `corner-shape: squircle` rule near the `.rounded-full ... { corner-shape: round }` line (~:385). Respects `prefers-reduced-motion` (:256-262 area and `.jd-shake`). |
| `newtab/app.css` | 4 | `@config` full, `@tailwind components; @tailwind utilities;` only (no base). |
| `newtab/generated/kit-tokens.css` | 115 | **Generated, git-ignored** (`.gitignore:7`) by `scripts/gen-config.mjs:12-27`, which copies only the `:root` and `:root[data-theme='dark']` blocks out of `node_modules/alvo-kit/dist/tokens.css` on every `npm run dev`/`build`. Contains the alvo-kit tokens: fonts (`--font-sans: Inter...`, overridden later by styles.css), radii, `--ink/-2/-3/-4`, `--line/-2`, `--paper/-2/-3`, `--gain/--loss`, `--chart-*`, `--shadow-card/-pop`, etc. as space-separated RGB triples, light and dark. |
| `popup/popup.css` | 13 | Popup only: 300px popup, orange `#FF5B14` accents (`.link`, `.status li.ok::before`, `input:focus`), `.logo` Nothing You Could Do. |

**Token values defined in `newtab/styles.css`** (light `:root` :17-45, dark `:root[data-theme='dark']` :47-73):

| Token | Light | Dark |
| :-- | :-- | :-- |
| `--jody` (RGB triple) | `11 153 255` | `11 153 255` |
| `--jody-soft` | `230 244 255` | `14 42 64` |
| `--jody-ink` | `0 104 189` | `110 194 255` |
| `--canvas` | `#f2f2f2` | `#1e1e1e` |
| `--track` | `#e8e8e8` | `#161616` |
| `--dot` / `--dot-near` | `rgba(0,0,0,.17)` / `.15` | `rgba(255,255,255,.14)` / `.12` |
| `--panel` | `#ffffff` | `#2c2c2c` |
| `--panel2` | `#f7f7f7` | `#252525` |
| `--pline` | `#e3e3e3` | `#3d3d3d` |
| `--chip` | `#ebebeb` | `#2f2f2f` |
| `--mute` | `#5c5c5c` | `#ababab` |
| `--acc` / `--acc-ink` / `--acc-soft` | `#0b99ff` / `#0068bd` / `#e6f4ff` | `#0b99ff` / `#6ec2ff` / `#0e2a40` |
| `--ok` / `--ok-soft` | `#1f7a45` / `#e3f3e8` | `#62c98f` / `#1c3324` |
| `--viz-1` / `--viz-muted` / `--viz-grid` | `#257de0` / `#c4c4c4` / `#ededed` | `#338ced` / `#5e5e5e` / `#383838` |
| `--sh` | `0 1px 2px rgba(0,0,0,.05), 0 8px 24px rgba(0,0,0,.07)` | `0 1px 2px rgba(0,0,0,.3), 0 8px 24px rgba(0,0,0,.35)` |
| `--inkp` | `#141413` | `#eeede8` |
| `--shadow-card`, `--shadow-pop` | overridden here (card: `0 1px 0 rgb(0 0 0/.02), 0 1px 3px rgb(0 0 0/.05), 0 8px 24px -16px rgb(0 0 0/.12)`) | darker variants |
| `--font-sans` | `'Libre Franklin', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif` | same |
| `color-scheme` | light | dark |

Variants: `:root[data-accent='orange']` (:75-88) restores the pre-D-31 orange (`--jody: 255 126 41`, `--acc: #ff7e29`, ...), `:root[data-canvas='warm']` (:89-105) a warm canvas (`#e6e4df` light, `#151513` dark). Second `:root` block (~:390-410): `--rad-card 28px`, `--rad-small 20px`, `--rad-zone 32px`, `--rad-sticky 16px`, `--rad-chrome 20px`, `--rad-pop 18px`, `--card-pad 20px`, `--card-in`, `--sh-y 12px`, `--sh-blur 32px`, `--sh-a .06`, `--sh-k 1` (dark 6.5), `--card-out`, `--in-outline 1.5px`, `--in-scale 1.02`, `--in-tilt -0.5deg`, `--chrome-out`; `:root { --ts-small..--ts-sticky: 1; --fade-h: 40px }`.

**Surprise**: brand color is now **Jody blue `11 153 255`** (D-31) while `tailwind.config.js:15` comment and `docs/DESIGN_SYSTEM.md` section 0 still say "Jody orange `#FF5B14`"; `popup.css` still uses orange; orange remains as `data-accent='orange'`. A kit must read `--jody`, `--acc` etc. and never hard-code a brand color.

**Fonts and loading**: bundled from npm (`@fontsource/*`), so no remote fonts. Libre Franklin 400/500/600 latin, Caveat 500/600 latin, Nothing You Could Do 400 latin are imported in boot CSS; Vite emits hashed `.woff2`/`.woff`. `fontPreload()` plugin (`vite.config.js:26-37`) injects `<link rel=preload as=font>` for Libre Franklin 400 and 600 woff2 into `index.html` (D-22). Instrument Serif and Inter are installed but not imported by the boot CSS (Inter is the alvo-kit default via `kit-tokens.css`, overridden by `--font-sans`; instrument-serif was replaced by Libre Franklin per `DESIGN_SYSTEM.md:60`). `manifest.json` lists `fonts/*` as `web_accessible_resources` but `extension/public/` has no `fonts/` folder (only `brand/`, `icons/`, `manifest.json`).

**Dark mode mechanism** (`extension/src/lib/theme.js`): setting is `system | light | dark`. `resolveTheme(setting, prefersDark)` (:2) and `applyTheme(setting, doc)` (:9-13) set `document.documentElement.dataset.theme = 'light' | 'dark'` (attribute `data-theme` on `<html>`). `watchSystemTheme()` (:16-23) re-applies on `prefers-color-scheme` change while the setting is `system`. Called synchronously in `boot.js:15` before first paint (from the localStorage snapshot) and again in `main.jsx` after hydrate. Tailwind `dark:` variants use `[data-theme="dark"]`. `index.html:8` also carries an inline critical `<style>` with canvas background for both attribute and `prefers-color-scheme`. A kit must honor `[data-theme='dark']` on an ancestor, not `.dark` and not only media queries.

**Design variables** (`extension/src/lib/designVars.js`): `DESIGN_KEY = 'jody.design.v1'` in localStorage (:6). `DESIGN_DEF` (:9-41) holds defaults (radCard 28, radSmall 20, radZone 32, radSticky 16, radChrome 20, radPop 18, cardIn 100, cardPad 20, fadeOn true, fadeH 40, tsSmall/Body/Title/Display/Sticky 100, shY 12, shBlur 32, shA 6, restStroke true, restShadow false, restInner false, hovStroke false, hovShadow true, hovInner true, inOutline 1.5, inScale 2, inTilt -0.5, linkHint true, hintSize 60, sizes {}). `BUILTIN_SIZES` (:49-60) are default component sizes. `clean()` (:72-87) sanitizes. `applyDesignVars()` (:95+) writes CSS custom properties (`--rad-*`, `--card-pad`, `--fade-h`, `--card-in-op`, `--ts-*`, `--sh-y/-blur/-a`, `--in-*`) onto `<html>` style and `data-rest`, `data-hover`, `data-fade`, `data-linkhint` attributes. Called from `boot.js:17` before first paint. So component radii/padding/shadows are **runtime-tunable CSS variables**; kit components that should follow the design panel must read `--rad-*`, `--card-pad`, `--sh`, `--card-out`, not hard-code.

### A6. Build and ports

Three Vite configs, run in sequence by `npm run build` (`package.json:9`: `gen-config` then three `vite build --config ...`):

1. `extension/vite.config.js` (main): plugins `react()`, `manifestPatch()` (closeBundle: writes Google client id into `dist/manifest.json`), `fontPreload()`. `root = extension/`, `base: './'`, `define: { __JODY_LOGO__ }` (boolean from presence of `public/brand/jody-logo.svg`), `server: { port: 5390 }`, `resolve.alias: { '@shared': ../shared }`. `build`: `outDir: 'dist'`, `emptyOutDir: true`, **`target: 'chrome120'`**, `modulePreload: { polyfill: false }`, `rollupOptions.input`: `newtab` (index.html), `popup` (popup.html), `offscreen` (offscreen.html). **No `manualChunks`**; code-splitting is by dynamic `import()`/`React.lazy` only. `publicDir` default (`extension/public`).
2. `extension/vite.worker.config.js`: service worker built separately, `publicDir: false`, `target: 'chrome120'`, `modulePreload: false`, input `src/worker/index.js`, `output: { format: 'es', entryFileNames: 'worker.js', inlineDynamicImports: true }` (because Vite's preload helper references `document`).
3. `extension/vite.content.config.js`: content script as a **lib-mode IIFE** (`lib: { entry: src/content/index.js, name: 'JodyPage', formats: ['iife'], fileName: () => 'content.js' }`), `publicDir: false`, target chrome120. No React in it. A kit must never be imported from the worker or content script (document, React, lazy chunks).

**Ports (all machine-wide, for choosing a non-clashing kit port range):**

| Port | Owner | Source |
| :-- | :-- | :-- |
| 5390 | jody-app `npm run dev` (Vite) | `extension/vite.config.js:45`; Supabase `site_url` `supabase/config.toml:12` |
| 5391 | jody-app "board lab" `npm run lab` | `docs/BOARD_LAB.md:14` (script not present in `package.json`: UNVERIFIED / stale doc) |
| 54321 / 54322 | Supabase API / DB | `supabase/config.toml:5,8` (other Supabase CLI default ports 54323+ are implied by `supabase start`, **UNVERIFIED** here) |
| 5190 | newtab-prototype Vite dev and `preview --port 5190` | `newtab-prototype/vite.config.js:8`, `package.json:10` |
| 5293 | prompts-prototype Vite dev (proxies `/api` to 5294) | `prompts-prototype/vite.config.js:7` |
| 5294 | prompts-prototype API (`PORT=5294` in `dev`); `server/src/index.js:23` default 5194 | `prompts-prototype/package.json` dev script |
| 5194 | prompts-prototype server default when `PORT` unset | `server/src/index.js:23` |
| 6106 | alvo-kit Storybook dev | `AK/package.json:104` |
| 6107 | alvo-kit built Storybook (served by `scripts/serve.mjs`), Playwright `SB_PORT` default, screenshots scripts | `AK/package.json:110`, `AK/playwright.config.ts:6`, `AK/scripts/serve.mjs:7` |
| 6118 / 6119 | alvo-kit consumer smoke apps (react18 / react19) | `AK/examples/consumer-react18/playwright.config.mjs:3`, `consumer-react19/...:3` (`consumer-treeshake` has no server) |
| 6006 | Storybook default (not used by alvo-kit; free) | n/a |
| none | jody-app perf gate and e2e (load unpacked extension via `chrome-extension://<id>/`, no HTTP server) | `scripts/lib/load-extension.cjs` |
| Intelligence / Intelligence2 / Intelligence3 | `Intelligence`, `Intelligence3` have only `docs/`; `Intelligence2/t3code` is a different monorepo (`vite.config.ts` imports `vite-plus`), no jody-related port found (**ports not enumerated, UNVERIFIED**) | |

**Suggested non-clashing kit ports**: Storybook dev **6206**, built Storybook / Playwright **6207**, consumer smoke apps **6218 / 6219 / 6220** (mirrors alvo-kit's 61xx pattern one hundred higher; nothing found using 62xx). Avoid 5xxx (jody + prototypes) and 61xx (alvo-kit).

### A7. Tests and gates today

- **Unit**: `npm test` = `node --test --test-reporter=dot "shared/**/*.test.js" "extension/**/*.test.js" "supabase/**/*.test.js" "scripts/**/*.test.js"` (`package.json:11`). 86 `*.test.js` files (excluding node_modules/dist/backup). Plain `node:test` + `node:assert`. **No DOM and no component tests**: nothing imports jsdom, testing-library or `react-dom/server`; the one "renderer" test (`widgets/renderers/safe.test.js`) greps source files for `dangerouslySetInnerHTML|innerHTML`. Tests are pure-logic (store, geometry, camera, formulas, crypto). Verified `node --test` works on `extension/src/lib/*.test.js` on this machine (all pass).
- **E2E** (`npm run e2e` = `NODE_PATH=$(npm root -g) node scripts/e2e/run.cjs`): runs `setup-smoke.cjs`, `ui-smoke.cjs`, `page-smoke.cjs` in `scripts/e2e/`, each a Playwright script (`require('playwright')`, global install) that launches Chromium with the unpacked `extension/dist` (`scripts/lib/load-extension.cjs`: `launchPersistentContext`, `channel: 'chromium'`, headless, `--load-extension`). Fails if output matches `errors [ '...` . **Playwright is global-only and absent on this machine** (see headline 7).
- **Perf gate** (`npm run perf` -> `scripts/perf-gate.cjs`, needs a prior `npm run build`): seeds a boot snapshot (default 8 stickies + 2 text + 2 widgets + matrix + 2 stickers; `PERF_SEED=heavy` gives 40 items + 4 widgets) into the extension's localStorage, reloads `index.html` 15 times (`PERF_RUNS`) after one warm-up, viewport 1440x900. Measures: median FCP, p95, count of non-extension network requests before FCP, and **gzip size (level 9) of the JS files requested up to `window.__jodyAppMounted`** (App's first effect, `App.jsx:50-52`). **Budgets** (`perf-gate.cjs:13`): `fcpMedianMs` 110 (or `PERF_FCP_LIMIT_MS`; when `../newtab-prototype/dist` exists it measures the prototype and raises the limit to `max(110, 1.2 x prototype median)`, lines 109-115), `requests` 0, `jsGzKb` **120**. Exit 1 on any breach. CSS size is **not** measured; neither is total bundle size or lazy chunk size. `docs/PLAN.md` section 6 also lists p95 FCP <= 100 ms (warm, M-series) and no long tasks > 50 ms during boot (not automated in the script).
- **Privacy canary** `npm run privacy` (`scripts/privacy-canary.mjs`): runs selected test files and greps dumps.

**Rules for a kit (CLAUDE.md rules 2 and 9, ARCHITECTURE section 3, DESIGN_SYSTEM section 4):**

- Rule 2: "The new tab is sacred. Nothing on the boot path may wait on the network, IndexedDB or the worker before first paint. The perf gate must pass."
- Rule 9: "Dependency-light. New runtime dependencies need a DECISIONS row and must not grow the boot chunk." A new `jody-kit` runtime dependency therefore needs a `DECISIONS.md` row.
- `ARCHITECTURE.md:50-58`: `index.html` is tiny with inline critical CSS; `boot.js` paints the board from a localStorage snapshot in plain DOM **before** React is imported (`boot.js:27-31` imports `main.jsx` after `requestAnimationFrame`+`setTimeout`); lazy chunks are settings, onboarding, command bar, charts, Markdown renderer.
- `DESIGN_SYSTEM.md:121`: "no kit module in the boot chunk except tokens and the primitives the board chrome needs" (today: only `alvo-kit/primitives/Button.js` is scanned for the boot CSS, `tailwind.boot.config.js:11`).
- Constraints that follow for jody-kit (my inference from the above):
  1. Per-module ESM with `"sideEffects": ["**/*.css"]`, subpath exports per area, no barrel that drags everything in (alvo-kit's `preserveModules` layout already does this; app imports use subpaths).
  2. **Initial JS budget 120 KB gzip is shared with React, the board, store and everything else**; anything the kit adds to the boot chunk counts. Heavy parts (charts, tables, markdown) must be separately importable so the app can `React.lazy` them.
  3. Kit CSS must be split: a tiny tokens/boot layer and a larger lazy layer, or (current alvo-kit approach) shipped as a Tailwind preset plus literal class names in `dist/*.js` that the app's two Tailwind configs scan via `content` globs. Either way the app must be able to include only boot-relevant kit files in `tailwind.boot.config.js`. Class names must be static strings (no dynamic concatenation) or Tailwind will not see them.
  4. No network, no fonts fetched at runtime, no `localStorage`/IndexedDB await before first paint, no top-level side effects in module scope (module evaluation cost counts toward FCP).
  5. Must not be imported from `worker/` or `content/` (document, React).
  6. Target `chrome120`/ES2022; no polyfills.

### A8. Browser target and CSP (MV3)

`extension/public/manifest.json`: `manifest_version: 3`; new tab override (`chrome_url_overrides.newtab: index.html`); background service worker `worker.js` as an ES module; action popup `popup.html`; permissions `storage, unlimitedStorage, identity, alarms, offscreen, notifications, scripting, tabs, declarativeNetRequestWithHostAccess`; host permissions for googleapis, accounts.google.com, openrouter, anthropic, generativelanguage, openai, `*.supabase.co`; `optional_host_permissions: <all_urls>`; **`content_security_policy.extension_pages = "script-src 'self'; object-src 'self'"`** (:55-57); `web_accessible_resources` `fonts/*` for `<all_urls>`.

What that means for a UI kit:
- **No inline scripts, no `eval`/`new Function`, no remote scripts, no `wasm-unsafe-eval`** (the policy replaces the MV3 default and does not allow it). Libraries that use `new Function` (some template, formula or schema compilers) will break. `docs/SECURITY.md:66-67` repeats "no remote code (MV3); no `eval`" and rule 4 in `CLAUDE.md` says no model output as HTML; `safe.test.js` forbids `innerHTML`/`dangerouslySetInnerHTML` in renderers, so kit components must not use them either for model-supplied text.
- `style-src` and `font-src` are **not restricted** by this CSP (no `default-src`), so inline `style=""` attributes, injected `<style>` tags and Tailwind arbitrary values all work. Remote fonts are therefore technically not blocked by CSP, but they are banned by the perf rule (0 network requests before FCP) and privacy posture; fonts must be bundled `@fontsource` files (Vite emits hashed woff/woff2).
- Do not ship `.d.ts`-only or runtime code that touches `chrome.*` APIs; the kit must be extension-agnostic.
- Extension pages are `chrome-extension://` origin, so absolute asset URLs (`/foo.svg`) in kit CSS break (`base: './'` in the app, `brand/...` relative image paths in `brand.jsx:3-12`). The kit must not reference absolute-path assets; use `new URL(..., import.meta.url)` or take URLs as props. (Inference, **UNVERIFIED** against a built kit.)
- `chrome120` minimum: supports `@layer`, `:has()`, container queries, `color-mix()`, `corner-shape` is Chromium-only experimental (the app already uses `corner-shape: squircle`, `styles.css`, which is ignored by older engines).
- The content script runs in the host page with a shadow root; kit CSS must not be assumed to reach it.

---

## Part B. alvo-kit as reference

Path: `AK`. Versions below are the **installed** ones from `AK/node_modules`.

### B1. Build

- `AK/package.json`: `"type": "module"`, `"sideEffects": ["**/*.css"]` (:7-9), `"files": ["dist", "tailwind-preset.cjs"]`, `main`/`module` `./dist/index.js`, `types` `./dist/index.d.ts`, `exports` map with **19 subpath entries** (`.`, `./provider`, `./theme`, `./format`, `./hooks`, `./icons`, `./privacy`, `./primitives`, `./overlays`, `./navigation`, `./shortcuts`, `./table`, `./grid`, `./filters`, `./dates`, `./charts`, `./export`, `./print`, `./dashboard`, `./board`), each `{ "types": "./dist/<x>/index.d.ts", "import": "./dist/<x>/index.js" }` (no `require`/`default` condition, ESM only), plus `./styles.css`, `./tokens.css`, `./tailwind-preset` -> `./tailwind-preset.cjs`, `./package.json`.
- Scripts (`:103-125`): `build` = `build:lib && build:types && build:css`; `prepack` runs `build`.
- `AK/vite.config.ts` (lib mode, **Vite 8 / Rolldown**): `plugins: [react()]` (plugin-react 6), `build.outDir 'dist'`, `emptyOutDir`, `sourcemap: true`, `cssCodeSplit: false`, `lib.entry` = an object of `index` + one `<area>/index` per entry in an exported `ENTRIES` array, `formats: ['es']`, **`rolldownOptions`** (not `rollupOptions`, Vite 8 naming): `external: /^(react|react-dom|react\/jsx-runtime|recharts|exceljs|lucide-react)(\/|$)/`, `output: { preserveModules: true, preserveModulesRoot: 'src', entryFileNames: '[name].js' }` (one output file per source module, `.js` + `.js.map`). On Vite 6 the key is `rollupOptions`.
- `AK/tsconfig.json`: `target ES2022`, `lib [ES2023, DOM, DOM.Iterable]`, `module ESNext`, `moduleResolution Bundler`, `jsx react-jsx`, `strict true` with `noImplicitAny false`, `noUnusedLocals false`, `skipLibCheck`, `esModuleInterop`, `resolveJsonModule`, `isolatedModules`, `allowJs false`, `types [vite/client, @testing-library/jest-dom]`, `paths { alvo-kit: src/index.ts, alvo-kit/*: src/* }`; `include` src, stories, fixtures, .storybook, e2e, config files.
- `AK/tsconfig.build.json`: extends the above; `noEmit false`, `declaration true`, `emitDeclarationOnly true`, `outDir dist`, `rootDir src`, `types [vite/client]`, `paths {}`; includes `src`, excludes tests, stories, `__fixtures__`, `story-utils`. So **types come from plain `tsc`, not a Vite plugin**; Vite only does JS. Output `dist/<mod>.d.ts` sits beside `dist/<mod>.js` (verified in `dist/primitives/`: `Button.d.ts`, `Button.js`, `Button.js.map`).
- **CSS** (`build:css`, `:108`): `tailwindcss -c tailwind.config.cjs -i src/styles/index.css -o dist/styles.css --minify` (Tailwind 3 CLI), then `dist/tokens.css` is hand-concatenated with `cat` from `src/styles/tokens.css`, `designs/calm2.css`, wrapped `@media screen { calm2/controls.css calm2/data.css }`. Consumers choose: (a) `import 'alvo-kit/styles.css'` (compiled) or (b) Tailwind preset `alvo-kit/tailwind-preset` + `content: ['./node_modules/alvo-kit/dist/**/*.js']` + `import 'alvo-kit/tokens.css'`. `AK/tailwind.config.cjs` = preset + content globs. `AK/postcss.config.cjs` = tailwind + autoprefixer.
- `AK/tailwind-preset.cjs` (CJS, 14 KB): `kitBase` (html/body defaults, `:focus-visible` outline, scrollbar styling, `touch-action`), keyframes prefixed `alvo-*`, component classes (`.focus-ring`, `.tap`, etc.), color tokens `rgb(var(--x) / <alpha-value>)`. Known gap logged in `scripts/test-consumers.mjs:96`: the preset path lacks the component classes (focus ring, touch hit areas).
- Peers (`package.json:126-146`): `react ^18.3.0 || ^19.0.0`, `react-dom` same, `recharts ^3.0.0`, optional `@fontsource/figtree`, `exceljs`, `tailwindcss ^3.4.0`. Only runtime `dependency`: `lucide-react ^1.74.0`.
- Not used by alvo-kit: publint, `@arethetypeswrong/cli`, size-limit, `vite-plugin-dts`. Size and tree-shake checks are done by `scripts/test-consumers.mjs`.
- Lint/format: `oxlint src stories e2e fixtures && prettier --check "src/**/*.{ts,tsx,css}"` (`.oxlintrc.json` only has `no-restricted-imports` banning `react-router(-dom)`; `.prettierrc`: singleQuote, printWidth 140, semi, trailingComma all).

### B2. Storybook

- `AK/.storybook/main.ts`: `@storybook/react-vite` 10.6.7; stories `../stories/**/*.mdx`, `../stories/**/*.stories.@(ts|tsx)`, `../src/**/*.stories.@(ts|tsx)`; addons `@storybook/addon-docs`, `@storybook/addon-a11y`, `@storybook/addon-vitest` (all 10.6.7); `core.disableTelemetry`; `viteFinal` adds `optimizeDeps.include: ['recharts','exceljs','lucide-react']` and aliases `alvo-kit` -> `../src`.
- `AK/.storybook/preview.tsx`: imports self-hosted `@fontsource` CSS (Inter, JetBrains Mono, Figtree) and `../src/styles/index.css`; decorator `withKit` applies theme/design/accent through the kit's public `applyTheme` and wraps stories in `AlvoKitProvider` with an in-memory `storage` (so stories never touch real localStorage) and a stub `navigate`; toolbar globals `theme` (light, dark, dracula, navy), `design`, `accent`, `stealth`; **`parameters.a11y: { test: 'error' }`** (axe violations fail the vitest run); viewport presets phone 393x852, tablet 834x1194, desktop 1440x900; `storySort` Introduction, Foundations, Patterns, Components, Scenarios. `manager.ts`: custom `brandTitle`. `KitProviders.tsx`: extra provider wrappers (not read in detail).
- `AK/.storybook/vitest.setup.ts`: `setProjectAnnotations([a11y, project])` (applies the a11y annotations and the preview to Vitest runs).
- Interaction tests are story `play` functions, run by `@storybook/addon-vitest` in a real Chromium via Vitest browser mode (next).

### B3. Vitest (`AK/vitest.config.ts`)

`defineConfig` from `vitest/config`, `plugins: [react()]`, `resolve.alias { 'alvo-kit': src }`, **two `projects`** (both `extends: true`):
1. `unit`: `environment: 'jsdom'`, `include: ['src/**/*.test.{ts,tsx}', 'fixtures/**/*.test.ts']`, `setupFiles ['./vitest.setup.ts']` (jest-dom matchers + `cleanup()` after each).
2. `storybook`: `plugins: [storybookTest({ configDir: .storybook })]` (from `@storybook/addon-vitest/vitest-plugin`), `testTimeout 30000`, `browser: { enabled, headless, provider: playwright({}) (from '@vitest/browser-playwright'), instances [{ browser: 'chromium' }] }`, `setupFiles ['./.storybook/vitest.setup.ts']`.
Run via `npm test` (`--project unit`) and `npm run test:stories` (`--project storybook`).

### B4. Playwright (`AK/playwright.config.ts`)

`testDir ./e2e`, `timeout 30s`, `expect.toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' }`, `fullyParallel`, reporter `list` + `html` (line on CI), `use`: `baseURL http://localhost:${SB_PORT||6107}`, `timezoneId America/Los_Angeles`, `locale en-US`, `reducedMotion reduce`, `acceptDownloads`, `trace retain-on-failure`. **Projects**: `desktop` (Desktop Chrome, 1440x900), `tablet` (iPad Pro 11 emulated in Chromium), `phone` (iPhone 15 emulated in Chromium); optional `desktop-webkit`, `phone-webkit` when `PW_WEBKIT=1`. `webServer`: `node scripts/serve.mjs storybook-static ${PORT}`, `reuseExistingServer: true`. Tests run against the **built** Storybook (`npm run build:storybook` first).

- Component e2e: `AK/e2e/components/*.spec.ts` (a11y-touch, charts-export, datatable, dates-filters, navigation, overlays, print, sheetgrid), `AK/e2e/smoke.spec.ts`. Helpers: `e2e/helpers/story.ts` (`openStory(page, id, globals)` opens `/iframe.html?id=...&viewMode=story&globals=theme:dark`, fixes the clock with `page.clock.setFixedTime(2026-11-18T10:00-08:00)`, waits for `#storybook-root > *` and `document.fonts.ready`; `openClean` routes story chunks to rename the `play` export so play functions do not race the test; `remountStory` emits `forceRemount` on the Storybook channel), `a11y.ts` (resolves `axe-core/axe.min.js`, `smallTargets()` hit-area probe with `elementFromPoint`), `scenario.ts`, `touch.ts`.
- Scenarios: `AK/e2e/scenarios/{cross-cutting,crypto,quickledger,wealth}.spec.ts` (4 specs), one `describe` per scenario and one test per "Checks" item from `AK/docs/TESTING.md` section 4. Story sources in `AK/stories/scenarios/*.stories.tsx` (+ `_shared.tsx`, README). Fixtures: `AK/fixtures/{wealth,quickledger,crypto,rng}.ts` (seeded generators, never real data; `fixtures.test.ts` runs in the vitest `unit` project).
- **Visual** (`@visual` tag in the title): `AK/e2e/visual/components.spec.ts` (14 stories x light/dark; `test.skip` unless project is `desktop` or `phone`) and `scenarios.spec.ts`; baselines in `e2e/visual/*-snapshots/` named `<name>-<theme>-<project>-linux.png` (56 files for components). **Baselines are `-linux`**, so they were produced on Linux (Docker), and will not match on this Mac (`-darwin` suffix) without regenerating. `AK/docs/TESTING.md:94` says to use Playwright's Docker image for CI. `npm run test:e2e` excludes `@visual` (`--grep-invert`), `npm run test:visual` runs only them.
- `AK/scripts/serve.mjs`: dependency-free static server (path-traversal guard, no-cache).

### B5. `AK/scripts/test-consumers.mjs` (exact behavior)

1. `npm run build` in alvo-kit; abort on failure.
2. Wipe `.cache/pack`, run `npm pack --json --ignore-scripts --pack-destination .cache/pack`; reads tarball name, size and entry count.
3. For each of `examples/consumer-react18`, `consumer-react19`, `consumer-treeshake`: delete its `dist` and `node_modules/alvo-kit`; `npm install --no-audit --no-fund --no-package-lock` (installs the example's own deps; react18 pins `react 18.3.1`, treeshake `~19.2.0`; examples use Vite ^8.3.8 + plugin-react ^6.3.0 + Tailwind ^3.4.19); then `npm install --no-save <tarball>` (the real packed kit, not a symlink); reads the resolved `react` version; `npx vite build`; collects `dist/assets` sizes (raw and gzip) for JS and CSS; if a `smoke.spec.mjs` exists, runs `npx playwright test -c <example>/playwright.config.mjs` from the kit root.
4. Smoke spec (`examples/consumer-react18/smoke.spec.mjs`): page loads, h1 contains "Consumer", sidebar landmark visible, table with 4 rows, a `.recharts-surface`, date textbox has 2026, opens a modal and closes it with Escape, `--paper` CSS variable is non-empty (tokens applied), and **no console errors or page errors**.
5. Bundle assertions: the `consumer-treeshake` app (imports only `alvo-kit/format`) must contain no recharts, no React (`createElement|jsx-runtime|react-dom` in a chunk > 20 KB) and total JS < 15 KB; react18 and react19 builds must contain chart code (sanity); built CSS of react18 and react19 must contain `.focus-ring`, `.tap`, `--paper` (the react18 preset-only path only warns for the first two unless `STRICT_STYLES=1`).
6. Exit code 1 on any failure.

### B6. Other alvo-kit facts worth mirroring

- `npm run test:all` = typecheck, lint, unit, stories, build, build:storybook, test:e2e, test:visual, test:consumers (`package.json:122`). No hosted CI (`docs/TESTING.md:94`).
- Provider pattern: `AlvoKitProvider` takes `storage`, `navigate`, `currentPath`, `namespace`, so the kit is router- and storage-agnostic (relevant to jody: no router, storage = localStorage/IndexedDB with its own boot snapshot).
- Docs: `AK/docs/{ARCHITECTURE,DECISIONS,INVENTORY,PLAN,TESTING,CALM2_THEME,ADOPTING_CALM2}.md`, `AK/COMPONENT_MAP.md` generated by `scripts/component-map.mjs`.

---

## Part C. Proposed jody-kit toolchain and version differences

Rule from the brief: the kit's own **vite / react / tailwind / lucide dev versions should equal jody-app's installed versions** where possible and **peerDependencies must accept the app's versions**.

All "latest" values are from `npm view` on Dec 18, 2026 (PT).

### C1. Compatibility facts verified in the registry

| Question | Answer (source) |
| :-- | :-- |
| Which Storybook supports Vite 6 and React 18? | **Storybook 10.6.x**: `@storybook/react-vite@10.6.11` peers `vite ^5 || ^6 || ^7 || ^8`, `react ^16.8 || ... || ^18 || ^19`, `typescript >=4.9.x`. **Storybook 11.0.7** also works: `@storybook/react-vite@11.0.7` peers `vite ^6.3.0 || ^7 || ^8`, `react ^18 || ^19`, `typescript ^5.9 || ^6 || ^7`. Storybook 9 (9.1.22) also exists. Storybook 10 supports a wider Vite range (5 to 8), Storybook 11 raises the floor to 6.3. jody-app has Vite 6.4.6, so both work. The registry shows no `engines.node` for storybook packages (**Node floor UNVERIFIED** from the registry; Storybook docs historically state 20.19+/22.12+). |
| Which Vitest major supports Vite 6? | **Vitest 4.1.12** peers `vite ^6.0.0 || ^7 || ^8`, node `^20 || ^22 || >=24`. **Vitest 5.1.2** peers `vite ^6.4.0 || ^7 || ^8`, node `^22.12 || ^24 || >=26`. Vite 6.4.6 (jody-app) satisfies both. Vitest 3.2.7 also exists (older). |
| `@storybook/addon-vitest` vs Vitest | 10.6.11 and 11.0.7 both peer `vitest ^4 || ^5`, `@vitest/browser ^4 || ^5`, `@vitest/browser-playwright ^4 || ^5`. |
| Does `@vitejs/plugin-react` 4.x work with these? | **Yes for Vite 6.** `@vitejs/plugin-react@4.7.0` peers `vite ^4.2 || ^5 || ^6 || ^7`, engines `^14.18 || >=16`. It does not depend on Vitest/Storybook. Storybook's react-vite framework adds its own React handling and works with Vite 6. **`@vitejs/plugin-react@6.3.1` peers only `vite ^8.0.0`**, so alvo-kit's plugin version is unusable on Vite 6. 5.2.0 exists (not checked for peers; **UNVERIFIED**). |
| Node >= 22 | Vite 6.4.6: `^18 || ^20 || >=22` (ok). plugin-react 4.7: ok. Vitest 4: `^20 || ^22 || >=24`. **Vitest 5: `^22.12 || ^24 || >=26`** (rules out 22.0 to 22.11 and 23.x). **jsdom 31.3.0: `^22.22.2 || ^24.15.0 || >=26`** (rules out 22.12 to 22.21 and 24.0 to 24.14). `@testing-library/jest-dom` 8: node >=22, peer `vitest >=5 <6`. size-limit 14: `^22.19 || ^24.5 || >=26`. `@axe-core/playwright` 4.14.1: `>=22.12.0`. Playwright 1.66: `>=20`. The machine's Node 24.21.0 satisfies all. So `engines.node` for the kit should be `>=22.22.2 <23 || >=24.15` or simply `^22.22.2 || ^24.15.0 || >=26` if jsdom 31 stays; with `>=22` the app's own engine is looser than the kit's dev tools, which is fine because dev tools do not ship to consumers. |
| TypeScript | Registry `latest` is **7.1.2**. Storybook 11 peers `typescript ^5.9 || ^6 || ^7`; Storybook 10 react-vite peers `>=4.9.x`. alvo-kit uses 5.9.3. TS 6.0.3 and 5.9.3 also exist. **Recommend 5.9.3** (proven in alvo-kit; TS 7 behavior with `tsc -p` declaration emit, `moduleResolution: Bundler` and the other tools is **UNVERIFIED**). |
| `@types/react` | Latest is 19.3.4; 18.3.33 is the latest 18.x. alvo-kit uses 19.3.0 against React 19.2. For a kit validated against React 18.3.1 (the app), use `@types/react` 18.3.x for the declaration build. Caveat (general knowledge, **UNVERIFIED** here): d.ts emitted against @types/react 18 may reference the global `JSX` namespace, which does not exist in @types/react 19; use `React.ReactElement` / `import type { ReactElement }` in public signatures and test the d.ts with `@arethetypeswrong/cli` and a React 19 consumer example (alvo-kit already ships react18 and react19 consumers). |
| Testing Library | `@testing-library/react` 16.3.3 peers `react/react-dom ^18 || ^19`, `@types/react ^18 || ^19`, `@testing-library/dom ^10` (must be installed explicitly, it is a peer). `@testing-library/user-event` 14.6.15 peers `@testing-library/dom >=7.21.4`. |
| Tailwind | Latest is **4.3.5**; the app and alvo-kit use **3.4.19** (latest 3.x). Stay on v3. alvo-kit's preset is a v3 CJS preset and the app depends on that. |
| Playwright | jody-app: global `playwright` (version **UNVERIFIED**, none installed here). alvo-kit: 1.63.0. Latest 1.66.1. |

### C2. Version table

Legend: "App" = jody-app declared / installed. "AK" = alvo-kit installed (declared in parentheses where different). "Differs?" refers to the recommended kit version vs the app. `n/a` means the app has no such tool.

| Tool | App (declared / installed) | alvo-kit (declared / installed) | Latest (Dec 18, 2026) | Recommended kit devDep | Differs from app? | Compatibility note |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| node | `>=22` / 24.21.0 | `>=22` / (same machine) | n/a | `engines.node`: `>=22.12` minimum for tooling; practical `^22.22.2 \|\| ^24.15.0 \|\| >=26` if jsdom 31 | Slightly stricter in dev only | Only affects contributors, not consumers; add `.nvmrc` = `24` |
| react (dev) | `^18.3.1` / **18.3.1** | `^19.2.0` / 19.2.0 | 19.3.1 | **18.3.1** (exact, equals app) | **No** | Add a second React 19 consumer example (as alvo-kit does) to prove the peer range |
| react-dom (dev) | `^18.3.1` / 18.3.1 | `^19.2.0` | 19.3.1 (peer `react ^19.3.1`) | **18.3.1** | No | Must equal react |
| react (peer) | n/a | `^18.3.0 \|\| ^19.0.0` | | `^18.3.0 \|\| ^19.0.0` | n/a | Accepts the app's 18.3.1 |
| vite | `^6.0.7` / **6.4.6** | `^8.3.8` / 8.3.8 | 8.4.4 (6.x latest 6.4.6, 7.x 7.3.8) | **6.4.6** (`^6.4.6`) | **No** | Vite 6 lib mode uses `build.rollupOptions` (alvo-kit uses Vite 8's `rolldownOptions`); `preserveModules` via `rollupOptions.output`. Vite 6 needs `@types/node` `^18 \|\| ^20 \|\| >=22` |
| @vitejs/plugin-react | `^4.3.4` / **4.7.0** | `^6.3.0` / 6.3.0 | 6.3.1 | **4.7.0** (`^4.7.0`) | **No** | 6.x needs Vite 8 only; 4.7.0 peers Vite up to 7 and keeps the automatic JSX runtime. |
| vitest | n/a | `^5.1.0` / 5.1.0 | 5.1.2 | **5.1.x** (`^5.1.2`) | n/a (app has none) | Peers `vite ^6.4.0 \|\| ^7 \|\| ^8`: 6.4.6 ok. Alternative 4.1.12 (node floor lower). Prefer 5 to match alvo-kit and Storybook 10/11 addon (which accepts 4 or 5) |
| @vitest/browser | n/a | `^5.1.0` / 5.1.0 | 5.1.2 | `^5.1.2` | n/a | Peer `vitest` exact same version; keep versions in lockstep |
| @vitest/browser-playwright | n/a | `^5.1.0` / 5.1.0 | 5.1.2 | `^5.1.2` | n/a | Peers `vitest` same version, `playwright *` |
| storybook | n/a | `^10.6.7` / 10.6.7 | 11.0.7 (10.x latest 10.6.11) | **10.6.x** (`^10.6.11`) to mirror alvo-kit; 11 is viable | n/a | Storybook 11 raises vite floor to 6.3 (app 6.4.6 ok). Recommend staying on 10 for now: same major as the sibling kit and wider Vite range; revisit 11 together with alvo-kit |
| @storybook/react-vite | n/a | `^10.6.7` | 11.0.7 | `^10.6.11` | n/a | Peer `vite ^5..^8`, `react ^16.8..^19` |
| @storybook/addon-a11y | n/a | `^10.6.7` | 11.0.7 | `^10.6.11` | n/a | Peer `storybook` same minor |
| @storybook/addon-docs | n/a | `^10.6.7` | 11.0.7 | `^10.6.11` | n/a | Peer `@types/react ^18 \|\| ^19` (v11) |
| @storybook/addon-vitest | n/a | `^10.6.7` | 11.0.7 | `^10.6.11` | n/a | Peers `vitest ^4 \|\| ^5`, `@vitest/browser(-playwright) ^4 \|\| ^5` |
| @playwright/test | global `playwright` (UNVERIFIED version) | `^1.63.0` / 1.63.0 | 1.66.1 | `^1.63.0` (match alvo-kit) | Differs (app has none locally) | Also pin `playwright` same version; browsers via `npx playwright install chromium` |
| @testing-library/react | n/a | `^16.3.3` | 16.3.3 | `^16.3.3` | n/a | Add `@testing-library/dom ^10` explicitly (peer; alvo-kit gets it transitively, **UNVERIFIED**) |
| @testing-library/user-event | n/a | `^14.6.12` | 14.6.15 | `^14.6.12` | n/a | |
| @testing-library/jest-dom | n/a | `^7.0.1` / 7.0.1 | 8.0.0 | `^7.0.1` (or 8.0.0, peer `vitest >=5 <6`) | n/a | Use `@testing-library/jest-dom/vitest` import |
| jsdom | n/a | `^31.0.1` / 31.0.1 | 31.3.0 | `^31.0.1` | n/a | Node `^22.22.2 \|\| ^24.15 \|\| >=26`. Alternative `happy-dom` 21.0.4 (node >=20) has a looser floor but fewer web-API behaviors |
| happy-dom | n/a | not used | 21.0.4 | not needed | n/a | |
| axe-core | n/a | transitive 4.14.1 (used by `e2e/helpers/a11y.ts` via `require.resolve`) | 4.14.1 | add explicit `axe-core ^4.14.1` devDep | n/a | alvo-kit imports it without declaring it (works only because addon-a11y brings it): declare it |
| @axe-core/playwright | n/a | not used | 4.14.1 | optional | n/a | node >=22.12 |
| tailwindcss | `^3.4.17` / **3.4.19** | `^3.4.19` / 3.4.19 | 4.3.5 (3.x latest 3.4.19) | **3.4.19** (`^3.4.19`) | **No** | Stay on v3; peer `^3.4.0` optional (as alvo-kit) |
| postcss | `^8.4.49` / **8.5.33** | `^8.5.33` / 8.5.33 | 8.5.35 | `^8.5.33` | No | Tailwind 3 peer `postcss ^8.0.9` |
| autoprefixer | `^10.4.20` / **10.7.0** | `^10.6.2` / 10.6.2 | 10.7.1 | `^10.7.0` | No | Peer `postcss ^8.1.0` |
| lucide-react (dev) | `^0.460.0` / **0.460.0** (+ nested 1.94.0) | dep `^1.74.0` / 1.74.0 | 1.94.0 | dev `0.460.0` | **No** | See C3; do NOT make it a dependency |
| lucide-react (peer) | n/a | n/a (it is a dependency) | | `>=0.460.0 <2` (peer) | n/a | `^0.460.0` would exclude 1.x, so write an explicit range; both 0.460.0 and 1.94.0 expose all 104 icons the app uses. Peer `react ^16.5.1 \|\| ... \|\| ^19` is satisfied |
| typescript | n/a | `^5.9.3` / 5.9.3 | 7.1.2 (5.x 5.9.3, 6.x 6.0.3) | **5.9.3** | n/a | See C1. Needed even though the app is JS |
| @types/react | n/a | `^19.3.0` / 19.3.0 | 19.3.4 (18.x 18.3.33) | **18.3.x** for the main build; type-check a React 19 consumer too | n/a | See C1 caveat on `JSX` namespace |
| @types/react-dom | n/a | `^19.3.0` | 19.3.0 (18.x 18.3.7) | **18.3.x** | n/a | Pair with @types/react 18 |
| @types/node | n/a | transitive | 26.6.12 (22.x 22.20.8) | `^22.20.8` | n/a | Vite 6 and Vitest 5 peer ranges accept it |
| d.ts generator | n/a | plain `tsc -p tsconfig.build.json` (`emitDeclarationOnly`) | `vite-plugin-dts` 5.1.2 (4.5.4 for older), `unplugin-dts` 1.1.2 | **plain `tsc`** (same as alvo-kit) | n/a | No extra plugin, no api-extractor, `.d.ts` mirror the `preserveModules` layout. `vite-plugin-dts` 5 peers `vite >=3` and would also work, but is one more moving part |
| publint | n/a | not used | 0.3.25 | `^0.3.25` (add as `npm run lint:pkg`) | n/a | node >=18; checks `exports`/`files`/`sideEffects` |
| @arethetypeswrong/cli | n/a | not used | 0.18.6 | `^0.18.6` (`attw --pack . --profile esm-only`) | n/a | node >=20; use the `esm-only` profile because the kit ships ESM only |
| size-limit + @size-limit/file | n/a | not used (custom checks in test-consumers) | 14.3.0 | `^14.3.0` | n/a | node `^22.19 \|\| ^24.5 \|\| >=26`; budgets per subpath, gzip. Needs `@size-limit/esbuild` or a custom check to measure with a bundler; `file` preset only measures the file as-is (**UNVERIFIED** which preset is best) |
| oxlint | n/a | `^1.94.0` / 1.94.0 | not checked | `^1.94.0` | n/a | Mirror `.oxlintrc.json` |
| prettier | n/a | `^3.10.1` / 3.10.1 | not checked | `^3.10.1` | n/a | Mirror `.prettierrc` |
| @fontsource/* | `^5.2.5`/`^5.3.0`, all 5.3.0 | inter, jetbrains-mono, figtree `^5.3.0` | | `@fontsource/libre-franklin ^5.3.0`, `caveat ^5.3.0`, `nothing-you-could-do ^5.3.0` as dev (Storybook only); keep out of `dependencies`; optional peers | No | The app owns font loading; the kit only documents the family names it expects |
| three, minisearch | `^0.187.0`, `^7.1.1` | n/a | | not needed | n/a | Kit should not depend on them |
| recharts | transitive 3.11.3 (peer of alvo-kit) | dev `^3.11.0`, peer `^3.0.0` | | **do not use**; app draws SVG by hand | n/a | Reuse the VizCard approach if charts move into the kit |

### C3. lucide-react in detail

- **What resolves**: `APP/node_modules/lucide-react` is **0.460.0** (`peer react ^16.5.1 || ... || ^19.0.0-rc`, `sideEffects: false`, ESM at `dist/esm/lucide-react.js`). alvo-kit's own copy is **1.94.0** at `APP/node_modules/alvo-kit/node_modules/lucide-react` (`peer react ^16.5.1 || ... || ^19`, `@types/react *`). Inside `AK/node_modules` the resolved version is 1.74.0 (lower than the 1.94.0 the app lockfile picked, because the app's lock was resolved later).
- **Two copies are installed**, confirmed by `find node_modules -name lucide-react -maxdepth 4 -type d` (two results). Code imported through `alvo-kit/*` uses 1.94.0; app code uses 0.460.0. Bundled output includes each icon from whichever copy imports it (tree-shaken per icon, but an icon used by both sides would be included twice, with slightly different path data possible).
- **Full import list in jody-app** (`extension/src`, grep of every `import { ... } from 'lucide-react'`; 41 import statements, **104 unique icons**, all named imports, no namespace or dynamic imports; no `lucide-react/dynamic`). Counts are number of import statements naming the icon:

  `X:13, Check:9, Eye:9, FileText:8, MoreHorizontal:8, Plus:8, Sparkles:8, ChevronDown:7, Trash2:7, Link2:6, Type:5, AppWindow:4, ExternalLink:4, EyeOff:4, Globe:4, LayoutGrid:4, Mic:4, Pencil:4, RotateCw:4, Sheet:4, Table2:4, Wand2:4, ArrowUp:3, CalendarDays:3, ChartColumn:3, File:3, Image:3, Search:3, ArrowUpRight:2, Box:2, Brain:2, ChevronUp:2, Copy:2, Download:2, Eraser:2, Film:2, Folder:2, GitPullRequest:2, Keyboard:2, KeyRound:2, List:2, ListTodo:2, Lock:2, Maximize2:2, MessagesSquare:2, NotebookText:2, Presentation:2, RefreshCw:2, RotateCcw:2, Settings:2, Square:2, Upload:2, AlignCenter:1, AlignLeft:1, AlignRight:1, ArrowDown:1, ArrowDownAZ:1, ArrowLeftToLine:1, ArrowRightToLine:1, ArrowUpAZ:1, ArrowUpLeft:1, Bold:1, Calendar:1, CheckSquare:1, ChevronLeft:1, ChevronRight:1, Circle:1, CircleDot:1, Clock3:1, Columns2:1, Flame:1, Hand:1, Hash:1, Heart:1, Info:1, LayoutList:1, LayoutTemplate:1, Loader2:1, LogIn:1, MessageSquare:1, Monitor:1, MousePointer2:1, Music:1, Music2:1, PanelLeft:1, PanelRight:1, Pause:1, PenLine:1, Pipette:1, Play:1, SlidersHorizontal:1, Smartphone:1, SquareDashed:1, SquarePen:1, Star:1, Strikethrough:1, Target:1, ThumbsUp:1, Unlock:1, User:1, Users:1, Volume1:1, Volume2:1, VolumeX:1`

  Usage example: `tables/VizCard.jsx:6` imports `ChartColumn, ArrowUp, ArrowDown, RotateCw, Table2`.
- **Name compatibility**: a Node `require` of both packages shows **zero of the 104 names missing in either 0.460.0 or 1.94.0** (including legacy aliases `MoreHorizontal`, `Wand2`, `CheckSquare`, `Loader2`, `Table2`, `Clock3`). So icon names are safe across both; **visual path data may differ between 0.460 and 1.94** (**UNVERIFIED**, not diffed).
- Other icon mentions: `newtab/lab/labState.js:218` hand-copies lucide's link path and a broken-link path (`LINK_OFF_D`), and comment in D-86 notes the command icon is lucide's.
- **Recommendation**: make `lucide-react` a **peerDependency** of jody-kit (range `>=0.460.0 <2`, marked `peerDependenciesMeta.optional` only if icons are optional), a devDependency pinned at `0.460.0`, and mark it `external` in the build, so the app gets exactly one copy per its own choice (and note the alvo-kit nested copy would remain until alvo-kit also moves lucide to a peer).

### C4. Hand-made SVG icons and marks in jody-app

- `newtab/brand.jsx:17-24` `GoogleG` (inline 4-path Google "G", brand-guideline colors, `viewBox 0 0 48 48`); `:3` `Wordmark` and `:7` `JodyIcon` are `<img>` tags pointing at `brand/jody-wordmark.svg` and `brand/jody-icon.png` (relative URLs, files in `extension/public/brand`); `GmailLogo`, `SlackLogo`, `SpotifyLogo` are `<img>` PNGs; `GoogleButton` at :25. `define __JODY_LOGO__` (`vite.config.js:44`) toggles the official logo SVG.
- `newtab/items/Sticky.jsx:11-15` `JodyMark` (16x16 cursor arrow path `M3 2.2 L3 13 L6 10.2 L8.1 14.4 L10 13.5 L8 9.4 L12.2 9.4 Z`), plus small inline chevrons/close/pen glyphs at `Sticky.jsx:159,220,260,279,313`.
- `newtab/focus/ItemChrome.jsx:10` `ShyIcon` (custom "shy face"), `:21` `HideIcon` (chooses lucide `EyeOff` or `ShyIcon` based on a flag).
- `newtab/focus/TimerPanel.jsx:27` hourglass, `:99` play, `:104` pause-like glyph, `:338` small marker; `focus/DockedPanels.jsx:98,267`; `media/PlayerCard.jsx:57`; `focus/ItemPanel.jsx:167` and `widgets/WidgetFrame.jsx:321` (resize-corner 20x20 glyph); `tasks/SlackCard.jsx:137` (spinner arc); `cursors/TestCard.jsx:98,190,227,246` (arcs, command-key glyph via `CMD_D`, chevrons).
- `newtab/cursors/glyphs.js` (`export const CUR = {...}`): Jody cursor glyph path data exported from Figma (node ids 180:586 to 180:669 and rotate cursors 184:701/707/713/731), `engine.js:130` `groupIconSvg()` builds SVG strings.
- `newtab/lab/labState.js:218` link and unlink path data constants.
- Canvas: `board/MiniMap.jsx`; `<svg>` thumbnails `pages/PageThumb.jsx`.

---

## 9. Open questions and recommendations for the kit plan

1. **Relationship to alvo-kit**: the app already uses alvo-kit's tokens, preset, `Button`, `Input`, `Select`, `Toggle`, `Tabs`, `Badge`, `Spinner`, `Modal`, `Confirm`, `CommandBar`. jody-kit should not duplicate those; it should hold the Jody-specific layer that is currently custom CSS (`.jd-btn`, `.jd-pop`, `.jd-chip`, `.jd-seg`, board tokens `--panel/--pline/--acc/...`, design variables) and the hand-built `VizCard` charts. Needs Arthur's decision (ask before building out-of-plan scope, CLAUDE.md rule 11).
2. **Tailwind integration choice**: the app scans `node_modules/alvo-kit/dist/...` with a hand-picked glob (`tailwind.config.js:6`, `tailwind.boot.config.js:11`). Mirror that: ship `jody-kit/tailwind-preset` and literal class names in `dist/**/*.js`. Do not ship precompiled CSS that would duplicate Tailwind output in the boot path.
3. **Tokens**: the app owns `--panel`, `--panel2`, `--pline`, `--mute`, `--acc*`, `--viz-*`, `--jody*` in `newtab/styles.css`. Either the kit ships a `tokens.css` that the app imports in place of those, or the kit consumes them as an external contract. The generated `kit-tokens.css` pattern (extract light and dark blocks at build, `scripts/gen-config.mjs:12-27`) is the existing precedent and avoids a 25 ms boot-time cost (D-22).
4. **Dark mode**: kit must support `[data-theme='dark']` on `<html>`; same attribute names as the app (`data-theme`, `data-accent`, `data-canvas`, `data-cards`).
5. **Dev tooling alignment**: pin kit dev versions of vite 6.4.6, plugin-react 4.7.0, react/react-dom 18.3.1, tailwindcss 3.4.19, postcss 8.5.33, autoprefixer 10.7.0, lucide-react 0.460.0 to equal the app's installed ones; tools that the app does not have (typescript, vitest, storybook, playwright, testing-library, jsdom, axe, publint, attw, size-limit) can differ freely because they never ship in the app bundle.
6. **Local linking**: alvo-kit is consumed as `file:../alvo-kit`, which npm **copies** (no symlink), so the app only sees kit changes after `npm install`/rebuild and `gen-config` re-extracts tokens. jody-kit via `file:../jody-kit` will behave the same; rule 10 (never `npm install` in the Mac folder from a Linux VM) applies.
7. **Playwright for jody-kit**: do not rely on a global install as jody-app does; install `@playwright/test` locally. Visual baselines: decide Mac (`-darwin`) vs Linux Docker (`-linux`, as alvo-kit's committed baselines) up front.
8. **Docs drift to fix elsewhere** (not part of this task): `object-src` in SECURITY.md vs manifest; missing `lab` and `supabase:start` scripts; "Jody orange" comments vs blue tokens.

## 10. Verification log (what was actually run)

- Read: `APP/package.json`, `package-lock.json` (parsed with python), all `extension/*.js`/`*.html` config files, `manifest.json`, `CLAUDE.md`, `docs/ARCHITECTURE.md` section 3, `docs/DESIGN_SYSTEM.md` sections 1-4, `docs/DECISIONS.md` (D-10, D-11, D-22, D-86), `scripts/perf-gate.cjs`, `scripts/e2e/run.cjs`, `scripts/lib/load-extension.cjs`, `scripts/gen-config.mjs`, source files cited above, all alvo-kit config files cited in Part B.
- Ran (read-only): `node -v`, `npm -v`, `npm root -g`, `npm view <pkg> version/peerDependencies/engines` for ~35 packages and major lines, `node` snippets to read installed versions and to `require` lucide-react in both locations, a Node script that parsed every `import {...} from 'lucide-react'` in `extension/src`, `node --test` on `extension/src/lib/*.test.js` (pass), `find`/`grep`/`ls`. One scratch file written to the session scratchpad only (`lu.cjs`).
- **Not verified**: actual compilation of a Vite 6 + Storybook 10 + Vitest 5 project together (compatibility is from published peer ranges only); Storybook's Node floor; plugin-react 5.x peers; visual differences between lucide 0.460 and 1.94 icons; ports other than those listed; the real global Playwright version used for jody-app's e2e/perf; whether `AK` TS declarations compile cleanly against `@types/react` 18.
