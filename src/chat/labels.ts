/** Every visible string of the chat. Pass `labels` (a partial) to any chat component to translate or reword. */
export interface ChatLabels {
  panel: string;
  historyTitle: string;
  closeHistory: string;
  openHistory: string;
  openConversation: string;
  closeConversation: string;
  newChat: string;
  search: string;
  searchPlaceholder: string;
  closeSearch: string;
  noMatch: string;
  noChats: string;
  moreFor: (title: string) => string;
  rename: string;
  delete: string;
  renameChat: string;
  historyFooter: string;
  you: string;
  emptyTitle: string;
  emptyHint: string;
  messages: string;
  jumpToLatest: string;
  composer: string;
  placeholderBig: string;
  placeholder: string;
  modelName: string;
  send: string;
  stop: string;
  copy: string;
  copied: string;
  retry: string;
  tryAgain: string;
  jodyReplying: string;
  messageActions: string;
  jody: string;
  sending: (seconds: number) => string;
  undo: string;
  approve: string;
  edit: string;
  skip: string;
  saveAsNote: string;
  copyDraft: string;
  statusAsk: string;
  statusAuto: string;
  statusSuggest: string;
}

/** English defaults. */
export const DEFAULT_CHAT_LABELS: ChatLabels = {
  panel: 'Chat with Jody',
  historyTitle: 'Chats',
  closeHistory: 'Close the chat history',
  openHistory: 'Open the chat history',
  openConversation: 'Open the conversation',
  closeConversation: 'Close the conversation',
  newChat: 'New chat',
  search: 'Search',
  searchPlaceholder: 'Search your chats',
  closeSearch: 'Close search',
  noMatch: 'No chats match.',
  noChats: 'Your chats with Jody show up here.',
  moreFor: (title) => `More for ${title}`,
  rename: 'Rename',
  delete: 'Delete',
  renameChat: 'Rename chat',
  historyFooter: 'Chats stay on this computer',
  you: 'You',
  emptyTitle: 'What is on your mind?',
  emptyHint: 'Press A to open or close the chat. Your chats stay on this computer.',
  messages: 'Messages',
  jumpToLatest: 'Jump to latest',
  composer: 'Message Jody',
  placeholderBig: 'How can Jody help today?',
  placeholder: 'Reply to Jody…',
  modelName: 'Jody',
  send: 'Send',
  stop: 'Stop',
  copy: 'Copy',
  copied: 'Copied',
  retry: 'Retry',
  tryAgain: 'Try again',
  jodyReplying: 'Jody is replying',
  messageActions: 'Message actions',
  jody: 'Jody',
  sending: (n) => `Sending in ${n}…`,
  undo: 'Undo',
  approve: 'Approve',
  edit: 'Edit',
  skip: 'Skip',
  saveAsNote: 'Save as note',
  copyDraft: 'Copy',
  statusAsk: 'nothing is sent without your click',
  statusAuto: 'sends after 5 seconds you can undo',
  statusSuggest: 'Jody only prepares this',
};

/** Merges a partial override into the defaults. */
export function mergeLabels(l?: Partial<ChatLabels>): ChatLabels {
  return l ? { ...DEFAULT_CHAT_LABELS, ...l } : DEFAULT_CHAT_LABELS;
}
