/** Key-value storage the kit uses instead of touching localStorage directly. Apps pass their own adapter. */
export interface StorageAdapter {
  /** Returns the stored string, or null when the key is missing. */
  get(key: string): string | null;
  /** Stores a string value. */
  set(key: string, value: string): void;
  /** Removes a key. */
  remove(key: string): void;
}

/** In-memory adapter: the default when no `storage` prop is given. Each call returns a fresh, isolated store. */
export function memoryStorage(initial?: Record<string, string>): StorageAdapter {
  const map = new Map<string, string>(initial ? Object.entries(initial) : []);
  return {
    get: (key) => (map.has(key) ? (map.get(key) as string) : null),
    set: (key, value) => {
      map.set(key, value);
    },
    remove: (key) => {
      map.delete(key);
    },
  };
}

/** Reads and parses JSON from an adapter; returns `fallback` on a missing key or bad JSON. */
export function readJson<T>(storage: StorageAdapter, key: string, fallback: T): T {
  const raw = storage.get(key);
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Adapter over the browser's localStorage, guarded so private modes, disabled storage and quota errors fall back to
 * memory instead of throwing. This is the kit's single sanctioned localStorage use (CommandBar recents default); every
 * other component takes a `storage` prop defaulting to `memoryStorage()`.
 */
export function browserStorage(): StorageAdapter {
  const fallback = memoryStorage();
  const store = (): Storage | null => {
    try {
      // oxlint-disable-next-line no-restricted-globals -- sanctioned: the CommandBar recents default adapter.
      return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
      return null;
    }
  };
  return {
    get: (key) => {
      try {
        const s = store();
        return s ? s.getItem(key) : fallback.get(key);
      } catch {
        return fallback.get(key);
      }
    },
    set: (key, value) => {
      try {
        const s = store();
        if (s) s.setItem(key, value);
        else fallback.set(key, value);
      } catch {
        fallback.set(key, value);
      }
    },
    remove: (key) => {
      try {
        store()?.removeItem(key);
      } catch {
        /* ignore */
      }
      fallback.remove(key);
    },
  };
}
