# DOM contract: what the board writes and the CSS reads

`src/styles/lab-look.css`, `src/styles/board.css` and `src/styles/base/*.css` style the board through attributes and a few classes. The board, the item components and the handles engine must write exactly these. Everything here is stable across versions (docs/03 section 5, test ids). `docs/fmap` entries for the components that write them should link here.

## Roots and parts

| Selector | Element | Was in jody-app |
| :-- | :-- | :-- |
| `[data-jk="board"]` | The board root. Carries the board-level state attributes below. | `.board-root` |
| `[data-jk="board-item"]` | An item wrapper, positioned by the board. | `[data-id]` |
| `[data-jk-part="body"]` | The item's visible body, first child of the wrapper. The hold, hover and fade effects act on it. | `.item-body` |
| `[data-jk-part="backing"]` | Canvas-colored box behind a faded body, sibling before the body. | `.item-backing` |
| `[data-jk-part="tools"]` | The fold, Focus and disconnect buttons over a card, child of the wrapper. | `.lab-tools` |
| `[data-jk="dock-sidebar"]` | A docked sidebar's track. | `aside[aria-label$='sidebar']` |

## Item wrapper attributes (`[data-jk="board-item"]`)

Boolean attributes are present or absent; write `data-x=""` or any value, CSS tests presence.

| Attribute | Meaning | CSS effect |
| :-- | :-- | :-- |
| `data-type="sticky"` | Widget type key. | Hook for per-type rules; no built-in rule reads it. |
| `data-selected` | In the selection. | Hook; the handles overlay draws the ring. |
| `data-hov` | The pointer engine's hover (most of a template takes no pointer, so `:hover` is not enough). | Card hover look (shadow, stroke, inner light), hovered z-index (`--z-areas`) unless `data-zone`, hover scale and filter on the body. |
| `data-held` | Pressed, before or during a drag. | Hold scale and shadow (`--jd-hold-*`), hover look muted. |
| `data-lifted` | Being carried. | Join and dock shrink and tilt, `jk-glide` stops gliding. |
| `data-docked` | Docked in a sidebar (on the wrapper or the slot around it). | Docked-card rest and hover looks (D-89). |
| `data-folded` | Folded to its title bar. | Hairline round the body. |
| `data-zone` | A background container (section, template, Links, calendar): never lifted by hover. | Keeps its z-index on hover. |
| `data-zhov` | A zone being hovered by its geometry. May sit on the wrapper or an ancestor of the zone card. | Zone hover look. |
| `data-faded`, `data-hid`, `data-archived` | Focus mode strength (28%, 45%) and Archive (55%). | Body opacity; `data-faded` returns to 100% on hover. |
| `data-glide` | Jody moved it: glide to the new place. Remove while the user drags. | `transform 820ms`. |
| `data-anchor` | Does not take part in the Planning/Focus entrance. | Excluded from `data-mode="in"`. |
| `data-joinwash` | A card that parts for an insert. | White wash on the body. |

Inline custom properties the board writes: `--d` (entrance delay), `--rot` (own tilt for `anim-pop`), `--jd-lift-o` (shared transform origin of a carried group).

## Card surfaces (inside a body)

A surface that takes the lab look carries `data-card`:

| Value | Rule |
| :-- | :-- |
| `card` | Radius `--rad-card`, rest and hover looks from `html[data-rest]` and `html[data-hover]`. Was any element with the class `shadow-[var(--sh)]`. |
| `small` | A card with the small radius `--rad-small` (link previews, file rows). Was `shadow-[var(--sh)]` plus `rounded-[14px]`. |
| `feature` | Radius `--rad-card`; keeps its drop shadow and inner light always ("3 things need you"). |
| `zone`, `zone-flat` | Radius `--rad-zone`. `zone` also takes the rest and hover looks. |
| `sticky`, `sticky-layer` | Radius `--rad-sticky`; `sticky` takes the inner light. |

