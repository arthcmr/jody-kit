// Small subscriptions the chrome layers share.
import { useEffect, useReducer, useSyncExternalStore } from 'react';
import type { BoardRuntime, SessionState } from '../runtime';

/** The store's z-order array: its identity changes with the order; re-render on any store change through `tick`. */
export function useStoreVersion(rt: BoardRuntime): number {
  const [n, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => rt.store.subscribe(bump), [rt]);
  return n;
}

/** Re-render once per frame while a gesture previews boxes (drag, resize), and once when it ends. */
export function useGestureFrames(rt: BoardRuntime, on = true): number {
  const [n, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const ask = () => {
      if (raf) return;
      raf =
        typeof requestAnimationFrame === 'function'
          ? requestAnimationFrame(() => {
              raf = 0;
              bump();
            })
          : (bump(), 0);
    };
    const off = rt.onGesture(ask);
    return () => {
      off();
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    };
  }, [rt, on]);
  return n;
}

/** Phases in which floating chrome steps aside. */
export const GESTURE_PHASES: ReadonlySet<SessionState['phase']> = new Set([
  'drag',
  'resize',
  'rotate',
  'split',
  'band',
  'pan',
  'wire',
  'draw',
]);

/** True while a gesture is in progress. */
export function useInGesture(rt: BoardRuntime): boolean {
  const get = () => GESTURE_PHASES.has(rt.getState().phase);
  return useSyncExternalStore(rt.subscribe, get, get);
}
