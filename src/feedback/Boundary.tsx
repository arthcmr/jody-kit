import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { StorageAdapter } from '../internal/storage';
import { allowReload, isStaleBuild, makeCrashInfo, writeCrash, type CrashInfo } from './safetyCore';

/** What every boundary shares: where to report and how to reload. */
export interface BoundaryReporting {
  /** Called with the crash record after each caught error (not for a stale-build error that triggers a reload). Show a toast, send it to your logger. */
  onError?: (info: CrashInfo) => void;
  /** Reload the page. Called at most once per 20 seconds when a stale-build error (old chunk file after a rebuild) is caught. The kit never touches `location` itself. */
  onReload?: () => void;
  /** Where the crash log (last 20) and the reload throttle live. Defaults to in-memory. */
  storage?: StorageAdapter;
}

/** What the fallback render function gets. */
export interface BoundaryFallbackApi {
  /** The caught error. */
  error: unknown;
  /** Clear the error and render the children again. */
  reset: () => void;
}

interface BoundaryProps extends BoundaryReporting {
  /** Where, for the crash record: "part", "board item (sticky)", "app". */
  where: string;
  /** Extra fields for the crash record (item id and type). */
  extra?: Record<string, unknown>;
  /** What to draw once an error is caught. */
  fallback: (api: BoundaryFallbackApi) => ReactNode;
  /** When any of these changes while in the error state, the boundary resets itself. */
  resetKeys?: readonly unknown[];
  storage: StorageAdapter;
  children?: ReactNode;
}

interface BoundaryState {
  error: unknown;
  failed: boolean;
}

/** Internal boundary that Safe, ItemSafe and AppSafe wrap. */
export class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null, failed: false };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error, failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    const { storage, onReload, onError, where, extra } = this.props;
    if (isStaleBuild(error) && onReload && allowReload(storage)) {
      onReload();
      return;
    }
    const entry = makeCrashInfo(where, error, {
      ...extra,
      component: String(info?.componentStack || '').slice(0, 600),
    });
    writeCrash(storage, entry);
    onError?.(entry);
  }

  componentDidUpdate(prev: BoundaryProps): void {
    const a = prev.resetKeys;
    const b = this.props.resetKeys;
    if (this.state.failed && a && b && (a.length !== b.length || a.some((x, i) => !Object.is(x, b[i])))) this.reset();
  }

  reset = (): void => this.setState({ error: null, failed: false });

  render(): ReactNode {
    return this.state.failed
      ? this.props.fallback({ error: this.state.error, reset: this.reset })
      : this.props.children;
  }
}