Other markers: `data-own-radius` keeps the component's own radius (the 40 px link card). `data-inset` on a container makes the cards inside it "cards inside cards": own hover (outline, scale, tilt), no drop shadow. `data-pad="x" | "y" | "rows"` on the parts to pad with `--card-pad`. `data-more` on a scrolling card body that fades at the bottom when `html[data-fade='on']`. A surface must not set its own `box-shadow` or `border-radius` inline when it carries `data-card`: the look uses `!important`.

## Board root attributes (`[data-jk="board"]`)

`data-space-held` (grab cursor), `data-panning` (grabbing, iframes and video stop taking the pointer), `data-wheel-pan` (same pointer rule), `data-view-only` (items take no pointer), `data-mode="in" | "rise"` (Planning/Focus transition, set for its length), `data-hide-rest` (Focus goal "hide the rest", may be on any ancestor).

## `<html>` state

Attributes: `data-theme` (`light` | `dark`), `data-accent="orange"`, `data-canvas="warm"`, `data-cards="lab"` (turns the lab look on), `data-rest` and `data-hover` (space separated: `stroke shadow inner`), `data-fade` (`on` | `off`), `data-linkhint`. `applyDesignVars` (src/tokens/designVars.ts) writes `data-rest`, `data-hover`, `data-fade` and `data-linkhint` with the CSS variables. `data-jk-shell` opts into the full-page shell (base/app-shell.css). `data-corners="round"` turns the squircle rule off. `data-reduced-motion="true"` mirrors the OS rule.

Classes written by the engine: `jk-dragging` (a drag is in progress; was `body.dragging`), `jk-joining` (the held card is over a connect area), `jk-docking` (over a dock slot), `jk-far` (zoomed out past the handles' zoom), `jk-hovtools` (show tools on hover), `jk-restns` (no drop shadow at rest), `jk-nohov`, `jk-nohs` (turn the hover or hold shadow off), `jk-pen` (pen or hand tool on).

Engine variables on `<html>` or the wrapper: `--cam-z` (camera zoom, written on the world), `--jd-hold-scale`, `--jd-hold-in`, `--jd-hold-out`, `--jd-hold-ein`, `--jd-hold-eout`, `--jd-hold-sh`, `--jd-hov-scale`, `--jd-hov-in`, `--jd-hov-ein`, `--jd-hov-ms`, `--jd-hov-sh`, `--jd-join-x|y|s|r|t`, `--jd-dock-s`, `--jd-dock-r`, `--jd-wash`, `--jd-tools-gap`, `--jd-grey-l|d`, `--jd-blue-l|d`.

## Elements the board draws (classes)

| Class | Use |
| :-- | :-- |
| `jk-grid` + `--jk-grid-s|x|y|r` + `data-level="near"` | The dot grid on the board root. |
| `jk-band` | Selection band, positioned inline. |
| `jk-guides`, `jk-guide[data-look][data-kind]`, `jk-guide-mark`, `jk-guide-tick` | Alignment guides (svg in board space). |
| `jk-join-slot[data-insert]`, `jk-join-glow > i`, `jk-join-seam[data-look]`, `jk-join-pill[data-top]`, `jk-join-ghost` | Join preview. `--jk-join-dir` sets the slot gradient direction. |
| `jk-dock-slot`, `jk-dock-slot-glow > i`, `jk-dock-slot-seam`, `jk-dock-slot-pill` | Dock slot (screen coordinates). |
| `jk-drop[data-hot]` + `--jk-tint`, `jk-drop-pill`, `jk-drop-slot` | Drop highlight, pill, and sticky step slot. |
| `jk-substep-progress`, `-label`, `-bar`, `-fill` (`--jk-p`), `-connector` (`--jk-ink`, `--jk-edge`) | Sub-note progress and connector. |
| `jk-glide`, `jk-part`, `jk-clip` | Glide, parting and row-fill helpers. |
| `jk-focus`, `jk-focus-stage`, `jk-focus-bar` | The Focus layer. |
| `jk-agent-cursor[data-pressed]`, `jk-agent-arrow`, `jk-ripple` | The agent's cursor. |
| `jk-linkhint[data-on]` | The link hint (`--hint-k`). |

All colors, z-indexes and durations come from tokens.css (`--z-*`, `--dur-*`, `--ease-*`) and src/tokens/palette.ts.
