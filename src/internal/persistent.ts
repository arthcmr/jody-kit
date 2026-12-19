import { useCallback, useRef, useState } from 'react';
import { readJson, type StorageAdapter } from './storage';

/**
 * State mirrored to a storage adapter as JSON under `key`. Reads once on mount; bad JSON falls back. The setter
 * accepts a value or an updater, like useState.
 */
export function usePersistentState<T>(
  storage: StorageAdapter,
  key: string,
  fallback: T,
): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => readJson(storage, key, fallback));
  const latest = useRef({ storage, key });
  latest.current = { storage, key };
  const set = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      try {
        latest.current.storage.set(latest.current.key, JSON.stringify(v));
      } catch {
        /* storage full or unavailable: keep the in-memory value */
      }
      return v;
    });
  }, []);
  return [value, set];
}
