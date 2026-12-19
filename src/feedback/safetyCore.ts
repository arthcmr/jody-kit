// The plain part of the error-boundary safety nets (no React, no DOM, no localStorage, no location). Port of jody-app
// newtab/safetyCore.js. Storage comes in as an adapter; reloading and logging are callbacks owned by the app.
import { readJson, type StorageAdapter } from '../internal/storage';

const STALE =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Failed to load module script/i;

/** Is this the error an open tab gets after a rebuild (an old chunk name that is gone)? Pure. */
export function isStaleBuild(error: unknown): boolean {
  const e = error as { message?: unknown } | null | undefined;
  return STALE.test(String(e?.message || error || ''));
}

/** Storage key of the crash log (same as jody-app). */
export const CRASH_LOG_KEY = 'jody.crash.v1';
/** Storage key of the last stale-build reload time (same as jody-app). */
export const RELOADED_AT_KEY = 'jody.reloadedAt';
/** How many crash entries are kept. */
export const CRASH_LOG_LIMIT = 20;
/** Minimum gap between two stale-build reloads, in ms (so a real missing file cannot loop). */
export const RELOAD_THROTTLE_MS = 20000;

/** One crash record. Message and stack only, never board content. */
export interface CrashInfo {
  /** ISO time of the crash. */
  at: string;
  /** Where it happened: "part", "board item (sticky)", "app". */
  where: string;
  /** Error message, cut to 400 characters. */
  msg: string;
  /** Error stack, cut to 1500 characters. */
  stack: string;
  /** Extra fields: `id`, `type`, `component` (the React component stack, cut to 600 characters). */
  [extra: string]: unknown;
}

/** Builds a crash record. Pure given `now` (ms since epoch). */
export function makeCrashInfo(
  where: string,
  error: unknown,
  extra: Record<string, unknown> = {},
  now: number = Date.now(),
): CrashInfo {
  const e = error as { message?: unknown; stack?: unknown } | null | undefined;
  return {
    at: new Date(now).toISOString(),
    where,
    msg: String(e?.message || error).slice(0, 400),
    stack: String(e?.stack || '').slice(0, 1500),
    ...extra,
  };
}

/** Puts `entry` first and keeps the newest `limit` records. Pure. */
export function appendCrash(
  list: readonly CrashInfo[],
  entry: CrashInfo,
  limit: number = CRASH_LOG_LIMIT,
): CrashInfo[] {
  return [entry, ...list].slice(0, limit);
}

/** Reads the crash log (newest first) from an adapter. Bad or missing data gives an empty list. */
export function readCrashLog(storage: StorageAdapter): CrashInfo[] {
  const list = readJson<unknown>(storage, CRASH_LOG_KEY, []);
  return Array.isArray(list) ? (list as CrashInfo[]) : [];
}

/** Appends `entry` to the stored crash log (last 20, newest first). Storage errors are swallowed. */
export function writeCrash(storage: StorageAdapter, entry: CrashInfo): void {
  try {
    storage.set(CRASH_LOG_KEY, JSON.stringify(appendCrash(readCrashLog(storage), entry)));
  } catch {
    /* the log is best effort */
  }
}

/**
 * Decides whether a stale-build reload is allowed now: true at most once per `windowMs`. Records the time when it says
 * yes. The caller then runs its own `onReload`. A storage failure says no, so a broken store can never cause a loop.
 */
export function allowReload(
  storage: StorageAdapter,
  now: number = Date.now(),
  windowMs: number = RELOAD_THROTTLE_MS,
): boolean {
  try {
    const last = Number(storage.get(RELOADED_AT_KEY)) || 0;
    if (now - last < windowMs) return false;
    storage.set(RELOADED_AT_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}
