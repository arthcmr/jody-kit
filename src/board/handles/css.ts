// The overlay's stylesheet, injected by the overlay itself (one <style> per overlay, removed on dispose), as jody-app's
// cursors/engine.js injects PAGE_CSS. Shipping it with the code means the handles never depend on a Tailwind preset pass
// or a stylesheet the app forgot to load: without these rules the SVG falls back to a 300 x 150 clipped box and every
// handle, ring and cursor silently disappears (the playground bug of Dec 18).
//
// Ported from engine.js PAGE_CSS (149-186: the page cursor rules, #jc-ov, .hl, #jc-harcs) and scoped to the board
// root instead of <html>: `B` is a board the overlay is drawing on. The overlay sets the cursor variables on that root:
//   --jk-cursor              the cursor picked for what the pointer is over (core/cursorPick.ts)
//   --jk-c-<kind>            arrow, point, text, open, grab, copy, ns, ew, nesw, nwse: the page cursors (engine BASE)
// and the attributes data-jk-cursor ('soft' or 'force') and data-jk-far (zoomed out past minzc).
// No colour literals: colours are the --look-* variables the overlay writes from src/tokens/palette.ts.

const B = "[data-jk='board'][data-jk-cursor]";

const POINT =
  'a[href],button,[role=button],[role=tab],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=option],[role=switch],[role=checkbox],summary,select,label,input:is([type=checkbox],[type=radio],[type=color],[type=range],[type=file],[type=submit],[type=button]),.cursor-pointer';
const TEXT =
  'input:not([type]),input:is([type=text],[type=search],[type=email],[type=url],[type=password],[type=number],[type=tel]),textarea,[contenteditable=""],[contenteditable=true],[contenteditable=plaintext-only],.cursor-text';

/** The page cursor kinds the overlay writes as `--jk-c-<kind>` (engine BASE plus text). */
export const CURSOR_KINDS = ['arrow', 'point', 'text', 'open', 'grab', 'copy', 'ns', 'ew', 'nesw', 'nwse'] as const;
export type CursorKind = (typeof CURSOR_KINDS)[number];

/** The cursor rules alone (exported for tests). */
export const CURSOR_CSS = `
${B}{cursor:var(--jk-cursor)}
${B} [data-jk='board-item']{cursor:var(--jk-cursor)}
${B} :is(${POINT}){cursor:var(--jk-c-point)}
${B} :is(${TEXT}){cursor:var(--jk-c-text)}
${B} :is(button,input,select,textarea):disabled,${B} :is(.cursor-default,.cursor-not-allowed){cursor:var(--jk-c-arrow)}
${B} .cursor-grab{cursor:var(--jk-cursor)}
${B} :is(.cursor-grabbing,.cursor-move){cursor:var(--jk-c-grab)}
${B} :is(.cursor-ns-resize,.cursor-row-resize,.cursor-n-resize,.cursor-s-resize){cursor:var(--jk-c-ns)}
${B} :is(.cursor-ew-resize,.cursor-col-resize,.cursor-e-resize,.cursor-w-resize){cursor:var(--jk-c-ew)}
${B} :is(.cursor-nwse-resize,.cursor-nw-resize,.cursor-se-resize){cursor:var(--jk-c-nwse)}
${B} :is(.cursor-nesw-resize,.cursor-ne-resize,.cursor-sw-resize){cursor:var(--jk-c-nesw)}
${B}[data-jk-far] [data-jk='board-item'] :is(a,button,[role=button],input,textarea,[contenteditable],.cursor-pointer,.cursor-text){cursor:var(--jk-c-arrow)!important}
${B}[data-jk-cursor='force'],${B}[data-jk-cursor='force'] *{cursor:var(--jk-cursor)!important}
`;

/**
 * Layout and motion of the overlay's own layers (engine #jc-ov, .hl, #jc-harcs). The SVG sits over the cards and under
 * the bars, sidebars and panels (--z-handles, D-107); on a docked window's own handles it rises just over the sidebars
 * (--z-handles-dock, `data-raised`), and otherwise the overlay clips it round every docked window (D-103).
 */
export const LAYER_CSS = `
[data-jk='handles'],[data-jk='handles-under']{position:absolute;inset:0;pointer-events:none;overflow:visible;--cam-z:1}
[data-jk='handles-under']{z-index:var(--z-below,0)}
.jk-handles-svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:var(--z-handles,54)}
.jk-handles-svg[data-raised]{z-index:var(--z-handles-dock,59)}
.jk-handles-hl{opacity:0;transform:scale(.4);transform-box:fill-box;transform-origin:center;transition:transform .2s cubic-bezier(.2,.8,.2,1),opacity .12s}
.jk-handles-hl.jk-on{opacity:1;transform:none}
.jk-handles-corners{opacity:0;transition:none}
.jk-handles-corners[data-on]{opacity:1;transition:opacity .15s}
.jk-handles-icon,.jk-handles-html svg{fill:none;stroke:white;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.jk-handles-target{fill:transparent;stroke:none}
.jk-handles-html{position:absolute;inset:0;pointer-events:none}
.jk-handles-html>*{pointer-events:none}
.jk-handles-abs{position:absolute}
.jk-handles-pillbox{z-index:var(--z-link-pill)}
.jk-handles-nest{z-index:var(--z-join-glow)}
.jk-handles-unlink{z-index:var(--z-link-pill)}
[data-jk='handles'][data-reduced] *,[data-jk='handles'][data-reduced] *::before,[data-jk='handles'][data-reduced] *::after{transition:none!important;animation:none!important}
@media (prefers-reduced-motion:reduce){[data-jk='handles'] *,[data-jk='handles-under'] *{transition:none!important;animation:none!important}}
html[data-reduced-motion='true'] [data-jk='handles-under'] *{animation:none!important}
`;

/** Everything the overlay needs, in one sheet. */
export const HANDLES_CSS = LAYER_CSS + CURSOR_CSS;
