// The clock components read for "3m ago", "fresh" pop-ins and similar. Default: the real clock. An app (or a story, a
// test, the playground) passes a fixed one with <ClockProvider now={() => FIXED_NOW}> so seeded data reads the same
// every day. Re-exported publicly from jody-kit/primitives and jody-kit/board/full.
import { createContext, useContext, type ReactNode } from 'react';

/** Returns the current time in ms. */
export type Clock = () => number;

const realClock: Clock = () => Date.now();
const ClockContext = createContext<Clock>(realClock);

/** Give everything below a clock (the current time in ms). */
export function ClockProvider({ now, children }: { now: Clock; children?: ReactNode }) {
  return <ClockContext.Provider value={now}>{children}</ClockContext.Provider>;
}

/** The clock from the nearest ClockProvider, else the real one. Call it at render to read the time. */
export function useClock(): Clock {
  return useContext(ClockContext);
}

/** The time at render from the nearest clock, unless `given` is set. */
export function useNow(given?: number): number {
  const clock = useClock();
  return given ?? clock();
}
