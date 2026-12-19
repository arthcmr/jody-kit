// How an item wrapper is placed: BoardItem renders it, the session previews and restores it with the same rules so a
// gesture leaves nothing behind in the DOM.
import type { Box, Capabilities, Item } from '../core/types';

/** A gesture's look on top of the box: the press lift and the join / dock shrink and tilt. */
export interface ItemFx {
  /** Scale about the middle (1 = none). */
  s?: number;
  /** Extra degrees of rotation. */
  tilt?: number;
}

/** `translate(x, y) rotate(r) scale(s)`; with transform-origin at the middle, the card turns and scales about its middle. */
export const transformOf = (b: { x: number; y: number; rot?: number }, fx?: ItemFx): string => {
  const r = (b.rot ?? 0) + (fx?.tilt ?? 0);
  const s = fx?.s ?? 1;
  return `translate(${b.x}px, ${b.y}px)${r ? ` rotate(${r}deg)` : ''}${s !== 1 ? ` scale(${s})` : ''}`;
};

/** Height follows content until the user sets it (caps.resize.autoHeight), never while folded. */
export const autoHeightOf = (item: Item, caps: Capabilities): boolean =>
  !!(caps.resize && caps.resize.autoHeight) && !item.sized?.h && !item.fold;

/** Write a previewed box straight to the wrapper. */
export function placeEl(el: HTMLElement, b: Box & { rot?: number }, size = false, fx?: ItemFx): void {
  el.style.transform = transformOf(b, fx);
  if (size) {
    el.style.width = `${b.w}px`;
    el.style.height = `${b.h}px`;
  }
}
