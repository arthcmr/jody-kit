# 02. Stack and compatibility

The kit matches jody-app's stack exactly where the two meet at runtime or at build time. This doc lists jody-app's stack as installed, the kit's stack, **every place the versions differ**, and how compatibility is kept and proven.

Versions were read from `jody-app/package.json`, `package-lock.json` and `node_modules` on Dec 18, 2026 PT, and peer ranges were checked against the npm registry the same day. Source: [research/02-stack-and-dependencies.md](research/02-stack-and-dependencies.md).

## 1. jody-app's stack today

| Area | What jody-app uses |
| :-- | :-- |
| Language | Plain JavaScript and JSX, ESM (`"type": "module"`), automatic JSX runtime. No TypeScript, no jsconfig, no linter. |
| React | react and react-dom **18.3.1** |
| Build | Vite **6.4.6** with `@vitejs/plugin-react` **4.7.0**. Three configs (newtab, worker, content script). Target `chrome120`. No `manualChunks`. |
| Router | **None.** Views switch through small module-level stores (`lib/ui.js`, `focus/state.js`) rendered conditionally in `App.jsx`. |
| Styling | Tailwind **3.4.19** through PostCSS **8.5.33** and autoprefixer **10.7.0**. Two Tailwind configs: a boot config whose `content` is limited to first-paint files, and the full config. Dark mode is `data-theme="dark"` on `<html>`. |
| Chart library | **None.** Charts are hand-drawn SVG in `tables/VizCard.jsx` (sparkline, KPI tile, line and area, bar ranking). |
| Icons | lucide-react **0.460.0** (104 icon names in use) plus about 40 inline SVGs. A second copy, lucide-react 1.94.0, is installed nested under alvo-kit. |
| Fonts | `@fontsource` Libre Franklin, Caveat, Nothing You Could Do, all 5.3.0, bundled (no remote fonts). |
| Other runtime deps | three 0.187.0 (lazy, 3D model view), minisearch 7.2.0 |
| Node | `engines: >=22`. No `.nvmrc`. This machine runs 24.21.0. |
| Tests | `node --test`, a perf gate, a Playwright e2e script that expects a global Playwright (not installed on this machine). |
| Platform | Chrome extension, Manifest V3. CSP `script-src 'self'; object-src 'self'`: no eval, no inline scripts. |
| Perf gate | Initial JS under 120 KB gzip, zero network requests before first paint, first paint median 110 ms. |

## 2. What "match exactly" means for the kit

1. **Runtime peers equal the app's installed versions.** The kit is developed and tested against react 18.3.1, react-dom 18.3.1 and lucide-react 0.460.0, pinned exactly in `devDependencies`.
2. **Build tools the consumer also runs equal the app's installed versions.** Vite 6.4.6, `@vitejs/plugin-react` 4.7.0, Tailwind 3.4.19, PostCSS 8.5.33, autoprefixer 10.7.0.
3. **No router and no chart library**, because the app has neither. Charts are drawn the same way the app draws them.
4. **Output a JS app can import unchanged.** TypeScript is a build-time tool of the kit only.
5. **Build target `chrome120`**, same as the app, and CSP-safe output (no `eval`, no `new Function`, no inline script or style injection that needs `unsafe-inline`).
6. **Tools the app does not have** (TypeScript, Vitest, Storybook, Playwright) are free to be whatever works with the pinned set above. They never reach the consumer.

## 3. Packaging: TypeScript in, JS plus types out

| Aspect | Decision |
| :-- | :-- |
| Source | TypeScript (`strict`), `.ts` and `.tsx`, under `src/`. |
| JS output | ESM only, built by Vite 6 library mode with `preserveModules`, so each source file is one output file and tree-shaking works per component. JSX is compiled with the automatic runtime (`react/jsx-runtime`), same as the app. |
| Types | `.d.ts` files emitted by plain `tsc -p tsconfig.build.json` (`emitDeclarationOnly`), mirroring the module layout. No extra plugin. |
| No CommonJS | The app is ESM and built by Vite. Shipping one format avoids the dual-package hazard. Verified with `@arethetypeswrong/cli --profile esm-only`. |
| `exports` map | One entry per subpath, each with `types` and `import`. Plus `./tokens.css`, `./styles.css`, `./tailwind-preset`, `./package.json`. |
| `sideEffects` | `["**/*.css"]`, so unused JS modules drop out of the consumer's bundle. |
| Runtime dependencies | **None.** Everything the kit needs at runtime is a peer or is inside the kit. |
| Package checks | `publint` and `attw` run in `npm run test:all`. |
| Install form | `npm pack` produces `jody-kit-x.y.z.tgz`. jody-app can use `"jody-kit": "file:../jody-kit"` (how alvo-kit is wired today) or the tarball. Publishing to a registry is optional and not required to start. |

