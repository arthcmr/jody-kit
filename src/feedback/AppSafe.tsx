import { useId, useMemo, useState, type ReactNode } from 'react';
import { memoryStorage } from '../internal/storage';
import { Boundary, type BoundaryReporting } from './Boundary';
import { isStaleBuild, readCrashLog } from './safetyCore';

/** Visible strings. */
export interface AppSafeLabels {
  /** Heading after a crash. */
  title: string;
  /** Text after a crash. */
  body: string;
  /** Heading when the tab is simply out of date after a rebuild. */
  staleTitle: string;
  /** Text when the tab is out of date. */
  staleBody: string;
  /** Reload button. */
  reload: string;
  /** Copy details button. */
  copy: string;
  /** Copy button after copying. */
  copied: string;
}

const DEFAULT_LABELS: AppSafeLabels = {
  title: 'Something went wrong on this board',
  body: 'Your board is saved. Reload to get back to it.',
  staleTitle: 'Jody was updated',
  staleBody: 'Reload to open the new version. Your board is saved.',
  reload: 'Reload',
  copy: 'Copy details',
  copied: 'Copied',
};

export interface AppSafeProps extends BoundaryReporting {
  /** Called with the details text (the last 3 crash records as JSON) when Copy details is pressed. Defaults to the clipboard. */
  onCopy?: (details: string) => void | Promise<void>;
  /** Visible strings. */
  labels?: Partial<AppSafeLabels>;
  /** The whole app. */
  children?: ReactNode;
}

function Screen({
  error,
  labels,
  details,
  onReload,
  onCopy,
}: {
  error: unknown;
  labels: AppSafeLabels;
  details: () => string;
  onReload?: () => void;
  onCopy?: (details: string) => void | Promise<void>;
}) {
  const [copied, setCopied] = useState(false);
  const titleId = useId();
  const stale = isStaleBuild(error);
  const message = String((error as { message?: unknown } | null)?.message || error);
  const copy = async () => {
    try {
      const text = details();
      if (onCopy) await onCopy(text);
      else await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      /* copying is best effort */
    }
  };
  return (
    <div data-jk="app-safe" className="jk-app-safe">
      <div role="alert" aria-labelledby={titleId} className="jk-app-safe-card">
        <div id={titleId} className="jk-app-safe-title">
          {stale ? labels.staleTitle : labels.title}
        </div>
        <p className="jk-app-safe-body">{stale ? labels.staleBody : labels.body}</p>
        {!stale && (
          <p className="jk-app-safe-detail" title={message}>
            {message}
          </p>
        )}
        <div className="jk-app-safe-actions">
          {onReload && (
            <button
              type="button"
              data-primary=""
              data-jk-part="reload"
              className="jk-app-safe-btn tap focus-ring"
              onClick={onReload}
            >
              {labels.reload}
            </button>
          )}
          {!stale && (
            <button type="button" data-jk-part="copy" className="jk-app-safe-btn tap focus-ring" onClick={copy}>
              {copied ? labels.copied : labels.copy}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The last net: the whole app. A calm full-screen card with Reload (and Copy details) instead of a blank page. Reload
 * calls `onReload`, which is the app's own `location.reload()`; without it the button is not shown.
 */
export function AppSafe({ onError, onReload, storage, onCopy, labels, children }: AppSafeProps) {
  const store = useMemo(() => storage ?? memoryStorage(), [storage]);
  const l = { ...DEFAULT_LABELS, ...labels };
  return (
    <Boundary
      where="app"
      onError={onError}
      onReload={onReload}
      storage={store}
      fallback={({ error }) => (
        <Screen
          error={error}
          labels={l}
          onReload={onReload}
          onCopy={onCopy}
          details={() => JSON.stringify(readCrashLog(store).slice(0, 3), null, 2)}
        />
      )}
    >
      {children}
    </Boundary>
  );
}
