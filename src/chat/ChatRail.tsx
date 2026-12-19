import { forwardRef, type HTMLAttributes } from 'react';
import { MessageSquare, PanelLeft, SquarePen } from 'lucide-react';
import { cx } from '../internal/cx';
import { ChatIconButton } from './ChatIconButton';
import { RAIL_W } from './chatUi';
import { mergeLabels, type ChatLabels } from './labels';

export interface ChatRailProps extends HTMLAttributes<HTMLDivElement> {
  /** Called by the open history button. */
  onOpenHistory?: () => void;
  /** Called by the open conversation button. */
  onOpenConversation?: () => void;
  /** Called by the new chat button. */
  onNewChat?: () => void;
  /** Text overrides. */
  labels?: Partial<ChatLabels>;
}

/** The slim rail shown when the history and the conversation are both folded: three icon buttons. */
export const ChatRail = forwardRef<HTMLDivElement, ChatRailProps>(function ChatRail(
  { onOpenHistory, onOpenConversation, onNewChat, labels, className, style, ...rest },
  ref,
) {
  const L = mergeLabels(labels);
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-orientation="vertical"
      aria-label={L.panel}
      data-jk="chat-rail"
      className={cx('jk-panel flex flex-col items-center gap-1 rounded-[16px] p-1.5', className)}
      style={{ width: RAIL_W - 12, ...style }}
      {...rest}
    >
      <ChatIconButton label={L.openHistory} onClick={onOpenHistory}>
        <PanelLeft size={18} />
      </ChatIconButton>
      <ChatIconButton label={L.openConversation} onClick={onOpenConversation}>
        <MessageSquare size={17} />
      </ChatIconButton>
      <ChatIconButton label={L.newChat} onClick={onNewChat}>
        <SquarePen size={17} />
      </ChatIconButton>
    </div>
  );
});
