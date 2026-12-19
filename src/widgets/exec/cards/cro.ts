// The chief revenue officer's four cards: Quarter target, Deals that decide, Stalled deals and At-risk customers.
// Per card: a typed and source-agnostic data schema, an attention rule with its thresholds, and four takes with two
// treatments each. Plain data and pure functions: no JSX, no provider names, no clock, no formatted numbers.
import { count, date, days, money, percent, ratio, say, shareOf, sum } from '../format';
import { defineExecCard, defineExecHeadline } from '../spec';
import type { AnyExecCardSpec, Fmt, PromiseRowData, PromiseStatus, Rich, Tone, Who } from '../types';

const DAY = 86_400_000;

const by =
  <T>(key: (x: T) => number) =>
  (a: T, b: T) =>
    key(b) - key(a);
const first = (name: string): string => name.split(/\s+/)[0] ?? name;
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
const mean = (v: number[]): number => (v.length ? sum(v) / v.length : 0);
/** Joins sentences end to end. */
const cat = (...parts: Rich[]): Rich => parts.flatMap((p) => (typeof p === 'string' ? [p] : [...p]));

const STATUS_TONE: Record<PromiseStatus, Tone> = { open: 'neutral', kept: 'good', 'at-risk': 'warn', late: 'crit' };
const STATUS_WORD: Record<PromiseStatus, string | undefined> = {
  open: undefined,
  kept: 'Kept',
  'at-risk': 'At risk',
  late: 'Late',
};
/** Worst first: late, at risk, open, kept. */
const STATUS_RANK: Record<PromiseStatus, number> = { late: 0, 'at-risk': 1, open: 2, kept: 3 };
const TONE_OF_LEVEL = { calm: 'neutral', watch: 'warn', act: 'crit' } as const;

// =============================================================================================== shared shapes

/** A promise someone made about a deal or a customer. */
export interface DealPromise {
  /** Stable id. */
  id: string;
  /** What was promised, in the promiser's words. */
  text: string;
  /** Who promised. */
  owner: Who;
  /** When it is due, epoch ms. `null` when no date was given. */
  due: number | null;
  /** Where it stands. */
  status: PromiseStatus;
}

/** A deal in the pipeline, as three of the cards read it. A host fills it from its sales records. */
export interface PipelineDeal {
  /** Stable id. */
  id: string;
  /** Who it is with. */
  name: string;
  /** First-year value. */
  value: number;
  /** Name of the stage as the host writes it ("Negotiation"). */
  stage: string;
  /** Who owns the deal. */
  owner: Who;
  /** A new customer, or more for an existing one. */
  kind: 'new' | 'expansion';
  /** When it is expected to close, epoch ms. */
  closeAt: number;
  /** The last time anyone touched it, epoch ms. */
  lastActivityAt: number;
  /** `open` is still in play. `won` is signed: it stays on a card for the week it closed. */
  status: 'open' | 'won';
  /** When it was signed, epoch ms (won deals). */
  wonAt?: number;
  /** What happens next, in a few words. */
  next?: string;
  /** When the next step is due, epoch ms. */
  nextDue?: number | null;
  /** The host's own flag for a deal that has gone quiet, whatever the number of days. */
  stalled?: boolean;
  /** Why it is quiet, one short sentence. */
  why?: string;
  /** Chance it closes, 0 to 1, as the host weights it. The weighted pipeline is value times this. */
  probability: number;
  /** The promise made about it, if any. */
  promise?: DealPromise;
}

/** Whole days since anyone touched a deal. */
export const idleDays = (deal: PipelineDeal, today: number): number =>
  Math.max(0, Math.floor((today - deal.lastActivityAt) / DAY));

/** What an open deal counts for in the weighted pipeline: its value times its chance. */
export const dealWeight = (deal: PipelineDeal): number => (deal.status === 'open' ? deal.value * deal.probability : 0);

/** An open deal is stalled when the host flags it, or nobody has touched it for more than `after` days. */
export const isStalled = (deal: PipelineDeal, today: number, after = 14): boolean =>
  deal.status === 'open' && (!!deal.stalled || idleDays(deal, today) > after);

const promiseOff = (p: DealPromise | undefined): boolean => !!p && (p.status === 'late' || p.status === 'at-risk');

/** An open deal is in trouble when it is stalled, or the promise made about it is at risk or late. */
export const inTrouble = (deal: PipelineDeal, today: number, after = 14): boolean =>
  deal.status === 'open' && (isStalled(deal, today, after) || promiseOff(deal.promise));

function dealTone(deal: PipelineDeal, today: number): Tone {
  if (deal.status === 'won') return 'good';
  if (deal.promise?.status === 'late') return 'crit';
  if (isStalled(deal, today) || deal.promise?.status === 'at-risk') return 'warn';
  return 'neutral';
}

function dealWord(deal: PipelineDeal, today: number): string | undefined {
  if (deal.status === 'won') return 'Won';
  if (deal.promise?.status === 'late') return 'Promise late';
  if (isStalled(deal, today)) return 'Stalled';
  if (deal.promise?.status === 'at-risk') return 'At risk';
  return undefined;
}

/** Rows of the promises made about deals: late first, then at risk, open and kept, the biggest deal first. */
function dealPromiseRows(
  deals: PipelineDeal[],
  target: number | null | undefined,
  currency?: string,
): PromiseRowData[] {
  return deals
    .flatMap((d) => (d.promise ? [{ d, p: d.promise }] : []))
    .sort((a, b) => STATUS_RANK[a.p.status] - STATUS_RANK[b.p.status] || b.d.value - a.d.value)
    .map(({ d, p }) => ({
      id: p.id,
      text: p.text,
      owner: p.owner,
      due: p.due,
      status: p.status,
      stake: money(d.value, currency),
      stakeLabel: target && target > 0 ? say`${percent((d.value / target) * 100)} of the target` : undefined,
      to: d.name,
    }));
}

// =============================================================================================== cro.target