### Peer dependencies

| Peer | Range | Why this range |
| :-- | :-- | :-- |
| `react`, `react-dom` | `^18.3.0 \|\| ^19.0.0` | Accepts the app's 18.3.1; React 19 is proven by a second consumer. |
| `lucide-react` | `>=0.460.0 <2` | The app has 0.460.0. Making it a peer removes the duplicate copy that alvo-kit forces today. `^0.460.0` would exclude 1.x, so the range is explicit. All 104 names the app uses exist in both 0.460.0 and 1.94.0. Optional for consumers that use only the core primitives, which draw their own four icons inline. |
| `tailwindcss` | `^3.4.0`, optional | Needed only if the consumer uses the preset. A prebuilt `styles.css` covers consumers without Tailwind. |
| `three` | `>=0.160.0`, optional | Only for `jody-kit/media/model` (3D view), which the app already lazy-loads. |

Fonts are not peers. The app loads its own fonts on its boot path; the kit names the families it expects.

## 4. Every version difference

"App" is what jody-app has installed. "Kit" is what the kit's `devDependencies` will pin. Rows marked **same** are listed so the table is complete.

| Tool | App (installed) | Kit | Differs? | How compatibility is kept |
| :-- | :-- | :-- | :-- | :-- |
| react, react-dom | 18.3.1 | 18.3.1 exact | same | Peer range also allows 19; a React 19 consumer is built in the consumer test. |
| vite | 6.4.6 | 6.4.6 | same | alvo-kit uses Vite 8 (`rolldownOptions`); the kit's config is written for Vite 6 (`rollupOptions`). |
| @vitejs/plugin-react | 4.7.0 | 4.7.0 | same | Version 6 of the plugin supports only Vite 8, so alvo-kit's setup cannot be copied. |
| tailwindcss | 3.4.19 | 3.4.19 | same | Stay on v3. The preset is a v3 CJS preset, loadable by the app's existing config. |
| postcss | 8.5.33 | 8.5.33 | same | |
| autoprefixer | 10.7.0 | 10.7.0 | same | |
| lucide-react | 0.460.0 (and a nested 1.94.0 from alvo-kit) | 0.460.0 exact, as a peer | same | After the swap the nested 1.94.0 copy disappears. The consumer test asserts exactly one lucide copy. |
| @fontsource/* | 5.3.0 | 5.3.0, dev only | same | Used by Storybook and the playground only. |
| Node | `>=22` (machine: 24.21.0) | Consumers: `>=22` (unchanged). Contributors: `^22.22.2 \|\| ^24.15.0 \|\| >=26`, `.nvmrc` = 24 | **yes, for kit contributors only** | Vitest 5 and jsdom 31 need newer Node 22 patch levels. It does not affect anyone installing the kit; `engines` in the published package stays `>=22`. |
| TypeScript | none | 5.9.3 | **yes (app has none)** | Build-time only. The app never sees TS: it imports `.js` and may ignore `.d.ts`. TS 7 is the registry latest but is unproven with this toolchain, so 5.9.3 (what alvo-kit uses). |
| @types/react, @types/react-dom | none | 18.3.x | **yes (app has none)** | Types are built against React 18 to match the app. Public signatures use `ReactElement` and `ReactNode` from the `react` import, never the global `JSX` namespace, so the `.d.ts` also type-check under `@types/react` 19 (checked by the React 19 TypeScript consumer). |
| Vitest, @vitest/browser, @vitest/browser-playwright | none (`node --test`) | 5.1.x | **yes (app has none)** | Vitest 5 peers `vite ^6.4.0`, which 6.4.6 satisfies. The app's existing `node --test` suites that move with ported code are converted to Vitest. |
| jsdom | none | 31.x | **yes (app has none)** | Dev only. |
| Storybook and addons (react-vite, a11y, docs, vitest) | none | 10.6.x | **yes (app has none)** | Storybook 10 peers `vite ^5 to ^8` and `react ^16.8 to ^19`. Storybook 11 also works with Vite 6.4.6 but 10 matches alvo-kit; revisit both kits together. |
| @playwright/test, playwright | none locally (scripts expect a global install; none found) | 1.63.x or newer | **yes** | Dev only, installed locally in the kit, browsers through `npx playwright install`. |
| @testing-library/react, dom, user-event, jest-dom | none | 16.3.x, 10.x, 14.6.x, 7.x | **yes (app has none)** | Dev only. |
| axe-core | none | 4.14.x | **yes (app has none)** | Dev only. Declared explicitly (alvo-kit relies on a transitive copy). |
| oxlint, prettier | none | 1.94.x, 3.10.x | **yes (app has none)** | Dev only. Formatting never touches the app. |
| publint, @arethetypeswrong/cli, size-limit | none | 0.3.x, 0.18.x, 14.x | **yes (app has none)** | Dev only. |
| recharts | 3.11.3 present only as alvo-kit's peer | **not used** | n/a | After the swap it leaves the app's tree. |
| three | 0.187.0 | 0.187.0 dev, optional peer | same | Only the lazy 3D view imports it. |
| minisearch | 7.2.0 | not used | n/a | The command bar has its own small fuzzy scorer (as alvo-kit's does). |
| alvo-kit | `file:../alvo-kit` (copy install) | **not a dependency, not imported anywhere** | n/a | A lint rule bans the string `alvo-kit` in `src/`. The consumer test asserts `alvo-kit` is absent from the installed tree. |

One fact worth knowing: the combined toolchain (Vite 6.4.6 + Vitest 5 + Storybook 10 + plugin-react 4.7.0) is compatible by published peer ranges but has not been run together yet. Phase 0 of the build proves it before any component work starts. If Vitest 5 misbehaves on Vite 6, the fallback is Vitest 4.1.x, which has the same Storybook addon support.

## 5. Constraints inherited from jody-app

| Constraint | Source | What the kit does |
| :-- | :-- | :-- |
| The new tab is sacred: initial JS under 120 KB gzip, nothing on the boot path waits on network or storage | jody-app CLAUDE.md rule 2, the perf gate | Per-subpath size budgets enforced by `size-limit`. The board's boot subset (`board/boot`, the board shell, sticky and frame items) has a budget equal to the equivalent app code today, measured in phase 0 from `extension/dist`. The handles engine, widgets, charts, tables, chat and surfaces are separate subpaths that the app lazy-loads, as it does now. No top-level side effects in any module. |
| Two Tailwind configs (boot and full) | D-22 | Kit CSS is delivered through the preset's component layer, so each of the app's two Tailwind builds only emits the kit classes found in its own `content` list. The app adds `node_modules/jody-kit/dist/<subpaths>/**/*.js` to each list. |
| No eval, no remote code, no inline scripts | Manifest CSP, rule 4 | A dist check greps for `eval(`, `new Function`, `innerHTML =` with non-literal input and dynamic `<script>` creation. Markdown renders to React elements only. |
| Dependency-light | Rule 9 | Zero runtime dependencies. |
| No remote fonts | Perf rule | The kit ships no font files and no `@import url()`. |
| Secrets stay put | Rule 6 | `SecretField` never logs, never stores, and passes its value only to the `onChange` and `onSubmit` props. |
| Model output is never HTML | Rule 4 | No `dangerouslySetInnerHTML` anywhere in the kit; a lint rule bans it. |

## 6. No router, no data fetching inside the kit

A hard rule, enforced by lint and by a dist scan, not by convention.

| Banned inside `src/` | How the app supplies it instead |
| :-- | :-- |
| Any router import (`react-router`, `wouter`, `@tanstack/router`), `history.pushState`, reading `location` for navigation | Navigation components take `onNavigate(target)`, an `href`, or a `renderLink` render prop. The app can plug in any router later, or none. |
| `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon` | Data arrives through props. Lookups are callbacks: `fetchPreview(url)`, `onSearch(query, signal)`, `onAction(action)`, `onConnect(id)`, `onRefresh(id)`. |
| `chrome.*`, `browser.*` | Callbacks and capability props (`onAddOpenTabs`, `canAddOpenTabs`). |
| `indexedDB`, `BroadcastChannel` | The board talks to a store interface the app implements. |
| `localStorage`, `sessionStorage` direct access | An optional `storage` adapter prop (`get`, `set`, `remove`). The default is in-memory. The one exception is listed in JK-10. |

The `stories/`, `playground/` and `fixtures/` folders are outside `src/` and may fake these freely.

## 7. Ports

| Port | Used by |
| :-- | :-- |
| 5390, 5391 | jody-app dev and preview |
| 5190 | newtab-prototype |
| 5194, 5293, 5294 | prompts-prototype |
| 6106, 6107, 6118, 6119 | alvo-kit |
| 5610, 5620, 5630 | other local projects |
| 54321, 54322 | Supabase local |
| **6206** | **jody-kit Storybook dev** |
| **6207** | **jody-kit built Storybook (served for Playwright)** |
| **6210** | **jody-kit playground dev** |
| **6211** | **jody-kit built playground (served for Playwright)** |
| **6218 to 6220** | **jody-kit consumer sample apps** |

All kit servers use `strictPort`, so a clash fails loudly instead of drifting to another port.
