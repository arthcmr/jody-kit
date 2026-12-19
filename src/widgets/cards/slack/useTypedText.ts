import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../../internal/motion';

/** Letters per second for how far the shown text is behind the target: 70 close, 140 past 40 letters, 260 past 120. */
export function typingSpeed(behind: number): number {
  return behind > 120 ? 260 : behind > 40 ? 140 : 70;
}

/**
 * Text that types itself in. `target` grows as a draft streams; what `shown` holds catches up a few letters a frame
 * (faster when it falls behind). With reduced motion `shown` is the target at once. Nothing runs while `on` is false.
 */
export function useTypedText(target: string, on: boolean): { shown: string; done: boolean } {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  const live = useRef({ n: 0, t: '' });
  live.current.t = target;
  useEffect(() => {
    if (!on || reduced) return;
    live.current.n = 0;
    setN(0);
    let raf = 0;
    let last = 0;
    const step = (now: number) => {
      const r = live.current;
      const dt = Math.min(64, now - (last || now));
      last = now;
      const behind = r.t.length - r.n;
      if (behind > 0) {
        r.n = Math.min(r.t.length, r.n + Math.max(1, Math.round((typingSpeed(behind) * dt) / 1000)));
        setN(r.n);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on, reduced]);
  if (!on) return { shown: '', done: true };
  if (reduced) return { shown: target, done: true };
  const shown = target.slice(0, n);
  return { shown, done: shown.length >= target.length };
}