/** A deal closed this quarter. */
export interface ClosedDeal {
  /** Stable id. */
  id: string;
  /** Who it is with. */
  name: string;
  /** First-year value. */
  value: number;
  /** Who closed it. */
  owner: Who;
  /** A new customer, or more for an existing one. */
  kind: 'new' | 'expansion';
  /** When it was signed, epoch ms. */
  closedAt: number;
}

/** Input of `cro.target`. A host fills it from its sales records: closed deals, the open pipeline and the quarter's target. */
export interface QuarterTargetData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the figures were read, epoch ms. */
  today: number;
  /** The quarter: its name and its first and last moments, epoch ms. */
  quarter: { label: string; start: number; end: number };
  /** What the quarter should bring in, in first-year value. */
  target: number;
  /** Deals closed this quarter, all of them. */
  closed: ClosedDeal[];
  /** The larger deals, one by one. Won ones are counted in `closed`, not here. */
  deals: PipelineDeal[];
  /** The long tail of smaller open deals, in total. */
  tail: { count: number; value: number; weighted: number };
  /** One point a day since the quarter began, oldest first, today last: closed so far and the weighted pipeline then. */
  trend: Array<{ t: number; closed: number; weighted: number }>;
}

/** Closed, weighted, the projection against the target, and what is left to find. */
export function quarterFigures(d: QuarterTargetData) {
  const closed = sum(d.closed.map((c) => c.value));
  const open = d.deals.filter((x) => x.status === 'open');
  const weighted = Math.round(sum(open.map(dealWeight)) + d.tail.weighted);
  const openValue = sum(open.map((x) => x.value)) + d.tail.value;
  const projected = closed + weighted;
  const toClose = Math.max(0, d.target - closed);
  return {
    closed,
    weighted,
    openValue,
    openCount: open.length + d.tail.count,
    projected,
    /** Target less the projection. Negative when ahead. */
    gap: d.target - projected,
    /** Target less what is already closed. */
    toClose,
    coverage: d.target > 0 ? projected / d.target : null,
    /** Open pipeline against what is left to close. */
    cover: toClose > 0 ? openValue / toClose : null,
    daysLeft: Math.max(0, Math.ceil((d.quarter.end - d.today) / DAY)),
  };
}

/** The same figures a week ago, from the trend, or null in the first week. */
const weekAgo = (d: QuarterTargetData) => d.trend[d.trend.length - 8] ?? null;

function bySeller(d: QuarterTargetData) {
  const m = new Map<string, { who: Who; closed: number; weighted: number }>();
  const at = (w: Who) => {
    const row = m.get(w.id) ?? { who: w, closed: 0, weighted: 0 };
    m.set(w.id, row);
    return row;
  };
  for (const c of d.closed) at(c.owner).closed += c.value;
  for (const x of d.deals) if (x.status === 'open') at(x.owner).weighted += dealWeight(x);
  return [...m.values()]
    .map((r) => ({ ...r, weighted: Math.round(r.weighted), total: r.closed + Math.round(r.weighted) }))
    .sort(by((r) => r.total));
}

function targetAttention(d: QuarterTargetData): 'calm' | 'watch' | 'act' {
  const { coverage } = quarterFigures(d);
  if (coverage === null) return 'calm';
  return coverage < 0.85 ? 'act' : coverage < 0.95 ? 'watch' : 'calm';
}

/**
 * Quarter target: closed revenue plus the weighted pipeline, against the quarter's target.
 * Attention: `act` when closed plus weighted is under 85% of the target; `watch` under 95%; else `calm`.
 */
