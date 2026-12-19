# 05. Replacing alvo-kit

How jody-app consumes alvo-kit today, and how jody-kit covers 100% of it so the developers can remove alvo-kit and include only jody-kit. Nothing here is done now: this doc describes what the kit must provide and how the claim is proven before integration starts.

Source: [research/01-alvo-kit-consumption.md](research/01-alvo-kit-consumption.md), which has every import with file and line, every prop, and the alvo-kit source location for each symbol.

## 1. How jody-app uses alvo-kit today

alvo-kit is wired as `"alvo-kit": "file:../alvo-kit"` in `devDependencies`, installed as a copy (not a symlink). The footprint is small: **11 symbols from 3 subpaths in 6 files, plus the Tailwind preset and the token file.**

### JavaScript imports

| File in jody-app | Imports |
| :-- | :-- |
| `settings/bits.jsx` | `Button` from `alvo-kit/primitives`; `Modal`, `Confirm`, `useOverlayLayer` from `alvo-kit/overlays` |
| `settings/Settings.jsx` | `Button`, `Input`, `Select`, `Toggle`, `Tabs` |
| `settings/Updates.jsx` | `Toggle` |
| `org/OrgPanel.jsx` | `Button`, `Input` |
| `onboarding/Onboarding.jsx` | `Button`, `Input`, `Badge`, `Spinner` |
| `commands/Commands.jsx` | `CommandBar` from `alvo-kit/shortcuts` |

All of these screens are lazy-loaded, so no alvo-kit JavaScript is in the boot chunk today.

### Build and CSS couplings

| Coupling | Where | What it does |
| :-- | :-- | :-- |
| Tailwind preset | `extension/tailwind.config.js:1` (`presets: [kitPreset]`), inherited by `tailwind.boot.config.js` | Supplies the color keys (`ink`, `paper`, `line`, `gain`, `loss`, `warn`), `shadow-card`, `shadow-pop`, the `rounded-*` mapping to CSS variables, `hoverOnlyWhenSupported`, base classes (`focus-ring`, `tap`, `no-scrollbar`, sheet and modal animations), thin scrollbars, a global reduced-motion rule |
| Content globs | `tailwind.config.js:6` scans `node_modules/alvo-kit/dist/{primitives,overlays,shortcuts}/**/*.js`; the boot config scans only `dist/primitives/Button.js` | Makes Tailwind emit the classes kit components use |
| Tokens | `scripts/gen-config.mjs` copies the `:root` and `:root[data-theme='dark']` blocks out of `alvo-kit/dist/tokens.css` into `newtab/generated/kit-tokens.css`, imported by `newtab/styles.css:1` and `popup/index.jsx:5`. The script throws if those exact selectors are missing | Light and dark token values |
| Token overrides | `newtab/styles.css` overrides `--font-sans`, `--shadow-card`, `--shadow-pop` | Jody's font and shadows |
| Dark mode | `lib/theme.js` sets `data-theme` on `<html>` | No kit JavaScript involved |
| lucide-react | alvo-kit depends on lucide-react 1.x, so a second copy (1.94.0) is installed next to the app's 0.460.0 | Duplicate package |
| recharts | Present only as alvo-kit's peer | Unused by the app |

`alvo-kit/styles.css` is never imported. jody-app mounts **no** alvo-kit providers.

### What jody-app does not use

`docs/DESIGN_SYSTEM.md` section 2 says more comes from alvo-kit than the code shows. Not used by the app: the theme provider, popovers, menus, toasts, drawers, the shortcuts registry, tables, grid, filters, dates, charts, export, print, dashboard and board modules. jody-kit does not need to reproduce those as-is. Where the pattern is useful (filters, menus, toasts, date fields), it is built in Jody's styling as listed in the inventory.

## 2. Replacement map

