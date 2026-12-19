import type { CSSProperties } from 'react';
import type { Clock } from 'jody-kit/feedback';

/** Lays the fixed stack out inside the story instead of at the bottom of the window. */
export const INLINE_STACK: CSSProperties = {
  position: 'relative',
  left: 'auto',
  right: 'auto',
  top: 'auto',
  bottom: 'auto',
  transform: 'none',
  alignItems: 'flex-start',
};

/** A manual clock for play tests: time moves only when `advance` is called. */
export function manualClock(): Clock & { advance(ms: number): void } {
  let t = 0;
  let n = 0;
  const q = new Map<number, { at: number; fn: () => void }>();
  return {
    setTimeout: (fn, ms) => (q.set(++n, { at: t + ms, fn }), n),
    clearTimeout: (h) => void q.delete(h as number),
    now: () => t,
    advance(ms) {
      const end = t + ms;
      for (;;) {
        const next = [...q.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        q.delete(next[0]);
        t = next[1].at;
        next[1].fn();
      }
      t = end;
    },
  };
}
