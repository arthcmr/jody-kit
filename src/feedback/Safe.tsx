import { useMemo, type ReactNode } from 'react';
import { memoryStorage } from '../internal/storage';
import { Boundary, type BoundaryReporting } from './Boundary';

export interface SafeProps extends BoundaryReporting {
  /** Name of the part for the crash record, for example "top bar". Defaults to "part". */
  name?: string;
  /** Drawn in place of the children after an error. Nothing by default: the part disappears. */
  fallback?: ReactNode;
  /** When any of these changes after an error, the part is drawn again. */
  resetKeys?: readonly unknown[];
  /** The part of the chrome to protect. */
  children?: ReactNode;
}

/**
 * Wraps one part of the chrome. If it throws, it renders `fallback` (nothing by default) and reports through `onError`
 * (jody-app shows a toast with a Reload action there). A stale-build error calls `onReload` instead, at most every 20 s.
 */
export function Safe({ name = 'part', fallback = null, resetKeys, onError, onReload, storage, children }: SafeProps) {
  const store = useMemo(() => storage ?? memoryStorage(), [storage]);
  return (
    <Boundary
      where={name}
      fallback={() => fallback}
      resetKeys={resetKeys}
      onError={onError}
      onReload={onReload}
      storage={store}
    >
      {children}
    </Boundary>
  );
}
