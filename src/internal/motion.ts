import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/**
 * True when the user asked for reduced motion: either the OS setting or `data-reduced-motion="true"` on <html>
 * (set by the Storybook and playground toolbars, and available to apps as an override).
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.documentElement.dataset.reducedMotion === 'true') return true;
  return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

/** React hook form of `prefersReducedMotion`, updating when the OS setting changes. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(QUERY);
    const on = () => setReduced(prefersReducedMotion());
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** Returns `ms`, or 0 when reduced motion is on. Use for JS-driven animation durations. */
export function motionMs(ms: number): number {
  return prefersReducedMotion() ? 0 : ms;
}
