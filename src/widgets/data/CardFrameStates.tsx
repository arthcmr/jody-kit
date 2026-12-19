// Built-in body states of a card (WidgetFrame.jsx:70-164): skeleton while loading, and the Notice used for empty,
// error and connect. The copy comes from `labels`; the actions are callbacks.
import { type ReactNode } from 'react';
import { cx } from '../../internal/cx';
import type { CardFrameState } from './cardFrameContext';

const BARS = [78, 92, 64, 84];

/** Four shimmering bars (WidgetFrame.jsx:70-78). Decorative; the frame is marked busy. */
export function CardFrameSkeleton({ className }: { /** Extra classes. */ className?: string }) {
  return (
    <div data-jk-part="skeleton" aria-hidden className={cx('space-y-2.5 p-4', className)}>
      {BARS.map((w) => (
        <div key={w} className="jk-skeleton h-3.5 rounded-md" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

export interface CardFrameNoticeProps {
  /** The message. */
  children: ReactNode;
  /** A button under the message. */
  action?: ReactNode;
  /** Small print under the message, for example "Google said: ...". */
  detail?: ReactNode;
}

/** Centred message with an optional action (WidgetFrame.jsx:96-103). */
export function CardFrameNotice({ children, action, detail }: CardFrameNoticeProps) {
  return (
    <div data-jk-part="notice" className="flex h-full flex-col items-center justify-center gap-3 px-5 py-4 text-center">
      <p className="m-0 max-w-[260px] text-[13px] leading-snug text-ink-3">
        {children}
        {detail && <small className="mt-1.5 block text-[11.5px] text-ink-4">{detail}</small>}
      </p>
      {action}
    </div>
  );
}

/** Copy for the built-in states. English defaults from WidgetFrame.jsx. */
export interface CardFrameStateLabels {
  /** Empty state message. Default "Nothing here yet." */
  empty?: ReactNode;
  /** Error message. Default "I couldn’t refresh this one." */
  error?: ReactNode;
  /** Retry button. Default "Try again". */
  retry?: string;
  /** Connect message. Default "Connect a source to see this." */
  connect?: ReactNode;
  /** Connect button. Default "Connect". */
  connectButton?: string;
  /** Connect button while busy. Default "Asking Google…". */
  connecting?: string;
  /** Loading status name for screen readers. Default "Loading". */
  loading?: string;
}

export interface CardFrameStateViewProps {
  /** The state to show. `ready` renders nothing. */
  state: Exclude<CardFrameState, 'ready'>;
  /** Copy. */
  labels?: CardFrameStateLabels;
  /** Retry handler for `error`; the button shows when it is set. */
  onRetry?: () => void;
  /** Connect handler for `connect`; the button shows when it is set. */
  onConnect?: () => void;
  /** Replaces the connect button, for example with the Google sign-in button. */
  connectAction?: ReactNode;
  /** The connect button shows its busy text and is disabled. */
  connecting?: boolean;
  /** Small print under the connect or error message. */
  detail?: ReactNode;
  /** Replaces the four bars of `loading` with a placeholder shaped like the content. Decorative: mark it `aria-hidden`. */
  skeleton?: ReactNode;
}

/** The body for a non-ready state. */
export function CardFrameStateView({
  state,
  labels,
  onRetry,
  onConnect,
  connectAction,
  connecting,
  detail,
  skeleton,
}: CardFrameStateViewProps) {
  if (state === 'loading')
    return (
      <div role="status" aria-label={labels?.loading ?? 'Loading'} className="contents">
        {skeleton ?? <CardFrameSkeleton />}
      </div>
    );
  if (state === 'empty')
    return <CardFrameNotice detail={detail}>{labels?.empty ?? 'Nothing here yet.'}</CardFrameNotice>;
  if (state === 'error')
    return (
      <CardFrameNotice
        detail={detail}
        action={
          onRetry && (
            <button type="button" data-jk-interactive="" className="jk-wbtn focus-ring" onClick={onRetry}>
              {labels?.retry ?? 'Try again'}
            </button>
          )
        }
      >
        {labels?.error ?? 'I couldn’t refresh this one.'}
      </CardFrameNotice>
    );
  return (
    <CardFrameNotice
      detail={detail}
      action={
        connectAction ??
        (onConnect && (
          <button
            type="button"
            data-jk-interactive=""
            data-tone="jody"
            className="jk-wbtn focus-ring"
            disabled={connecting}
            aria-busy={connecting || undefined}
            onClick={onConnect}
          >
            {connecting ? (labels?.connecting ?? 'Asking Google…') : (labels?.connectButton ?? 'Connect')}
          </button>
        ))
      }
    >
      {labels?.connect ?? 'Connect a source to see this.'}
    </CardFrameNotice>
  );
}