export const target = defineExecCard<QuarterTargetData>({
  id: 'cro.target',
  persona: 'cro',
  title: 'Quarter target',
  question: 'Will we hit the quarter, and how far are we from it?',
  sources: ['crm', 'promises'],
  emptyText:
    'Closed revenue plus the weighted pipeline, against the quarter’s target, will show here. Connect a sales source.',
  attention: targetAttention,
  takes: [
    {
      id: 'closed-plus-weighted',
      label: 'Closed plus weighted, against target',
      kinds: { a: 'target', b: 'stat' },
      a(d) {
        const f = quarterFigures(d);
        return {
          kind: 'target',
          segments:
            d.closed.length || f.weighted
              ? [
                  { label: 'Closed', value: f.closed, tone: 'accent' },
                  { label: 'Weighted pipeline', value: f.weighted, tone: 'muted' },
                ]
              : [],
          target: d.target,
          targetLabel: 'Target',
          unit: 'money',
          currency: d.currency,
          max: Math.max(d.target * 1.12, f.projected * 1.05),
          caption: say`${money(f.projected, d.currency)} of ${money(d.target, d.currency)}, with ${days(f.daysLeft)} left in ${d.quarter.label}.`,
        };
      },
      b(d) {
        const f = quarterFigures(d);
        const was = weekAgo(d);
        const level = targetAttention(d);
        return {
          kind: 'stat',
          value: money(f.projected, d.currency),
          label: 'Closed plus weighted pipeline',
          tone: TONE_OF_LEVEL[level],
          delta: {
            value: was ? f.projected - (was.closed + was.weighted) : null,
            unit: 'money',
            currency: d.currency,
            goodWhen: 'up',
            label: 'vs a week ago',
          },
          target: { value: f.projected, target: d.target, unit: 'money', currency: d.currency, label: 'Target' },
          note:
            f.gap > 0
              ? say`${money(f.gap, d.currency)} short of the target. ${money(f.closed, d.currency)} is closed${f.cover === null ? '.' : ', and the open pipeline covers what is left '}${f.cover === null ? '' : ratio(f.cover)}${f.cover === null ? '' : '.'}`
              : say`${money(-f.gap, d.currency)} past the target. ${money(f.closed, d.currency)} is closed.`,
        };
      },
    },
    {
      id: 'promises-behind',
      label: 'Promises behind the number',
      kinds: { a: 'promises', b: 'timeline' },
      a(d) {
        const rows = dealPromiseRows(
          d.deals.filter((x) => x.status === 'open' || x.promise?.status === 'kept'),
          d.target,
          d.currency,
        );
        const open = rows.filter((r) => r.status !== 'kept');
        const value = sum(open.map((r) => r.stake?.value));
        return {
          kind: 'promises',
          summary: open.length
            ? say`${count(open.length)} open ${plural(open.length, 'promise rides', 'promises ride')} on ${money(value, d.currency)} of the quarter.`
            : 'No open promise is riding on a deal.',
          rows,
        };
      },
      b(d) {
        const rows = dealPromiseRows(
          d.deals.filter((x) => x.status === 'open' || x.promise?.status === 'kept'),
          d.target,
          d.currency,
        )
          .filter((r) => r.due !== null)
          .sort((a, b) => (a.due as number) - (b.due as number));
        const dues = rows.map((r) => r.due as number);
        const from = Math.min(d.today, ...dues) - DAY;
        return {
          kind: 'timeline',
          start: from,
          end: Math.max(d.today + 2 * DAY, ...dues) + 2 * DAY,
          today: d.today,
          lanes: rows.map((r) => ({
            id: r.id,
            label: r.text,
            sub: say`${r.stake ?? money(null)}, ${first(r.owner.name)}`,
            bars: [
              {
                start: r.due as number,
                end: r.due as number,
                tone: STATUS_TONE[r.status],
                label: STATUS_WORD[r.status] ?? 'Open',
              },
            ],
          })),
        };
      },
    },
    {
      id: 'by-seller',
      label: 'Who is carrying it',
      kinds: { a: 'ranked', b: 'stacked' },
      a(d) {
        const f = quarterFigures(d);
        const rows = bySeller(d);
        const top = Math.max(rows[0]?.total ?? 0, d.tail.weighted);
        return {
          kind: 'ranked',
          total: money(f.projected, d.currency),
          totalLabel: 'Closed plus weighted',
          rows: [
            ...rows.map((r) => ({
              id: r.who.id,
              label: r.who.name,
              who: r.who,
              value: money(r.total, d.currency),
              sub: say`${money(r.closed, d.currency)} closed, ${money(r.weighted, d.currency)} weighted`,
              share: shareOf(r.total, top),
            })),
            ...(d.tail.weighted > 0
              ? [
                  {
                    id: 'tail',
                    label: 'Smaller deals',
                    value: money(Math.round(d.tail.weighted), d.currency),
                    sub: say`${count(d.tail.count)} open deals, weighted`,
                    share: shareOf(d.tail.weighted, top),
                  },
                ]
              : []),
          ],
        };
      },
      b(d) {
        const rows = bySeller(d);
        return {
          kind: 'stacked',
          bars: [
            ...rows.map((r) => ({ label: first(r.who.name), values: [r.closed, r.weighted] })),
            ...(d.tail.weighted > 0 ? [{ label: 'Smaller deals', values: [0, Math.round(d.tail.weighted)] }] : []),
          ],
          legend: [
            { label: 'Closed', tone: 'accent' },
            { label: 'Weighted pipeline', tone: 'muted' },
          ],
          unit: 'money',
          currency: d.currency,
        };
      },
    },
    {
      id: 'since-quarter-start',
      label: 'The quarter so far',
      kinds: { a: 'series', b: 'split' },
      a: (d) => ({
        kind: 'series',
        series: [
          { label: 'Closed plus weighted', values: d.trend.map((p) => p.closed + p.weighted), partial: true },
          { label: 'Closed', values: d.trend.map((p) => p.closed) },
        ],
        plan: { label: 'Target', values: d.trend.map(() => d.target) },
        unit: 'money',
        currency: d.currency,
        x: d.trend.map((p) => p.t),
      }),
      b(d) {
        const f = quarterFigures(d);
        const was = weekAgo(d);
        return {
          kind: 'split',
          parts: [
            {
              kind: 'stat',
              value: money(f.closed, d.currency),
              label: 'Closed',
              delta: {
                value: was ? f.closed - was.closed : null,
                unit: 'money',
                currency: d.currency,
                goodWhen: 'up',
                label: 'vs a week ago',
              },
              note: say`${count(d.closed.length)} deals won.`,
            },
            {
              kind: 'stat',
              value: money(f.weighted, d.currency),
              label: 'Weighted pipeline',
              delta: {
                value: was ? f.weighted - was.weighted : null,
                unit: 'money',
                currency: d.currency,
                goodWhen: 'up',
                label: 'vs a week ago',
              },
              note: say`${money(f.openValue, d.currency)} open in ${count(f.openCount)} deals.`,
            },
          ],
        };
      },
    },
  ],
});

// =============================================================================================== cro.deals

/** Input of `cro.deals`. A host fills it from its sales records, joined to the promise tracker. */
export interface DecidingDealsData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the list was read, epoch ms. */
  today: number;
  /** Open deals, and deals won in the last week. The card ranks them. */
  deals: PipelineDeal[];
  /** How many deals the card lists. Default 7. */
  limit?: number;
  /** The quarter's target, to size a deal against it. `null` when there is none. */
  target: number | null;
  /** Closed so far this quarter. */
  closed: number;
}

/** The deals that decide: the largest open ones, and any signed in the last week, biggest first. */
export function decidingDeals(d: DecidingDealsData): PipelineDeal[] {
  return d.deals
    .filter((x) => x.status === 'open' || (x.wonAt !== undefined && d.today - x.wonAt <= 7 * DAY))
    .sort((a, b) => b.value - a.value || a.closeAt - b.closeAt)
    .slice(0, d.limit ?? 7);
}

const nextText = (x: PipelineDeal): string => (x.status === 'won' ? 'Signed' : (x.next ?? 'No next step'));

/**
 * Deals that decide: the largest open deals, with owner, value, next step and date.
 * Attention: `act` when a deal in trouble (stalled, or its promise at risk or late) is due to close within 7 days;
 * `watch` when deals in trouble hold 25% or more of the listed value; else `calm`.
 */
