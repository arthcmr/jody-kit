import { forwardRef, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { ArrowDown, PanelLeft, SquarePen, X } from 'lucide-react';
import { cx } from '../internal/cx';
import { JodyIcon } from '../icons';
import { ChatIconButton } from './ChatIconButton';
import { Composer, type ComposerProps } from './Composer';
import { Message } from './Message';
import { CHAT_W } from './chatUi';
import { mergeLabels, type ChatLabels } from './labels';
import type { ChatMessage, ChatThread } from './types';
import { useStickToBottom } from './useStickToBottom';

export interface ConversationProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onCopy'> {
  /** The open thread, or `null` for a new chat (shows the empty state with a large composer). */
  thread: ChatThread | null;
  /** Called with the trimmed text when the person sends. */
  onSend?: (text: string) => void;
  /** Called when the stop button is pressed while Jody replies. */
  onStop?: () => void;
  /** Called with the message and its index when retry is pressed on a Jody message. */
  onRetry?: (message: ChatMessage, index: number) => void;
  /** Called with the text when copy is pressed on a Jody message. */
  onCopy?: (text: string) => void;
  /** Called with the URL when a link in a reply is clicked. */
  onOpenLink?: (url: string, event: MouseEvent<HTMLAnchorElement>) => void;
  /** Shows the "open history" and "new chat" buttons in the header (the history column is folded). */
  historyFolded?: boolean;
  /** Called by the open history button. */
  onOpenHistory?: () => void;
  /** Called by the new chat button. */
  onNewChat?: () => void;
  /** Called by the close (X) button. Hides the button when missing. */
  onClose?: () => void;
  /** Slot after each message, for approval rows and cards. */
  renderMessageFooter?: (message: ChatMessage, index: number) => ReactNode;
  /** Props for the composer: context chip, mic, attachments, focus token, controlled value. */
  composer?: Pick<
    ComposerProps,
    | 'contextChip'
    | 'mic'
    | 'attachments'
    | 'focusToken'
    | 'value'
    | 'defaultValue'
    | 'onValueChange'
    | 'disabled'
    | 'maxHeight'
  >;
  /** Width in px. Defaults to 440. Use `'100%'` to fill. */
  width?: number | string;
  /** URL of the Jody app icon. */
  iconSrc?: string;
  /** Text overrides. */
  labels?: Partial<ChatLabels>;
}

/** The conversation column: header, message log, composer; or the "What is on your mind?" empty state. */
export const Conversation = forwardRef<HTMLDivElement, ConversationProps>(function Conversation(
  {
    thread: t,
    onSend,
    onStop,
    onRetry,
    onCopy,
    onOpenLink,
    historyFolded,
    onOpenHistory,
    onNewChat,
    onClose,
    renderMessageFooter,
    composer,
    width = CHAT_W,
    iconSrc,
    labels,
    className,
    style,
    ...rest
  },
  ref,
) {
  const L = mergeLabels(labels);
  const msgs = t?.msgs ?? [];
  const last = msgs[msgs.length - 1];
  const streaming = !!last?.streaming;
  const stick = useStickToBottom<HTMLDivElement>([msgs.length, last?.text, streaming], t?.id ?? null);

  return (
    <div
      ref={ref}
      data-jk="conversation"
      className={cx('flex h-full min-w-0 flex-col', className)}
      style={{ width, ...style }}
      {...rest}
    >
      <div className="flex h-[52px] shrink-0 items-center gap-1 border-b border-[color:var(--pline)] px-2.5">
        {historyFolded && (
          <>
            <ChatIconButton label={L.openHistory} onClick={onOpenHistory}>
              <PanelLeft size={18} />
            </ChatIconButton>
            <ChatIconButton label={L.newChat} onClick={onNewChat}>
              <SquarePen size={17} />
            </ChatIconButton>
          </>
        )}
        <b className="ml-1 min-w-0 flex-1 truncate text-[14.5px] font-semibold">{t?.title || L.newChat}</b>
        {onClose && (
          <ChatIconButton label={L.closeConversation} onClick={onClose}>
            <X size={17} />
          </ChatIconButton>
        )}
      </div>
      {!t ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-5 px-6">
          <div className="flex items-center justify-center gap-3">
            <span aria-hidden="true" className="inline-flex">
              <JodyIcon size={30} src={iconSrc} />
            </span>
            <span
              className="text-[26px] font-medium tracking-[-0.01em]"
              style={{ fontFamily: 'var(--font-serif, Georgia, serif)' }}
            >
              {L.emptyTitle}
            </span>
          </div>
          <Composer big onSend={onSend} onStop={onStop} streaming={false} labels={labels} {...composer} />
          <p className="m-0 text-center text-[12px] text-[color:var(--mute)]">{L.emptyHint}</p>
        </div>
      ) : (
        <>
          <div className="relative min-h-0 flex-1">
            <div
              ref={stick.ref}
              onScroll={stick.onScroll}
              role="log"
              aria-live="polite"
              aria-relevant="additions text"
              aria-busy={streaming}
              aria-label={L.messages}
              tabIndex={0}
              data-scroll
              data-jk-part="log"
              className="focus-ring h-full overflow-y-auto px-5 py-4"
              onWheel={(e) => !(e.ctrlKey || e.metaKey) && e.stopPropagation()}
            >
              {msgs.map((m, i) => (
                <Message
                  key={m.id}
                  message={m}
                  onCopy={onCopy}
                  onRetry={onRetry ? () => onRetry(m, i) : undefined}
                  onOpenLink={onOpenLink}
                  iconSrc={iconSrc}
                  footer={renderMessageFooter?.(m, i)}
                  labels={labels}
                />
              ))}
            </div>
            {stick.away && (
              <button
                type="button"
                onClick={stick.jump}
                aria-label={L.jumpToLatest}
                title={L.jumpToLatest}
                className="tap focus-ring absolute bottom-2 left-1/2 grid h-8 w-8 -translate-x-1/2 place-items-center rounded-full border border-[color:var(--pline)] bg-[color:var(--panel)] text-ink-2 shadow-[0_2px_10px_rgb(0_0_0/0.12)] hover:text-ink"
              >
                <ArrowDown size={16} />
              </button>
            )}
          </div>
          <div className="shrink-0 px-4 pb-4">
            <Composer onSend={onSend} onStop={onStop} streaming={streaming} labels={labels} {...composer} />
          </div>
        </>
      )}
    </div>
  );
});
