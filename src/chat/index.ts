// Public entry for jody-kit/chat.
export { ChatPanel, type ChatPanelProps } from './ChatPanel';
export { ChatRail, type ChatRailProps } from './ChatRail';
export { ChatHistory, type ChatHistoryProps } from './ChatHistory';
export { Conversation, type ConversationProps } from './Conversation';
export { Message, type MessageProps } from './Message';
export { MessageActions, type MessageActionsProps } from './MessageActions';
export { Composer, type ComposerProps, type ComposerHandle } from './Composer';
export { SendRow, type SendRowProps } from './SendRow';
export { TypingIndicator, type TypingIndicatorProps } from './TypingIndicator';
export { ChatIconButton, type ChatIconButtonProps } from './ChatIconButton';
export { useStickToBottom, STICK_THRESHOLD } from './useStickToBottom';
export { groupThreads, type ChatGroup, type GroupOptions } from './grouped';
export { HIST_W, CHAT_W, RAIL_W, GAP, FRESH_AFTER, chatInset, shouldStartNewChat, type ChatParts } from './chatUi';
export {
  AUTONOMY_LABEL,
  AUTONOMY_HINT,
  AUTONOMY_NEXT,
  UNDO_MS,
  resolveAutonomy,
  systemClock,
  createManualClock,
  type ChatAutonomy,
  type SendClock,
  type ManualClock,
} from './autonomy';
export { DEFAULT_CHAT_LABELS, mergeLabels, type ChatLabels } from './labels';
export type { ChatMessage, ChatThread, ChatRole, ChatAccount } from './types';
