import { Component, type ReactNode } from 'react';

export interface ItemErrorBoundaryProps {
  /** Reported once per error. */
  onError?: (error: unknown) => void;
  onRemove?: () => void;
  labels: { itemError: string; tryAgain: string; remove: string };
  children?: ReactNode;
}

interface State {
  error: unknown;
}

/** Keeps one widget's crash on its own card: a dashed placeholder with "Try again" and "Remove". */
export class ItemErrorBoundary extends Component<ItemErrorBoundaryProps, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error ?? new Error('unknown') };
  }

  componentDidCatch(error: unknown) {
    this.props.onError?.(error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const { labels, onRemove } = this.props;
    return (
      <div
        data-jk="item-error"
        role="alert"
        className="flex h-full min-h-[96px] w-full flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-dashed border-[var(--pline)] bg-[var(--panel)] p-3 text-center text-[12.5px] text-ink/70"
      >
        <span>{labels.itemError}</span>
        <span className="flex gap-2">
          <button
            type="button"
            data-jk-interactive=""
            className="focus-ring rounded-full border border-[var(--pline)] px-3 py-1 text-[12px] font-medium"
            onClick={() => this.setState({ error: null })}
          >
            {labels.tryAgain}
          </button>
          {onRemove && (
            <button
              type="button"
              data-jk-interactive=""
              className="focus-ring rounded-full border border-[var(--pline)] px-3 py-1 text-[12px] font-medium"
              onClick={onRemove}
            >
              {labels.remove}
            </button>
          )}
        </span>
      </div>
    );
  }
}
