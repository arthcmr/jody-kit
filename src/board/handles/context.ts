// Where <HandlesOverlay /> finds the runtime when no `runtime` prop is given: the board's own hook
// (`useBoardRuntime` from '../react', looked up defensively because the board module may not export it yet), else
// this local context (stories and apps that mount the overlay outside <Board>).

import { createContext, createElement, useContext, type ReactNode } from 'react';
import * as boardReact from '../react';
import type { BoardRuntime } from '../react/runtime';

/** Local fallback context for the board runtime. */
export const HandlesRuntimeContext = createContext<BoardRuntime | null>(null);

/** Provides a runtime to <HandlesOverlay /> outside a <Board>. */
export function HandlesRuntimeProvider({ runtime, children }: { runtime: BoardRuntime; children?: ReactNode }) {
  return createElement(HandlesRuntimeContext.Provider, { value: runtime }, children);
}

type Hook = () => BoardRuntime | null | undefined;
// Resolved once per module load, so hook order never changes between renders.
const boardHook: Hook | null = (() => {
  const h = (boardReact as unknown as Record<string, unknown>).useBoardRuntime;
  return typeof h === 'function' ? (h as Hook) : null;
})();

/** The runtime from the board's context, else from HandlesRuntimeContext, else null. */
export function useHandlesRuntime(): BoardRuntime | null {
  const local = useContext(HandlesRuntimeContext);
  let fromBoard: BoardRuntime | null | undefined = null;
  if (boardHook) {
    try {
      fromBoard = boardHook();
    } catch {
      // outside a <Board>: the board hook may throw; the local context or the prop decides
      fromBoard = null;
    }
  }
  return fromBoard ?? local;
}
