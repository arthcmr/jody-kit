import type { Clock } from './toastQueue';

/** A manual clock for tests: time only moves on `advance`. */
export function fakeClock(): Clock & { advance(ms: number): void; pending(): number } {
  let t = 0;
  let n = 0;
  const q = new Map<number, { at: number; fn: () => void }>();
  return {
    setTimeout: (fn, ms) => (q.set(++n, { at: t + ms, fn }), n),
    clearTimeout: (h) => void q.delete(h as number),
    now: () => t,
    pending: () => q.size,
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
