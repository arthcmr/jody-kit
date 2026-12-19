// Helpers shared by Modal, Sheet, BottomSheet and Lightbox.
import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import { getFocusable, type FocusTarget } from '../internal/focus';

/** What to focus when a dialog opens: a ref, an element, a selector inside the dialog, or false for nothing. */
export type InitialFocus = FocusTarget | undefined;

/** Marks the close button so it is skipped when picking the first control to focus. Tab still reaches it. */
export const CLOSE_ATTR = 'data-overlay-close';
/** Marks a scrolling body that became focusable because its content overflows. */
export const SCROLL_ATTR = 'data-overlay-scroll';

/**
 * Focus target for useFocusTrap. Explicit `initialFocus` wins, then `[data-autofocus]`, then (desktop) the first
 * control that is not the close button or the scroll region, else the panel itself. On phones, or with `panelFirst`,
 * the panel is the fallback so no on-screen keyboard pops up. Returns a ref-like object resolved on activation.
 */
export function useInitialFocusTarget(
  panelRef: RefObject<HTMLElement | null>,
  initialFocus: InitialFocus,
  opts: { phone?: boolean; panelFirst?: boolean } = {},
): RefObject<HTMLElement | null> {
  const latest = useRef({ initialFocus, ...opts });
  latest.current = { initialFocus, ...opts };
  return useMemo<RefObject<HTMLElement | null>>(
    () => ({
      get current() {
        const root = panelRef.current;
        if (!root) return null;
        const { initialFocus: f, phone, panelFirst } = latest.current;
        if (f === false) return null;
        let el: HTMLElement | null | undefined;
        if (typeof f === 'string') el = root.querySelector<HTMLElement>(f);
        else if (f && typeof f === 'object' && 'current' in f) el = f.current;
        else if (f && f !== true) el = f;
        if (el) return el;
        el = root.querySelector<HTMLElement>('[data-autofocus]');
        if (el) return el;
        if (phone || panelFirst) return root;
        return getFocusable(root).find((x) => !x.hasAttribute(CLOSE_ATTR) && !x.hasAttribute(SCROLL_ATTR)) ?? root;
      },
    }),
    [panelRef],
  );
}

/**
 * A scrolling region needs keyboard access when its content overflows (WCAG 2.1.1). Returns a callback ref and the
 * `tabIndex` to put on the region: 0 while it overflows, undefined otherwise.
 */
export function useScrollableRegion(): [(el: HTMLElement | null) => void, 0 | undefined] {
  const [scrolls, setScrolls] = useState(false);
  const cleanup = useRef<(() => void) | null>(null);
  const ref = useCallback((el: HTMLElement | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!el) return;
    const check = () => setScrolls(el.scrollHeight > el.clientHeight + 1);
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    [...el.children].forEach((c) => ro.observe(c));
    cleanup.current = () => ro.disconnect();
  }, []);
  return [ref, scrolls ? 0 : undefined];
}
