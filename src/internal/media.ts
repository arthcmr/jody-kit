// Breakpoints match the preset's `phone` / `mobile` / `touch` variants (tailwind-preset.cjs).
import { useCallback, useSyncExternalStore } from 'react';

/** Below the `sm` breakpoint. */
export const PHONE_QUERY = 'screen and (max-width: 639px)';
/** Below the `md` breakpoint. */
export const MOBILE_QUERY = 'screen and (max-width: 767px)';
/** Mobile width or a coarse pointer (the `touch` variant). */
export const TOUCH_QUERY = 'screen and (max-width: 767px), screen and (pointer: coarse)';
/** A coarse primary pointer (finger). */
export const COARSE_QUERY = '(pointer: coarse)';

/** window.matchMedia, or null where it does not exist (SSR, some test environments). */
export function mql(query: string): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;
}

/** True when the media query matches right now; false where matchMedia is missing. */
export function matchesQuery(query: string): boolean {
  return !!mql(query)?.matches;
}

/** Live match state of a media query. False on the server and where matchMedia is missing. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const m = mql(query);
      if (!m) return () => {};
      m.addEventListener?.('change', cb);
      return () => m.removeEventListener?.('change', cb);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchesQuery(query),
    () => false,
  );
}

/** Below 640 px: modals and menus become bottom sheets. */
export const useIsPhone = (): boolean => useMediaQuery(PHONE_QUERY);
/** A coarse pointer: bigger targets, no hover-only affordances. */
export const useIsCoarse = (): boolean => useMediaQuery(COARSE_QUERY);
/** Mobile width or coarse pointer. */
export const useIsTouch = (): boolean => useMediaQuery(TOUCH_QUERY);
