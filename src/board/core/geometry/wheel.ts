// What a wheel event on the board does (D-101, D-111). Port of jody-app board/Board.jsx `onWheel`'s decision, with
// `mouseLike` (Board.jsx) and `isPinch` (lib/ui.js), as a pure classifier: the caller reads the event, says whether a
// scrollable list under the pointer can still scroll that way, and acts on the answer.

/** The wheel event fields the classifier reads. */
export interface WheelInput {
  deltaX: number;
  deltaY: number;
  /** 0 pixels, 1 lines (always a mouse), 2 pages. */
  deltaMode: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  /** Chrome's legacy `wheelDeltaY` / `wheelDelta`, when the event has them: tells a mouse notch from a trackpad. */
  wheelDeltaY?: number;
  wheelDelta?: number;
  /**
   * The real Ctrl key is held (tracked from key events). A trackpad pinch arrives with `ctrlKey` set and no key held;
   * omitted: treated as not held.
   */
  ctrlDown?: boolean;
  /**
   * A list under the pointer can still scroll this way (and no board pan is already going on: a pan that started on
   * the board keeps panning over lists until the gesture pauses; pass false then).
   */
  overScrollable?: boolean;
}

/** Settings > Canvas > Mouse wheel (the `Board` prop `wheelMode`). */
export type WheelMode = 'scroll' | 'zoom';

/** 'zoom' at the pointer, 'pan' the board by (-deltaX, -deltaY), or 'native': let the list under the pointer scroll. */
export type WheelIntent = 'zoom' | 'pan' | 'native';

/** A trackpad pinch: Ctrl set by the browser with no Ctrl key held and no Cmd. lib/ui.js `isPinch`. */
export const isPinch = (e: Pick<WheelInput, 'ctrlKey' | 'metaKey' | 'ctrlDown'>): boolean =>
  !!e.ctrlKey && !e.metaKey && !e.ctrlDown;

/**
 * Mouse wheel or trackpad? Line mode is a mouse. With Chrome's legacy delta: a trackpad reports three times the delta,
 * a mouse whole notches of 120. Otherwise big whole vertical steps mean a mouse. Board.jsx `mouseLike`.
 */
export function mouseLike(
  e: Pick<WheelInput, 'deltaMode' | 'deltaX' | 'deltaY' | 'wheelDelta' | 'wheelDeltaY'>,
): boolean {
  if (e.deltaMode === 1) return true;
  const w = e.wheelDeltaY || e.wheelDelta;
  if (typeof w === 'number' && w !== 0) {
    if (Math.abs(w) === Math.abs(e.deltaY) * 3) return false;
    if (w % 120 === 0) return true;
  }
  return e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY);
}

/**
 * What the wheel does (D-101, D-111). Scroll mode: the wheel pans, Cmd or Ctrl (or a pinch) zooms. Zoom mode: a mouse
 * wheel zooms with or without Cmd, Shift + wheel pans; a trackpad still pans with two fingers and zooms with a pinch.
 * A list under the pointer scrolls (`'native'`) unless the gesture zooms with a modifier held: in zoom mode a plain
 * mouse wheel over a list scrolls the list, Cmd + wheel zooms the board.
 * Shift + wheel pans by whatever deltas the browser reports (most turn it into `deltaX`); the board adds no axis swap.
 */
export function wheelIntent(e: WheelInput, wheelMode: WheelMode = 'scroll'): WheelIntent {
  const wheelZoom = wheelMode === 'zoom' && !isPinch(e) && mouseLike(e);
  const mod = e.ctrlKey || e.metaKey;
  const zoom = wheelZoom ? !e.shiftKey : mod;
  if ((!zoom || (wheelZoom && !mod)) && e.overScrollable) return 'native';
  return zoom ? 'zoom' : 'pan';
}