export const deals = defineExecCard<DecidingDealsData>({
  id: 'cro.deals',
  persona: 'cro',
  title: 'Deals that decide',
  question: 'Which deals decide the quarter, and what happens next on each?',
  sources: ['crm', 'promises'],
  emptyText:
    'The largest open deals, with owner, value, next step and date, will show here. Connect a sales source, and the promise tracker for promises.',
  attention(d) {
    const list = decidingDeals(d);
    const trouble = list.filter((x) => inTrouble(x, d.today));
    if (trouble.some((x) => x.closeAt - d.today <= 7 * DAY)) return 'act';
    const total = sum(list.map((x) => x.value));
    return total > 0 && sum(trouble.map((x) => x.value)) / total >= 0.25 ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'biggest-open-deals',
      label: 'The biggest deals and their next step',
      kinds: { a: 'table', b: 'ranked' },
      a(d) {
        return {
          kind: 'table',
          // on a narrow card the owner goes first, then the date of the next step
          columns: [
            { label: 'Deal' },
            { label: 'Owner', priority: 3 },
            { label: 'Value', align: 'end' },
            { label: 'Next step' },
            { label: 'By', align: 'end', priority: 2 },
          ],
          rows: decidingDeals(d).map((x) => [
            { text: x.name, tone: dealTone(x, d.today) },
            first(x.owner.name),
            money(x.value, d.currency),
            { text: nextText(x), tone: x.status === 'open' && !x.next ? 'warn' : undefined },
            x.nextDue ? date(x.nextDue) : '',
          ]),
        };
      },
      b(d) {
        const list = decidingDeals(d);
        const top = list[0]?.value ?? 0;
        return {
          kind: 'ranked',
          total: money(sum(list.filter((x) => x.status === 'open').map((x) => x.value)), d.currency),
          totalLabel: 'Open on the list',
          rows: list.map((x) => ({
            id: x.id,
            label: x.name,
            who: x.owner,
            value: money(x.value, d.currency),
            sub: x.nextDue ? say`${nextText(x)}, by ${date(x.nextDue)}` : nextText(x),
            share: shareOf(x.value, top),
            tone: dealTone(x, d.today),
            status: dealWord(x, d.today),
          })),
        };
      },
    },
    {
      id: 'close-dates',
      label: 'When they should close',
      kinds: { a: 'timeline', b: 'agenda' },
      a(d) {
        const list = decidingDeals(d).sort((a, b) => a.closeAt - b.closeAt);
        const ends = list.map((x) => x.closeAt);
        return {
          kind: 'timeline',
          start: Math.min(d.today, ...ends) - 2 * DAY,
          end: Math.max(d.today + 7 * DAY, ...ends) + 3 * DAY,
          today: d.today,
          lanes: list.map((x) => ({
            id: x.id,
            label: x.name,
            sub: say`${money(x.value, d.currency)}, closes ${date(x.closeAt)}`,
            bars:
              x.status === 'won'
                ? [{ start: x.wonAt ?? x.closeAt, end: x.wonAt ?? x.closeAt, tone: 'good' as const, label: 'Signed' }]
                : [
                    {
                      start: Math.min(d.today, x.closeAt),
                      end: x.closeAt,
                      tone: dealTone(x, d.today),
                      label: dealWord(x, d.today) ?? 'Open',
                    },
                  ],
          })),
        };
      },
      b(d) {
        const list = decidingDeals(d).sort((a, b) => a.closeAt - b.closeAt);
        const groups: Array<[string, string, (x: PipelineDeal) => boolean]> = [
          ['week', 'This week', (x) => x.status === 'won' || x.closeAt - d.today <= 7 * DAY],
          ['month', 'In the next 30 days', (x) => x.closeAt - d.today <= 30 * DAY],
          ['later', 'Later', () => true],
        ];
        const taken = new Set<string>();
        return {
          kind: 'agenda',
          blocks: groups
            .map(([id, label, test]) => {
              const items = list.filter((x) => !taken.has(x.id) && test(x));
              for (const x of items) taken.add(x.id);
              return {
                id,
                label,
                items: items.map((x) => ({
                  id: x.id,
                  title: x.name,
                  sub:
                    x.status === 'won'
                      ? say`${first(x.owner.name)}, signed`
                      : say`${first(x.owner.name)}, closes ${date(x.closeAt)}`,
                  tone: dealTone(x, d.today),
                  value: money(x.value, d.currency),
                })),
              };
            })
            .filter((b) => b.items.length),
        };
      },
    },
    {
      id: 'promises-on-deals',
      label: 'Who promised what on them',
      kinds: { a: 'promises', b: 'people' },
      a(d) {
        const list = decidingDeals(d);
        const rows = dealPromiseRows(list, d.target, d.currency);
        const off = rows.filter((r) => r.status === 'late' || r.status === 'at-risk');
        return {
          kind: 'promises',
          summary: rows.length
            ? off.length
              ? say`${count(off.length)} of ${count(rows.length)} promises on these deals ${plural(off.length, 'is', 'are')} late or at risk.`
              : say`${count(rows.length)} ${plural(rows.length, 'promise', 'promises')} on these deals, none late or at risk.`
            : 'Nobody has promised anything on these deals.',
          rows,
        };
      },
      b(d) {
        const list = decidingDeals(d);
        const owners = new Map<string, { who: Who; deals: PipelineDeal[] }>();
        for (const x of list) {
          const row = owners.get(x.owner.id) ?? { who: x.owner, deals: [] };
          row.deals.push(x);
          owners.set(x.owner.id, row);
        }
        return {
          kind: 'people',
          rows: [...owners.values()]
            .map((o) => {
              const open = o.deals.filter((x) => x.status === 'open');
              const bad = o.deals.filter((x) => inTrouble(x, d.today));
              const late = o.deals.filter((x) => x.promise?.status === 'late').length;
              return {
                bad: bad.length,
                row: {
                  who: o.who,
                  chips: [
                    { label: say`${count(open.length)} open ${plural(open.length, 'deal', 'deals')}` },
                    ...(late ? [{ label: say`${count(late)} late`, tone: 'crit' as const }] : []),
                    ...(bad.length - late > 0
                      ? [{ label: say`${count(bad.length - late)} off track`, tone: 'warn' as const }]
                      : []),
                  ],
                  value: money(sum(open.map((x) => x.value)), d.currency),
                  tone: late ? ('crit' as const) : bad.length ? ('warn' as const) : ('neutral' as const),
                },
              };
            })
            .sort((a, b) => b.bad - a.bad || (b.row.value?.value ?? 0) - (a.row.value?.value ?? 0))
            .map((r) => r.row),
        };
      },
    },
    {
      id: 'value-on-the-list',
      label: 'How much rides on them',
      kinds: { a: 'stat', b: 'target' },
      a(d) {
        const open = decidingDeals(d).filter((x) => x.status === 'open');
        const weighted = Math.round(sum(open.map(dealWeight)));
        const top = open[0];
        return {
          kind: 'stat',
          value: money(open.length ? sum(open.map((x) => x.value)) : null, d.currency),
          label: 'Open on the list',
          note: open.length
            ? say`${count(open.length)} deals, ${money(weighted, d.currency)} weighted.${top ? ` The largest is ${top.name}.` : ''}`
            : 'Nothing open on the list.',
        };
      },
      b(d) {
        const open = decidingDeals(d).filter((x) => x.status === 'open');
        const weighted = Math.round(sum(open.map(dealWeight)));
        const toClose = Math.max(0, (d.target ?? 0) - d.closed);
        return {
          kind: 'target',
          segments: open.length ? [{ label: 'Weighted, listed deals', value: weighted, tone: 'accent' }] : [],
          target: toClose,
          targetLabel: 'Still to close',
          unit: 'money',
          currency: d.currency,
          max: Math.max(toClose * 1.15, weighted * 1.1),
          caption: say`The listed deals weigh ${money(weighted, d.currency)} against the ${money(toClose, d.currency)} the quarter still needs.`,
        };
      },
    },
  ],
});

