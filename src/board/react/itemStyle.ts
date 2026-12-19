// How an item wrapper is placed: BoardItem renders it, the session previews and restores it with the same rules so a
// gesture leaves nothing behind in the DOM.
import type { Box, Capabilities, Item } from '../core/types';

/** A gesture's look on the wrapper: the press lift (liftScale x held). The look over a slot is `HeldFx`, on the body. */
export interface ItemFx {
  /** Scale about the middle (1 = none). */
  s?: number;
  /** Degrees of lean. The session puts none on a wrapper (the lean over a slot is `HeldFx`); items never turn (C1). */
  tilt?: number;
}

/**
 * The held card's look over a slot, the one source for it: the session works it out on each move, writes it to the
 * `--jd-join-*`, `--jd-dock-*`, `--jd-step-*` or `--jd-sec-*` variables on the board root that `lab-look.css` applies to the body of every
 * `[data-lifted]` card under `html.jk-joining`, `jk-docking`, `jk-stepping` or `jk-sectioning`, and publishes it as
 * `SessionState.heldFx` so the handles overlay draws the held card's handles on the card. About the card's middle.
 */
export interface HeldFx {
  /** Which slot: a connect area (join), the dock, a task's step slot, a section the cards could enter. */
  kind: 'join' | 'dock' | 'step' | 'section';
  /** Scale: `look.joinScale`, or for the dock and the step slot the fit inside the slot (at most joinScale, at least 0.2). */
  s: number;
  /** Lean, degrees (`look.joinTilt`). */
  tilt: number;
  /** How far the body slides towards its slot, world units (the dock and the step slot; 0 otherwise). */
  dx: number;
  dy: number;
  /** The cards that take it (the lifted ones). */
  ids: readonly string[];
}

/** `translate(x, y) rotate(tilt) scale(s)`; with transform-origin at the middle, the gesture look is about the middle. */
export const transformOf = (b: { x: number; y: number }, fx?: ItemFx): string => {
  const r = fx?.tilt ?? 0;
  const s = fx?.s ?? 1;
  return `translate(${b.x}px, ${b.y}px)${r ? ` rotate(${r}deg)` : ''}${s !== 1 ? ` scale(${s})` : ''}`;
};

/** Height follows content until the user sets it (caps.resize.autoHeight), never while folded. */
export const autoHeightOf = (item: Item, caps: Capabilities): boolean =>
  !!(caps.resize && caps.resize.autoHeight) && !item.sized?.h && !item.fold;

/** Write a previewed box straight to the wrapper. */
export function placeEl(el: HTMLElement, b: Box, size = false, fx?: ItemFx): void {
  el.style.transform = transformOf(b, fx);
  if (size) {
    el.style.width = `${b.w}px`;
    el.style.height = `${b.h}px`;
  }
}