| alvo-kit today | jody-kit | Compatibility promise |
| :-- | :-- | :-- |
| `alvo-kit/primitives`: `Button` | `jody-kit/primitives`: `Button` | Same props: `variant` (`primary`, `secondary`, `ghost`, `danger`, `subtle`), `size` (`sm`, `md`, `lg`), `icon`, `kbd`, native button attributes, `type` defaults to `button`, forwards its ref. `primary` is the Jody accent natively, so the `Primary` wrapper in `bits.jsx` (which forces the color with `!important` utilities) keeps working and can later be deleted |
| `Input` | `Input` | Native attributes, forwards its ref. Default `w-full` and `h-9` are suppressed when `className` carries `w-*` or `h-*` (the app passes `w-24`, `w-28`, `flex-1`) |
| `Select` | `Select` | A native `<select>` with a chevron overlay and `<option>` children; `w-*` classes apply to the wrapper |
| `Toggle` | `Toggle` (also exported as `Switch`) | `{ checked, onChange(next), label, size?, disabled? }`, `role="switch"`, the click does not propagate |
| `Tabs` | `Tabs` | `{ tabs: [{ value, label, disabled? }], value, onChange, size?, 'aria-label' }`, arrow keys, Home and End, selection follows focus |
| `Badge` | `Badge` | Tones `neutral`, `dark`, `gain`, `loss`, `outline`, `warn`, `info` |
| `Spinner` | `Spinner` | `{ className?, label? }`, decorative unless labeled, uses `currentColor` |
| `alvo-kit/overlays`: `Modal` | `jody-kit/overlays`: `Modal` | `open`, `onClose`, `title`, `footer`, `children`, `closeOnEscape`. Portal to `document.body`, dialog role with a labelled title, focus trap, focus return, scroll lock, backdrop click closes only the top layer |
| `Confirm` | `Confirm` | Async `onConfirm`: stays open if it throws, closes on success, shows a busy state and ignores dismissal while busy; `requireText` (case-sensitive, Enter submits); `danger` styling |
| `useOverlayLayer` | `useOverlayLayer` | Same semantics: a global stack where z-index is 50 plus 10 per layer. `bits.jsx` calls it four times to lift later dialogs to z 90; that keeps working. A clearer `useOverlayFloor(z)` is offered as the eventual replacement |
| `alvo-kit/shortcuts`: `CommandBar` | `jody-kit/shortcuts`: `CommandBar` | `commands`, `providers`, `open`, `onOpenChange`, `hotkey`, `placeholder`. Groups, `keywords`, `sub`, display-only `shortcut`, async providers with `minLength`, 200 ms debounce, `AbortSignal` and stale-result dropping, recents, fuzzy search, combobox and listbox roles, portal, focus trap |
| `alvo-kit/tailwind-preset` | `jody-kit/tailwind-preset` | Same token keys and base behavior (section 1), plus the `jody` colors and font families the app's own config adds today |
| `alvo-kit/dist/tokens.css` (cut by a script) | `jody-kit/tokens.css` | Light and dark only, same variable names and values, including the three overrides. Importable directly, so the cutting step in `gen-config.mjs` is no longer needed |

### The `jd-*` alias sheet

