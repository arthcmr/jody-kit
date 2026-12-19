// Chrome sits inside the board root, whose pointer session and keymap listen with native listeners.
//
// Keys: the keymap skips events from inside `[data-typing]` (keymap.ts isTyping), so chrome roots carry that attribute.
// Enter on a bar button then does not start editing the selected card, and arrows in the mini map do not nudge it,
// while the chrome's own React key handlers still run.
//
// Presses: the session closes the context menu on any pointerdown in the root. The menu stops presses natively (React's
// stopPropagation runs too late: React listens at its container, above the board), and uses click handlers only.
import { useEffect, type RefObject } from 'react';

/** The board's layer scale (styles/board.css `--jk-layer-*`), by the chrome token each piece used to name. */
const LAYER = {
  '--z-bar': '--jk-layer-bar',
  '--z-chrome': '--jk-layer-minimap',
  '--z-chrome-panel': '--jk-layer-chrome',
  '--z-menu': '--jk-layer-menu',
  '--z-dock': '--jk-layer-dock',
} as const;

/**
 * z-index for a chrome layer, from the board's named layer scale (`--jk-layer-*` in styles/board.css). Chrome shares
 * the board root's stacking context with the engine's own layers, so the scale sits above the handles and lifted items;
 * the root isolates, so menus portalled to the page always sit above the whole board.
 */
export const chromeZ = (layer: keyof typeof LAYER): number =>
  `var(${LAYER[layer]}, calc(var(--z-draft) + var(${layer})))` as unknown as number;

/** Spread on a chrome root: the board's keymap ignores keys pressed inside it. */
export const KEYS_OFF = { 'data-typing': '' } as const;

/** Keep pointer presses, double clicks and context menus inside `ref` away from the board's own listeners. */
export function useStopPress(ref: RefObject<HTMLElement | null>, on = true): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    const stop = (e: Event) => e.stopPropagation();
    const ctx = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
    };
    el.addEventListener('pointerdown', stop);
    el.addEventListener('dblclick', stop);
    el.addEventListener('contextmenu', ctx);
    return () => {
      el.removeEventListener('pointerdown', stop);
      el.removeEventListener('dblclick', stop);
      el.removeEventListener('contextmenu', ctx);
    };
  }, [ref, on]);
}
