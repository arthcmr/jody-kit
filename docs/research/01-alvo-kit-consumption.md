# 01. How jody-app consumes alvo-kit today

Read-only audit, 2026-12-18. Nothing under `jody-app/` or `alvo-kit/` was modified.

Paths:
- App: `/Users/arthcmr/AIWorkspace/Coding/Jody/jody-app` (source in `extension/src`)
- Kit: `/Users/arthcmr/AIWorkspace/Coding/Jody/alvo-kit` (source in `src`, built output in `dist`)
- Ignored per the brief: `node_modules`, `extension/dist`, `.backup-before-boardlab-2026-12-16`.

Short version: jody-app imports only **11 symbols** from **3 subpaths** (`alvo-kit/primitives`, `alvo-kit/overlays`, `alvo-kit/shortcuts`), plus **the tailwind preset** and **`dist/tokens.css`** (consumed indirectly by a build-time generator). It never mounts `AlvoKitProvider`, `ShortcutsProvider`, `ToastProvider` or `UndoProvider`, never imports `alvo-kit/styles.css`, never imports `alvo-kit/theme`, `/icons`, `/format`, or `/hooks`.

---

## 0. Package wiring

| Fact | Where |
| :-- | :-- |
| `"alvo-kit": "file:../alvo-kit"` in **devDependencies** (it is bundled by Vite regardless) | `jody-app/package.json:29` (devDependencies) |
| Lockfile entry `node_modules/alvo-kit` resolved `file:../alvo-kit`, deps `lucide-react ^1.74.0` (nested copy 1.94.0 at `node_modules/alvo-kit/node_modules/lucide-react`) | `jody-app/package-lock.json:24`, `:1500-1537` |
| `node_modules/alvo-kit` is a **copy** (a real directory, installed with `npm install --install-links`), not a symlink. Contents: `README.md dist node_modules package.json tailwind-preset.cjs`. At audit time `dist/`, `tailwind-preset.cjs` and `package.json` were byte-identical to `../alvo-kit` | `jody-app/README.md:11`, `docs/SUBAGENTS.md:14` |
| Stale doc paths: README and TEAM_SETUP say `../../alvo-kit`, but the real layout is `Coding/Jody/{jody-app,alvo-kit}` and package.json says `../alvo-kit` | `README.md:11`, `docs/TEAM_SETUP.md:12` |
| jody-app has `react ^18.3.1`, `lucide-react ^0.460.0`, `tailwindcss ^3.4.17`. alvo-kit peer deps: `react ^18.3 \|\| ^19`, `recharts ^3`, `tailwindcss ^3.4`, optional `@fontsource/figtree`, optional `exceljs` | `package.json`, `alvo-kit/package.json` peerDependencies |
| **jody-app runs two lucide-react versions today**: its own 0.460 (41 files import it directly) and the kit's nested 1.94 (pulled in by the kit's `icons` barrel that Modal/CommandBar import) | lockfile above |
| No Vite alias, `optimizeDeps`, `dedupe` or `ssr.noExternal` for alvo-kit anywhere. `extension/vite.config.js` only has `resolve.alias: { '@shared': ... }`, a manifest patch plugin, a font-preload plugin. Worker and content builds don't touch the kit | `extension/vite.config.js:42-46`, `vite.worker.config.js` |
| `extension/postcss.config.js` = `tailwindcss({config: tailwind.config.js})` + `autoprefixer` | `extension/postcss.config.js` |
| Kit exports map (what a consumer can import): `. ./provider ./theme ./format ./hooks ./icons ./privacy ./primitives ./overlays ./navigation ./shortcuts ./table ./grid ./filters ./dates ./charts ./export ./print ./dashboard ./board ./styles.css ./tokens.css ./tailwind-preset ./package.json` | `alvo-kit/package.json` "exports" |
| Kit `sideEffects: ["**/*.css"]` (everything else tree-shakable) | `alvo-kit/package.json` |

---

## 1. Every import statement from alvo-kit

Grepped over all `.js/.jsx/.cjs/.mjs/.css/.html/.json` under `extension/` and `scripts/` (excluding dist and node_modules). There are **no** `require('alvo-kit...')`, dynamic `import('alvo-kit...')`, CSS `@import 'alvo-kit...'`, or `<link>` references.

| # | file:line | module specifier | imported symbols |
| :-- | :-- | :-- | :-- |
| 1 | `extension/src/newtab/settings/bits.jsx:3` | `alvo-kit/primitives` | `Button` |
| 2 | `extension/src/newtab/settings/bits.jsx:4` | `alvo-kit/overlays` | `Modal`, `Confirm`, `useOverlayLayer` |
| 3 | `extension/src/newtab/settings/Updates.jsx:5` | `alvo-kit/primitives` | `Toggle` |
| 4 | `extension/src/newtab/settings/Settings.jsx:5` | `alvo-kit/primitives` | `Button`, `Input`, `Select`, `Toggle` |
| 5 | `extension/src/newtab/org/OrgPanel.jsx:4` | `alvo-kit/primitives` | `Button`, `Input` |
| 6 | `extension/src/newtab/commands/Commands.jsx:2` | `alvo-kit/shortcuts` | `CommandBar` |
| 7 | `extension/src/newtab/onboarding/Onboarding.jsx:4` | `alvo-kit/primitives` | `Button`, `Input`, `Tabs`, `Badge`, `Spinner` |
| 8 | `extension/tailwind.config.js:1` | `alvo-kit/tailwind-preset` (default import) | preset object (`kitPreset`) |

Non-import (string/path) references:

| file:line | what |
| :-- | :-- |
| `extension/tailwind.config.js:6` | content glob `./node_modules/alvo-kit/dist/{primitives,overlays,shortcuts}/**/*.js` |
| `extension/tailwind.boot.config.js:11` | content glob `./node_modules/alvo-kit/dist/primitives/Button.js` |
| `scripts/gen-config.mjs:9-22` | reads `node_modules/alvo-kit/dist/tokens.css`, writes `extension/src/newtab/generated/kit-tokens.css` |
| `extension/src/lib/theme.js:1` | comment only ("alvo-kit tokens"); real coupling is `data-theme` on `<html>` |
| `extension/src/newtab/generated/kit-tokens.css:1` | generated file header |

Distinct symbols: **Button, Input, Select, Toggle, Tabs, Badge, Spinner** (primitives), **Modal, Confirm, useOverlayLayer** (overlays), **CommandBar** (shortcuts) = 11 symbols (7 + 3 + 1).

Which jody-app files hold the wrappers: all of `Modal`/`Confirm` use goes through `settings/bits.jsx` (`Dialog`, `ConfirmDialog`, `Primary`, `useRaiseOverlays`), consumed by `Settings.jsx:6`, `OrgPanel.jsx:5`, `Onboarding.jsx:13`. Settings tabs are loaded lazily (`settings/index.jsx:4`, `org` lazy at `Settings.jsx:11`, `commands/index.jsx:4`, `onboarding/index.jsx:9`), so **no kit JS is in the boot chunk**; only kit CSS tokens and Tailwind classes are.

---

## 2. Per-symbol reference

Common internals used by many: `cls()` (`alvo-kit/src/format/cls.ts`, joins truthy strings) and Tailwind classes from the preset (see section 3).

### 2.1 `Button` (`alvo-kit/src/primitives/Button.tsx:30`)

Props (`ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>`): `variant?: 'primary'|'secondary'|'ghost'|'danger'|'subtle'` (default `secondary`), `size?: 'sm'|'md'|'lg'` (default `md`), `icon?: ReactNode` (leading), `kbd?: ReactNode` (renders `<Kbd>` with `touch:hidden`), `type` defaults to `'button'`, `className`, forwardRef to the `<button>`.

Rendered classes: `k-btn k-btn-{variant} k-btn-{size} tap focus-ring inline-flex ... rounded-control border font-medium transition-colors disabled:pointer-events-none disabled:opacity-40` + variant (`primary: bg-ink text-paper hover:bg-ink-2 border-ink`, `secondary: bg-paper text-ink border-line hover:border-ink-4 hover:bg-paper-2`, `ghost: bg-transparent border-transparent text-ink-2 hover:bg-paper-3 hover:text-ink`, `danger: bg-paper text-loss border-line hover:border-loss hover:bg-losssoft`, `subtle: bg-paper-3 text-ink-2 border-transparent hover:bg-line hover:text-ink`) + size (`sm: h-7 touch:h-10 px-2.5 text-xs gap-1.5`, `md: h-9 touch:h-10 px-3.5 text-sm gap-2`, `lg: h-10 touch:h-11 px-4 text-sm gap-2`).

A11y: native `<button>`; keyboard focus ring via `.focus-ring` (`focus-visible:ring-2 ring-focus ring-offset-2 ring-offset-paper-2`); `.tap` adds a 44px invisible hit area on touch; `disabled` honored.

Internal deps: `Kbd` (primitives), `cls`, preset classes `rounded-control`, `focus-ring`, `tap`, `touch:` variant.

jody-app call sites and props used:
- Default variant (secondary), default size: `Settings.jsx:58, 90, 153, 154, 155, 156(?), 172, 178, 228, 229`; `OrgPanel.jsx:90, 95, 100, 101, 102`. Props: `onClick`, `disabled`, children.
- `variant="ghost"`: `Onboarding.jsx:53 (size="lg"), 94, 162, 208, 244 (size="sm")`.
- `variant="primary"` only through the `Primary` wrapper in `bits.jsx:6-9`, which adds `className="!border-transparent !bg-jody !text-white hover:!bg-jody-ink ${className}"`. **This relies on Tailwind `!important` utilities beating the variant's `bg-ink`/`border-ink`**, and on the `jody` color in Jody's own tailwind config. Call sites of `Primary`: `Settings.jsx:58, 95, 173`; `OrgPanel.jsx:34, 57, 94, 104(footer)`; `Onboarding.jsx:52 (size="lg" autoFocus), 93 (autoFocus), 136 (autoFocus), 158, 207 (autoFocus), 243 (size="sm"), 260 (icon={<Check/>} autoFocus)`. Also `Dialog footer` at `OrgPanel.jsx:104`.
- Props actually used: `variant` (primary via wrapper, ghost, default), `size` (lg, sm), `icon`, `onClick`, `disabled`, `autoFocus`, `className`, `children`. **Not used**: `kbd`, `variant="danger"`, `variant="subtle"`, `ref`.
- Note: Confirm (inside the kit) uses `variant="danger"` and `variant="primary"` for its own buttons, so the dialog's confirm button color is the kit's ink/red, not the Jody primary.

