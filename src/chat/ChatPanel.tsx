import { forwardRef, useEffect, useRef, type HTMLAttributes } from 'react';
import { cx } from '../internal/cx';
import { useFocusTrap } from '../internal/focus';
import { useIsPhone } from '../internal/media';
import { ChatHistory, type ChatHistoryProps } from './ChatHistory';
import { ChatRail } from './ChatRail';
import { Conversation, type ConversationProps } from './Conversation';
import { mergeLabels, type ChatLabels } from './labels';
import type { ChatAccount, ChatMessage, ChatThread } from './types';

export interface ChatPanelProps extends Omit<HTMLAttributes<HTMLElement>, 'onCopy' | 'onSelect'> {
  /** All threads, for the history. */
  threads: readonly ChatThread[];
  /** Id of the open thread, or `null` for a new chat. */
  currentId?: string | null;
  /** False renders nothing. Defaults to true. */
  open?: boolean;
  /** Whether the history column is showing. Defaults to true. Controlled. */
  showHistory?: boolean;
  /** Called when the history column is folded or opened. */
  onShowHistoryChange?: (show: boolean) => void;
  /** Whether the conversation column is showing. Defaults to true. Controlled. */
  showChat?: boolean;
  /** Called when the conversation column is folded or opened. */
  onShowChatChange?: (show: boolean) => void;
  /** Called with the thread id when a history row is picked. The conversation opens if it was folded. */
  onSelect?: (id: string) => void;
  /** Called when a new chat is requested (history button, conversation header, rail). */
  onNewChat?: () => void;
  /** Called with the id and new title when a thread is renamed. */
  onRename?: (id: string, title: string) => void;
  /** Called with the id when a thread is deleted. */
  onDelete?: (id: string) => void;
  /** Called with the trimmed text when the person sends a message. */
  onSend?: (text: string) => void;
  /** Called when the stop button is pressed. */
  onStop?: () => void;
  /** Called with the message and its index when retry is pressed. */
  onRetry?: (message: ChatMessage, index: number) => void;
  /** Called with the text when copy is pressed. */
  onCopy?: (text: string) => void;
  /** The person shown in the history footer. */
  account?: ChatAccount;
  /** Extra props for the history column (search, footer slot, `now`). */
  history?: Partial<Omit<ChatHistoryProps, 'threads'>>;
  /** Extra props for the conversation column (composer slots, message footer, link handler). */
  conversation?: Partial<Omit<ConversationProps, 'thread'>>;
  /** Pins the panel like jody-app (fixed, left 12, top 68, bottom 88; the whole screen on phones). Set false to fill the parent. */
  floating?: boolean;
  /** Force the phone layout on or off. Defaults to the viewport (below 640px). */
  phone?: boolean;
  /** URL of the Jody app icon. */
  iconSrc?: string;
  /** Text overrides. */
  labels?: Partial<ChatLabels>;
}

/**
 * The chat card: history column (268) and conversation (440) side by side, a 52 px rail when both are folded.
 * Controlled: the host owns threads, the open thread and the fold state. On phones it fills the screen and the history
 * becomes a drawer.
 */
export const ChatPanel = forwardRef<HTMLElement, ChatPanelProps>(function ChatPanel(
  {
    threads,
    currentId = null,
    open = true,
    showHistory = true,
    onShowHistoryChange,
    showChat = true,
    onShowChatChange,
    onSelect,
    onNewChat,
    onRename,
    onDelete,
    onSend,
    onStop,
    onRetry,
    onCopy,
    account,
    history,
    conversation,
    floating = true,
    phone: phoneProp,
    iconSrc,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const L = mergeLabels(labels);
  const sysPhone = useIsPhone();
  const phone = phoneProp ?? sysPhone;
  const drawer = useRef<HTMLDivElement>(null);
  const drawerOn = phone && showHistory && showChat;
  useFocusTrap(drawer, drawerOn);
  useEffect(() => {
    if (!drawerOn) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onShowHistoryChange?.(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOn, onShowHistoryChange]);

  if (!open) return null;
  const thread = currentId ? (threads.find((t) => t.id === currentId) ?? null) : null;
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();
  const newChat = () => {
    onNewChat?.();
  };
  const pickChat = (id: string) => {
    onSelect?.(id);
    if (!showChat) onShowChatChange?.(true);
  };

  if (!showHistory && !showChat)
    return (
      <ChatRail
        className={cx(floating && 'fixed left-3 top-[68px] z-[61]', className)}
        onPointerDown={stop}
        onOpenHistory={() => onShowHistoryChange?.(true)}
        onOpenConversation={() => onShowChatChange?.(true)}
        onNewChat={() => (newChat(), onShowChatChange?.(true))}
        labels={labels}
      />
    );

  const hist = (width?: number | string) => (
    <ChatHistory
      threads={threads}
      currentId={thread?.id ?? null}
      onSelect={pickChat}
      onNewChat={() => (newChat(), !showChat && onShowChatChange?.(true), phone && onShowHistoryChange?.(false))}
      onRename={onRename}
      onDelete={onDelete}
      onClose={() => onShowHistoryChange?.(false)}
      conversationFolded={!showChat}
      onOpenConversation={() => onShowChatChange?.(true)}
      account={account}
      labels={labels}
      {...(width !== undefined ? { width } : null)}
      {...history}
    />
  );
  const conv = (width?: number | string) => (
    <Conversation
      thread={thread}
      onSend={onSend}
      onStop={onStop}
      onRetry={onRetry}
      onCopy={onCopy}
      historyFolded={!showHistory}
      onOpenHistory={() => onShowHistoryChange?.(true)}
      onNewChat={newChat}
      onClose={() => onShowChatChange?.(false)}
      iconSrc={iconSrc}
      labels={labels}
      {...(width !== undefined ? { width } : null)}
      {...conversation}
    />
  );

  if (phone) {
    return (
      <section
        ref={ref}
        aria-label={L.panel}
        data-jk="chat-panel"
        data-phone=""
        className={cx(
          'jk-panel flex overflow-hidden bg-[color:var(--panel)] text-ink',
          floating ? 'fixed inset-0 z-[67] !rounded-none' : 'relative h-full w-full',
          className,
        )}
        {...rest}
      >
        {showChat ? conv('100%') : hist('100%')}
        {drawerOn && (
          <>
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className="jk-chat-scrim absolute inset-0 z-[1] bg-black/40"
              onClick={() => onShowHistoryChange?.(false)}
            />
            <div
              ref={drawer}
              role="dialog"
              aria-label={L.historyTitle}
              data-jk-part="drawer"
              className="jk-chat-drawer absolute inset-y-0 left-0 z-[2] w-[min(320px,86%)] border-r border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[0_12px_40px_rgb(0_0_0/0.25)]"
            >
              {hist('100%')}
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <section
      ref={ref}
      aria-label={L.panel}
      data-jk="chat-panel"
      className={cx(
        'jk-panel anim-slide-in flex overflow-hidden rounded-[20px] text-ink',
        floating ? 'fixed bottom-[88px] left-3 top-[68px] z-[67]' : 'h-full w-fit',
        className,
      )}
      onPointerDown={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
      {...rest}
    >
      {showHistory && hist()}
      {showHistory && showChat && <span className="w-px shrink-0 bg-[color:var(--pline)]" />}
      {showChat && conv()}
    </section>
  );
});
