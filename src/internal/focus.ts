// Focus management for overlays: trap Tab inside a container, move focus in on open, give it back on close.
// No module state: when overlays nest, each trap asks its layer whether it is on top (`isTop`), so only the newest
// overlay handles Tab.
import { useEffect, useRef, type RefObject } from 'react';
import { useIsomorphicLayoutEffect } from './useEvent';

/** Elements that can take keyboard focus. */
export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const isVisible = (el: HTMLElement) => {
  if (el.hidden || el.closest('[hidden], [inert]')) return false;
  const cs = getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden';
};

/** Tabbable elements inside `root`, in DOM order, skipping disabled and hidden ones. */
export function getFocusable(root: Element | null | undefined): HTMLElement[] {
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(isVisible);
}

/** What to focus when a trap activates. */
export type FocusTarget = boolean | string | RefObject<HTMLElement | null> | HTMLElement | null;

export interface FocusTrapOptions {
  /**
   * What to focus on activation: an element or ref, a selector inside the container, `true` for the first focusable
   * element (default) or `false` to leave focus alone.
   */
  initialFocus?: FocusTarget;
  /** Delay before moving focus so portals and entry animations settle (default 20 ms). */
  delay?: number;
  /** Only handle Tab while this returns true (overlays pass their layer's `isTop`). Default: always. */
  isTop?: () => boolean;
}

function resolveTarget(root: HTMLElement, f: FocusTarget | undefined): HTMLElement | null {
  if (f === false) return null;
  if (f === true || f === undefined) return getFocusable(root)[0] ?? root;
  if (typeof f === 'string') return root.querySelector<HTMLElement>(f);
  if (f && typeof f === 'object' && 'current' in f) return f.current;
  return f;
}

/** Keeps Tab and Shift+Tab inside `ref` while `active`, and moves focus in when it activates. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, opts: FocusTrapOptions = {}): void {
  const optsRef = useRef(opts);
  optsRef.current = opts;
  useEffect(() => {
    if (!active) return;
    const { initialFocus = true, delay = 20 } = optsRef.current;
    const focusIn = () => {
      const root = ref.current;
      if (!root) return;
      const target = resolveTarget(root, initialFocus);
      if (!target) return;
      if (target === root && !root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
    const t = delay > 0 ? setTimeout(focusIn, delay) : null;
    if (delay <= 0) focusIn();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || e.defaultPrevented) return;
      const top = optsRef.current.isTop;
      if (top && !top()) return;
      const root = ref.current;
      if (!root) return;
      const f = getFocusable(root);
      if (!f.length) {
        e.preventDefault();
        return;
      }
      const cur = document.activeElement as HTMLElement | null;
      const inside = !!cur && root.contains(cur);
      if (!inside) {
        e.preventDefault();
        f[e.shiftKey ? f.length - 1 : 0].focus();
      } else if (e.shiftKey && (cur === f[0] || cur === root)) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && cur === f[f.length - 1]) {
        e.preventDefault();
        f[0].focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      if (t) clearTimeout(t);
      document.removeEventListener('keydown', onKey);
    };
  }, [active, ref]);
}

const canFocus = (el: HTMLElement | null): el is HTMLElement =>
  !!el && el !== document.body && typeof el.focus === 'function' && document.contains(el);

/**
 * Captures the focused element when `active` turns true. A layout effect, so it runs before children move focus in
 * their own effects; the restore itself runs in a passive cleanup, after React has finished its commit (React puts
 * focus back on the element focused before a commit, which would undo a restore done during the commit).
 */
function useCapturedTrigger(active: boolean) {
  const saved = useRef<HTMLElement | null>(null);
  useIsomorphicLayoutEffect(() => {
    if (active) saved.current = document.activeElement as HTMLElement | null;
  }, [active]);
  return saved;
}

/** Remembers the focused element when `active` turns true and focuses it again when it turns false or unmounts. */
export function useRestoreFocus(active: boolean): void {
  const saved = useCapturedTrigger(active);
  useEffect(() => {
    if (!active) return;
    return () => {
      const trigger = saved.current;
      if (canFocus(trigger)) trigger.focus({ preventScroll: true });
    };
  }, [active, saved]);
}

/**
 * Like useRestoreFocus, but only when focus is lost on close (on the body or still inside `containerRef`), so it never
 * steals focus from an element the person has moved to since (a click on another field, Tab out of a menu).
 */
export function useReturnFocus(active: boolean, containerRef: RefObject<HTMLElement | null>): void {
  const saved = useCapturedTrigger(active);
  const container = useRef<HTMLElement | null>(null);
  useIsomorphicLayoutEffect(() => {
    container.current = containerRef.current;
  });
  useEffect(() => {
    if (!active) return;
    return () => {
      const trigger = saved.current;
      const cur = document.activeElement;
      const lost =
        !cur || cur === document.body || cur === document.documentElement || !!container.current?.contains(cur);
      if (lost && canFocus(trigger)) trigger.focus({ preventScroll: true });
    };
  }, [active, saved]);
}