### 2.2 `Input` (`alvo-kit/src/primitives/Input.tsx:36`)

Props: `InputProps = InputHTMLAttributes<HTMLInputElement>` (no custom props). forwardRef. Wraps `onFocus` to call `revealOnFocus` (on touch layouts scrolls the focused field into view after 300 ms) then user `onFocus`.

Classes: `inputCls` = `ui-input k-input rounded-lg border border-line bg-paper px-3 text-sm text-ink placeholder:text-ink-4 focus:outline-none focus:border-focus focus:ring-2 focus:ring-focus/10 disabled:bg-paper-2 disabled:text-ink-3 tabular-nums`, plus `sizeCls(className)`: adds `w-full` **unless the caller's className contains a `w-` token**, adds `h-9 touch:h-10` **unless it contains an `h-` token** (regex `(^|\s)w-` / `(^|\s)h-`).

Also exported from the same file: `Field` (label wrapper, not used by jody-app directly), `inputCls`.

Internal deps: `cls`, `revealOnFocus` (hooks/mobile.ts), classes `ui-input` (a Tailwind utility from the preset: 16px font and min-height 2.5rem on phones/coarse pointers), `touch:` variant.

jody-app call sites: `Settings.jsx:94` (`type="password" autoComplete="off" placeholder value onChange className="flex-1"`), `:116` (`type="number" min step className="w-24"`), `:119` (`type="number" min max step className="w-24"`), `:187` (`type="time" className="w-28"`); `OrgPanel.jsx:26, 31` (`type="password" autoComplete="new-password" placeholder value onChange aria-label`), `:57` (`placeholder value onChange className="flex-1"`), `:90` (`type="email" ... className="flex-1"`), `:105` (`placeholder value onChange`, inside the Dialog); `Onboarding.jsx:142` (`type="password" autoComplete="off" spellCheck={false} aria-label placeholder value autoFocus className="w-full" onChange onKeyDown`), `:200` (`id className="w-full" placeholder value maxLength onChange`). No `ref` use. Props used are all standard HTML input attributes plus `className` with width tokens `w-24`, `w-28`, `w-full`, `flex-1`. **`w-*` class detection is behavior jody-kit must replicate** (otherwise `w-24` inputs would be forced to `w-full`).

### 2.3 `Select` (`alvo-kit/src/primitives/Input.tsx:52`)

Props: `SelectProps = SelectHTMLAttributes<HTMLSelectElement>`; forwardRef to the native `<select>`. It is a **native select**, not a custom listbox. Wrapper `div.k-select.relative` receives any `w-`/`sm:w-` tokens from `className` (and becomes `inline-block` when present); the rest of className goes to the `<select>`. Chevron: `IconChevronDown` (kit-drawn SVG, from `icons/alvo.tsx:136`) absolutely positioned, `pointer-events-none`. Select classes: `inputCls w-full appearance-none pr-8 h-9 touch:h-10`.

jody-app call sites: `Settings.jsx:106` (`aria-label value onChange`, children `<option>`), `:176` (`aria-label="Channel" value onChange`), `:247` (`aria-label="Theme" value onChange`). No className, no ref. Only props: `aria-label`, `value`, `onChange(e)` using `e.target.value`, `<option>` children.

A11y: native select semantics, keyboard handled by the browser.

### 2.4 `Toggle` (`alvo-kit/src/primitives/Toggle.tsx:14`)

Props: `checked: boolean`, `onChange: (next: boolean) => void`, `label: string` (required accessible name, put on `aria-label`), `size?: 'sm'|'md'` (default `md`), `disabled?`, `className?`. Renders `<button type="button" role="switch" aria-checked aria-label>`; click calls `e.stopPropagation()` then `onChange(!checked)`. Track `w-9 h-5` (md) / `w-7 h-4` (sm); on = `bg-ink`, off = `bg-line`; knob `bg-paper shadow ring-1 ring-line`, translate `[1.125rem]` or `0.5`. Classes `k-toggle k-toggle-{size} tap focus-ring`.

A11y: `role=switch`, `aria-checked`; Space/Enter via native button. Focus ring via `.focus-ring`.

Gotcha: `stopPropagation` on click is intentional; jody-app's Updates rows may depend on it (not verified).

jody-app call sites: `Updates.jsx:55, 56`; `Settings.jsx:158, 174, 190, 224, 248`. Props used: `label`, `checked`, `onChange(v:boolean)` only. Never `size`, `disabled`, `className`.

### 2.5 `Tabs` (`alvo-kit/src/primitives/Tabs.tsx:29`)

Props: `tabs: ReadonlyArray<{value: string; label: ReactNode; disabled?: boolean}>`, `value`, `onChange(value)`, `size?: 'md'|'sm'`, `'aria-label'?`, `panelId?: (value)=>string` (sets `aria-controls`), `idPrefix?`, `className?`. Generic over `V extends string`.

Behavior: `role="tablist"` container with `role="tab"` buttons (`aria-selected`, roving `tabIndex` 0/-1, `data-tab`), **ArrowLeft/ArrowRight wrap, Home, End; selection follows focus** (calls `onChange` on arrow). Modifier keys ignored. Scrolls the active tab into view on `value` change. Uses `no-scrollbar` utility. Active tab: `bg-paper text-ink shadow-card`; track: `rounded-xl border border-line bg-paper-3 p-1 gap-1`.

jody-app call site: `Onboarding.jsx:204`: `<Tabs aria-label="How Jody talks" tabs={voices.map(v => ({value: v.key, label: v.label}))} value={voice} onChange={setVoice} />`. Only `tabs`, `value`, `onChange`, `aria-label`.

### 2.6 `Badge` (`alvo-kit/src/primitives/Badge.tsx:23`)

Props: `children`, `tone?: 'neutral'|'dark'|'gain'|'loss'|'outline'|'warn'|'info'` (default `neutral`), `className?`, `title?`. Tone map: `neutral bg-paper-3 text-ink-2`, `dark bg-ink text-paper`, `gain bg-gainsoft text-gain`, `loss bg-losssoft text-loss`, `outline border border-line text-ink-2`, `warn bg-warnsoft text-warn`, `info bg-paper-3 text-trade`. Base: `inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-2xs font-medium`.

jody-app: `Onboarding.jsx:145`: `<Badge tone="info"><KeyRound size={11} className="mr-1 inline" />Looks like X</Badge>`. Only `tone="info"` (text color `--trade` = `29 78 216` light / `96 165 250` dark, on `--paper-3`). **Requires the `text-2xs` fontSize (0.6875rem / 1rem line height) and the `warnsoft`, `gainsoft`, `losssoft`, `trade` colors from the preset.**

### 2.7 `Spinner` (`alvo-kit/src/primitives/Spinner.tsx:10`)

