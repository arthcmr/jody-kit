// The four data states every widget body shares. A widget renders its content when `state` is `ready` and its data
// is not empty; otherwise one of these.
import { type ReactNode } from 'react';
import type { CardFrameState } from './cardFrameContext';
import { CardFrameStateView, type CardFrameStateLabels } from './CardFrameStates';
import { WidgetEmpty } from './parts';

/** Props every widget body takes for its states. */
export interface WidgetStateProps {
  /** `ready` (default) draws the data; `loading`, `empty`, `error` and `connect` draw the built-in states. */
  state?: CardFrameState;
  /** Copy for the loading, error and connect states. */
  stateLabels?: CardFrameStateLabels;
  /** Retry handler for the error state. */
  onRetry?: () => void;
  /** Connect handler for the connect state. */
  onConnect?: () => void;
  /** Extra classes on the widget root, merged last. */
  className?: string;
}

/**
 * The body for a widget that is not showing data: null when `state` is ready and there is data; the widget's own
 * empty line when it is ready with nothing in it, or `state` is `empty`.
 */
export function widgetStateBody(
  p: WidgetStateProps,
  isEmpty: boolean,
  emptyText: ReactNode,
  kind: string,
): ReactNode | null {
  const state = p.state ?? 'ready';
  if (state === 'ready' && !isEmpty) return null;
  if (state === 'ready' || state === 'empty')
    return (
      <div data-jk={`widget-${kind}`} data-state="empty" className={p.className}>
        <WidgetEmpty text={emptyText} />
      </div>
    );
  return (
    <div data-jk={`widget-${kind}`} data-state={state} className={p.className ? `h-full ${p.className}` : 'h-full'}>
      <CardFrameStateView state={state} labels={p.stateLabels} onRetry={p.onRetry} onConnect={p.onConnect} />
    </div>
  );
}
