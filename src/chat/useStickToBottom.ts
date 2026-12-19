import { useCallback, useRef, useState, type DependencyList } from 'react';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';

/** Distance from the bottom (px) within which the list still follows new content. */
export const STICK_THRESHOLD = 48;

/**
 * Keeps a scroller pinned to its bottom while content grows, until the user scrolls up. Scrolling back near the bottom
 * (or calling `jump`) follows again. `resetKey` (the thread id) always scrolls to the bottom.
 */
export function useStickToBottom<T extends HTMLElement>(
  deps: DependencyList,
  resetKey: unknown,
  threshold = STICK_THRESHOLD,
) {
  const ref = useRef<T>(null);
  const stuck = useRef(true);
  const [away, setAway] = useState(false);

  const toBottom = useCallback(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
    stuck.current = near;
    setAway((a) => (a === !near ? a : !near));
  }, [threshold]);

  useIsomorphicLayoutEffect(() => {
    stuck.current = true;
    setAway(false);
    toBottom();
  }, [resetKey, toBottom]);

  useIsomorphicLayoutEffect(() => {
    if (stuck.current) toBottom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const jump = useCallback(() => {
    stuck.current = true;
    setAway(false);
    toBottom();
  }, [toBottom]);

  return { ref, onScroll, away, jump };
}
