# jd-* to jk-* renames (Foundations files)

Source of truth for generating the `jd-*` alias sheet. Covers only the files the Foundations unit owns (`base/*.css`, `shared.css`, `lab-look.css`, `board.css`). Component families (btn, mini, chip, seg, vt, ib, pop, range, tag, badge, kbd, skeleton) are renamed by the units that own their CSS files; `lab-look.css` and the squircle rule refer to them as `jk-seg`, `jk-vt`, `jk-ib`, `jk-pop`, `jk-chip`, `jk-range` and `jk-panel`.

An alias sheet maps each old class to the new one (same declarations), e.g. `.jd-panel { @apply jk-panel }`.

## Classes

| jody-app | kit | File | Note |
| :-- | :-- | :-- | :-- |
| `.jd-i` | `.jk-i` | shared.css | |
| `.jd-panel` | `.jk-panel` | shared.css | |
| `.glass` | `.jk-glass` | shared.css | prefix added |
| `.jd-round` | `.jk-round` | shared.css | |
| `.no-select` | `.jk-no-select` | shared.css | |
| `.jd-var` | `.jk-var` | shared.css | |
| `.jd-var.off` | `.jk-var[data-off]` | shared.css | state is an attribute |
| `.jd-textbox` | `.jk-textbox` | shared.css | |
| `.gsi-btn` | `.jk-google-btn` | shared.css | |
| `.jd-linkhint` | `.jk-linkhint` | lab-look.css | |
| `.jd-linkhint.on` | `.jk-linkhint[data-on]` | lab-look.css | |
| `.jd-shake` | `.anim-shake` | base/animations.css | |
| `.jd-dockin` | `.anim-dockin` | base/animations.css | |
| `.pulse-jody` | `.anim-pulse` | base/animations.css | |
| `.pulse-warn` | `.anim-pulse-warn` | base/animations.css | |
| `.mic-live` | `.anim-mic-live` | base/animations.css | |
| `.q-attn .q-glyph` | `.jk-q-attn .jk-q-glyph` | base/animations.css | |
| `.jody-cursor`, `.jody-arrow` | `.jk-agent-cursor`, `.jk-agent-arrow` | board.css | `.pressed` became `[data-pressed]` |
| `.jody-ripple` | `.jk-ripple` | board.css | |
| `.lab-anim` | `.jk-glide` | board.css | |
| `.lab-clip` | `.jk-clip` | board.css | |
| `.lab-part` | `.jk-part` | board.css | |
| `.lab-tools` | `[data-jk-part="tools"]` | board.css | `.on` became `[data-on]` |
| `.lab-tool` | `.jk-item-tool` | board.css | |
| `.lab-focus`, `.lab-focus.zone` | `.jk-focus`, `.jk-focus[data-zone]` | board.css | |
| `.lab-focus-stage`, `.lab-focus-bar` | `.jk-focus-stage`, `.jk-focus-bar` | board.css | |
| `.lab-ghost` | `.jk-join-ghost` | board.css | |
| `.lab-seam` | `.jk-join-seam[data-look="classic"]` | board.css | |
| `.lab-in` | `animation: jk-lab-in` (built into each `jk-join-*`) | board.css | |
| `.item-anim` | `[data-jk="board-item"][data-glide]` | board.css | |
| `.item-body` | `[data-jk-part="body"]` | board.css, lab-look.css | |
| `.item-backing` | `[data-jk-part="backing"]` | board.css | |
| `.item-faded` | `[data-faded]` | board.css | |
| `.item-hid` | `[data-hid]` | board.css | |
| `.item-arch` | `[data-archived]` | board.css | |
| `.jd-hide-rest` | `[data-hide-rest]` | board.css | on an ancestor |
| `.board-root` | `[data-jk="board"]` | board.css, lab-look.css | |
| `.board-root.space-held` | `[data-jk="board"][data-space-held]` | board.css | |
| `.board-root.panning` | `[data-jk="board"][data-panning]` | board.css | |
| `.board-root.wheel-pan` | `[data-jk="board"][data-wheel-pan]` | board.css | |
| `.board-root.view-only` | `[data-jk="board"][data-view-only]` | board.css | |
| `.board-root.mode-in`, `.mode-rise` | `[data-jk="board"][data-mode="in"]`, `[data-mode="rise"]` | board.css | |
| `body.dragging` | `html.jk-dragging` | board.css | on `<html>` |
| `body.jd-pen` | `html.jk-pen` | board.css | |
| `.jd-webframe` | `.jk-webframe` | board.css | |
| `html.jd-restns`, `.jd-nohov`, `.jd-nohs`, `.jd-hovtools` | `html.jk-restns`, `.jk-nohov`, `.jk-nohs`, `.jk-hovtools` | lab-look.css, board.css | |
| `html.jd-joining`, `html.jd-docking`, `html.jd-far` | `html.jk-joining`, `html.jk-docking`, `html.jk-far` | lab-look.css, board.css | |
| `[data-id]` (item wrapper) | `[data-jk="board-item"]` | board.css, lab-look.css | |
| `[class*='shadow-[var(--sh)]']` (card marker) | `[data-card="card"]` | lab-look.css | |
| `[class*='shadow-[var(--sh)]'][class*='rounded-[14px]']` | `[data-card="small"]` | lab-look.css | |
| `[class*='rounded-[40px]']` (keeps own radius) | `[data-own-radius]` | lab-look.css | |
| `aside[aria-label$='sidebar']` | `[data-jk="dock-sidebar"]` | lab-look.css | |
| `.anim-pop`, `.anim-sticker`, `.anim-fade-up`, `.anim-fade-down`, `.anim-slide-in`, `.anim-row-in`, `.anim-grow-x`, `.anim-poof`, `.anim-fade-out` | same | base/animations.css | unchanged; `.anim-fade-in` is new |

