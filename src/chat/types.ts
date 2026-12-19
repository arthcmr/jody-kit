/** Who wrote a message: the person (`you`) or Jody (`jody`). Same values as jody-app chat/chats.js. */
export type ChatRole = 'you' | 'jody';

/** One message of a thread. */
export interface ChatMessage {
  /** Stable id. */
  id: string;
  /** Author. */
  role: ChatRole;
  /** Plain text for `you`, Markdown for `jody`. */
  text: string;
  /** Epoch milliseconds. */
  at: number;
  /** True while Jody's reply is still arriving. */
  streaming?: boolean;
  /** True when the reply failed; `text` then holds the error message. */
  error?: boolean;
}

/** A conversation. */
export interface ChatThread {
  /** Stable id. */
  id: string;
  /** Title shown in the history and the conversation header. */
  title: string;
  /** Epoch milliseconds of creation. */
  created: number;
  /** Epoch milliseconds of the last change; the history sorts by it. */
  updated: number;
  /** Messages, oldest first. */
  msgs: ChatMessage[];
}

/** The person using the chat, shown in the history footer. */
export interface ChatAccount {
  /** Display name. */
  name?: string;
  /** Email address, used when there is no name. */
  email?: string;
}