Props: `className?`, `label?: string`. Decorative (`aria-hidden`) without `label`; with `label` it is `role="status" aria-label`. Classes: `inline-block h-3.5 w-3.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent` (uses Tailwind's built-in `animate-spin`; color is `currentColor`).

jody-app: `Onboarding.jsx:98, 248`, no props (`<Spinner />`). Also used internally by `Confirm` and `CommandBar`. `Pending` (same file) not used.

### 2.8 `Modal` (`alvo-kit/src/overlays/Modal.tsx:42`)

Props (`ModalProps extends Omit<HTMLAttributes<HTMLDivElement>,'title'>`): `open: boolean`, `onClose`, `title?: ReactNode`, `subtitle?`, `children`, `footer?`, `width?: string` (Tailwind max-w class, default `max-w-2xl`), `initialFocus?: InitialFocus` (ref | element | selector | false), `closeOnBackdrop?` (default true), `closeOnEscape?` (default true), `className?`, `aria-label`, any other div attrs spread on the dialog panel.

Behavior (this is the subtle part):
- **Portal** to `document.body` (`createPortal`), overlay `div[data-overlay="modal"]` with inline `zIndex` from the overlay stack.
- **Overlay stack** (`overlays/stack.ts`): module-level singleton `overlayStack`. `useOverlayLayer(open)` registers a layer id in `useLayoutEffect`; `zIndex = BASE_Z(50) + index * Z_STEP(10)`. Only the top layer handles Escape/backdrop.
- **Escape**: `useLayerEscape` adds a `document` (bubble, non-capture) `keydown` listener while open; fires only if `key==='Escape' && !e.defaultPrevented && layer.isTop()`, then `preventDefault()` + `onClose()`.
- **Focus trap**: `useFocusTrap` (hooks/focus.ts:42) has its own module stack of traps; document `keydown` for `Tab`, cycles focusable elements, only the newest trap acts. Initial focus after 20 ms: explicit `initialFocus`, else `[data-autofocus]`, else first focusable that is not the close button (`data-overlay-close`) nor the scroll region (`data-overlay-scroll`), else the panel itself; on phones the panel itself (to avoid the keyboard).
- **Return focus**: `useReturnFocus` restores focus to the trigger only if focus is lost (on body or inside the panel).
- **Scroll lock**: `useScrollLock` locks `body`/`html` overflow, reference-counted, **only on touch layouts** (media query `TOUCH`).
- **Presence**: `usePresence(open, 75ms)` keeps it mounted for the exit fade (skipped with `prefers-reduced-motion`).
- **Responsive**: centered dialog from `sm` up; **bottom sheet** below 640px (swipe header down to dismiss via `useSwipeDismiss`, safe-area padding, `--kb-inset` keyboard lift).
- **A11y**: `role="dialog" aria-modal="true"`, `aria-labelledby` (title) or `aria-label`, `aria-describedby` (subtitle or passed), close button `aria-label="Close"` with `IconX`, scrollable body gets `tabIndex=0` only when it overflows (WCAG 2.1.1).
- CSS classes needed from the preset base: `k-overlay m-overlay m-fade-in modal-fade-in modal-closing m-sheet m-sheet-in m-safe-b m-safe-b-sm`, `phone:` variant, `shadow-pop`, `backdrop-blur-[1px]`, `bg-black/30`.

Internal deps: `icons` (`IconX`), `hooks` (`revealOnFocus useFocusTrap useIsPhone useScrollLock useSwipeDismiss`), `overlays/dialog.ts`, `presence.ts`, `stack.ts`.

jody-app usage: only via `Dialog` in `bits.jsx:79-82` which renders `<Modal open onClose closeOnEscape={false} {...p} />`. The sole `Dialog` call site is `OrgPanel.jsx:104`: `title`, `footer` (a `Primary`), `children`, `open`, `onClose`. Props actually used: `open, onClose, title, footer, children, closeOnEscape={false}`. Not used: `subtitle, width, initialFocus, closeOnBackdrop, className`.

### 2.9 `Confirm` (`alvo-kit/src/overlays/Confirm.tsx:22`)

Props: `open`, `onClose`, `onConfirm: () => void | Promise<unknown>`, `title: ReactNode`, `body?: ReactNode`, `confirmLabel?` (default `Confirm`), `cancelLabel?` (default `Cancel`), `danger?: boolean`, `requireText?: string`.

Behavior: renders a `Modal` (`width="max-w-md"`, `initialFocus` = text field when `requireText` else the confirm button). Footer: `Button` Cancel (secondary) + `Button` confirm (`variant = danger ? 'danger' : 'primary'`, `aria-busy`, a `<Spinner/>` while busy). `run()` awaits `onConfirm()` if it returns a promise; **dialog stays open if it throws** (the error is swallowed, button re-enabled); on success calls `onClose()`. While busy, Cancel/Esc/backdrop are ignored (`onClose` is wrapped in `if (!busy)`). With `requireText`: a `Field` labelled `Type {requireText} to confirm` containing an `Input` (`data-testid="confirm-text"`, Enter submits when it matches, case sensitive). Body in `div#bodyId` linked by `aria-describedby`. Resets `typed` when closed.

Gotcha: Confirm **always** passes the default `closeOnEscape` (true) to Modal, which is why jody's `ConfirmDialog` wrapper adds an Escape shield (section 3.6).

jody-app call sites (always through `ConfirmDialog` in `bits.jsx:83-87`): `Settings.jsx:237` (`title confirmLabel="Delete" danger requireText="DELETE" onConfirm={purge} body`), `OrgPanel.jsx:107` (`title confirmLabel="Approve" body onConfirm` returns a promise), `OrgPanel.jsx:110` (`title danger confirmLabel="Leave" body onConfirm`). Props used: `open onClose onConfirm title body confirmLabel danger requireText`. Never `cancelLabel`.

### 2.10 `useOverlayLayer` (`alvo-kit/src/overlays/stack.ts:63`)

Signature: `useOverlayLayer(active: boolean, stack = overlayStack): { id: string; zIndex: number; isTop(): boolean }`. Pushes a `useId()` into the global stack in a layout effect while `active`, removes on cleanup, subscribes via `useSyncExternalStore`.

jody-app use (`bits.jsx:47-52`): **a hack**. `useRaiseOverlays(active)` calls `useOverlayLayer(active)` **four times** in one component so that the next kit dialog opened above the full-screen Settings sheet (`z-[80]`) lands at z-index 90 (50 + 4*10) instead of 50. Called from `Settings.jsx:19` (`useRaiseOverlays(true)`). The return value is ignored; only the registration side effect matters. Comment in code: "The board's chrome sits at z 50 to 90 while kit dialogs start at z 50 and grow by 10 per layer."

jody-kit must either (a) keep this exact API and z-index arithmetic (`BASE_Z=50`, `Z_STEP=10`, global stack that counts registered layers), or (b) provide a cleaner explicit equivalent (e.g. a configurable base z or a `raise` option), updating `bits.jsx`.

### 2.11 `CommandBar` (`alvo-kit/src/shortcuts/CommandBar.tsx:99`)

Props (`CommandBarProps<P>`): `commands?: CommandItem[]`, `providers?: Array<CommandSearchFn | CommandProvider>`, `quickAdd?: QuickAddConfig<P>`, `open?`, `onOpenChange?`, `hotkey?: string | false` (default `'mod+k'`), `placeholder?`, `debounceMs?` (200), `minQueryLength?` (2), `recent?` (true), `recentLimit?` (5), `emptyText?` (`'No matching commands'`).

`CommandItem`: `{ id, label, group?, keywords?, icon?, shortcut? (display only), sub?, onSelect?, href? }`. `CommandProvider`: `{ id, group?, search(query, signal: AbortSignal) => Promise<CommandItem[]>, minLength? }`.

Behavior:
- Portal to `document.body`, `div[data-overlay="command-bar"]`, z from the overlay stack, full-screen sheet on phones.
- Controlled by `open`/`onOpenChange`. With `hotkey={false}` it registers nothing.
- **Hotkey registry coupling**: it calls `useHotkeys([...])` from `ShortcutsProvider.tsx`; without a `ShortcutsProvider` this is the `noop` context (register returns a no-op) so jody-app gets no hotkey and no crash. `KeysView` (shortcut labels) calls `useShortcuts().mac` which is `false` outside a provider, so labels are non-mac ("Ctrl"-style) text; jody uses single letters (`n`, `f`, `l`, `s`, `,`) which render as upper case `<Kbd>` keys.
- **`useKit()`** default context supplies `navigate` (only for `href` items, never used by jody).
- **Persistence**: `usePersistent('commandbar.recent', [])` writes to `window.localStorage` under key **`alvokit.commandbar.recent`** (default namespace `alvokit.`) since jody mounts no provider. Recents are re-resolved by command id (or `href`) when the query is empty and shown first under "Recent".
- Search: `fuzzyScore` (`shortcuts/fuzzy.ts:36`) across label/keywords/group/sub; async providers debounced 200 ms, abort previous request, stale answers dropped, results grouped under `provider.group`.
- Keyboard: input is `role="combobox"` (`aria-expanded`, `aria-controls`, `aria-activedescendant`, `aria-autocomplete="list"`), ArrowUp/Down, Ctrl+Home/End, Enter (Cmd/Ctrl+Enter for quick add), Esc closes via `useLayerEscape`. List is `role="listbox"` with `role="option"` rows; a polite status region says "Searching" / "Some results could not be loaded" / empty text. `isComposing` respected.
- Focus: `useRestoreFocus` + `useFocusTrap` (initial focus = input, delay 0), `useScrollLock`.
- Selecting: closes the bar first, then runs `onSelect`.

jody-app call (`Commands.jsx:51`): `<CommandBar commands={commands} providers={providers} open={open} onOpenChange={(o) => !o && onClose?.()} hotkey={false} placeholder="Ask Jody, add a widget, search your notes" />`. Items use `id, label, group, shortcut, keywords, sub, onSelect`. Providers: `{ id:'ask', group:'Ask Jody', minLength:3, search }` and `{ id:'local', group:'Your notes', minLength:2, search }`; both `search` functions take only `(q)` and ignore the abort signal. Groups used for static commands: Board, Jody tasks, Jody, Widgets. Not used: `quickAdd`, `icon`, `href`, `debounceMs`, `minQueryLength`, `recent*`, `emptyText`. The component is mounted only while open (`commands/index.jsx:5` returns null when closed), so `open` is always true when it renders and the "closed" path of `useOverlayLayer`/presence is never exercised.

Escape double handling: jody's `keyboard.js:43-46` also closes the command bar on Escape while the kit's own `useLayerEscape` does; both call close (idempotent).

Internal deps: `hooks` (`useFocusTrap useRestoreFocus usePersistent useScrollLock`), `icons` (`IconBolt IconSearch`), `overlays` (`useLayerEscape useOverlayLayer`), `primitives` (`Kbd Spinner`), `provider` (`useKit`), `shortcuts/fuzzy`, `ShortcutsHelp` (`KeysView`), `ShortcutsProvider` (`useHotkeys`).

### 2.12 Transitive dependency graph (what jody-kit must re-implement or drop)

`Button` -> `Kbd`, `cls`. `Input/Select` -> `cls`, `IconChevronDown`, `revealOnFocus`. `Modal` -> `IconX`, focus/scroll/swipe/media hooks, `dialog.ts` (initial focus, return focus, scroll region), `presence.ts`, `stack.ts`. `Confirm` -> `Button`, `Field`, `Input`, `Spinner`, `Modal`. `CommandBar` -> list above. **No chart, table, date, recharts, exceljs or lucide runtime code is reached from the 11 symbols**, except that the `icons` barrel (`alvo-kit/src/icons/lucide.ts`) re-exports from `lucide-react`; with tree-shaking only `IconX`, `IconChevronDown`, `IconSearch`, `IconBolt` (kit-drawn SVGs in `icons/alvo.tsx`) are needed.

---

## 3. Non-JS couplings

### 3.1 Tailwind preset: `alvo-kit/tailwind-preset.cjs`

Used at `extension/tailwind.config.js:1,4` (`presets: [kitPreset]`). Since Jody's config is ESM and the preset is CJS, the default import works through interop.

**Theme extensions** (all via `theme.extend`, so everything merges with Tailwind defaults):
- `fontFamily`: `sans: var(--font-sans)`, `mono: var(--font-mono)`, `num: var(--font-num)`. **Jody overrides `sans`** (Libre Franklin stack), adds `hand: Caveat`, `logo: Nothing You Could Do`. `mono` stays the kit's (`'JetBrains Mono', ui-monospace...`, used 11 times in 9 files; the font itself is **not** loaded by jody, so it falls back to `ui-monospace`).
- `fontWeight.figure: var(--figure-weight)` (600). Unused by jody.
- `borderRadius` remapped to CSS vars: `sm: --radius-2xs (0.125rem)`, `DEFAULT: --radius-xs (0.25rem)`, `md: --radius-sm (0.375rem)`, `lg: --radius (0.5rem)`, `xl: --radius-lg (0.75rem)`, `2xl: --radius-xl (1rem)`, `control: --radius-control (0.5rem)`. In Classic these equal Tailwind's own values, so jody's `rounded-md/lg/xl/2xl` (19, 57, 13, 7 occurrences) still work, but **they now read kit CSS variables that jody gets from `kit-tokens.css`**. `rounded-3xl`, `rounded-full` are Tailwind defaults.
- `colors`: `ink{DEFAULT,2,3,4}`, `line{DEFAULT,2,strong}`, `paper{DEFAULT,2,3,hover}`, `accent{DEFAULT,fg,soft}`, `focus`, `sidebar`, `nav-active`, `seg-active`, `gain`, `loss`, `buy`, `sell`, `trade`, `highlight`, `gainsoft`, `losssoft`, `warnsoft` (=`--warn-bg`), `warn` (=`--warn-fg`), `warnicon`, `gainmuted`, `lossmuted`, `chart{bar,bar-2,1..8,gain,loss,grid,axis}`. Every color is `rgb(var(--x) / <alpha-value>)`, i.e. tokens are **space-separated RGB channels**.
- `boxShadow`: `card: var(--shadow-card)`, `pop: var(--shadow-pop)`.
- `fontSize['2xs']: ['0.6875rem','1rem']`.
- `keyframes`/`animation`: `fade-in slide-up sheet-up drawer-in drawer-left` (`ak-*` keyframes). jody uses none of them (it has its own `.anim-*`).
- `future.hoverOnlyWhenSupported: true`: **changes how every `hover:` utility in jody compiles** (`@media (hover:hover)` wrapped). A hidden global effect.

**Plugins** (three):
1. `addVariant`: `phone` (`screen and max-width 639px`), `mobile` (`max-width 767px`), `touch` (`max-width 767px, pointer: coarse`). jody's own code uses none of them (grep: `touch:` hits are all object keys, not classes), but kit components do.
2. `addUtilities`: `.ui-input` (16px font, min-height 2.5rem under `max-width 639px, pointer: coarse`).
3. `addBase(kitBase)`: emitted into `@tailwind base`, so only **boot CSS** (`styles.css`) includes them. Content: `html` smoothing/tap-highlight; `body { @apply bg-paper-2 text-ink; font-feature-settings: var(--font-features) }`; `:focus-visible { outline: 2px solid rgb(var(--focus)) ... }`; thin scrollbars (`scrollbar-color: rgb(var(--ink-4))`, 8px webkit scrollbar, `border-radius: 9999px`); `touch-action: manipulation` on interactive roles; keyframes `alvo-sheet-up alvo-fade-in alvo-side-panel-in/out alvo-overlay-out alvo-toast-in alvo-drawer-in`; component classes `.focus-ring`, `.kbd`, `.tbl` family, `.no-scrollbar`, `.side-panel-*`, `.modal-fade-in`, `.modal-closing`, `.m-sheet-in`, `.m-pop-in`, `.m-fade-in`, `.m-overlay`, `.m-sheet`, `.m-safe-b`, `.m-safe-b-sm`, `.safe-pt`, `.m-drawer*`, `.m-toast-in`, `.safe-header`, `.safe-sidebar/.safe-drawer`, `.safe-toast-b/t`, `.tap` (+ `::after` 44px hit area on touch), print rules (`.no-print`, `.print-only`, `@page letter`, recharts fixes), reduced-motion override (`*,::before,::after { transition-duration: 0s !important; ... }` under `prefers-reduced-motion: reduce`).

jody-visible side effects of the base layer worth knowing:
- Reduced-motion rule zeroes **all** transitions on the page under `prefers-reduced-motion`.
- `.kbd` is defined **twice**: kit base (`.kbd` rounded border bg-paper ... `shadow-card`) and jody's own `@layer components .kbd` (`styles.css`, 22px key). jody's is in `@layer components`, the kit's in base, so jody wins by layer order; used 38 times in 10 files.
- `:focus-visible` outline color is `rgb(var(--focus))` = kit default `var(--ink)` (black/near white). **DESIGN_SYSTEM §D-31 says focus rings use the accent blue, but `--focus` is never overridden in jody** (grep for `--focus` in `styles.css` finds nothing). So kit controls (via `.focus-ring`) show ink-coloured rings, not Jody blue.
- `body { @apply bg-paper-2 text-ink }` is overridden by jody's own `html, body { background: var(--canvas) }` and `body { @apply font-sans text-ink antialiased; font-feature-settings: normal; letter-spacing: -0.005em }` (`styles.css`).

Class names jody uses that come only from the preset (consumption census over `extension/src/**/*.{js,jsx}`, excluding tests; counts of matching class tokens): `ink` 207, `ink-2` 76, `ink-3` 63, `ink-4` 22, `line` 66, `line-2` 4, `paper` 49, `paper-2` 6, `paper-3` 42, `loss` 13, `gain` 2, `warn` 1, `shadow-card` 12, `shadow-pop` 22, `font-mono` 11, `rounded-md/lg/xl/2xl` as above. Unused by jody: `accent*`, `focus`, `buy`, `sell`, `trade` (only through `Badge info`), `highlight`, `gainsoft`, `losssoft` (only via Button danger hover), `warnsoft`, `warnicon`, `gainmuted`, `lossmuted`, `sidebar`, `nav-active`, `seg-active`, `chart-*`, `line-strong`, `paper-hover`, `rounded-control` (only via Button), `font-num`, `font-figure`, `text-2xs` (only via Badge), `phone:`, `mobile:`. `text-warn` appears in `OrgPanel.jsx:29`, `text-gain/bg-gain` in `OrgPanel.jsx:29` and `widgets/renderers/index.jsx:158`, `text-loss` in about 7 files. jody's own CSS and Tailwind arbitrary values (`[color:var(--panel)]`) otherwise use jody tokens.

### 3.2 Tailwind configs and content globs

`extension/tailwind.config.js`:
```
presets: [kitPreset]
darkMode: ['selector', '[data-theme="dark"]']
content: ['./extension/index.html','./extension/popup.html','./extension/src/**/*.{js,jsx}',
          './node_modules/alvo-kit/dist/{primitives,overlays,shortcuts}/**/*.js']
theme.extend.fontFamily: sans 'Libre Franklin'..., hand Caveat, logo 'Nothing You Could Do'
theme.extend.colors.jody: { DEFAULT: rgb(var(--jody)/<alpha-value>), soft: --jody-soft, ink: --jody-ink }
```
- The dark mode selector `[data-theme="dark"]` matches the kit's `:root[data-theme='dark']`.
- The content glob scans **only three kit subtrees** because those are the only modules jody uses; anything else (e.g. `dist/hooks`, `dist/icons`, `dist/provider`) is not scanned. That is OK today only because those folders contain few Tailwind classes. If jody-kit changes folder names the glob must be updated.
- The kit's classes in `CommandBar` live in `dist/shortcuts/CommandBar.js` and `KeysView` in `dist/shortcuts/ShortcutsHelp.js` (scanned). `Modal` imports (`dist/overlays`), `Confirm`, plus `dist/primitives` are scanned.

`extension/tailwind.boot.config.js` (D-22 boot CSS, loaded by `styles.css` via `@config '../../tailwind.boot.config.js'`): spreads the full config but narrows `content` to boot files only plus **`./node_modules/alvo-kit/dist/primitives/Button.js`** (single file). Note `Button.js` also covers `Kbd` classes only if inlined; the boot chunk does not import the kit at runtime, so this entry exists purely so the Button classes (e.g. `bg-ink`, `h-9`, `touch:h-10`) are present in the *first-paint* CSS, which is the boot CSS used also for lazily-rendered kit buttons. (Interpretation of intent; the code comment says only "Boot CSS (D-22): only what the first paint and the board chrome use.")

`extension/src/newtab/app.css` (lazy, loaded by `main.jsx:1`): `@config '../../tailwind.config.js'; @tailwind components; @tailwind utilities;` only (no base). So **kit base-layer CSS (m-sheet-in, modal-fade-in, focus-ring, tap, etc.) is delivered via boot `styles.css`**, and kit-specific utilities (`ui-input`, plus all utility classes found in the three scanned kit subtrees) via `app.css`.

### 3.3 CSS imports and generated tokens

- `alvo-kit/styles.css`: **not imported anywhere** in jody-app.
- `alvo-kit/tokens.css`: not imported directly. `scripts/gen-config.mjs:9-23` reads `node_modules/alvo-kit/dist/tokens.css`, extracts **only** the blocks that start with `:root {` and `:root[data-theme='dark'] {` (balanced-brace scan; throws if missing), and writes `extension/src/newtab/generated/kit-tokens.css` (3.5 KB, "Do not edit"). Run by `npm run dev` and `npm run build` (`package.json` scripts, `node scripts/gen-config.mjs && ...`). Rationale: D-22, "the full kit token file cost ~25 ms of first paint". Dropped: `dracula`, `navy`, `custom`, `calm2` design blocks, and the print block.
- Importers of `kit-tokens.css`: `extension/src/newtab/styles.css:1` (`@import './generated/kit-tokens.css';`) and `extension/src/popup/index.jsx:5` (`import '../newtab/generated/kit-tokens.css'`). `popup.css` then reads `rgb(var(--paper|--ink|--ink-2|--ink-3|--paper-2))`.
- Fonts imported by jody itself (not the kit): `@fontsource/libre-franklin` 400/500/600, `caveat` 500/600, `nothing-you-could-do` 400 (`styles.css:2-7`). The kit's Inter/JetBrains Mono/Figtree are **not** loaded (the generated `--font-sans: Inter, ...` is overridden; `--font-mono` falls to system mono).
- `index.html` has an inline pre-paint style (`html,body{background:#f2f2f2}`, dark `#1e1e1e`, with a `prefers-color-scheme` media fallback) to avoid a white flash; this duplicates `--canvas`.

**Full content of what jody gets from the kit (generated `kit-tokens.css`)**

`:root` (design tokens first, then palette):
```
--font-sans: Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif;   (overridden by jody)
--font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
--font-num: var(--font-sans);   --font-features: 'cv11','ss01';   --figure-weight: 600;
--radius-2xs .125rem; --radius-xs .25rem; --radius-sm .375rem; --radius .5rem; --radius-lg .75rem; --radius-xl 1rem; --radius-control .5rem;
--row-h: auto; --row-h-dense: auto;
--accent: var(--ink); --accent-fg: var(--paper); --accent-soft: var(--paper-3); --focus: var(--ink);
--chart-1..8, --series-line-2..8, --series-bar-2..8, --chart-gain, --chart-loss, --chart-grid, --chart-axis
--paper-hover: var(--paper-2); --sidebar: var(--paper-2); --nav-active: var(--paper-3); --seg-active: var(--paper); --line-strong: var(--ink-4);
```
Palette, light / dark (RGB channels):

| var | light | dark |
| :-- | :-- | :-- |
| `--ink` | `10 10 10` | `244 244 245` |
| `--ink-2` | `64 64 64` | `212 212 216` |
| `--ink-3` | `115 115 115` | `161 161 170` |
| `--ink-4` | `163 163 163` | `113 113 122` |
| `--line` | `231 231 229` | `47 47 53` |
| `--line-2` | `240 240 238` | `36 36 40` |
| `--paper` | `255 255 255` | `24 24 27` |
| `--paper-2` | `250 250 249` | `15 15 17` |
| `--paper-3` | `245 245 244` | `33 33 37` |
| `--gain` | `21 128 61` | `74 222 128` |
| `--loss` | `185 28 28` | `248 113 113` |
| `--buy` | `22 101 52` | `74 222 128` |
| `--sell` | `153 27 27` | `248 113 113` |
| `--trade` | `29 78 216` | `96 165 250` |
| `--highlight` | `124 58 237` | `167 139 250` |
| `--gain-soft` | `240 253 244` | `5 46 22` |
| `--loss-soft` | `254 242 242` | `69 10 10` |
| `--loss-2` | `210 107 107` | `170 82 83` |
| `--gain-strong` | `19 107 52` | `105 226 149` |
| `--loss-strong` | `154 25 25` | `247 137 137` |
| `--warn-bg` | `255 251 235` | `69 26 3` |
| `--warn-fg` | `146 64 14` | `252 211 77` |
| `--warn-icon` | `217 119 6` | `251 191 36` |
| `--gain-muted` | `134 179 154` | `45 106 79` |
| `--loss-muted` | `214 164 164` | `122 53 53` |
| `--chart-bar` | `38 38 38` | `212 212 216` |
| `--chart-bar-2` | `206 206 206` | `68 68 71` |
| `--shadow-card` | `0 1px 0 rgb(0 0 0/.02), 0 1px 2px rgb(0 0 0/.04)` | `0 1px 0 rgb(0 0 0/.2), 0 1px 2px rgb(0 0 0/.45)` |
| `--shadow-pop` | `0 12px 40px -12px rgb(0 0 0/.25), 0 2px 6px rgb(0 0 0/.06)` | `0 12px 40px -12px rgb(0 0 0/.65), 0 2px 6px rgb(0 0 0/.4)` |

### 3.4 CSS custom properties from the kit that jody reads or overrides

Overrides (in `extension/src/newtab/styles.css`, inside `@layer base`, after the kit import):
- `--font-sans` (`styles.css:18`): `'Libre Franklin', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`.
- `--shadow-card` and `--shadow-pop` (`:43-44`, dark `:70-71`): jody-specific values (see 4.4).
- Everything else (`--ink*`, `--line*`, `--paper*`, `--gain`, `--loss`, `--radius*`, `--accent*`, `--focus`) is **taken as is**.

Reads (JS/CSS referencing kit vars, excluding tests and the generated file):
- `--ink`: `popup/popup.css`, `newtab/styles.css` (e.g. `rgb(var(--ink)/0.05)` skeleton, `.lab-*`, `.jd-btn:hover color-mix`), `board/areas.js`, `board/Board.jsx`, `board/bootPaint.js`, `focus/ListView.jsx`, `items/Stroke.jsx`, `items/Matrix.jsx`, `pages/PageThumb.jsx`.
- `--ink-2`: `popup.css`, `pages/PlanPages.jsx`, `dock/Gallery.jsx`. `--ink-3`: `popup.css`. `--ink-4`: `items/Matrix.jsx`.
- `--line`: `popup.css`, `lab/dialpanel.js` (**defines its own `--line` inside a Shadow root, a name clash by coincidence, not the kit's**), `pages/PlanPages.jsx`, `pages/PageThumb.jsx`, `cursors/panel.js`.
- `--paper`: `popup.css`, `styles.css` (`.glass` uses `rgb(var(--paper)/0.86)`), `board/bootPaint.js`, `overlays/OnDemand.jsx`, `items/Sticker.jsx`.
- `--paper-2`: `popup.css`. `--font-sans`: `styles.css`, `cursors/TestCard.jsx`.
- `--accent`: `lab/dialpanel.js` defines its own shadow-root `--accent` (unrelated).
- Not referenced by jody at all: `--paper-3`, `--line-2`, `--gain`, `--loss` as raw vars (only through Tailwind classes), radius vars, `--focus`, `--chart-*`, `--font-mono`.

Tailwind classes that depend on kit vars through the preset: all the `text-ink`, `border-line`, `bg-paper*`, `text-loss`, `shadow-card/pop` in the census above (about 700 uses). **Alpha-modifier use** such as `bg-paper-2/95`, `bg-black/20`, `rgb(var(--ink) / 0.06)` depends on the space-separated RGB channel format. jody-kit must keep that format (or change every call site).

jody's own vars that are NOT from the kit (so jody-kit should not need to supply them): `--jody --jody-soft --jody-ink --canvas --track --dot --dot-near --panel --panel2 --pline --chip --mute --acc --acc-ink --acc-soft --ok --ok-soft --viz-1 --viz-muted --viz-grid --sh --inkp --rad-* --card-* --ts-* --sh-*` etc. Note jody's `--ink`-based `inkp` (`#141413` / `#eeede8`) is its own.

### 3.5 Theme and dark mode mechanism

`extension/src/lib/theme.js`:
- `resolveTheme(setting, prefersDark)`: `'dark'|'light'|'system'` to `'dark'|'light'`.
- `applyTheme(setting, doc)`: sets `document.documentElement.dataset.theme = 'light' | 'dark'` (**always one of the two; never unset**). Called from `boot.js` (via `applyTheme` import at line 5) and `main.jsx:13`, plus `popup/index.jsx:24` sets `dataset.theme` directly.
- `watchSystemTheme(getSetting)`: `matchMedia('(prefers-color-scheme: dark)')` listener that re-applies only when the setting is `system`.
- There is **no use of the kit's `applyTheme`/`useTheme`/`initTheme`/`ThemeProvider`**, no `data-design`, no `data-tone`, no `localStorage` theme key (`alvokit.theme`), no `theme-color` sync. jody persists the `theme` setting in its own prefs store (Settings "Appearance" `Settings.jsx:247`, command "Toggle dark mode" `Commands.jsx:26`).
- Contract jody-kit must honor: `:root[data-theme='dark']` swaps every token; `:root` (also `[data-theme='light']`) is light. Any tokens file must key dark on `[data-theme='dark']` and Tailwind `darkMode: ['selector','[data-theme="dark"]']` stays valid (jody uses `dark:` variants in 6 places: `brand.jsx:3`, `settings/bits.jsx:37`, `overlays/Overlays.jsx:192`, `onboarding/Onboarding.jsx:33` and others).
- jody also has `data-accent='orange'` and `data-canvas='warm'` switches defined in its own CSS; they stack on top of `data-theme`.
- Print: the kit forces the light palette under `@media print`; the generated file drops that block, so jody has no print palette (it has no print views).

### 3.6 Fonts

- jody loads Libre Franklin 400/500/600, Caveat 500/600, Nothing You Could Do 400 via `@fontsource/*` in `styles.css`; `vite.config.js:fontPreload` preloads the two Libre Franklin woff2 files.
- Kit font tokens are not used: `--font-sans` overridden, `--font-mono` = JetBrains Mono (never loaded, silently falls back to `ui-monospace`). `--font-features: 'cv11','ss01'` (Inter features) is in the generated file but jody's body sets `font-feature-settings: normal`.
- `@fontsource/inter` is in jody's devDependencies but not imported by the app source seen in this audit (`grep @fontsource` matches only the three above in `styles.css`; verify before removing).

### 3.7 Escape key, z-index and stacking interplay (behaviors jody built on top of kit internals)

`settings/bits.jsx:54-72` ("Escape shield"): a module-level array `nested` of close callbacks plus **one `window` `keydown` listener in the capture phase** (`addEventListener('keydown', onKey, true)`), which on Escape calls `e.stopImmediatePropagation(); e.preventDefault(); nested[last]()`. It exists because:
1. Settings' own `window` bubble handler (`Settings.jsx:20`) closes the whole sheet on Escape;
2. kit `Confirm` hard-codes `closeOnEscape` default true, and kit's Esc listener is on `document` (bubble).

Because the shield runs at `window` capture and stops propagation, the kit's `document` listener never fires; this works only because the kit listens on `document` bubble. **jody-kit must not move its Escape handling to window capture** (or must expose a stable way to opt out and own Escape), else the shield and kit dialog would double close or race.

Z-index map: board chrome z 50-90; Settings sheet `z-[80]` (`Settings.jsx:22`); Onboarding `z-[80]`; Viewer `z-[90]`; `SettingsPlaceholder z-[85]`. Kit overlays start at 50 and step 10; `useRaiseOverlays` shifts them to 90+. The command bar is also on this stack (z 50 when nothing else registered), so it appears **below** the z-80 Settings sheet if both are open (the app prevents this: `keyboard.js:41` says overlays own the keyboard).

---

## 4. What `docs/DESIGN_SYSTEM.md` says

File: `jody-app/docs/DESIGN_SYSTEM.md` (122 lines; mostly a reverse-chronological log of decisions D-23 to D-91 at the top, then §1-§4). The top block is a decision log (newest first); §0 "Brand" is partly **stale** (orange `#FF5B14`, paper `#F4F3EF`) and superseded by D-31 (blue, neutral canvas). `styles.css` is the truth.

### 4.1 Section 2: "What comes from alvo-kit" (verbatim intent)

| Need | alvo-kit module | Notes |
| :-- | :-- | :-- |
| Tokens and themes | `theme` (`tokens.css`, ThemeProvider) | Light, dark, system. Board-specific tokens (paper, grid dots, sticky colors, Jody purple) are added as an extension layer, not forked |
| Buttons, inputs, selects, toggles, chips, badges, tabs | `primitives` | Settings, onboarding, widget settings |
| Dialogs, sheets, popovers, tooltips, toasts | `overlays` | Settings is a full-screen sheet; approvals use popovers |
| Command bar and shortcuts | `shortcuts` | `⌘K`, `?` help, key map registry |
| Icons | `icons` | "Replace ad hoc lucide imports where an equivalent exists" |
| Tables | `table` (lazy) | Settings: Activity and usage only |
| Charts | `charts` (lazy) | `kpi`/`progress` widgets and usage only; never in the boot chunk |
| Formatting | `format` | Dates, relative times, money for cost estimates |

"Not used: `navigation` AppShell and sidebar, `dashboard` grid, `print`, `privacy` stealth."

**Reality check vs the doc**: the doc plans `theme`/ThemeProvider, popovers, tooltips, toasts, `?` help, key registry, `icons`, `table`, `charts`, `format`. **None of those are actually imported.** jody has its own toast system (`lib/ui.js:32` `toast()`, `overlays/Overlays.jsx`), its own shortcuts modal (`OnDemand.jsx:339-373` `ShortcutsModal`), its own key handler (`newtab/keyboard.js`), its own tables (`newtab/tables/Grid.jsx`, `TableCard.jsx`), its own charts (`tables/VizCard.jsx`, `--viz-*` tokens), and uses `lucide-react` directly in 41 files. Treat §2 as intent, not fact.

### 4.2 Section 3: What stays custom

Board, camera, items (sticky, text, matrix, stroke, sticker, logo), widget frames, dock, Jody cursor and status pill, reply bubbles, context bar, page cursor (vanilla, shadow root), "restyled with kit tokens". Since D-29 the chrome follows Guile's prototype: `.jd-btn` (`.pri` ink, `.jody` orange gradient), `.jd-mini`, `.jd-chip` (`.on` ink), `.jd-seg`, `.jd-vt`, `.jd-ib` (44 px round, `.jd-badge`), `.jd-pop` menus, `.jd-panel`, `.jd-tag`, plus variables `--panel --panel2 --pline --mute --acc --acc-ink --acc-soft --ok --ok-soft --sh --inkp` "defined in light and dark in styles.css as plain CSS (the boot Tailwind build only scans boot files)". Also Planning/Focus and Jody tasks (D-25/26): top pill (white, black active segment), focus bar, `ShyIcon`, dashed task frames in Jody orange (green when done), result cards (18 px radius, `shadow-card`, ink primary button, quiet text buttons), Jody's question sky-blue bubble with answer chips. Stickies (D-28): 12 px radius, soft shadow, 8.5 px bold uppercase source tag at 62% ink, centred 15.5 px medium text, hover actions as 24 px pills. Faded cards on a `var(--canvas)` backing box (`.item-backing`), body at 28% opacity; secondary controls hover-only (`group/item`).

### 4.3 Rules (§4)

- Copy: sentence case, short, warm, no exclamation marks except success toasts, **no long dashes**, no uppercase supertext.
- Motion: UI transitions **120 to 200 ms**; respect `prefers-reduced-motion` (Jody teleports with a fade); cursor physics from the prototype. Actual keyframe durations in `styles.css`: `anim-fade-up 260ms`, `anim-fade-down 320ms`, `anim-slide-in 220ms`, `anim-pop 420ms`, `anim-sticker 520ms`, all easing `cubic-bezier(0.2,0.8,0.2,1)` (pop/sticker overshoot `(0.2,0.9,0.25,1.2/1.25)`).
- Accessibility: every action reachable by keyboard; widgets are landmarks with labels; contrast checked in both themes ("kit's axe tests pattern").
- Performance: **no kit module in the boot chunk except tokens and the primitives the board chrome needs**; measured with the perf gate (`scripts/perf-gate.cjs`).
- Widgets: one frame component; renderers fill it; empty states use the same frame.

### 4.4 Design tokens defined for Jody (values)

Brand and color:
- D-31 (Dec 1, current): accent blue `#0B99FF` (`--jody` `11 153 255`, `--acc`), ink `#0068BD` (`--jody-ink 0 104 189`, `--acc-ink`), soft `#E6F4FF` (`--jody-soft 230 244 255`, `--acc-soft`); dark ink `#6EC2FF` (`110 194 255`), dark soft `#0E2A40` (`14 42 64`). Used for selection strokes/band, `.jd-btn.jody` (white text), Jody's cursor, "focus rings" (not actually wired, see 3.1).
- Canvas `#F2F2F2` (dark `#1E1E1E`); panels neutral: `--panel #FFFFFF` (dark `#2C2C2C`), `--panel2 #F7F7F7` (dark `#252525`), `--pline #E3E3E3` (dark `#3D3D3D`), `--track #E8E8E8` (dark `#161616`), `--chip #EBEBEB` (dark `#2F2F2F`), `--mute #5C5C5C` (dark `#ABABAB`), `--ok #1F7A45` (dark `#62C98F`), `--ok-soft #E3F3E8` (dark `#1C3324`), `--inkp #141413` (dark `#EEEDE8`), viz: `--viz-1 #257DE0` (dark `#338CED`), `--viz-muted #C4C4C4` (`#5E5E5E`), `--viz-grid #EDEDED` (`#383838`).
- Dots: `--dot rgba(0,0,0,.17)`, near `.15`; dark `.14` and `.12` white (D-32).
- Shadows (jody overrides of kit vars): `--shadow-card` light `0 1px 0 rgb(0 0 0/.02), 0 1px 3px rgb(0 0 0/.05), 0 8px 24px -16px rgb(0 0 0/.12)`, dark `0 1px 0 rgb(0 0 0/.3), 0 1px 3px rgb(0 0 0/.4), 0 8px 24px -16px rgb(0 0 0/.6)`; `--shadow-pop` light `0 18px 48px -18px rgb(24 16 60/.28), 0 2px 8px rgb(0 0 0/.06)`, dark `0 18px 48px -18px rgb(0 0 0/.7), 0 2px 8px rgb(0 0 0/.5)`; `--sh` light `0 1px 2px rgba(0,0,0,.05), 0 8px 24px rgba(0,0,0,.07)`, dark `0 1px 2px rgba(0,0,0,.3), 0 8px 24px rgba(0,0,0,.35)`.
- Legacy toggles: `data-accent='orange'` (`--jody 255 126 41`, ink `164 69 10`, soft `255 233 216`; dark soft `58 37 26`, dark ink `255 159 92`; `--acc #FF7E29`, `--acc-ink #A4450A`, `--acc-soft #FFE9D8`, dark `#FF9F5C`/`#3A251A`), `data-canvas='warm'` (`--canvas #E6E4DF`, dark `#151513`, `--dot #C4C1BA`, `--panel2 #F8F7F3`, `--pline #E1DFD8`, `--mute #5B5A55`; dark panel `#22211F`, panel2 `#1B1B19`, pline `#383733`, mute `#ABA9A1`).
- Original D-23 brand (superseded): Jody orange `#FF5B14`, ink `#111`/`#161616`, paper canvas `#F4F3EF` (dark `#111`), cobalt `#2343FF`. Still live in some places: logo/brand orange `#FF5B14` in `popup.css .link`, minimap view box.
- Sticky palette (names): Ink, Stone, Coral, Peach, Paper, Green, Orange, Cobalt (keys unchanged); defaults Yellow `butter #FFE88C` (yours), Light blue `sky #CFEBFF` (Jody's) from `lib/colors.js`.
- Section/area tints: grey `#8A8A8A`, blue `#0B99FF`, green `#14AE5C`, yellow `#F2B807`, purple `#9747FF`, pink `#F24E8E`; section strokes red `#F24822`, orange `#FF8A00`, yellow `#FFC700`, green `#14AE5C`, blue `#0D99FF`, purple `#9747FF`, pink `#FF24BD`; today marker red `#E5484D`; alignment guides `#F24E8E`; pen ink `#FF3B30`; cursors black / blue `#1180FF` with `#65ADFF` glow, edge handles `#65ADFF`, corner arcs `#D7D7D7`; mini map zones `#E6E4DE`, files `#BDBAB2`.

Typography:
- Libre Franklin everywhere (`--font-sans`), widget titles 15 px semibold with slight negative tracking (body `letter-spacing: -0.005em`); handwritten `jody` mark in Nothing You Could Do (`font-logo`); Caveat as `font-hand`. Type sizes are px-based per component (e.g. 13.5 px row labels, 12.5 px hints, 15.5/21 px card titles, 13/19 px descriptions, 8.5 px source tag, 11 px kbd). Lab type scale: `--ts-small` (8.5 to 12.5 px), `--ts-body` (13 to 14.5), `--ts-title` (15 to 18), `--ts-display` (20+), `--ts-sticky` (auto), each a multiplier set from `lib/designVars.js`.

Radii and shape:
- D-74: **squircle corners everywhere** (`corner-shape: squircle`, 100% smoothing); `.rounded-full`, `.jd-ib`, `.jd-chip`, `.jd-range`, `.jody-ripple`, `.jd-round`, `.gsi-btn` stay round (`corner-shape: round`, `styles.css:385`). This is a CSS property that kit components inherit because it is applied globally; jody-kit components using `rounded-*` will pick it up for free.
- Lab card tokens (D-84/86, `html[data-cards='lab']`): `--rad-card 28px`, `--rad-small 20px`, `--rad-zone 32px`, `--rad-sticky 16px`, `--rad-chrome 20px`, `--rad-pop 18px`, `--card-pad 20px`, `--card-in` inset light, `--card-out` / `--chrome-out` `0 12px 32px 6% black` (`--sh-y 12`, `--sh-blur 32`, `--sh-a .06`, `--sh-k` 1 light / 6.5 dark), `--in-outline` 1.5 px ink at 22%, `--in-scale 1.02`, `--in-tilt -0.5deg`, `--fade-h 40px`, `--hint-k` 60%.
- Other fixed radii in the log: cards 18 px (D-23), stickies 12 px, sections 16 px (D-63) / 28 px (D-62), link cards 18 px, sections of Links 24 px, panels 20 px, sticky bar controls 14 px, menus 12 px, chat 20 px, modal viewer 22 px, onboarding card `rounded-3xl`.

Components (custom, not kit): `.jd-btn` (`min-height 38px; padding 0 16px; radius 10px; border 1px --pline; bg --panel`), `.jd-mini` (30 px, 8 px radius), `.jd-chip` (34 px, pill), `.jd-seg`, `.jd-vt`, `.jd-ib` (44 px round), `.jd-pop` (`position:fixed; z-index:75; bg --panel; border --pline; radius 14px; shadow 0 12px 40px rgba(0,0,0,.16); padding 8px; min-width 240px`), `.jd-range`, `.lab-*`, `.kbd` (22 px key, `rounded-md border border-line bg-paper px-1.5 text-[11px] font-medium text-ink-2`), `.glass` (`rgb(var(--paper)/.86)`, blur 14, saturate 1.4).

Motion: UI transitions 120-200 ms; `anim-*` classes above; Planning/Focus item transition 380 ms; bubbles `corner` physics; `prefers-reduced-motion` = teleport with a fade.

### 4.5 Decisions about the kit (docs/DECISIONS.md)

- D-10 (line 16): "alvo-kit consumed as built ESM with per-module imports."
- D-11 (line 17, Confirmed by Arthur): "Use alvo-kit tokens, primitives, overlays, shortcuts, icons; not its AppShell, sidebar or dashboard grid. The board keeps the newtab prototype's look."
- D-22 (line 28): boot CSS uses only the kit's light and dark token blocks, generated at build; "the full kit token file cost ~25 ms."
- D-23 (line 29): brand pass, Libre Franklin replaces Inter.
- `docs/SUBAGENTS.md:9`: "never fork a kit component." `docs/PLAN.md:22`: kit provides "Tokens, themes, primitives, overlays, command bar, shortcuts, icons."

---

## 5. Replacement surface for jody-kit (checklist)

Goal: switch every import site by changing only the import path. Minimum exports:

### 5.1 JS exports

Module `jody-kit/primitives`:
- [ ] `Button` (forwardRef): props `variant: 'primary'|'secondary'|'ghost'|'danger'|'subtle'` (jody uses primary, ghost, default secondary; Confirm needs danger + primary), `size: 'sm'|'md'|'lg'`, `icon`, `kbd` (optional), standard button attrs including `disabled`, `autoFocus`, `className`, `type` default `button`.
  - Subtle: jody's `Primary` wrapper forces the look with `!important` Tailwind utilities (`!border-transparent !bg-jody !text-white hover:!bg-jody-ink`). Cleanest is for jody-kit to make `primary` the Jody accent natively and delete `Primary`; if keeping the wrapper, Tailwind important variants must still beat the variant classes.
- [ ] `Input` (forwardRef): native input attrs; default `w-full` and `h-9 touch:h-10` suppressed when `className` has `w-*`/`h-*` tokens (jody uses `w-24`, `w-28`, `w-full`, `flex-1`); `onFocus` reveal on touch; 16px font on touch (iOS zoom).
- [ ] `Select` (forwardRef): **native `<select>`** with chevron overlay, `<option>` children, `aria-label`, `value`, `onChange(e)`; `w-*` classes go to the wrapper.
- [ ] `Toggle`: `{checked, onChange(next:boolean), label (required, becomes aria-label), size?, disabled?, className?}`, `role="switch"`, click stops propagation.
- [ ] `Tabs`: `{tabs:[{value,label,disabled?}], value, onChange(value), size?, 'aria-label', panelId?, idPrefix?, className?}`, tablist/tab roles, arrows+Home+End with selection-follows-focus.
- [ ] `Badge`: `tone` at least `info` (jody) and ideally the full set `neutral|dark|gain|loss|outline|warn|info`.
- [ ] `Spinner`: `{className?, label?}`, decorative by default, `animate-spin`, `currentColor`.
- (Internal, needed by the above, optional to export): `Kbd`, `Field`, `cls`.

Module `jody-kit/overlays`:
- [ ] `Modal`: props listed in 2.8 (jody uses `open, onClose, title, footer, children, closeOnEscape`). Portal, role=dialog + aria-modal + labelledby, focus trap + restore, Escape on the top layer, backdrop click closes only if top, scroll lock, phone bottom-sheet behavior optional (jody is a desktop new-tab page, no phone use) but harmless.
- [ ] `Confirm`: props in 2.9; **semantics to preserve exactly**: async `onConfirm`, stays open on throw, busy state with spinner and `aria-busy`, ignores close while busy, `requireText` field (case sensitive, Enter submits), `danger` styling, body linked via `aria-describedby`.
- [ ] `useOverlayLayer(active: boolean)`: registers a layer in a global stack; jody calls it 4x for z-lift. Either keep the semantics (z = 50 + 10*index, stack shared by Modal/Confirm/CommandBar) or give jody an explicit equivalent and update `bits.jsx` (recommended: a `baseZ`/`raise` option or a `useOverlayFloor(z)`).
- Export alongside (needed internally and likely by future work): `overlayStack`, `useLayerEscape`, `BASE_Z`, `Z_STEP`, `layerZ`.

Module `jody-kit/shortcuts` (or fold into overlays):
- [ ] `CommandBar` with the props in 2.11 (at least `commands, providers, open, onOpenChange, hotkey (false), placeholder`). Required behaviors: controlled open, ARIA combobox/listbox, groups, `keywords`, `sub`, display-only `shortcut`, async providers with `minLength`, debounce 200 ms + AbortSignal + stale-drop, recents, fuzzy search, Cmd/Ctrl semantics, portal + trap + restore focus.
- Provider-less operation is mandatory: jody mounts **no** providers. jody-kit components must work with defaults (`useKit`-style context default, hotkeys no-op).

Hooks/utilities used internally (re-implement or import within jody-kit): `useFocusTrap`, `useRestoreFocus`, `useScrollLock`, `useIsPhone`/`useMediaQuery`, `useSwipeDismiss`, `revealOnFocus`, `usePresence`, `usePersistent`, `fuzzyScore`, `cls`, icons `IconX IconChevronDown IconSearch IconBolt`.

### 5.2 CSS and Tailwind

- [ ] `jody-kit/tailwind-preset` (CJS or ESM that Tailwind 3.4 can load via `presets:`). Must define at least the tokens jody consumes: colors `ink{DEFAULT,2,3,4}`, `line{DEFAULT,2}`, `paper{DEFAULT,2,3}`, `loss`, `gain`, `warn`, plus whatever the kit components use (`focus`, `trade`, `losssoft`, `gainsoft`, `warnsoft`, `warnicon`), `boxShadow.card`/`pop`, `fontFamily.mono`, `fontSize['2xs']`, `borderRadius` mapping (`sm md lg xl 2xl DEFAULT control`) to CSS vars **with the same Classic values** (otherwise 100 existing `rounded-*` uses shift), the `phone`/`mobile`/`touch` variants, the `.ui-input` utility, and `future.hoverOnlyWhenSupported`. Colors must stay `rgb(var(--x) / <alpha-value>)` over space-separated channels.
- [ ] Base-layer classes (via `addBase`) that the 11 symbols need: `.focus-ring`, `.tap` (+ `::after` hit area), `.no-scrollbar`, `.modal-fade-in`, `.modal-closing`, `.m-overlay`, `.m-sheet`, `.m-sheet-in`, `.m-pop-in`, `.m-fade-in`, `.m-safe-b`, `.m-safe-b-sm`, `.safe-pt`, keyframes `alvo-fade-in alvo-overlay-out alvo-sheet-up`, reduced-motion rules. The `.kbd` name must **not** collide with jody's `.kbd` (it is currently shadowed by layer order; ideally jody-kit uses a prefixed class). Global rules like `:focus-visible` outline, thin scrollbars, `touch-action`, `html` smoothing, `body` background are optional and arguably should be dropped (jody overrides body anyway).
- [ ] A **tokens CSS** (equivalent of `dist/tokens.css`) that defines light `:root` and dark `:root[data-theme='dark']` with the variables in 3.3, **and is small**. The boot-time constraint (D-22, ~25 ms for the full kit file) means jody-kit should ship a tokens file with only light+dark so `scripts/gen-config.mjs` can be deleted and `styles.css:1` / `popup/index.jsx:5` can import `jody-kit/tokens.css` directly. If the generator is kept, the file must keep the literal selectors `:root {` and `:root[data-theme='dark'] {` (the script looks for those exact strings and throws otherwise).
- Fonts: none required (jody supplies Libre Franklin). If jody-kit tokens define `--font-sans`, jody's override at `styles.css:18` still wins.
- [ ] Content globs: update `extension/tailwind.config.js:6` and `tailwind.boot.config.js:11` to the new package paths (`node_modules/jody-kit/dist/...`). Only Button needs to be in boot content today.
- [ ] Dark mode: keep `data-theme="dark"` on `<html>`; no kit JS is needed for theming.

### 5.3 Subtle behaviors that must not regress

1. **No providers mounted** (no `AlvoKitProvider`, `ShortcutsProvider`, `ToastProvider`, `UndoProvider`, `StealthProvider`): everything must work with defaults. No toast provider is needed (jody has its own toast), so jody-kit's Toast can stay unmounted/optional.
2. **Portals + global stack**: Modal/Confirm/CommandBar portal into `document.body`, share one module-level z-index stack; jody's `useRaiseOverlays` depends on that stack being global and on `z = 50 + 10*index`.
3. **Escape handling**: document-level bubble listener that respects `defaultPrevented` and only the top layer; jody's shield (window capture + `stopImmediatePropagation`) depends on that exact phase. Also: `Modal` `closeOnEscape={false}` must keep working.
4. **Focus trap + return focus**: Tab cycling stack (newest trap wins); initial focus rules (`initialFocus` ref for Confirm; `[data-autofocus]`; first non-close control).
5. **Confirm async contract** (stay open on throw, close on success, ignore dismissal while busy, `requireText`).
6. **CommandBar**: uses `localStorage['alvokit.commandbar.recent']` today (default namespace). jody-kit should choose and document its own key (e.g. `jodykit.commandbar.recent`); existing users' recents will reset (low impact). In a Chrome extension page `localStorage` works; document if it is ever used from a service worker (not applicable).
7. **`Input` class detection** (`w-`/`h-` tokens) and **`Select` wrapper** width behavior.
8. **`Toggle` `stopPropagation`**.
9. `Primary` override relying on `!important` utilities and the `jody` Tailwind color (`jody`, `jody-ink`).
10. **Scrollbar and global base rules** in the kit's `addBase`: dropping them changes jody's scrollbars (thin ink-4 scrollbar) and the reduced-motion global transition kill. Decide consciously.
11. `future.hoverOnlyWhenSupported: true` currently applies to all jody `hover:` utilities; removing it changes behavior on touch/hybrid devices.
12. Squircle `corner-shape` is applied by jody globally, not by the kit.
13. lucide-react: jody-kit should avoid pulling a second lucide major (kit 1.94 vs app 0.460); draw its 4 icons inline (as alvo-kit already does for these four).
14. Remove `alvo-kit` from `package.json` `devDependencies`, regenerate the lockfile, delete the nested lucide entry, fix `docs` mentions (`docs/DESIGN_SYSTEM.md` §2, `docs/SUBAGENTS.md`, `docs/TEAM_SETUP.md`, `README.md`, `CLAUDE.md:21`, `docs/DECISIONS.md` D-10/D-11/D-22 wording) and update `scripts/gen-config.mjs`.
15. Class names that identify kit DOM (`data-overlay="modal|command-bar"`, `k-modal`, `data-testid="confirm-text"`) are **not** referenced by jody's code or e2e scripts (grep clean in `scripts/e2e`, `extension/src`); so they can be renamed freely. Visible a11y names jody tests might rely on: dialog `aria-label="Command bar"`, input `aria-label="Search commands"`, close button `aria-label="Close"` (not found in e2e greps, but unverified for external tooling).

---

## 6. alvo-kit modules jody-app does NOT use

(Subpath, then what it is and its exports. Source under `alvo-kit/src/<module>`.)

| Subpath | One line | Components / exports |
| :-- | :-- | :-- |
| `.` (root) | Re-exports every module (`src/index.ts`); apps are told to use subpaths | all below |
| `provider` | App seams: namespace, locale, currency, timeZone, Link component, current path, navigate, storage, design, accent | `AlvoKitProvider`, `useKit`, `localStorageAdapter`, `memoryStorage`, `DefaultLink`, types `KitConfig KitStorage LinkProps` (**used implicitly** by CommandBar defaults) |
| `theme` | Theme/design/accent system (light, dark, dracula, navy, custom; Classic or Calm 2; accent presets) | `applyTheme`, `initTheme`, `syncThemeColor`, `readSavedLook`, `useTheme`, `useThemeRgb`, `useActiveDesign`, `THEMES`, `DESIGNS`, `ACCENT_PRESETS`, `accentVars`, `contrast`, `buildCustomVars`, `ThemePicker`, `CustomThemePreview`, `AccentPicker`, `ColorPick`, `COLOR_PALETTE` |
| `format` | Number/money/percent/date formatting with locale defaults | `cls`, `money`, `moneyFull`, `usd`, `acct`, `pct`, `pctSigned`, `formatChange`, `num`, `amount`, `price`, `axisMoney`, `day`, `dateTime`, `niceDate`, `formatDate`, `monthLabel`, `ago`, `todayIso`, `gainClass`, `midTrunc`, `fmtBytes`, `useFormat`, `createFormat` (`cls` is used internally) |
| `hooks` | Shared hooks | `useLatest`, `usePersistent`, `readPersistent`, `writePersistent`, `useMediaQuery`, `useIsPhone`, `useIsMobile`, `useScrollLock`, `useSwipeDismiss`, `installViewportVars`, `revealOnFocus`, `useFillHeight`, `useClickOutside`, `useFocusTrap`, `useRestoreFocus`, `getFocusable`, `useUndoStack` (several used internally) |
| `icons` | Lucide re-exports plus kit-drawn icons | ~80 lucide names plus `IconX`, `IconChevronDown`, `IconSearch`, `IconBolt`, etc. jody imports lucide-react directly instead |
| `privacy` | Stealth mode that masks money | `StealthProvider`, `useStealth`, `Money`, `Pct`, `StealthToggle`, `mask`, `useMask` |
| `primitives` (unused part) | Form and display atoms | `Kbd`, `Pending`, `Checkbox`, `Field`, `NumberInput` (+`parseAmount`), `Card`, `Stat`, `StatCard`, `StatusPill` (+`INVOICE_STATUSES`, `INSIGHT_STATUSES`), `Skeleton`, `CardLoading`, `ActiveDot`, `EmptyState`/`Empty`, `LoadError`, `ErrorBoundary`, `Combo`, `SearchSelect`, `HoverTip`, `NoteTooltip`, `IdentityTag`, `ColorDot`, `LogoMark`, `textOn`, `initialsOf`, `inputCls` |
| `overlays` (unused part) | Layered surfaces | `Drawer` (right panel, resizable, focus-trapped, full-screen on phones), `BottomSheet`, `Popover` (fixed-position, flips, sheet on phone), `usePopoverPosition`, `computePopoverPosition`, `Menu` (dropdown, roving keys, type-ahead, sheet on phone), `ToastProvider`/`Toaster`/`useToast`/`normalizeToast` (needs a mounted provider; variants success/error/info/warning, undo toast, timeout pause on hover), `useLayerEscape`, `overlayStack`, `createOverlayStack`, `layerZ`, `BASE_Z`, `Z_STEP` |
| `navigation` | App frame | `AppShell` (sidebar 240 px / 68 px rail, mobile drawer), `PageHeader`, `Breadcrumbs`, `SavedViews` (+storage adapters), `findActiveId`, `matchesPath` |
| `shortcuts` (unused part) | Global keyboard registry and helpers | `ShortcutsProvider`, `useHotkeys`, `useShortcuts` (single document keydown, sequences like `g d`, typing guard, overlay rule), `ShortcutsHelp`, `KeysView`, `groupBindings`, key parsing (`parseKeys`, `matchEvent`, `formatKeys`, `isTypingTarget`...), `fuzzyScore`, `parseRelativeDate`, `parseQuickAdd`, `UndoProvider`, `useUndo`, `useStealthHotkey` |
| `table` | Full data table | `DataTable` (sort, selection with sweep, grouping, density, virtualization, column state, server mode, expand, mobile cards), `SelectionBar`, `SelectionAction`, `ColumnsDialog`, `useTableSelection`, `useVirtualList`, pure helpers (`sortRows`, `buildExport`, ...) |
| `grid` | Spreadsheet-style editor | `SheetGrid` (virtualized rows and cols, selection, copy/paste TSV, edit), `numText`, `parseCell`, `fmtNumber` |
| `filters` | Filter UI and URL sync | `FilterBar`, `FiltersToggle`, `FiltersPanel`, `useFiltersOpen`, `FilterGroup`, `FiltersSheet`, `MultiSelect`, `SearchBox` (`/` focus), `useSlashFocus`, `SegmentedControl`, `DateRangeFields`, `useUrlFilters`, `serializeFilters`, `parseFilters` |
| `dates` | Date and range pickers, calendars | `DatePicker`, `DateRangePicker`, `PeriodPicker`, `usePeriod`, `NumberRange`, `RangeSlider`, `EventCalendar`, `CalendarHeatmap`, `YearGrid`, date math helpers, `parseDateInput`, `presetRange` |
| `charts` | Recharts-based charts (peer dep `recharts`) | `ChartFrame`, `LegendChip`, `MonthlyBars`, `CumulativeArea`, `SeriesArea`, `Lines`, `ColumnChart`, `ComboChart`, `BarList`, `Donut`, `Sparkline`, `KpiTile`, `Treemap`, `squarify`, `BubbleChart`, `Sankey`, `TimeFlow`, `useHiddenSeries` |
| `export` | Data export and share | `ExportMenu`, `toCSV`, `toTSV`, `downloadCSV`, `copyTSV`, `buildXLSX`/`downloadXLSX` (optional `exceljs`), `downloadSVG`, `downloadPNG`, `ShareCard`, `shareFile`, `canShareFiles` |
| `print` | Paper layouts | `PrintDocument`, `PrintPage`, `PrintStyles`, `PrintHeader`, `PrintPreview`, `usePrint`, `ReportTable`, `ReportLine`, `PRINT_CSS` |
| `dashboard` | Editable card grid | `DashboardGrid` (4/2/1 columns, edit mode, drag, keyboard move, live region), `DashboardCard` (loading/error slots), layout helpers (`moveCard`, `addCard`, `removeCard`, `normalizeLayout`, ...) |
| `board` | Kanban board | `Board<T>` (columns, pointer/touch drag, keys `[` `]`, phone "Move to" menu, grouping, collapsible columns, controlled via `onMove`), `BoardCard` |
| `styles.css` | Compiled stylesheet of everything | built from `src/styles/index.css` (tokens + Calm 2 + `@tailwind`) |
| `tokens.css` | Token file for apps using the preset | `:root` Classic, `data-theme` light/dark/dracula/navy, print block, and `data-design='calm2'` overrides |

Patterns worth carrying over as Jody-styled equivalents (judgment, not requirement): `Popover`+`Menu` (jody has hand-written `.jd-pop` menus and a `Gallery`/`PlusMenu`), `Drawer`/`BottomSheet` (jody's docked panels), `Toast` (jody has its own in `lib/ui.js`), `ShortcutsProvider`+`ShortcutsHelp` (jody has `ShortcutsModal` and `keyboard.js`), `Field`/`Checkbox`/`NumberInput`, `Kbd`, `EmptyState`, `Skeleton`, `HoverTip`, `Card`, `StatusPill`, `Combo`/`SearchSelect`. The heavy data modules (table, grid, filters, dates, charts, export, print, dashboard, navigation, board) have no current consumer.

---

## 7. Surprises and open questions

1. Only 11 symbols are used, from 3 of ~19 subpaths. DESIGN_SYSTEM §2 overstates kit adoption (theme provider, popovers, toasts, shortcuts registry, icons, tables, charts, format are all custom or lucide).
2. `Primary` is a hack over `Button variant="primary"` using `!important` utilities, and `useRaiseOverlays` is a hack that registers four phantom overlay layers to lift later dialogs to z 90.
3. `Escape shield` in `bits.jsx` is a capture-phase window listener working around the kit's `Confirm` not exposing `closeOnEscape`.
4. `focus` token stays kit ink despite D-31 saying focus rings are Jody blue. Kit controls show ink focus rings.
5. `CommandBar` writes `alvokit.commandbar.recent` to `localStorage` with no provider; `CommandBar` mounts only while open.
6. `.kbd` is defined by both the kit preset and jody (jody's wins by layer).
7. `node_modules/alvo-kit` is a **copy** (not a symlink), so kit edits require `npm install --install-links` in jody-app; README paths (`../../alvo-kit`) disagree with `package.json` (`../alvo-kit`).
8. Two lucide-react majors coexist (0.460 vs the kit's nested 1.94).
9. `future.hoverOnlyWhenSupported` leaks from the preset into all jody hover styles.
10. `kit-tokens.css` is regenerated at every `dev`/`build`; it throws if the kit's `tokens.css` no longer has the exact `:root {` / `:root[data-theme='dark'] {` selectors.
11. Unverified: whether `@fontsource/inter` in devDependencies is still imported anywhere (grep of `@fontsource` found only libre-franklin, caveat, nothing-you-could-do in `styles.css`); whether jody's e2e or perf scripts select kit DOM by role/label (greps found none); `Settings.jsx:156` Button call truncated in the grep, assumed default props.
