// The board's React context and hooks. Layers rendered as <Board> children read the runtime through these.
import { createContext, useCallback, useContext, useRef, useSyncExternalStore } from 'react';
import type { Camera, Item } from '../core/types';
import type { BoardController } from './createRuntime';
import type { BoardRuntime, SessionState } from './runtime';

/** Internal: the controller of the nearest <Board>. */
export const BoardContext = createContext<BoardController | null>(null);

/** Internal: the controller, or an error outside a board. */
export function useController(): BoardController {
  const c = useContext(BoardContext);
  if (!c) throw new Error('jody-kit/board: this hook must be used inside <Board>.');
  return c;
}

/** The runtime of the nearest <Board>. */
export function useBoardRuntime(): BoardRuntime {
  return useController().rt;
}

/** Internal: an external value with a custom equality, so equal snapshots keep their identity. */
export function useSelected<T>(
  subscribe: (l: () => void) => () => void,
  read: () => T,
  isEqual: (a: T, b: T) => boolean,
): T {
  const last = useRef<{ v: T } | null>(null);
  const get = () => {
    const v = read();
    if (last.current && isEqual(last.current.v, v)) return last.current.v;
    last.current = { v };
    return v;
  };
  return useSyncExternalStore(subscribe, get, get);
}

/** A slice of the session state; re-renders only when the slice changes (`isEqual`, default Object.is). */
export function useBoardState<T>(selector: (s: SessionState) => T, isEqual: (a: T, b: T) => boolean = Object.is): T {
  const rt = useBoardRuntime();
  return useSelected(rt.subscribe, () => selector(rt.getState()), isEqual);
}

/** The camera; re-renders at most once per frame while it moves. */
export function useCamera(): Camera {
  const rt = useBoardRuntime();
  return useSyncExternalStore(rt.camera.subscribe, rt.camera.get, rt.camera.get);
}

/** One item from the store; re-renders only when that item changes. */
export function useItem(id: string): Item | undefined {
  const rt = useBoardRuntime();
  const sub = useCallback((l: () => void) => rt.store.subscribeItem(id, l), [rt, id]);
  const get = () => rt.store.getItem(id);
  return useSyncExternalStore(sub, get, get);
}

const sameIds = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** The selected ids. */
export function useSelection(): readonly string[] {
  return useBoardState((s) => s.selection, sameIds);
}

/** Internal: a session slice from a controller (BoardItem uses it without a context lookup). */
export function useSessionSlice<T>(c: BoardController, selector: (s: SessionState) => T): T {
  return useSelected(c.rt.subscribe, () => selector(c.state()), Object.is);
}