Inline-styled in jody-app and given classes by the kit (no jd-* name): `.jk-band`, `.jk-guides`, `.jk-guide`, `.jk-guide-mark`, `.jk-guide-tick`, `.jk-grid`, `.jk-join-slot`, `.jk-join-glow`, `.jk-join-seam`, `.jk-join-pill`, `.jk-dock-slot*`, `.jk-drop`, `.jk-drop-pill`, `.jk-drop-slot`, `.jk-substep-*`.

## Keyframes

`pop-in` to `jk-pop-in`, `sticker-in` to `jk-sticker-in`, `poof`, `fade-up`, `fade-down`, `row-in`, `pulse-ring`, `pulse-ring-warn`, `mic-live`, `wave`, `grow-x`, `click-ripple`, `cursor-in`, `slide-in`, `mode-item-in`, `mode-rise`, `fade-out`, `q-color`, `eq`, `lab-in`, `lab-zoom`, `lab-wash-in`: all gain the `jk-` prefix. `jd-shake` to `jk-shake`, `jd-dockin` to `jk-dockin`. `shimmer` and `caret` are `jk-shimmer` and `jk-caret` (skeleton.css). The preset's `jk-drawer-in` (from the left, kitBase) and the theme's `drawer-in` animation (from the right) used the same name; the theme one is now `jk-drawer-right`.

## Custom properties: not renamed

The engine variables stay as the app writes them, because the handles engine and the board write them at runtime: `--jd-grey`, `--jd-blue`, `--jd-grey-l|d`, `--jd-blue-l|d`, `--jd-hold-*`, `--jd-hov-*`, `--jd-join-*`, `--jd-dock-*`, `--jd-lift-o`, `--jd-wash`, `--jd-tools-gap`, `--cam-z`. Token names (`--panel`, `--rad-card` and the rest) are as in jody-app.

## Dropped (not ported, with reason)

| jody-app | Reason |
| :-- | :-- |
| `.lab-pill`, `.lab-panel*`, `.lab-row`, `.lab-sw`, `.lab-sl`, `.lab-seg`, `.lab-input*`, `.lab-body`, `.lab-n`, `.lab-l`, `.dk-root`, `.dk-*`, `html.jd-cur` | The Cursor lab panel is experimental and stays in jody-app (docs/research/06 E.1). |
| `.lab-tabs`, `.lab-tab*`, `.lab-ftabs`, `.lab-ftab*`, `.lab-ftabs.preview` | Tabs inside cards are off in the shipped look (D-91); not ported (docs/research/06 C.11). |
| `.jd-btn`, `.jd-mini`, `.jd-chip`, `.jd-seg`, `.jd-ib`, `.jd-badge`, `.jd-vt`, `.jd-pop*`, `.jd-tag`, `.jd-range`, `.jd-launch`, `.kbd`, `.skeleton`, `.caret` | Owned by the component units. |
| `.jd-tc`, `.jd-tc .av` | The 3 things need you test card is a mock (docs/04 section 1). |
