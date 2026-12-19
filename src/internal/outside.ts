import { useEffect, useRef, type RefObject } from 'react';

/** Mark an element with this attribute to never count as "outside" for any overlay (toasts, the app's own chrome). */
export const OUTSIDE_IGNORE_ATTR = 'data-jk-outside-ignore';

export interface OutsidePressOptions {
  /** Listen only while true. */
  active?: boolean;
  /** Only react while this returns true (overlays pass their layer's `isTop`, so only the top layer closes). */
  isTop?: () => boolean;
}

/**
 * Calls `onPress` on a pointer press outside every element in `refs` (the panel and its anchor, so the anchor can
 * toggle). Listens to `pointerdown` in the capture phase on the document, so it still fires where the app stops
 * propagation (a board that swallows pointer events). Presses inside `[data-jk-outside-ignore]` are ignored, and
 * with `isTop` only the topmost layer closes: a press outside a nested menu closes the nested one first.
 */
export function useOutsidePress(
  refs: ReadonlyArray<RefObject<Element | null>>,
  onPress: (e: PointerEvent) => void,
  { active = true, isTop }: OutsidePressOptions = {},
): void {
  const latest = useRef({ refs, onPress, isTop });
  latest.current = { refs, onPress, isTop };
  useEffect(() => {
    if (!active) return;
    const handler = (e: PointerEvent) => {
      const { refs: rs, onPress: cb, isTop: top } = latest.current;
      const t = e.target as Node | null;
      if (!t || !(t as Node).isConnected) return;
      if (rs.some((r) => r.current?.contains(t))) return;
      if (t instanceof Element && t.closest(`[${OUTSIDE_IGNORE_ATTR}]`)) return;
      if (top && !top()) return;
      cb(e);
    };
    document.addEventListener('pointerdown', handler, true);
    return () => document.removeEventListener('pointerdown', handler, true);
  }, [active]);
}
