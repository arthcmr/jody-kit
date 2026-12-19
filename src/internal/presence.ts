import { useState } from 'react';
import { prefersReducedMotion } from './motion';
import { useIsomorphicLayoutEffect } from './useEvent';

export interface Presence {
  /** Render the element (true while open and during the exit animation). */
  mounted: boolean;
  /** True during the exit animation: add the closing class. */
  closing: boolean;
}

/**
 * Keeps a component mounted for `ms` after `open` turns false so its exit animation can play. With reduced motion
 * (OS setting or `data-reduced-motion="true"` on <html>) or `ms <= 0` it unmounts at once.
 */
export function usePresence(open: boolean, ms: number): Presence {
  const [mounted, setMounted] = useState(open);
  useIsomorphicLayoutEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (ms <= 0 || prefersReducedMotion()) {
      setMounted(false);
      return;
    }
    const t = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(t);
  }, [open, ms]);
  const isMounted = open || mounted;
  return { mounted: isMounted, closing: isMounted && !open };
}
