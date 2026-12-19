import type { ChatThread } from './types';

/** A day bucket of the history. */
export interface ChatGroup {
  /** Group heading, for example "Today". */
  label: string;
  /** Threads in the group, newest first. */
  items: ChatThread[];
}

/** Options for {@link groupThreads}. */
export interface GroupOptions {
  /** Epoch ms of the start of today in the viewer's zone. Defaults to local midnight of `now`. */
  startOfToday?: number;
  /** Heading texts, for translation. */
  labels?: Partial<Record<'today' | 'yesterday' | 'week' | 'month' | 'older', string>>;
}

const DAY = 864e5;

/**
 * Threads newest first, grouped like Claude's: Today, Yesterday, Previous 7 days, Previous 30 days, Older. `q` filters
 * by title and message text. Ported from jody-app chat/chats.js `grouped`, with `now` passed in.
 */
export function groupThreads(
  threads: readonly ChatThread[] | Record<string, ChatThread>,
  q: string,
  now: number,
  opts: GroupOptions = {},
): ChatGroup[] {
  const s = q.trim().toLowerCase();
  const all = Array.isArray(threads)
    ? (threads as readonly ChatThread[])
    : Object.values(threads as Record<string, ChatThread>);
  const list = all
    .filter((t) => !s || t.title.toLowerCase().includes(s) || t.msgs.some((m) => m.text.toLowerCase().includes(s)))
    .sort((a, b) => b.updated - a.updated);
  let t0 = opts.startOfToday;
  if (t0 === undefined) {
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    t0 = day.getTime();
  }
  const L = {
    today: 'Today',
    yesterday: 'Yesterday',
    week: 'Previous 7 days',
    month: 'Previous 30 days',
    older: 'Older',
    ...opts.labels,
  };
  const rules: Array<[string, (u: number) => boolean]> = [
    [L.today, (u) => u >= t0],
    [L.yesterday, (u) => u >= t0 - DAY],
    [L.week, (u) => u >= t0 - 7 * DAY],
    [L.month, (u) => u >= t0 - 30 * DAY],
    [L.older, () => true],
  ];
  const out: ChatGroup[] = [];
  for (const t of list) {
    const g = rules.find(([, f]) => f(t.updated))![0];
    if (!out.length || out[out.length - 1]!.label !== g) out.push({ label: g, items: [] });
    out[out.length - 1]!.items.push(t);
  }
  return out;
}
