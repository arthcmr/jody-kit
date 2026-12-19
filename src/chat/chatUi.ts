import type { ChatThread } from './types';

/** Width of the history column in px. */
export const HIST_W = 268;
/** Width of the conversation column in px. */
export const CHAT_W = 440;
/** Width the folded panel takes (rail plus gap) in px. */
export const RAIL_W = 52;
/** Gap between the panel and the viewport edge in px. */
export const GAP = 12;
/** A chat quiet for longer than this (ms) is not continued: a new chat starts instead. */
export const FRESH_AFTER = 2 * 60 * 1000;

/** The parts of the panel that can be showing. */
export interface ChatParts {
  /** The panel at all. */
  open: boolean;
  /** The history column. */
  history: boolean;
  /** The conversation column. */
  chat: boolean;
}

/** How much of the left the chat takes (px), so sidebars can sit beside it. Zero when closed. */
export function chatInset(v: ChatParts): number {
  if (!v.open) return 0;
  const w = (v.history ? HIST_W : 0) + (v.chat ? CHAT_W : 0);
  return GAP + (w || RAIL_W);
}

/**
 * The "new chat after 2 minutes idle" rule, as a pure function. True when the open thread was last active more than
 * `freshAfter` ms before `now`. Activity is the latest of the thread's `updated`, its last message and `closedAt`
 * (when the panel was closed).
 */
export function shouldStartNewChat(
  thread: Pick<ChatThread, 'updated' | 'msgs'> | null | undefined,
  now: number,
  closedAt = 0,
  freshAfter = FRESH_AFTER,
): boolean {
  if (!thread) return false;
  const msgs = thread.msgs;
  const lastMsg = msgs.length ? msgs[msgs.length - 1]!.at || 0 : 0;
  const last = Math.max(thread.updated || 0, lastMsg, closedAt || 0);
  return now - last > freshAfter;
}
