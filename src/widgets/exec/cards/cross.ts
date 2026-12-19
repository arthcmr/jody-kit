// Cross-area cards (JK-73): cards that read several people's areas at once. Built once each: one take, no comparison
// grid. Plain data and pure functions, like a persona's file: no JSX, no provider names, no clock, no formatted numbers.
import { count, date, days, money, months, percent, say, sum } from '../format';
import { defineExecCard } from '../spec';
import type { AnyExecCardSpec, Cell, Fmt, PromiseStatus, Rich, Tone, Who } from '../types';

// =============================================================================================== cross.promise-impact

/** Input of `cross.promise-impact`. A host fills it from its record of promises, joined to what each one moves. */
export interface PromiseWithImpactData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the list was read, epoch ms. */
  today: number;
  /** This month's revenue target, to size a deal against it. `null` when there is none. */
  monthTarget: number | null;
  /** Net burn a month, to turn a cash amount into months of runway. Zero or less (or `null`): cash is not burning. */
  burn: number | null;
  /** Promises that move revenue, cash or a delivery: open ones, and the ones settled this week. */
  promises: Array<{
    /** Stable id. */
    id: string;
    /** What was promised. */
    text: string;
    /** Who promised. */
    owner: Who;
    /** When it is due, epoch ms. `null` when no date was given. */
    due: number | null;
    /** Where it stands. */
    status: PromiseStatus;
    /** Who is waiting on it (a customer, a person). */
    to?: string;
    /** Revenue it books this month if kept. */
    revenue?: number;
    /** One-off cash it brings in or saves if kept (a collection, a cut). Ignored when `revenue` is set. */
    cash?: number;
    /** A delivery it rides on: the date the delivery lands, and the customers waiting on it. */
    delivery?: {
      /** When the delivery lands now, epoch ms. */
      date: number;
      /** Names of the customers waiting on it. */
      waiting: string[];
    };
  }>;
}

type ImpactRow = PromiseWithImpactData['promises'][number];

/** Average length of a month in days, to turn a fraction of a month of runway into days. */
const MONTH_DAYS = 30.44;

/** What a promise moves, as one figure and a few words. The delivery comes first, then revenue, then cash. */
export interface PromiseImpact {
  /** Which kind of impact. */
  kind: 'delivery' | 'revenue' | 'runway';
  /** The figure: a date, a share of the month's target, or runway (months, or days under half a month). */
  value: Fmt;
  /** What the figure means. */
  label: Rich;
}

/** The impact of one promise, or undefined when it moves nothing this card measures. */
export function promiseImpact(p: ImpactRow, d: PromiseWithImpactData): PromiseImpact | undefined {
  if (p.delivery) {
    const n = p.delivery.waiting.length;
    return {
      kind: 'delivery',
      value: date(p.delivery.date),
      label: n ? say`lands, ${count(n)} ${n === 1 ? 'customer' : 'customers'} wait` : 'delivery lands',
    };
  }
  if (p.revenue !== undefined && p.revenue !== 0) {
    if (d.monthTarget && d.monthTarget > 0)
      return {
        kind: 'revenue',
        value: percent((p.revenue / d.monthTarget) * 100),
        label: say`of target, ${money(p.revenue, d.currency)}`,
      };
    return { kind: 'revenue', value: money(p.revenue, d.currency), label: 'revenue this month' };
  }
  if (p.cash !== undefined && p.cash !== 0) {
    if (d.burn && d.burn > 0) {
      const m = p.cash / d.burn;
      // under half a month, days read better than "0.1 mo"
      return {
        kind: 'runway',
        value: Math.abs(m) >= 0.5 ? months(m) : days(m * MONTH_DAYS),
        label: say`runway, ${money(p.cash, d.currency)}`,
      };
    }
    return { kind: 'runway', value: money(p.cash, d.currency), label: 'cash' };
  }
  return undefined;
}

const STATUS_TONE: Record<PromiseStatus, Tone> = { open: 'neutral', kept: 'good', 'at-risk': 'warn', late: 'crit' };
const STATUS_WORD: Record<PromiseStatus, string> = {
  open: 'On track',
  kept: 'Kept',
  'at-risk': 'At risk',
  late: 'Late',
};
const RANK: Record<PromiseStatus, number> = { late: 0, 'at-risk': 1, open: 2, kept: 3 };