// =============================================================================================== cro.stalled

/** Input of `cro.stalled`. A host fills it from its sales records. */
export interface StalledDealsData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the list was read, epoch ms. */
  today: number;
  /** Days without activity after which a deal counts as stalled. */
  after: number;
  /** The pipeline's stages in order, earliest first, as the deals name them. */
  stages: string[];
  /** Every open deal. The card picks the stalled ones. */
  deals: PipelineDeal[];
}

/** The stalled deals, the quietest first, each with the days it has been quiet. */
export function stalledDeals(d: StalledDealsData): Array<PipelineDeal & { idle: number }> {
  return d.deals
    .filter((x) => isStalled(x, d.today, d.after))
    .map((x) => ({ ...x, idle: idleDays(x, d.today) }))
    .sort((a, b) => b.idle - a.idle || b.value - a.value);
}

const idleTone = (idle: number, after: number): Tone =>
  idle > after * 1.5 ? 'crit' : idle > after ? 'warn' : 'neutral';
/** Tone of a stalled row: the days it has been quiet, or `warn` for a deal the host flags before the days run out. */
const stalledTone = (x: { idle: number }, after: number): Tone =>
  idleTone(x.idle, after) === 'neutral' ? 'warn' : idleTone(x.idle, after);

function stalledAttention(d: StalledDealsData): 'calm' | 'watch' | 'act' {
  const list = stalledDeals(d);
  if (sum(list.map((x) => x.value)) >= 150_000 || list.some((x) => x.closeAt - d.today <= 7 * DAY)) return 'act';
  // one deal quiet half as long again as the limit (21 days) is off on its own
  return list.length >= 2 || list.some((x) => idleTone(x.idle, d.after) === 'crit') ? 'watch' : 'calm';
}

/**
 * Stalled deals: open deals with no activity for more than `after` days (14), or flagged stalled by the host.
 * Attention: `act` when the stalled deals hold 150,000 or more, or one is due to close within 7 days; `watch` when two
 * or more are stalled, or one has been quiet more than 1.5 times the limit (21 days); else `calm`.
 */
