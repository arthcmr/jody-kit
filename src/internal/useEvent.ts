import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/** useLayoutEffect in the browser, useEffect on the server (no SSR warning). */
export const useIsomorphicLayoutEffect = typeof document !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * A stable function identity that always calls the latest `fn`. Use for handlers passed to effects and listeners so
 * they never need to re-subscribe. Do not call it during render.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useEvent<A extends any[], R>(fn: ((...args: A) => R) | undefined): (...args: A) => R | undefined {
  const ref = useRef(fn);
  useIsomorphicLayoutEffect(() => {
    ref.current = fn;
  });
  return useCallback((...args: A) => ref.current?.(...args), []);
}

/** A ref that always holds the latest value (read it in listeners, not during render). */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
