import { forwardRef, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { JodyDot } from '../icons';
import { cx } from '../internal/cx';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';
import { Markdown } from '../primitives/Markdown';
import { bubbleStatus, type BubbleStatus } from './bubbleStore';

/** Visible strings. */
export interface BubbleLabels {
  /** Accessible name while Jody has not written anything yet. */
  thinking: string;
  /** Accessible name of the close button. */
  dismiss: string;
}

const DEFAULT_LABELS: BubbleLabels = { thinking: 'Jody is thinking', dismiss: 'Dismiss' };

export interface BubbleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The reply text so far. Empty shows the thinking dots. */
  text?: string;
  /** True while text is still arriving: the close button is hidden. */
  streaming?: boolean;
  /** Status. Derived from `text` and `streaming` when omitted. `error` shows the text in the danger color. */
  status?: BubbleStatus;
  /** Called by the close button. Without it no close button is drawn. */
  onClose?: () => void;
  /** Render the text as Markdown instead of plain pre-wrapped text. Off by default, as in jody-app. */
  markdown?: boolean;
  /** Replaces Jody's avatar chip. */
  avatar?: ReactNode;
  /** Visible strings. */
  labels?: Partial<BubbleLabels>;
}

/** One Jody reply bubble: avatar, text or thinking dots, and a close button once it stops streaming. Presentational. */
export const Bubble = forwardRef<HTMLDivElement, BubbleProps>(function Bubble(
  { text = '', streaming = false, status, onClose, markdown = false, avatar, labels, className, ...rest },
  ref,
) {
  const l = { ...DEFAULT_LABELS, ...labels };
  const st = bubbleStatus({ text, streaming, status });
  // A scrollable region must be reachable by keyboard: only focusable once the text really overflows (40vh cap).
  const textRef = useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = useState(false);
  useIsomorphicLayoutEffect(() => {
    const el = textRef.current;
    setOverflows(!!el && el.scrollHeight > el.clientHeight + 1);
  }, [text, st]);
  return (
    <div ref={ref} data-jk="bubble" data-status={st} className={cx('jk-bubble', className)} {...rest}>
      {avatar ?? (
        <span aria-hidden="true" style={{ display: 'contents' }}>
          <JodyDot size={22} alt="" />
        </span>
      )}
      {st === 'thinking' ? (
        <span className="jk-bubble-dots" role="img" aria-label={l.thinking} data-jk-part="thinking">
          {[0, 1, 2].map((i) => (
            <span key={i} className="jk-bubble-dot" style={{ animationDelay: `${i * 160}ms` }} />
          ))}
        </span>
      ) : (
        <span
          ref={textRef}
          className="jk-bubble-text focus-ring"
          data-jk-part="text"
          data-scroll
          tabIndex={overflows ? 0 : undefined}
        >
          {markdown ? <Markdown text={text} /> : text}
        </span>
      )}
      {onClose && st !== 'streaming' && (
        <button
          type="button"
          className="jk-bubble-close tap focus-ring"
          data-jk-part="close"
          aria-label={l.dismiss}
          onClick={onClose}
        >
          <X size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  );
});
