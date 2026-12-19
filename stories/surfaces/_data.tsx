import { useState, type ReactNode } from 'react';
import { changelog, orgMembers, stickyTexts } from 'jody-kit/fixtures';
import type { OrgMemberItem, PlanCardItem, PlanQuadrantId, UpdateItem } from 'jody-kit/surfaces';
import type { StickyColorKey } from 'jody-kit/tokens';

/** A bordered frame so a surface has a known size in the canvas. */
export function Frame({
  w = 860,
  h = 560,
  children,
}: {
  w?: number | string;
  h?: number | string;
  children: ReactNode;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-xl border border-line bg-paper-2"
      style={{ width: w, height: h, maxWidth: '100%' }}
    >
      {children}
    </div>
  );
}

/** Seeded changelog entries turned into Updates entries (toggle, choice and built-in kinds). */
export function makeUpdates(): UpdateItem[] {
  const cats = { new: 'Canvas', improved: 'Cards', fixed: 'Fixes' } as const;
  const rows = changelog(9);
  const seeded = rows.map((r, i) => {
    const base = {
      id: r.id,
      category: cats[r.tag],
      title: r.title,
      date: new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      ref: `D-${90 - i}`,
      now: r.notes[0] ?? r.title,
      before: r.notes[1],
    };
    if (i % 3 === 0) return { ...base, kind: 'toggle' as const, enabled: true };
    if (i % 3 === 1)
      return {
        ...base,
        kind: 'choice' as const,
        value: 'soft',
        options: [
          ['soft', 'Soft'],
          ['firm', 'Firm'],
          ['none', 'None'],
        ] as const,
      };
    return { ...base, kind: 'built' as const };
  });
  return [...seeded, ...syncUpdates];
}

const built = (id: string, category: string, title: string, now: string, before?: string): UpdateItem => ({
  id,
  category,
  title,
  date: 'This week',
  now,
  before,
  kind: 'built',
});

/** Entries for the board, cards and inbox work of the latest sync, in the kit's own words. */
const syncUpdates: UpdateItem[] = [
  built(
    'sync-timer-music',
    'Cards',
    'Timer and music on the board',
    'A timer card and a music card sit on the board like any other card.',
  ),
  built(
    'sync-calendar-views',
    'Cards',
    'Calendar views',
    'Switch the calendar between year, month, week and day.',
    'It showed one month.',
  ),
  built(
    'sync-slack-replies',
    'Cards',
    "Slack replies in Slack's look",
    'A thread opens with replies, a reply box and a short tools row, set in the Slack font stack.',
  ),
  built(
    'sync-gmail-more',
    'Inbox',
    'More than one Gmail',
    'Read several inboxes. The inbox shows them together or one per tab.',
    'One account only.',
  ),
  built(
    'sync-drag-mode',
    'Canvas',
    'Choose what a drag does',
    'A drag on the empty board selects or pans, as you set it. A zone always selects.',
  ),
  built(
    'sync-wheel-zoom',
    'Canvas',
    'Zoom with the mouse wheel',
    'Scrolling can zoom at the pointer. Hold Shift to move the board instead.',
    'The wheel only moved the board.',
  ),
  {
    ...built(
      'sync-glide',
      'Canvas',
      'Double-click to centre, and gliding pans',
      'Double-click an empty spot to bring it to the middle. A fast pan glides to a stop.',
    ),
    kind: 'toggle',
    enabled: true,
  },
  built(
    'sync-section-grip',
    'Canvas',
    'Sections with a grip',
    'Each section has a grip strip to pick it up, even when it is zoomed out.',
  ),
  built(
    'sync-no-rotate',
    'Canvas',
    'Nothing rotates',
    'Cards, notes and images stay straight. Old tilts are ignored.',
    'Items could be turned.',
  ),
];

/** Seeded organization members, with one pending. */
export function makeMembers(): OrgMemberItem[] {
  return orgMembers(6).map((m, i) => ({
    id: m.id,
    name: m.name,
    email: m.email,
    role: m.role,
    status: m.status === 'invited' ? 'pending' : 'active',
    safetyCode: i === 5 ? '4821' : undefined,
  }));
}

const COLORS: StickyColorKey[] = ['butter', 'mint', 'sky', 'peach', 'lavender', 'pink'];

/** Seeded plan cards spread over the inbox and quadrants. */
export function makePlan(): { inbox: PlanCardItem[]; quadrants: Record<PlanQuadrantId, PlanCardItem[]> } {
  const t = stickyTexts(10);
  const card = (i: number, extra: Partial<PlanCardItem> = {}): PlanCardItem => ({
    id: `c${i}`,
    text: t[i]!,
    tag: i % 3 === 0 ? 'Jody' : 'You',
    color: COLORS[i % COLORS.length],
    ...extra,
  });
  return {
    inbox: [card(0), card(1)],
    quadrants: {
      later: [card(2), card(3)],
      now: [card(4, { status: 'Due today' }), card(5), card(6, { done: true })],
      eliminate: [],
      delegate: [card(7)],
    },
  };
}

/** Plan view state host: moves cards between zones and toggles done. */
export function usePlanState() {
  const [state, set] = useState(makePlan);
  const all = () => [...state.inbox, ...Object.values(state.quadrants).flat()];
  const move = (id: string, q: PlanQuadrantId) => {
    const it = all().find((c) => c.id === id);
    if (!it) return;
    set({
      inbox: state.inbox.filter((c) => c.id !== id),
      quadrants: Object.fromEntries(
        (Object.keys(state.quadrants) as PlanQuadrantId[]).map((k) => [
          k,
          [...state.quadrants[k].filter((c) => c.id !== id), ...(k === q ? [it] : [])],
        ]),
      ) as Record<PlanQuadrantId, PlanCardItem[]>,
    });
  };
  const toggleDone = (id: string) =>
    set({
      inbox: state.inbox,
      quadrants: Object.fromEntries(
        (Object.keys(state.quadrants) as PlanQuadrantId[]).map((k) => [
          k,
          state.quadrants[k].map((c) => (c.id === id ? { ...c, done: !c.done } : c)),
        ]),
      ) as Record<PlanQuadrantId, PlanCardItem[]>,
    });
  return { ...state, move, toggleDone };
}
