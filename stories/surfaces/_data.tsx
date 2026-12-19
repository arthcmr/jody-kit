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
  return rows.map((r, i) => {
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
}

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