export const stalled = defineExecCard<StalledDealsData>({
  id: 'cro.stalled',
  persona: 'cro',
  title: 'Stalled deals',
  question: 'Which deals have gone quiet?',
  sources: ['crm', 'promises'],
  emptyText: 'Deals with no activity for more than 14 days will show here. Connect a sales source.',
  attention: stalledAttention,
  takes: [
    {
      id: 'gone-quiet',
      label: 'What has gone quiet',
      kinds: { a: 'stat', b: 'table' },
      a(d) {
        const list = stalledDeals(d);
        const open = sum(d.deals.filter((x) => x.status === 'open').map((x) => x.value));
        const value = sum(list.map((x) => x.value));
        const level = stalledAttention(d);
        return {
          kind: 'stat',
          value: money(value, d.currency),
          label: 'In deals that have gone quiet',
          tone: list.length ? TONE_OF_LEVEL[level] : 'good',
          note: list.length
            ? say`${count(list.length)} ${plural(list.length, 'deal', 'deals')}, ${percent(open > 0 ? (value / open) * 100 : 0)} of the open pipeline. The quietest has been silent for ${days(list[0]!.idle)}.`
            : 'Nothing has gone quiet.',
        };
      },
      b: (d) => ({
        kind: 'table',
        columns: [
          { label: 'Deal' },
          { label: 'Owner', priority: 3 },
          { label: 'Value', align: 'end' },
          { label: 'Quiet', align: 'end' },
          { label: 'Stage', priority: 2 },
        ],
        rows: stalledDeals(d).map((x) => [
          x.name,
          first(x.owner.name),
          money(x.value, d.currency),
          { value: days(x.idle), tone: stalledTone(x, d.after) },
          x.stage,
        ]),
      }),
    },
    {
      id: 'longest-quiet',
      label: 'Quiet the longest',
      kinds: { a: 'ranked', b: 'timeline' },
      a(d) {
        const list = stalledDeals(d);
        const scale = Math.max(list[0]?.idle ?? 0, d.after * 2);
        return {
          kind: 'ranked',
          rows: list.map((x) => ({
            id: x.id,
            label: x.name,
            who: x.owner,
            value: days(x.idle),
            sub: x.why ? say`${money(x.value, d.currency)}, ${x.why}` : say`${money(x.value, d.currency)}, ${x.stage}`,
            share: shareOf(x.idle, scale),
            mark: shareOf(d.after, scale),
            tone: stalledTone(x, d.after),
            status: 'Stalled',
          })),
        };
      },
      b(d) {
        const list = stalledDeals(d);
        const from = Math.min(d.today - d.after * DAY, ...list.map((x) => x.lastActivityAt));
        return {
          kind: 'timeline',
          start: from - 2 * DAY,
          end: d.today + 3 * DAY,
          today: d.today,
          lanes: list.map((x) => ({
            id: x.id,
            label: x.name,
            sub: say`${money(x.value, d.currency)}, ${first(x.owner.name)}`,
            bars: [{ start: x.lastActivityAt, end: d.today, tone: stalledTone(x, d.after), label: 'no activity' }],
          })),
        };
      },
    },
    {
      id: 'by-stage',
      label: 'Where they are stuck',
      kinds: { a: 'stacked', b: 'heat' },
      a(d) {
        const list = stalledDeals(d);
        const open = d.deals.filter((x) => x.status === 'open');
        return {
          kind: 'stacked',
          bars: d.stages
            .map((stage) => {
              const here = open.filter((x) => x.stage === stage);
              const quiet = sum(here.filter((x) => list.some((s) => s.id === x.id)).map((x) => x.value));
              return { label: stage, values: [quiet, sum(here.map((x) => x.value)) - quiet] };
            })
            .filter((b) => b.values[0]! + b.values[1]! !== 0),
          legend: [
            { label: 'Stalled', tone: 'warn' },
            { label: 'Moving', tone: 'muted' },
          ],
          unit: 'money',
          currency: d.currency,
        };
      },
      b(d) {
        const list = stalledDeals(d);
        const owners = [...new Map(list.map((x) => [x.owner.id, x.owner])).values()];
        return {
          kind: 'heat',
          scale: 'sequential',
          columns: d.stages.length,
          cols: d.stages,
          rows: owners.map((o) => first(o.name)),
          unit: 'money',
          currency: d.currency,
          cells: owners.flatMap((o) =>
            d.stages.map((stage) => {
              const v = sum(list.filter((x) => x.owner.id === o.id && x.stage === stage).map((x) => x.value));
              return { label: `${first(o.name)}, ${stage}`, value: v > 0 ? v : null };
            }),
          ),
          caption: list.length
            ? say`${money(sum(list.map((x) => x.value)), d.currency)} stalled, by owner and stage.`
            : undefined,
        };
      },
    },
    {
      id: 'who-restarts-them',
      label: 'Who will restart them',
      kinds: { a: 'promises', b: 'people' },
      a(d) {
        const list = stalledDeals(d);
        const rows = dealPromiseRows(list, null, d.currency);
        const bare = list.length - rows.length;
        return {
          kind: 'promises',
          summary: list.length
            ? bare
              ? say`${count(bare)} of ${count(list.length)} stalled ${plural(list.length, 'deal has', 'deals have')} no promise to get ${plural(bare, 'it', 'them')} moving.`
              : say`Every stalled deal has a promise to get it moving.`
            : 'Nothing is stalled, so nothing needs restarting.',
          rows,
        };
      },
      b(d) {
        const list = stalledDeals(d);
        const owners = new Map<string, { who: Who; deals: typeof list }>();
        for (const x of list) {
          const row = owners.get(x.owner.id) ?? { who: x.owner, deals: [] };
          row.deals.push(x);
          owners.set(x.owner.id, row);
        }
        return {
          kind: 'people',
          rows: [...owners.values()]
            .map((o) => {
              const late = o.deals.filter((x) => x.promise?.status === 'late').length;
              const bare = o.deals.filter((x) => !x.promise).length;
              return {
                who: o.who,
                chips: [
                  { label: say`${count(o.deals.length)} stalled`, tone: 'warn' as const },
                  ...(late ? [{ label: say`${count(late)} late`, tone: 'crit' as const }] : []),
                  ...(bare ? [{ label: say`${count(bare)} no promise`, tone: 'neutral' as const }] : []),
                ],
                value: money(sum(o.deals.map((x) => x.value)), d.currency),
                lastAt: Math.max(...o.deals.map((x) => x.lastActivityAt)),
                tone: late ? ('crit' as const) : ('warn' as const),
                note: say`Quietest: ${o.deals[0]!.name}`,
              };
            })
            .sort((a, b) => (b.value.value ?? 0) - (a.value.value ?? 0)),
        };
      },
    },
  ],
});

// =============================================================================================== cro.risk

/** An open support case. */
export interface SupportCase {
  /** Stable id. */
  id: string;
  /** What it is about, in a few words. */
  title: string;
  /** When it was opened, epoch ms. */
  openedAt: number;
  /** `high` is an escalation. */
  severity: 'normal' | 'high';
}

/** A customer with the signals that say whether it will renew. */
export interface AtRiskCustomer {
  /** Stable id. */
  id: string;
  /** Name. */
  name: string;
  /** Yearly recurring revenue. */
  arr: number;
  /** When the contract renews, epoch ms. */
  renewAt: number;
  /** Who owns the account. */
  owner: Who;
  /** Weekly active use (seats or sessions), oldest first. The last point is this week so far, at a full week's pace. */
  usage: number[];
  /** Support cases that are still open. */
  cases: SupportCase[];
  /** Promises made to this customer. */
  promises: DealPromise[];
}

/** Input of `cro.risk`. A host fills it from product usage, the support desk, the sales records and the promise tracker. */
export interface AtRiskData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the list was read, epoch ms. */
  today: number;
  /** A fall in weekly use of this many percent counts as a signal. Default 20. */
  fall: number;
  /** Customers renewing within this many days are the ones the card watches. Default 90. */
  window: number;
  /** Every customer with a renewal date. The card picks the ones renewing soon. */
  customers: AtRiskCustomer[];
}

/** A signal that a customer may not renew. */
export type RiskSignal = 'usage' | 'case' | 'promise';

/** How far weekly use has fallen, in percent: the latest week against the average of the first three. `null` with too little history. */
export function usageFall(usage: number[]): number | null {
  if (usage.length < 4) return null;
  const base = mean(usage.slice(0, 3));
  return base > 0 ? ((base - usage[usage.length - 1]!) / base) * 100 : null;
}