/** The promises that move something, the ones needing attention first, then by due date. */
export function impactRows(d: PromiseWithImpactData): Array<ImpactRow & { impact: PromiseImpact }> {
  return d.promises
    .flatMap((p) => {
      const impact = promiseImpact(p, d);
      return impact ? [{ ...p, impact }] : [];
    })
    .sort((a, b) => RANK[a.status] - RANK[b.status] || (a.due ?? Infinity) - (b.due ?? Infinity));
}

/** Revenue riding on promises at risk or late, as a share of the month's target (0 to 100), or 0 without a target. */
export function revenueAtRiskShare(d: PromiseWithImpactData): number {
  if (!d.monthTarget || d.monthTarget <= 0) return 0;
  const risk = sum(d.promises.filter((p) => p.status === 'at-risk' || p.status === 'late').map((p) => p.revenue ?? 0));
  return (risk / d.monthTarget) * 100;
}

const STATUS_RANK: Record<PromiseStatus, number> = { late: 0, 'at-risk': 1, open: 2, kept: 3 };

/**
 * Promise with impact: each open promise next to what it moves for the company: a deal as a share of the month's
 * target, cash as months of runway, a delivery as its date and the customers waiting on it.
 * Attention: `act` when a promise that moves something is late, or the revenue at risk is 10% of the month's target
 * or more; `watch` when any is at risk; else `calm`.
 */
export const promiseWithImpact = defineExecCard<PromiseWithImpactData>({
  id: 'cross.promise-impact',
  persona: 'ceo',
  scope: 'cross',
  title: 'Promise with impact',
  question: 'Which promises move the company this week, and what does each one move?',
  sources: ['promises', 'crm', 'bank', 'tracker'],
  emptyText:
    'Promises that move revenue, runway or a delivery will show here. They come from the promise tracker, joined to a CRM, a bank account and a tracker.',
  attention(d) {
    const rows = impactRows(d);
    if (rows.some((p) => p.status === 'late')) return 'act';
    if (revenueAtRiskShare(d) >= 10) return 'act';
    return rows.some((p) => p.status === 'at-risk') ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'what-it-moves',
      label: 'What each promise moves',
      kinds: { a: 'promises', b: 'table' },
      a(d) {
        const rows = impactRows(d);
        const open = rows.filter((p) => p.status !== 'kept');
        const off = open.filter((p) => p.status === 'late' || p.status === 'at-risk');
        return {
          kind: 'promises',
          summary: !rows.length
            ? undefined
            : off.length
              ? say`${count(off.length)} of ${count(open.length)} open ${open.length === 1 ? 'promise is' : 'promises are'} at risk or late.`
              : open.length
                ? say`${count(open.length)} open ${open.length === 1 ? 'promise' : 'promises'}, all on track.`
                : 'Every promise that moves something is kept.',
          // the six that matter most (late and at risk first): as many as the card holds; the summary counts them all
          rows: [...rows]
            .sort((x, y) => STATUS_RANK[x.status] - STATUS_RANK[y.status])
            .slice(0, 6)
            .map((p) => ({
              id: p.id,
              text: p.text,
              owner: p.owner,
              due: p.due,
              status: p.status,
              stake: p.impact.value,
              stakeLabel: p.impact.label,
              to: p.delivery ? undefined : p.to,
            })),
        };
      },
      b(d) {
        const rows = impactRows(d);
        return {
          kind: 'table',
          columns: [
            { label: 'Promise' },
            { label: 'Owner', priority: 3 },
            { label: 'Moves', align: 'end' },
            { label: 'Status' },
          ],
          rows: rows.map((p): Cell[] => [
            p.text,
            p.owner.name,
            { value: p.impact.value, tone: p.status === 'kept' ? undefined : STATUS_TONE[p.status] },
            { text: STATUS_WORD[p.status], tone: STATUS_TONE[p.status] },
          ]),
        };
      },
    },
  ],
});

/** The cross-area cards, in the order of the brief. */
export const CROSS_CARDS: AnyExecCardSpec[] = [promiseWithImpact];
