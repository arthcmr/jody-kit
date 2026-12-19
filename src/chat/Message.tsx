import { forwardRef, useEffect, useRef, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { Markdown } from '../primitives/Markdown';
import { StreamingCaret } from '../primitives/StreamingCaret';
import { Button } from '../primitives/Button';
import { MessageActions } from './MessageActions';
import { TypingIndicator } from './TypingIndicator';
import { mergeLabels, type ChatLabels } from './labels';
import type { ChatMessage } from './types';

export interface MessageProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onCopy'> {
  /** The message to show. */
  message: ChatMessage;
  /** Called with the text when copy is pressed on a Jody message. */
  onCopy?: (text: string) => void;
  /** Called when retry is pressed on a Jody message (also the "Try again" button of an error). */
  onRetry?: () => void;
  /** Called with the URL when a link in a Jody message is clicked. */
  onOpenLink?: (url: string, event: MouseEvent<HTMLAnchorElement>) => void;
  /** URL of the Jody app icon for the actions row. */
  iconSrc?: string;
  /** Slot under the body, before the actions: approval rows, cards. */
  footer?: ReactNode;
  /** Text overrides. */
  labels?: Partial<ChatLabels>;
}

/** One message. Yours is a grey bubble on the right; Jody's is plain Markdown with a streaming caret, copy and retry. */
export const Message = forwardRef<HTMLDivElement, MessageProps>(function Message(
  { message: m, onCopy, onRetry, onOpenLink, iconSrc, footer, labels, className, ...rest },
  ref,
) {
  const L = mergeLabels(labels);
  const own = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(ref, own);
  // Code blocks can scroll sideways: make them reachable with the keyboard.
  useEffect(() => {
    own.current?.querySelectorAll('pre').forEach((el) => el.setAttribute('tabindex', '0'));
  }, [m.text]);
  if (m.role === 'you') {
    return (
      <div ref={ref} data-jk="message" data-role="you" className={cx('mb-4 flex justify-end', className)} {...rest}>
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] bg-[color:var(--panel2)] px-3.5 py-2.5 text-[15px] leading-relaxed">
          {m.text}
        </div>
      </div>
    );
  }
  return (
    <div
      ref={merged}
      data-jk="message"
      data-role="jody"
      data-error={m.error ? '' : undefined}
      data-streaming={m.streaming ? '' : undefined}
      className={cx('jk-msg group/msg mb-5', className)}
      {...rest}
    >
      <div className={cx('break-words text-[15px] leading-[1.65]', m.error && 'text-[color:var(--mute)]')}>
        {m.text ? (
          <Markdown text={m.text} onOpenLink={onOpenLink} />
        ) : m.streaming ? (
          <TypingIndicator label={L.jodyReplying} />
        ) : null}
        {m.streaming && m.text ? (
          <StreamingCaret className="!ml-0.5 !h-4 !w-[7px] !rounded-[2px] align-middle" />
        ) : null}
      </div>
      {m.error && onRetry && !m.streaming && (
        <Button size="sm" className="mt-2" onClick={onRetry}>
          {L.tryAgain}
        </Button>
      )}
      {footer}
      {!m.streaming && (
        <MessageActions
          text={m.text}
          onCopy={onCopy}
          onRetry={m.error ? undefined : onRetry}
          iconSrc={iconSrc}
          labels={labels}
        />
      )}
    </div>
  );
});