/** How many weeks in a row use has gone down, ending now. */
export function weeksDown(usage: number[]): number {
  let n = 0;
  for (let i = usage.length - 1; i > 0 && usage[i]! < usage[i - 1]!; i -= 1) n += 1;
  return n;
}

/** A customer's signals, how long to renewal, and the verdict. */
export function riskOf(c: AtRiskCustomer, d: Pick<AtRiskData, 'today' | 'fall'>) {
  const fall = usageFall(c.usage);
  const offPromises = c.promises.filter(promiseOff);
  const signals: RiskSignal[] = [
    ...(fall !== null && fall >= d.fall ? (['usage'] as const) : []),
    ...(c.cases.length ? (['case'] as const) : []),
    ...(offPromises.length ? (['promise'] as const) : []),
  ];
  const tone: Tone = signals.length >= 2 ? 'crit' : signals.length === 1 ? 'warn' : 'neutral';
  return {
    fall,
    signals,
    offPromises,
    daysToRenew: Math.ceil((c.renewAt - d.today) / DAY),
    tone,
    word: signals.length >= 2 ? 'At risk' : signals.length === 1 ? 'Flagged' : undefined,
  };
}

/** The customers renewing within the window, flagged ones first, the biggest first. */
export function renewing(d: AtRiskData) {
  return d.customers
    .map((c) => ({ c, r: riskOf(c, d) }))
    .filter(({ r }) => r.daysToRenew >= 0 && r.daysToRenew <= d.window)
    .sort((a, b) => b.r.signals.length - a.r.signals.length || b.c.arr - a.c.arr);
}

/** The customers renewing within the window that carry at least one signal. */
export const flagged = (d: AtRiskData) => renewing(d).filter(({ r }) => r.signals.length > 0);

/** One line of what is wrong with a customer: "usage down 34%, 1 open case". */
function signalLine(c: AtRiskCustomer, r: ReturnType<typeof riskOf>): Rich {
  const out: Array<string | Fmt> = [];
  const add = (...p: Array<string | Fmt>) => out.push(...(out.length ? [', ', ...p] : p));
  if (r.fall !== null && r.fall >= 10) add('usage down ', percent(Math.round(r.fall)));
  if (c.cases.length) add(count(c.cases.length), ` open ${plural(c.cases.length, 'case', 'cases')}`);
  if (r.offPromises.length) add(r.offPromises.some((p) => p.status === 'late') ? 'promise late' : 'promise at risk');
  return out.length ? out : 'no flags';
}

function riskAttention(d: AtRiskData): 'calm' | 'watch' | 'act' {
  const list = flagged(d);
  if (list.some(({ r }) => r.signals.length >= 2 && r.daysToRenew <= 30)) return 'act';
  return list.length ? 'watch' : 'calm';
}

/**
 * At-risk customers: customers renewing in the next 90 days with falling usage (down 20% or more), an open support
 * case, or a promise to them at risk or late.
 * Attention: `act` when a flagged customer renews within 30 days with two or more signals; `watch` when any customer
 * renewing in the window is flagged; else `calm`.
 */
