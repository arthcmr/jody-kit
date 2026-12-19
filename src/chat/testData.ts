import type { ChatMessage, ChatThread } from './types';

export const T0 = Date.UTC(2026, 0, 15, 17, 41, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const msg = (id: string, role: 'you' | 'jody', text: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  role,
  text,
  at: T0,
  ...extra,
});

export const thread = (id: string, title: string, updated: number, msgs: ChatMessage[] = []): ChatThread => ({
  id,
  title,
  created: updated,
  updated,
  msgs,
});

/** Threads spread over every group, newest first by construction. */
export const sampleThreads = (): ChatThread[] => [
  thread('a', 'Plan the launch week', T0 - 5 * MIN, [
    msg('a1', 'you', 'Plan the launch week'),
    msg('a2', 'jody', 'Here is a **draft** plan.'),
  ]),
  thread('b', 'Rename the sprint board', T0 - 20 * HOUR),
  thread('c', 'Budget review', T0 - 3 * DAY),
  thread('d', 'Reading list', T0 - 15 * DAY),
  thread('e', 'Old idea dump', T0 - 90 * DAY),
];