`jody-kit/aliases.css` is a plain-CSS stylesheet that keeps jody-app's old `jd-*` class names working next to the kit's `jk-*` names while markup is migrated. `scripts/gen-aliases.mjs` generates `.jd-old { @apply jk-new }` rows from the table in `src/styles/_aliases.md`, and `npm run build` compiles them with the kit preset into `dist/aliases.css` (25 class aliases today; the renames that are not class-to-class are listed in [fmap/class-aliases.md](fmap/class-aliases.md)). Load it after `styles.css` (or after the Tailwind output): `import 'jody-kit/aliases.css'`. jody-app uses no alvo-only class names (the check above finds that every class and utility it takes from alvo's preset is a plain Tailwind utility or a base rule the kit preset reproduces), so the sheet is for the app's own `jd-*` classes, not for alvo.

## 3. Subtle behaviors that must not regress

The research found several places where jody-app depends on alvo-kit internals. Each has a named test in the kit.

| # | Behavior jody-app relies on | Kit test |
| :-: | :-- | :-- |
| 1 | **No providers.** Everything works with nothing mounted at the root | Every story renders without a provider; a dedicated test mounts each of the 11 symbols bare |
| 2 | **Global overlay stack** shared by Modal, Confirm and CommandBar, with z = 50 + 10 per layer | Stack arithmetic unit test; an interaction test reproduces `useRaiseOverlays` calling the hook four times |
| 3 | **Escape handling** is a bubble-phase listener on `document` that respects `defaultPrevented` and acts only on the top layer. `bits.jsx` has an "Escape shield" (a capture-phase window listener that stops propagation) that only works because of that phase | Interaction test with the shield in place: a nested Confirm closes, the dialog under it stays open |
| 4 | **`closeOnEscape={false}`** on Modal | Interaction test |
| 5 | **Focus trap and return**, initial focus rules (`initialFocus`, `[data-autofocus]`, first non-close control) | Interaction tests |
| 6 | **Confirm's async contract** | Unit tests for resolve, reject, busy and `requireText` |
| 7 | **Input class detection** and **Select wrapper width** | Unit tests with the exact class strings the app passes |
| 8 | **Toggle stops click propagation** | Unit test |
| 9 | **`Primary` wrapper** relies on Tailwind important utilities beating the variant classes and on the `jody` color | Visual test of the wrapper as written in `bits.jsx` |
| 10 | **Preset side effects**: the `rounded-*` mapping (about 100 uses in the app depend on it), `hoverOnlyWhenSupported`, thin scrollbars, the reduced-motion rule | Preset snapshot test (generated CSS for a fixed class list is compared with alvo's preset output, captured read-only) |
| 11 | **RGB-channel color format**, so alpha utilities such as `bg-paper-2/95` work | Preset test |
| 12 | **`.kbd`** is defined by both alvo's preset and jody; jody's wins by layer order | The kit defines one `.kbd` with jody's values |
| 13 | **CommandBar recents** live in `localStorage['alvokit.commandbar.recent']` | The kit uses `jodykit.commandbar.recent` through its storage adapter; recents reset once on the swap (low impact, noted in JK-10) |
| 14 | **Token selectors**: `gen-config.mjs` throws unless `:root {` and `:root[data-theme='dark'] {` appear exactly | `tokens.css` keeps those exact selectors, so the swap works even before the script is simplified |
| 15 | **Focus ring color**: the design doc says Jody blue but `--focus` was never set, so kit controls show an ink ring today | The kit sets it to the accent. A visible change, called out as JK-11 |

## 4. Proof before integration

Three checks run in the kit's own test suite; the first reads jody-app read-only and none writes to it:

1. **Swap check: `npm run check:alvo-swap`** (`scripts/check-alvo-swap.mjs`, mapping in `scripts/alvo-swap.map.json`). It reads jody-app **read-only** (`../jody-app`, or `JODY_APP_DIR`) and the built `dist/` types, and is strict: any unmapped item fails. It covers:
   - **Symbols.** Every `import ... from 'alvo-kit/...'` in `extension/src` (17 imports, 11 distinct symbols) needs a row in the map, and the mapped kit subpath must export the mapped name.
   - **Props.** Every JSX attribute at every call site (49 call sites, 139 attributes) must be a prop of the kit component, and a string literal value (`variant="ghost"`) must be assignable to the prop's type. Call sites that spread props are listed as unchecked.
   - **CSS classes, utilities and base rules.** Tailwind runs three times over every class-like string in jody-app's sources, with the app's own config: with alvo's preset, with no preset, and with the jody-kit preset. Every rule alvo's preset adds (131 today: colors, shadows, radii, `focus-ring`, `tap`, scrollbars, the global rules) must come out of the kit preset with the same selector and the same declarations. Two differences are accepted in the map with a reason (`body`: the kit folds in the app's own body type rules; `.kbd`: jody's values win, behavior 12). alvo's `@keyframes` that the app never names are skipped.
   - **Tokens.** Every CSS variable alvo's `tokens.css` defines that the app uses (24 of 78, found in its sources and in the rules above) must be defined in `jody-kit/tokens.css`, in light and dark where alvo defines both, and the two selectors `gen-config.mjs` cuts must exist.

   Anything the check cannot map is a failure, not a warning. When jody-app is not on disk it fails too (`--lenient` turns that into a skip). It is part of `npm run test:all`. The same 11 symbols are also imported in a real build by `npm run test:consumers`, and `tests/alvo-swap/alvo-swap.test.tsx` (run by `npm test`) proves the behaviors in section 3 for overlays and shortcuts.
2. **Swap fixtures.** The six importing files' usage patterns are recreated as small fixture components in the kit (the `Dialog` and `ConfirmDialog` wrappers, `useRaiseOverlays`, the Escape shield, the `Primary` button, the settings tab list, the onboarding key step, the command list with async providers). They import from jody-kit with the exact props the app passes, and run as interaction and visual tests.
3. **Consumer test.** The packed tarball is installed in a sample app with jody-app's exact stack, including two Tailwind configs and a boot entry, and the build asserts that `alvo-kit`, `recharts` and a second `lucide-react` are absent from the installed tree (see 06).

## 5. The swap, when integration happens later

**Done in jody-app on Dec 19, 2026 (PT), branch `01-integrate-jody-kit`, decisions D-126 to D-128 there.** What differed from the steps below: the boot Tailwind config takes `kitPreset.createPreset({ components: false })` (JK-62); `newtab/styles.css` and the popup import `jody-kit/tokens.css` and the app's own copies of the token blocks are gone (the token step in `gen-config.mjs` too); the app keeps `--focus` at ink for now (JK-11 is the owner's call there); a `scripts/check-kit.mjs` check stops `dev`, `build` and `test` when the kit is not built. The kit board is wired behind the app's `board.kit` switch (`newtab/kit/`).

For reference only. This is the work the developers do in jody-app after the kit is approved and built. It is deliberately not part of this plan's scope.

1. `package.json`: remove `alvo-kit`, add `jody-kit` (`file:../jody-kit` or the tarball). Reinstall; the nested lucide-react and recharts disappear.
2. Six files: change `alvo-kit/` to `jody-kit/` in the import paths.
3. `extension/tailwind.config.js`: import the preset from `jody-kit/tailwind-preset`, point the content globs at `node_modules/jody-kit/dist/...`. Same for the boot config (`dist/primitives/Button.js` at first).
4. `newtab/styles.css:1` and `popup/index.jsx:5`: import `jody-kit/tokens.css`; simplify `scripts/gen-config.mjs`.
5. Run jody-app's gates: tests, build, perf gate, e2e, light and dark screenshots.
6. Update jody-app's docs that mention alvo-kit (`docs/DESIGN_SYSTEM.md`, `CLAUDE.md`, `README.md`, `docs/SUBAGENTS.md`, `docs/TEAM_SETUP.md`, decisions D-10, D-11, D-22).

That is milestone one: alvo-kit gone, nothing else changed. Moving the board, widgets and chrome onto the kit follows, area by area, each behind the `parity` profile first.