export const risk = defineExecCard<AtRiskData>({
  id: 'cro.risk',
  persona: 'cro',
  title: 'At-risk customers',
  question: 'Which customers may not renew?',
  sources: ['analytics', 'support', 'crm', 'promises'],
  emptyText:
    'Customers with falling usage, an open complaint or a broken promise, before they renew, will show here. Connect product usage and a support source.',
  attention: riskAttention,
  takes: [
    {
      id: 'arr-at-risk',
      label: 'Renewal revenue at risk',
      kinds: { a: 'stat', b: 'ranked' },
      a(d) {
        const list = flagged(d);
        const all = renewing(d);
        const arr = sum(list.map(({ c }) => c.arr));
        return {
          kind: 'stat',
          value: money(arr, d.currency),
          label: 'Renewing and flagged',
          tone: TONE_OF_LEVEL[riskAttention(d)],
          note: list.length
            ? say`${count(list.length)} of ${count(all.length)} customers renewing in ${days(d.window)} ${plural(list.length, 'is', 'are')} flagged. ${money(sum(all.map(({ c }) => c.arr)), d.currency)} renews in all.`
            : say`None of the ${count(all.length)} customers renewing in ${days(d.window)} is flagged. ${money(sum(all.map(({ c }) => c.arr)), d.currency)} renews in all.`,
        };
      },
      b(d) {
        const rows = renewing(d);
        const top = Math.max(...rows.map(({ c }) => c.arr), 0);
        return {
          kind: 'ranked',
          rows: rows.map(({ c, r }) => ({
            id: c.id,
            label: c.name,
            who: c.owner,
            value: money(c.arr, d.currency),
            sub: cat(say`Renews ${date(c.renewAt)}, `, signalLine(c, r)),
            share: shareOf(c.arr, top),
            tone: r.tone,
            status: r.word,
          })),
        };
      },
    },
    {
      id: 'renewal-dates',
      label: 'How soon they renew',
      kinds: { a: 'timeline', b: 'agenda' },
      a(d) {
        const rows = renewing(d).sort((a, b) => a.c.renewAt - b.c.renewAt);
        return {
          kind: 'timeline',
          start: d.today - DAY,
          end: Math.max(d.today + 30 * DAY, ...rows.map(({ c }) => c.renewAt)) + 4 * DAY,
          today: d.today,
          lanes: rows.map(({ c, r }) => ({
            id: c.id,
            label: c.name,
            sub: say`${money(c.arr, d.currency)}, renews ${date(c.renewAt)}`,
            bars: [{ start: d.today, end: c.renewAt, tone: r.tone, label: r.word ?? 'Renews' }],
          })),
        };
      },
      b(d) {
        const rows = renewing(d).sort((a, b) => a.c.renewAt - b.c.renewAt);
        const bands: Array<[string, string, number]> = [
          ['30', 'Within 30 days', 30],
          ['60', '31 to 60 days', 60],
          ['90', 'After 60 days', Infinity],
        ];
        let lo = -1;
        return {
          kind: 'agenda',
          blocks: bands
            .map(([id, label, hi]) => {
              const items = rows.filter(({ r }) => r.daysToRenew > lo && r.daysToRenew <= hi);
              lo = hi;
              return {
                id,
                label,
                items: items.map(({ c, r }) => ({
                  id: c.id,
                  title: c.name,
                  sub: say`${first(c.owner.name)}, renews ${date(c.renewAt)}`,
                  tone: r.tone,
                  value: money(c.arr, d.currency),
                })),
              };
            })
            .filter((b) => b.items.length),
        };
      },
    },
    {
      id: 'by-signal',
      label: 'What is wrong, by customer',
      kinds: { a: 'heat', b: 'table' },
      a(d) {
        const rows = renewing(d).slice(0, 6);
        const cols = ['Usage', 'Cases', 'Promises'];
        return {
          kind: 'heat',
          scale: 'status',
          columns: cols.length,
          cols,
          rows: rows.map(({ c }) => c.name),
          unit: 'count',
          caption: 'How far weekly use fell, open cases, promises at risk or late.',
          cells: rows.flatMap(({ c, r }) => {
            const down = weeksDown(c.usage);
            const off = r.offPromises.length;
            const fall = usageFall(c.usage);
            return [
              {
                label: `${c.name}, usage`,
                value: down > 1 ? down : null,
                // the cell says the fall in its own unit (a percent) in a grid of counts
                text: down > 1 && fall !== null ? say`${percent(-Math.round(fall))}` : undefined,
                tone: r.signals.includes('usage') ? ('crit' as const) : ('warn' as const),
              },
              {
                label: `${c.name}, cases`,
                value: c.cases.length || null,
                tone: c.cases.some((x) => x.severity === 'high') ? ('crit' as const) : ('warn' as const),
              },
              {
                label: `${c.name}, promises`,
                value: off || null,
                tone: r.offPromises.some((p) => p.status === 'late') ? ('crit' as const) : ('warn' as const),
              },
            ];
          }),
        };
      },
      b(d) {
        return {
          kind: 'table',
          columns: [
            { label: 'Customer' },
            { label: 'ARR', align: 'end' },
            { label: 'Renews', align: 'end' },
            { label: 'Usage', align: 'end' },
            { label: 'Cases', align: 'end' },
          ],
          rows: renewing(d).map(({ c, r }) => [
            { text: c.name, tone: r.tone },
            money(c.arr, d.currency),
            date(c.renewAt),
            r.fall === null
              ? ''
              : {
                  value: percent(-Math.round(r.fall)),
                  tone: r.signals.includes('usage') ? ('crit' as const) : undefined,
                },
            { value: count(c.cases.length), tone: c.cases.length ? ('warn' as const) : undefined },
          ]),
        };
      },
    },
    {
      id: 'promises-owed',
      label: 'What we promised them',
      kinds: { a: 'promises', b: 'people' },
      a(d) {
        const rows = renewing(d).flatMap(({ c }) =>
          c.promises.map((p): PromiseRowData => ({
            id: p.id,
            text: p.text,
            owner: p.owner,
            due: p.due,
            status: p.status,
            stake: money(c.arr, d.currency),
            stakeLabel: 'renewal',
            to: c.name,
          })),
        );
        rows.sort(
          (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || (b.stake?.value ?? 0) - (a.stake?.value ?? 0),
        );
        const off = rows.filter((r) => r.status === 'late' || r.status === 'at-risk');
        return {
          kind: 'promises',
          summary: rows.length
            ? off.length
              ? say`${count(off.length)} of ${count(rows.length)} promises to these customers ${plural(off.length, 'is', 'are')} late or at risk.`
              : say`${count(rows.length)} ${plural(rows.length, 'promise', 'promises')} to these customers, none late or at risk.`
            : 'Nothing has been promised to the customers renewing soon.',
          rows,
        };
      },
      b(d) {
        const owners = new Map<string, { who: Who; rows: ReturnType<typeof renewing> }>();
        for (const x of renewing(d)) {
          const o = owners.get(x.c.owner.id) ?? { who: x.c.owner, rows: [] };
          o.rows.push(x);
          owners.set(x.c.owner.id, o);
        }
        return {
          kind: 'people',
          rows: [...owners.values()]
            .map((o) => {
              const bad = o.rows.filter(({ r }) => r.signals.length > 0);
              const worst = Math.max(...o.rows.map(({ r }) => r.signals.length));
              return {
                n: bad.length,
                row: {
                  who: o.who,
                  chips: [
                    { label: say`${count(o.rows.length)} renewing` },
                    bad.length
                      ? {
                          label: say`${count(bad.length)} flagged`,
                          tone: worst >= 2 ? ('crit' as const) : ('warn' as const),
                        }
                      : { label: 'None flagged', tone: 'good' as const },
                  ],
                  value: money(sum(o.rows.map(({ c }) => c.arr)), d.currency),
                  tone: worst >= 2 ? ('crit' as const) : worst === 1 ? ('warn' as const) : ('neutral' as const),
                  note: say`Renews ${date(Math.min(...o.rows.map(({ c }) => c.renewAt)))}`,
                },
              };
            })
            .sort((a, b) => b.n - a.n || (b.row.value.value ?? 0) - (a.row.value.value ?? 0))
            .map((r) => r.row),
        };
      },
    },
  ],
});

/** The revenue chief's cards, in the order of the brief. */
export const CRO_CARDS: AnyExecCardSpec[] = [target, deals, stalled, risk];

/**
 * The sales chief's headline (JK-76): closed plus the weighted pipeline as a share of the quarter's target, from the
 * quarter target card's data. `crit` under 85%, `warn` under 95%, as the card's own rule.
 */
export const CRO_HEADLINE = defineExecHeadline(target, {
  label: 'Quarter, closed plus weighted',
  unit: 'percent',
  goodWhen: 'up',
  read(d) {
    const { coverage } = quarterFigures(d);
    const pct = coverage === null ? null : coverage * 100;
    const tone: Tone = coverage === null ? 'neutral' : coverage < 0.85 ? 'crit' : coverage < 0.95 ? 'warn' : 'neutral';
    return { value: pct, tone, target: 100, targetLabel: 'Target' };
  },
});
