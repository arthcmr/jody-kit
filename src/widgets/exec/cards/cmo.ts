// The chief marketing officer's four cards: Weekly funnel, Cost per customer, Campaign calendar and Pipeline
// contribution. Per card: a typed, source-agnostic data schema, an attention rule with its thresholds, and four takes
// with two treatments each (docs/exec-cards.md). Plain data and pure functions: no JSX, no provider names, no clock,
// no formatted numbers.
import { count, date, money, percent, say, shareOf, sum } from '../format';
import { defineExecCard, defineExecHeadline } from '../spec';
import type {
  AnyExecCardSpec,
  ExecView,
  Lane,
  PromiseRowData,
  PromiseStatus,
  RankedRowData,
  Tone,
  Who,
} from '../types';

const DAY = 86_400_000;

const by =
  <T>(key: (x: T) => number) =>
  (a: T, b: T) =>
    key(b) - key(a);
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

// =============================================================================================== shared: promises

/** A promise that could move a marketing number, as every marketing card carries it. */
export interface CmoPromise {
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
  /** Who is waiting on it (a customer, a person). */
  to?: string;
  /** What is at stake, as a number: dollars or a count. */
  stake?: number;
  /** What `stake` is. Default `money`. */
  stakeUnit?: 'money' | 'count';
  /** Name of the stake ("of first-year value", "more leads a week"). */
  stakeLabel?: string;
}

const STATUS_ORDER: Record<PromiseStatus, number> = { late: 0, 'at-risk': 1, open: 2, kept: 3 };
const statusTone = (s: PromiseStatus): Tone =>
  s === 'late' ? 'crit' : s === 'at-risk' ? 'warn' : s === 'kept' ? 'good' : 'neutral';
const STATUS_WORD: Record<PromiseStatus, string> = {
  late: 'Late',
  'at-risk': 'At risk',
  open: 'On track',
  kept: 'Kept',
};

/** Promises, the ones that need attention first, then by due date. */
export function sortPromises(list: readonly CmoPromise[]): CmoPromise[] {
  return [...list].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (a.due ?? Infinity) - (b.due ?? Infinity) ||
      a.id.localeCompare(b.id),
  );
}

function promiseRows(list: readonly CmoPromise[], currency?: string): PromiseRowData[] {
  return sortPromises(list).map((p) => ({
    id: p.id,
    text: p.text,
    owner: p.owner,
    due: p.due,
    status: p.status,
    to: p.to,
    ...(p.stake === undefined
      ? {}
      : {
          stake: p.stakeUnit === 'count' ? count(p.stake) : money(p.stake, currency),
          stakeLabel: p.stakeLabel,
        }),
  }));
}

function promisesView(list: readonly CmoPromise[], noun: string, currency?: string): ExecView {
  const open = list.filter((p) => p.status !== 'kept');
  const late = list.filter((p) => p.status === 'late' || p.status === 'at-risk').length;
  return {
    kind: 'promises',
    rows: promiseRows(list, currency),
    summary: list.length
      ? open.length
        ? say`${count(open.length)} open ${plural(open.length, 'promise', 'promises')} could move ${noun}${late ? `, ${late} need attention` : ''}.`
        : `Every promise that could move ${noun} has been kept.`
      : undefined,
  };
}

/** The due dates of promises as points on a date axis, today marked. */
function promisesTimeline(list: readonly CmoPromise[], today: number): ExecView {
  const dated = sortPromises(list).filter((p) => p.due !== null);
  const dues = dated.map((p) => p.due as number);
  const start = Math.min(today - 2 * DAY, ...dues);
  const end = Math.max(today + 7 * DAY, ...dues.map((t) => t + 2 * DAY));
  return {
    kind: 'timeline',
    start,
    end,
    today,
    lanes: dated.map((p): Lane => ({
      id: p.id,
      label: p.text,
      sub: `${p.owner.name}, ${STATUS_WORD[p.status].toLowerCase()}`,
      bars: [
        { start: p.due as number, end: p.due as number, tone: statusTone(p.status), label: STATUS_WORD[p.status] },
      ],
    })),
  };
}

// =============================================================================================== cmo.funnel

/** Input of `cmo.funnel`. A host fills it from its web analytics and its CRM: counts per stage, week over week. */
export interface FunnelData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Days in each period the counts cover (7). */
  periodDays: number;
  /** Stages from the top of the funnel down, with the count for the latest period and for the one before it. */
  stages: Array<{
    /** Stable id. */
    id: string;
    /** Name ("Visitors"). */
    label: string;
    /** Count in the latest period. */
    count: number;
    /** Count in the period before, `null` when unknown. */
    previous: number | null;
  }>;
  /** The last periods, oldest first, the latest last. `counts` follow the order of `stages`. */
  weeks: Array<{
    /** Name of the period as the host writes it ("Jan 11", its last day). */
    label: string;
    /** Last day of the period, epoch ms (noon). */
    end: number;
    /** One count per stage. */
    counts: number[];
  }>;
  /** Things that moved a stage in these weeks (a webinar, a launch). */
  moments: Array<{ id: string; at: number; label: string }>;
  /** Open promises that could move the funnel. */
  promises: CmoPromise[];
  /** Currency prefix for stakes. Default `$`. */
  currency?: string;
}

/** The step from one stage to the next: how many continued, and how that compares with the period before. */
export interface FunnelStep {
  id: string;
  /** "Visitors to leads". */
  label: string;
  from: string;
  to: string;
  /** Count at the start of the step. */
  fromCount: number;
  /** People who continued. */
  toCount: number;
  /** Lost on the way. */
  lost: number;
  /** Percent that continued. */
  rate: number;
  /** The same in the period before, `null` when unknown. */
  previousRate: number | null;
  /** Relative change of the rate against the period before, in percent. */
  rateChange: number | null;
}

/** The steps between the stages. */
export function funnelSteps(d: FunnelData): FunnelStep[] {
  return d.stages.slice(1).map((to, i) => {
    const from = d.stages[i]!;
    const rate = from.count > 0 ? (to.count / from.count) * 100 : 0;
    const previousRate =
      from.previous !== null && to.previous !== null && from.previous > 0 ? (to.previous / from.previous) * 100 : null;
    return {
      id: `${from.id}-${to.id}`,
      label: `${from.label} to ${to.label.toLowerCase()}`,
      from: from.label,
      to: to.label,
      fromCount: from.count,
      toCount: to.count,
      lost: Math.max(0, from.count - to.count),
      rate,
      previousRate,
      rateChange: previousRate !== null && previousRate > 0 ? ((rate - previousRate) / previousRate) * 100 : null,
    };
  });
}

/** Change of a stage count against the period before, in percent. `null` when the earlier count is under 5 (too few to read). */
export function stageChange(s: FunnelData['stages'][number]): number | null {
  return s.previous === null || s.previous < 5 ? null : ((s.count - s.previous) / s.previous) * 100;
}

const changeTone = (pct: number | null): Tone =>
  pct === null ? 'neutral' : pct <= -25 ? 'crit' : pct <= -10 ? 'warn' : pct >= 10 ? 'good' : 'neutral';

/**
 * Weekly funnel: each funnel stage with the drop-off between them, against last week.
 * Attention: looks at the three stages marketing feeds (visitors, leads, opportunities; customers are too few to
 * judge in one week). `act` when one is 35% or more below last week; `watch` when one is 20% or more below; else
 * `calm`. A stage with fewer than 5 last week is not judged.
 */
export const funnel = defineExecCard<FunnelData>({
  id: 'cmo.funnel',
  persona: 'cmo',
  title: 'Weekly funnel',
  question: 'Are we generating enough opportunities, and where do we lose people?',
  sources: ['analytics', 'crm'],
  emptyText: 'Visitors, leads, opportunities and customers will show here. Connect web analytics and a CRM.',
  attention(d) {
    const worst = Math.min(0, ...d.stages.slice(0, 3).map((s) => stageChange(s) ?? 0));
    return worst <= -35 ? 'act' : worst <= -20 ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'stage-counts',
      label: 'Stage counts against last week',
      kinds: { a: 'funnel', b: 'table' },
      a: (d) => ({
        kind: 'funnel',
        stages: d.stages.map((s) => ({ label: s.label, value: s.count, previous: s.previous })),
      }),
      b: (d) => ({
        kind: 'table',
        columns: [
          { label: 'Stage' },
          { label: 'This week', align: 'end' },
          { label: 'Last week', align: 'end' },
          { label: 'Change', align: 'end' },
        ],
        rows: d.stages.map((s) => {
          const change = s.previous === null || s.previous === 0 ? null : ((s.count - s.previous) / s.previous) * 100;
          return [
            s.label,
            count(s.count),
            s.previous === null ? '–' : count(s.previous),
            change === null ? '–' : { value: percent(Math.round(change)), tone: changeTone(stageChange(s)) },
          ];
        }),
      }),
    },
    {
      id: 'where-they-drop',
      label: 'Where people drop out',
      kinds: { a: 'ranked', b: 'split' },
      a(d) {
        const steps = funnelSteps(d);
        const top = Math.max(...steps.flatMap((s) => [s.rate, s.previousRate ?? 0]), 0);
        return {
          kind: 'ranked',
          rows: steps.map((s): RankedRowData => {
            const tone = changeTone(s.rateChange);
            return {
              id: s.id,
              label: s.label,
              value: percent(Math.round(s.rate * 10) / 10),
              sub:
                s.previousRate === null
                  ? say`${count(s.lost)} of ${count(s.fromCount)} dropped out`
                  : say`${count(s.lost)} of ${count(s.fromCount)} dropped out. Last week ${percent(Math.round(s.previousRate * 10) / 10)}`,
              share: shareOf(s.rate, top),
              mark: s.previousRate === null ? undefined : shareOf(s.previousRate, top),
              tone: tone === 'good' ? 'neutral' : tone,
              status: tone === 'warn' || tone === 'crit' ? 'Worse' : undefined,
            };
          }),
        };
      },
      b(d) {
        // marketing owns the first two steps; sales owns the last
        const steps = funnelSteps(d).slice(0, 2);
        if (!steps.length)
          return { kind: 'split', parts: [{ kind: 'stat', value: percent(null), label: 'Visitors to leads' }] };
        return {
          kind: 'split',
          parts: steps.map((s) => ({
            kind: 'stat' as const,
            value: percent(Math.round(s.rate * 10) / 10),
            label: s.label,
            tone: changeTone(s.rateChange) === 'good' ? 'neutral' : changeTone(s.rateChange),
            delta: {
              value: s.previousRate === null ? null : Math.round((s.rate - s.previousRate) * 10) / 10,
              unit: 'percent' as const,
              points: true,
              goodWhen: 'up' as const,
              label: 'vs last week',
            },
            note: say`${count(s.toCount)} of ${count(s.fromCount)}.`,
          })),
        };
      },
    },
    {
      id: 'week-by-week',
      label: 'Rates, week by week',
      kinds: { a: 'series', b: 'heat' },
      a: (d) => {
        const rate = (w: FunnelData['weeks'][number], i: number): number | null =>
          (w.counts[i] ?? 0) > 0 ? Math.round(((w.counts[i + 1] ?? 0) / (w.counts[i] as number)) * 1000) / 10 : null;
        const steps = funnelSteps(d);
        return {
          kind: 'series',
          series: [0, 1].map((i) => ({
            label: steps[i]?.label ?? `Step ${i + 1}`,
            values: d.weeks.map((w) => rate(w, i)),
          })),
          // conversion rates: a zero baseline would flatten a two-point move
          yDomain: 'fit',
          unit: 'percent',
          x: d.weeks.map((w) => w.end),
        };
      },
      b(d) {
        const moment = [...d.moments].sort(by((m) => m.at))[0];
        if (!d.weeks.length || !d.stages.length) return { kind: 'heat', scale: 'status', cells: [] };
        return {
          kind: 'heat',
          scale: 'status',
          columns: d.weeks.length,
          cols: d.weeks.map((w) => w.label),
          rows: d.stages.map((s) => s.label),
          unit: 'percent',
          cells: d.stages.flatMap((s, i) =>
            d.weeks.map((w, k) => {
              const prev = d.weeks[k - 1]?.counts[i];
              const change = prev === undefined || prev <= 0 ? null : (((w.counts[i] ?? 0) - prev) / prev) * 100;
              return {
                label: `${s.label}, week ending ${w.label}`,
                value: change === null ? null : Math.round(change),
                tone: prev !== undefined && prev < 5 ? 'neutral' : changeTone(change),
              };
            }),
          ),
          caption: moment
            ? say`Each cell is the change on the week before: green is up 10% or more, red is down 25% or more. Latest event: ${moment.label}, ${date(moment.at)}.`
            : 'Each cell is the change on the week before: green is up 10% or more, red is down 25% or more.',
        };
      },
    },
    {
      id: 'promises',
      label: 'Promises that could move it',
      kinds: { a: 'promises', b: 'timeline' },
      a: (d) => promisesView(d.promises, 'the funnel', d.currency),
      b: (d) => promisesTimeline(d.promises, d.today),
    },
  ],
});

// =============================================================================================== cmo.cac

/** A window's spend and new customers for one channel. */
export interface ChannelWindow {
  /** Id of the channel. */
  channel: string;
  /** Paid spend in the window. */
  spend: number;
  /** New customers the channel brought in the window. */
  customers: number;
}

/** Input of `cmo.cac`. A host fills it from its ad platforms and spend source (spend) and its CRM (customers). */
export interface CostPerCustomerData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the figures were read, epoch ms. */
  today: number;
  /** Days in each window (28). */
  windowDays: number;
  /** Most a customer should cost, across paid channels. */
  target: number;
  /** The paid channels. */
  channels: Array<{
    /** Stable id. */
    id: string;
    /** Name ("Paid search"). */
    label: string;
    /** True when the channel has been switched off. */
    paused?: boolean;
    /** When it was paused, epoch ms. */
    pausedAt?: number | null;
    /** When it last brought in a customer, epoch ms. `null` when it never has. */
    lastWinAt?: number | null;
  }>;
  /** Rolling windows ending each week, oldest first, the latest last. */
  windows: Array<{
    /** Name as the host writes it (the last day, "Jan 11"). */
    label: string;
    /** Last day of the window, epoch ms (noon). */
    end: number;
    /** Spend and customers per channel. */
    by: ChannelWindow[];
  }>;
  /** The window before the latest one. */
  previous: ChannelWindow[];
  /** The calendar month so far. */
  month: {
    /** Days gone. */
    days: number;
    /** Days in the month. */
    daysInMonth: number;
    /** Most the month's paid spend should come to (the plan after the promised cut). */
    cap: number;
    /** What the month's paid spend usually comes to. */
    usual: number;
    /** Spend so far, per channel. */
    spent: Array<{ channel: string; spent: number }>;
  };
  /** Open promises that could move the cost. */
  promises: CmoPromise[];
}

/** One channel in the latest window. */
export interface ChannelCost {
  id: string;
  label: string;
  paused: boolean;
  spend: number;
  customers: number;
  /** Spend per customer; `null` with no customers. */
  cost: number | null;
  /** The same in the window before. */
  previousCost: number | null;
  /** Relative change of the cost, in percent. `null` when either is unknown. */
  change: number | null;
  /** True when the cost rose to a level that needs a decision (see `cac.attention`). */
  alert: boolean;
  tone: Tone;
  lastWinAt: number | null;
}

const perCustomer = (spend: number, customers: number): number | null => (customers > 0 ? spend / customers : null);
const rowOf = (by: readonly ChannelWindow[], id: string) =>
  by.find((b) => b.channel === id) ?? { channel: id, spend: 0, customers: 0 };

/** The latest window's spend and customers per channel. */
export const latestWindow = (d: CostPerCustomerData): ChannelWindow[] => d.windows[d.windows.length - 1]?.by ?? [];

/** Every paid channel with its cost per customer, the dearest first (a channel with spend and no customers is the dearest). */
export function channelCosts(d: CostPerCustomerData): ChannelCost[] {
  const now = latestWindow(d);
  return d.channels
    .map((c): ChannelCost => {
      const w = rowOf(now, c.id);
      const p = rowOf(d.previous, c.id);
      const cost = perCustomer(w.spend, w.customers);
      const previousCost = perCustomer(p.spend, p.customers);
      const rising = cost !== null && previousCost !== null && cost >= previousCost * 1.25;
      const alert = !c.paused && w.spend >= d.target && (cost === null || (cost > d.target && rising));
      const tone: Tone =
        w.spend < d.target * 0.25
          ? 'neutral'
          : cost === null || cost > d.target * 1.5
            ? 'crit'
            : cost > d.target
              ? 'warn'
              : 'neutral';
      return {
        id: c.id,
        label: c.label,
        paused: !!c.paused,
        spend: w.spend,
        customers: w.customers,
        cost,
        previousCost,
        change:
          cost !== null && previousCost !== null && previousCost > 0
            ? ((cost - previousCost) / previousCost) * 100
            : null,
        alert,
        tone,
        lastWinAt: c.lastWinAt ?? null,
      };
    })
    .sort(by((c) => c.cost ?? Number.MAX_SAFE_INTEGER));
}

/** Blended cost per customer over all channels in a set of windows: total spend over total customers. */
export const blended = (by: readonly ChannelWindow[]): number | null =>
  perCustomer(sum(by.map((b) => b.spend)), sum(by.map((b) => b.customers)));

/** Where the month's paid spend is heading: spent so far, plus the days left at the daily rate of the channels still running. */
export function monthForecast(d: CostPerCustomerData): number {
  const paused = new Set(d.channels.filter((c) => c.paused).map((c) => c.id));
  const spent = sum(d.month.spent.map((s) => s.spent));
  const running = sum(d.month.spent.filter((s) => !paused.has(s.channel)).map((s) => s.spent));
  return d.month.days > 0 ? spent + (running / d.month.days) * Math.max(0, d.month.daysInMonth - d.month.days) : spent;
}

/**
 * Cost per customer: acquisition cost by paid channel, with an alert when it rises.
 * Attention: a channel is in alert when it is still running, has spent at least the target, and either has no customer
 * or costs more than the target and 25% more than the window before. `act` when the blended cost is 40% over the
 * target, or three channels are in alert; `watch` when a channel is in alert or the blended cost is 10% over; else
 * `calm`. A paused channel is never in alert: the decision has been made.
 */
export const cac = defineExecCard<CostPerCustomerData>({
  id: 'cmo.cac',
  persona: 'cmo',
  title: 'Cost per customer',
  question: 'What does a customer cost us, and where is it rising?',
  sources: ['ads', 'spend', 'crm'],
  emptyText:
    'What each paid channel costs per new customer will show here. Connect ad accounts, a spend source and a CRM.',
  attention(d) {
    const rows = channelCosts(d);
    const mix = blended(latestWindow(d));
    const alerts = rows.filter((r) => r.alert).length;
    if ((mix !== null && mix >= d.target * 1.4) || alerts >= 3) return 'act';
    if (alerts >= 1 || (mix !== null && mix >= d.target * 1.1)) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'by-channel',
      label: 'Cost per customer, by channel',
      kinds: { a: 'ranked', b: 'table' },
      a(d) {
        const rows = channelCosts(d).filter((r) => r.spend > 0 || r.customers > 0);
        const top = Math.max(...rows.map((r) => r.cost ?? 0), d.target, 0);
        const mix = blended(latestWindow(d));
        return {
          kind: 'ranked',
          total: money(mix === null ? null : Math.round(mix), d.currency),
          totalLabel: 'All paid channels',
          rows: rows.map((r) => ({
            id: r.id,
            label: r.label,
            value: money(r.cost === null ? null : Math.round(r.cost), d.currency),
            sub:
              r.customers === 0
                ? say`${money(r.spend, d.currency)} spent, no customers`
                : say`${money(r.spend, d.currency)} for ${count(r.customers)} ${plural(r.customers, 'customer', 'customers')}`,
            share: r.cost === null ? 1 : shareOf(r.cost, top),
            mark: shareOf(d.target, top),
            tone: r.tone,
            status: r.paused ? 'Paused' : r.alert ? 'Rising' : undefined,
          })),
        };
      },
      b(d) {
        const rows = channelCosts(d);
        return {
          kind: 'table',
          columns: [
            { label: 'Channel' },
            { label: 'Spend', align: 'end' },
            { label: 'Customers', align: 'end' },
            { label: 'Cost', align: 'end' },
            { label: 'Change', align: 'end' },
          ],
          rows: rows.map((r) => [
            r.paused ? `${r.label} (paused)` : r.label,
            money(r.spend, d.currency),
            count(r.customers),
            r.cost === null
              ? { text: '–', tone: r.tone }
              : { value: money(Math.round(r.cost), d.currency), tone: r.tone },
            r.change === null ? '–' : { value: percent(Math.round(r.change)), tone: r.alert ? 'crit' : 'neutral' },
          ]),
        };
      },
    },
    {
      id: 'blended',
      label: 'All paid channels, over time',
      kinds: { a: 'series', b: 'stat' },
      a: (d) => ({
        kind: 'series',
        series: [{ label: 'Cost per customer', values: d.windows.map((w) => round(blended(w.by))), partial: true }],
        plan: { label: 'Target', values: d.windows.map(() => d.target) },
        unit: 'money',
        currency: d.currency,
        x: d.windows.map((w) => w.end),
      }),
      b(d) {
        const now = latestWindow(d);
        const mix = blended(now);
        const before = blended(d.previous);
        return {
          kind: 'stat',
          value: money(round(mix), d.currency),
          label: 'Cost per customer, all paid channels',
          tone: mix === null ? 'neutral' : mix >= d.target * 1.4 ? 'crit' : mix >= d.target * 1.1 ? 'warn' : 'neutral',
          delta: {
            value: mix === null || before === null ? null : Math.round(mix - before),
            unit: 'money',
            currency: d.currency,
            goodWhen: 'down',
            label: 'vs the 28 days before',
          },
          target:
            mix === null
              ? undefined
              : { value: Math.round(mix), target: d.target, unit: 'money', currency: d.currency, label: 'Target' },
          note: say`${money(sum(now.map((b) => b.spend)), d.currency)} of paid spend for ${count(sum(now.map((b) => b.customers)))} new customers in the last ${count(d.windowDays)} days.`,
        };
      },
    },
    {
      id: 'rising',
      label: 'Where the cost is rising',
      kinds: { a: 'heat', b: 'split' },
      a(d) {
        const last = d.windows.slice(-4);
        if (!last.length || !d.channels.length) return { kind: 'heat', scale: 'status', cells: [] };
        return {
          kind: 'heat',
          scale: 'status',
          columns: last.length,
          cols: last.map((w) => w.label),
          rows: d.channels.map((c) => c.label),
          unit: 'money',
          currency: d.currency,
          cells: d.channels.flatMap((c) =>
            last.map((w) => {
              const r = rowOf(w.by, c.id);
              const cost = perCustomer(r.spend, r.customers);
              return {
                label: `${c.label}, ${w.label}`,
                value: round(cost),
                tone: (r.spend < d.target * 0.25
                  ? 'neutral'
                  : cost === null || cost > d.target * 1.5
                    ? 'crit'
                    : cost > d.target
                      ? 'warn'
                      : 'good') as Tone,
              };
            }),
          ),
          caption: say`Cost per customer over the last ${count(d.windowDays)} days, ending on each date. Target ${money(d.target, d.currency)}.`,
        };
      },
      b(d) {
        const rows = channelCosts(d);
        const worst = [...rows].sort(
          by((r) => (r.alert ? 2 : 0) + (r.cost === null ? 1 : 0) + (r.change ?? 0) / 1000),
        )[0];
        const alerts = rows.filter((r) => r.alert);
        const paused = rows.filter((r) => r.paused).length;
        return {
          kind: 'split',
          parts: [
            {
              kind: 'stat',
              value: money(worst && worst.cost !== null ? Math.round(worst.cost) : null, d.currency),
              label: worst?.label ?? 'No channel',
              tone: worst ? worst.tone : 'neutral',
              delta: {
                value: worst?.change === null || worst?.change === undefined ? null : Math.round(worst.change),
                unit: 'percent',
                goodWhen: 'down',
                label: 'vs 28 days before',
              },
              note: worst
                ? say`${money(worst.spend, d.currency)} for ${count(worst.customers)} ${plural(worst.customers, 'customer', 'customers')}.`
                : undefined,
            },
            {
              kind: 'stat',
              value: count(alerts.length),
              label: 'Channels in alert',
              tone: alerts.length ? 'warn' : 'good',
              note: alerts.length
                ? say`${alerts.map((a) => a.label).join(', ')}.${paused ? ` ${paused} paused.` : ''}`
                : paused
                  ? say`None rising. ${paused} paused.`
                  : 'None rising.',
            },
          ],
        };
      },
    },
    {
      id: 'spend-and-cap',
      label: 'Paid spend against the month’s cap',
      kinds: { a: 'promises', b: 'target' },
      a: (d) => promisesView(d.promises, 'what a customer costs', d.currency),
      b(d) {
        const forecast = monthForecast(d);
        const paused = new Set(d.channels.filter((c) => c.paused).map((c) => c.id));
        const label = (id: string) => d.channels.find((c) => c.id === id)?.label ?? id;
        const over = forecast - d.month.cap;
        return {
          kind: 'target',
          segments: [...d.month.spent].sort(by((s) => s.spent)).map((s) => ({
            label: label(s.channel),
            value: s.spent,
            tone: paused.has(s.channel) ? ('muted' as const) : ('accent' as const),
          })),
          target: d.month.cap,
          targetLabel: 'Month cap',
          unit: 'money',
          currency: d.currency,
          max: Math.max(d.month.cap, forecast, sum(d.month.spent.map((s) => s.spent))) * 1.1,
          caption:
            over > 0
              ? say`On course for ${money(Math.round(forecast), d.currency)} this month, ${money(Math.round(over), d.currency)} over the cap.`
              : say`On course for ${money(Math.round(forecast), d.currency)} this month, ${money(Math.round(-over), d.currency)} under the cap.`,
        };
      },
    },
  ],
});

const round = (v: number | null): number | null => (v === null ? null : Math.round(v));

// =============================================================================================== cmo.calendar

/** How ready a campaign or launch is. `live` went live in the last day. */
export type CampaignStatus = 'ready' | 'risk' | 'late' | 'live';

/** Input of `cmo.calendar`. A host fills it from its calendar and planning docs, with the status the promise tracker gives. */
export interface CampaignCalendarData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Days ahead the card looks (14). */
  horizonDays: number;
  /** Everything planned to go live, nearest first or not: the card sorts and filters. */
  items: Array<{
    /** Stable id. */
    id: string;
    /** What goes live ("Pricing page refresh"). */
    name: string;
    /** The day it goes live, epoch ms (noon). */
    at: number;
    /** Who runs it. */
    owner: Who;
    /** Where it goes live ("Email", "Event"). */
    channel: string;
    /** Where it stands. */
    status: CampaignStatus;
    /** Why, when it is not ready. */
    note?: string;
  }>;
  /** Open promises behind the launches. */
  promises: CmoPromise[];
}

/** The items from a day ago to the end of the horizon, in date order. */
export function upcoming(d: CampaignCalendarData): CampaignCalendarData['items'] {
  return d.items
    .filter((i) => i.at >= d.today - DAY && i.at <= d.today + d.horizonDays * DAY)
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

const CAMPAIGN_TONE: Record<CampaignStatus, Tone> = { ready: 'neutral', live: 'good', risk: 'warn', late: 'crit' };
const CAMPAIGN_WORD: Record<CampaignStatus, string> = { ready: 'Ready', live: 'Live', risk: 'At risk', late: 'Late' };

/**
 * Campaign calendar: what goes live in the next 14 days, with owner and status.
 * Attention: `act` when anything in the window is late, or at risk and going live within 3 days; `watch` when
 * anything is at risk; else `calm`.
 */
export const calendar = defineExecCard<CampaignCalendarData>({
  id: 'cmo.calendar',
  persona: 'cmo',
  title: 'Campaign calendar',
  question: 'What goes live in the next two weeks, and is it ready?',
  sources: ['calendar', 'docs', 'promises'],
  emptyText:
    'Campaigns and launches planned in the next two weeks will show here. Connect a calendar and a planning doc.',
  attention(d) {
    const items = upcoming(d);
    if (items.some((i) => i.status === 'late' || (i.status === 'risk' && i.at <= d.today + 3 * DAY))) return 'act';
    return items.some((i) => i.status === 'risk') ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'next-14-days',
      label: 'Next 14 days',
      kinds: { a: 'timeline', b: 'agenda' },
      a: (d) => ({
        kind: 'timeline',
        start: d.today - DAY,
        end: d.today + (d.horizonDays + 1) * DAY,
        today: d.today,
        lanes: upcoming(d).map((i): Lane => ({
          id: i.id,
          label: i.name,
          sub: `${i.owner.name}, ${i.channel.toLowerCase()}`,
          bars: [{ start: i.at, end: i.at, tone: CAMPAIGN_TONE[i.status], label: CAMPAIGN_WORD[i.status] }],
        })),
      }),
      b(d) {
        // seven items fit a card: everything that needs a look, then the soonest of the rest, in date order
        const all = upcoming(d);
        const need = all.filter((x) => x.status === 'risk' || x.status === 'late');
        const room = Math.max(0, 7 - need.length);
        const rest = all.filter((x) => !need.includes(x)).slice(0, room);
        const shown = [...need, ...rest].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
        const groups = new Map<number, ReturnType<typeof upcoming>>();
        for (const i of shown) {
          const key = Math.floor(i.at / DAY);
          groups.set(key, [...(groups.get(key) ?? []), i]);
        }
        return {
          kind: 'agenda',
          blocks: [...groups.entries()].map(([key, items]) => ({
            id: `day-${key}`,
            at: items[0]!.at,
            today: Math.floor(d.today / DAY) === key,
            items: items.map((i) => ({
              id: i.id,
              title: i.name,
              sub: i.note ? `${i.channel}. ${i.note}` : undefined,
              tone: CAMPAIGN_TONE[i.status] === 'neutral' ? undefined : CAMPAIGN_TONE[i.status],
              who: i.owner,
            })),
          })),
        };
      },
    },
    {
      id: 'by-owner',
      label: 'Who runs what',
      kinds: { a: 'people', b: 'stacked' },
      a(d) {
        const owners = ownersOf(upcoming(d));
        return {
          kind: 'people',
          rows: owners.map((o) => ({
            who: o.who,
            tone: o.late ? 'crit' : o.risk ? 'warn' : 'neutral',
            value: count(o.items.length),
            chips: [
              ...(o.late ? [{ label: say`${count(o.late)} late`, tone: 'crit' as const }] : []),
              ...(o.risk ? [{ label: say`${count(o.risk)} at risk`, tone: 'warn' as const }] : []),
              { label: say`${count(o.items.length - o.late - o.risk)} on track` },
            ],
            note: say`Next: ${o.items[0]!.name}, ${date(o.items[0]!.at)}`,
          })),
        };
      },
      b(d) {
        const owners = ownersOf(upcoming(d));
        return {
          kind: 'stacked',
          bars: owners.map((o) => ({
            label: o.who.name.split(/\s+/)[0] ?? o.who.name,
            values: [o.items.length - o.late - o.risk, o.risk, o.late],
          })),
          legend: [
            { label: 'On track', tone: 'good' },
            { label: 'At risk', tone: 'warn' },
            { label: 'Late', tone: 'crit' },
          ],
          unit: 'count',
        };
      },
    },
    {
      id: 'ready-or-at-risk',
      label: 'Ready against at risk',
      kinds: { a: 'stat', b: 'heat' },
      a(d) {
        const items = upcoming(d);
        const risk = items.filter((i) => i.status === 'risk').length;
        const late = items.filter((i) => i.status === 'late').length;
        const ok = items.length - risk - late;
        return {
          kind: 'stat',
          value: count(ok),
          label: 'Ready or live, of all planned',
          tone: late ? 'crit' : risk ? 'warn' : 'neutral',
          target: { value: ok, target: items.length, unit: 'count', label: 'Planned' },
          note: items.length
            ? say`${count(risk)} at risk and ${count(late)} late.${
                risk || late
                  ? ' ' +
                    items
                      .filter((i) => i.status === 'risk' || i.status === 'late')
                      .map((i) => i.name)
                      .slice(0, 2)
                      .join(', ') +
                    '.'
                  : ''
              }`
            : undefined,
        };
      },
      b(d) {
        const items = upcoming(d);
        // a day's cell sits at 12:00 UTC: the same calendar date in UTC and in the host's zone
        const start = Math.floor(d.today / DAY) * DAY + 12 * 3_600_000;
        const cells = Array.from({ length: d.horizonDays }, (_, k) => {
          const at = start + k * DAY;
          const day = items.filter((i) => Math.floor(i.at / DAY) === Math.floor(at / DAY));
          const tone: Tone = day.some((i) => i.status === 'late')
            ? 'crit'
            : day.some((i) => i.status === 'risk')
              ? 'warn'
              : day.length
                ? 'good'
                : 'neutral';
          return { at, value: day.length, tone };
        });
        return {
          kind: 'heat',
          scale: 'status',
          columns: 7,
          unit: 'count',
          cells,
          caption: 'Each day shows what goes live. Green is ready, amber at risk, red late.',
        };
      },
    },
    {
      id: 'promises',
      label: 'Promises behind the launches',
      kinds: { a: 'promises', b: 'table' },
      a: (d) => promisesView(d.promises, 'a launch'),
      b: (d) => ({
        kind: 'table',
        columns: [
          { label: 'Promise' },
          { label: 'Owner' },
          { label: 'Due', align: 'end' },
          { label: 'Status', align: 'end' },
        ],
        rows: sortPromises(d.promises).map((p) => [
          p.text,
          p.owner.name,
          p.due === null ? '–' : date(p.due),
          { text: STATUS_WORD[p.status], tone: statusTone(p.status) },
        ]),
      }),
    },
  ],
});

interface OwnerGroup {
  who: Who;
  items: CampaignCalendarData['items'];
  risk: number;
  late: number;
}
function ownersOf(items: CampaignCalendarData['items']): OwnerGroup[] {
  const groups = new Map<string, OwnerGroup>();
  for (const i of items) {
    const g = groups.get(i.owner.id) ?? { who: i.owner, items: [], risk: 0, late: 0 };
    g.items.push(i);
    if (i.status === 'risk') g.risk += 1;
    if (i.status === 'late') g.late += 1;
    groups.set(i.owner.id, g);
  }
  return [...groups.values()].sort((a, b) => b.late - a.late || b.risk - a.risk || b.items.length - a.items.length);
}

// =============================================================================================== cmo.pipeline

/** Input of `cmo.pipeline`. A host fills it from its CRM: open deals with the source each was created from. */
export interface PipelineContributionData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the figures were read, epoch ms. */
  today: number;
  /** Share of the open pipeline, in percent, the plan wants marketing to source. */
  targetShare: number;
  /** Where a deal can come from. */
  sources: Array<{
    /** Stable id. */
    id: string;
    /** Name ("Webinars"). */
    label: string;
    /** True for the sources marketing runs. */
    marketing: boolean;
  }>;
  /** Pipeline stages in order, as the deals name them. */
  stages: string[];
  /** Open deals. */
  deals: Array<{
    /** Stable id. */
    id: string;
    /** Who it is with. */
    name: string;
    /** First-year value. */
    value: number;
    /** Stage name, one of `stages`. */
    stage: string;
    /** Who owns it. */
    owner: Who;
    /** Expected close, epoch ms. */
    closeAt: number;
    /** True when nobody has touched it for a while. */
    stalled?: boolean;
    /** Id of the source it was created from. */
    source: string;
  }>;
  /** Deals closed and won this month. */
  won: Array<{ id: string; name: string; value: number; source: string; at: number }>;
  /** The open pipeline at the end of each earlier month, oldest first. */
  history: Array<{
    /** Name of the month as the host writes it ("Dec"). */
    label: string;
    /** A day in the month, epoch ms (noon). */
    at: number;
    /** Open pipeline. */
    total: number;
    /** The part marketing sourced. */
    sourced: number;
  }>;
  /** Open promises that could move the sourced pipeline. */
  promises: CmoPromise[];
}

/** Open pipeline, the part marketing sourced, and its share in percent (`null` with no pipeline). */
export function pipelineShare(d: PipelineContributionData): {
  total: number;
  sourced: number;
  other: number;
  share: number | null;
} {
  const marketing = new Set(d.sources.filter((s) => s.marketing).map((s) => s.id));
  const total = sum(d.deals.map((x) => x.value));
  const sourced = sum(d.deals.filter((x) => marketing.has(x.source)).map((x) => x.value));
  return { total, sourced, other: total - sourced, share: total > 0 ? (sourced / total) * 100 : null };
}

const monthShare = (h: { total: number; sourced: number }): number | null =>
  h.total > 0 ? (h.sourced / h.total) * 100 : null;
const tenth = (v: number | null): number | null => (v === null ? null : Math.round(v * 10) / 10);

/** Open pipeline by source, the biggest first. */
export function bySource(d: PipelineContributionData) {
  return d.sources
    .map((s) => {
      const deals = d.deals.filter((x) => x.source === s.id);
      return { ...s, value: sum(deals.map((x) => x.value)), deals };
    })
    .filter((s) => s.deals.length > 0)
    .sort(by((s) => s.value));
}

/**
 * Pipeline contribution: share of the open pipeline sourced by marketing, against target.
 * Attention: `act` when the share is 15 points or more under the target; `watch` when it is 5 points or more under;
 * else `calm`. With no open pipeline the card is calm.
 */
export const pipeline = defineExecCard<PipelineContributionData>({
  id: 'cmo.pipeline',
  persona: 'cmo',
  title: 'Pipeline contribution',
  question: 'How much of the sales pipeline did marketing source?',
  sources: ['crm', 'promises'],
  emptyText: 'The share of the open pipeline that marketing sourced will show here. Connect a CRM.',
  attention(d) {
    const { share } = pipelineShare(d);
    if (share === null) return 'calm';
    const under = d.targetShare - share;
    return under >= 15 ? 'act' : under >= 5 ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'share-vs-target',
      label: 'Share against target',
      kinds: { a: 'target', b: 'stat' },
      a(d) {
        const p = pipelineShare(d);
        const share = tenth(p.share);
        const won = d.won.filter((w) => d.sources.find((s) => s.id === w.source)?.marketing);
        return {
          kind: 'target',
          segments:
            share === null
              ? []
              : [
                  {
                    label: 'Sourced by marketing',
                    value: share,
                    tone: d.targetShare - share >= 15 ? 'crit' : d.targetShare - share >= 5 ? 'warn' : 'accent',
                  },
                ],
          target: Math.max(0, d.targetShare),
          targetLabel: 'Target share',
          unit: 'percent',
          max: 100,
          caption: won.length
            ? say`${percent(share)} of ${money(p.total, d.currency)} open pipeline. ${money(sum(won.map((w) => w.value)), d.currency)} sourced by marketing closed this month.`
            : say`${percent(share)} of ${money(p.total, d.currency)} open pipeline, against a target of ${percent(d.targetShare)}.`,
        };
      },
      b(d) {
        const p = pipelineShare(d);
        const last = d.history[d.history.length - 1];
        const lastShare = last ? monthShare(last) : null;
        const under = p.share === null ? 0 : d.targetShare - p.share;
        return {
          kind: 'stat',
          value: percent(tenth(p.share)),
          label: 'Of open pipeline sourced by marketing',
          tone: under >= 15 ? 'crit' : under >= 5 ? 'warn' : 'neutral',
          delta: {
            value: p.share === null || lastShare === null ? null : Math.round((p.share - lastShare) * 10) / 10,
            unit: 'percent',
            points: true,
            goodWhen: 'up',
            label: 'vs last month',
          },
          target:
            p.share === null
              ? undefined
              : { value: Math.round(p.share), target: d.targetShare, unit: 'percent', label: 'Target' },
          note: say`${money(p.sourced, d.currency)} of ${money(p.total, d.currency)}.`,
        };
      },
    },
    {
      id: 'by-source',
      label: 'By where the deal came from',
      kinds: { a: 'ranked', b: 'stacked' },
      a(d) {
        const rows = bySource(d);
        const top = Math.max(...rows.map((r) => r.value), 0);
        return {
          kind: 'ranked',
          total: money(sum(rows.map((r) => r.value)), d.currency),
          totalLabel: 'Open pipeline',
          rows: rows.map((r) => ({
            id: r.id,
            label: r.label,
            value: money(r.value, d.currency),
            sub: say`${count(r.deals.length)} ${plural(r.deals.length, 'deal', 'deals')}`,
            share: shareOf(r.value, top),
            status: r.marketing ? 'Marketing' : undefined,
          })),
        };
      },
      b(d) {
        const marketing = new Set(d.sources.filter((s) => s.marketing).map((s) => s.id));
        return {
          kind: 'stacked',
          bars: d.stages.map((stage) => {
            const deals = d.deals.filter((x) => x.stage === stage);
            const mine = sum(deals.filter((x) => marketing.has(x.source)).map((x) => x.value));
            return { label: stage, values: [mine, sum(deals.map((x) => x.value)) - mine] };
          }),
          legend: [
            { label: 'Sourced by marketing', tone: 'accent' },
            { label: 'Other sources', tone: 'muted' },
          ],
          unit: 'money',
          currency: d.currency,
        };
      },
    },
    {
      id: 'month-by-month',
      label: 'Share, month by month',
      kinds: { a: 'series', b: 'table' },
      a(d) {
        const p = pipelineShare(d);
        const points = [
          ...d.history.map((h) => ({ at: h.at, v: tenth(monthShare(h)) })),
          { at: d.today, v: tenth(p.share) },
        ];
        return {
          kind: 'series',
          series: [{ label: 'Sourced by marketing', values: points.map((x) => x.v), partial: true }],
          plan: { label: 'Target', values: points.map(() => d.targetShare) },
          unit: 'percent',
          x: points.map((x) => x.at),
        };
      },
      b(d) {
        const p = pipelineShare(d);
        const rows = [
          ...d.history.map((h) => ({ label: h.label, total: h.total, sourced: h.sourced, share: monthShare(h) })),
          { label: 'Now', total: p.total, sourced: p.sourced, share: p.share },
        ].slice(-6);
        return {
          kind: 'table',
          columns: [
            { label: 'Month' },
            { label: 'Open pipeline', align: 'end' },
            { label: 'Sourced', align: 'end' },
            { label: 'Share', align: 'end' },
          ],
          rows: rows.map((r) => [
            r.label,
            money(r.total, d.currency),
            money(r.sourced, d.currency),
            {
              value: percent(tenth(r.share)),
              tone:
                r.share === null
                  ? 'neutral'
                  : d.targetShare - r.share >= 15
                    ? 'crit'
                    : d.targetShare - r.share >= 5
                      ? 'warn'
                      : 'neutral',
            },
          ]),
        };
      },
    },
    {
      id: 'deals-and-promises',
      label: 'Deals and promises behind it',
      kinds: { a: 'promises', b: 'timeline' },
      a(d) {
        const view = promisesView(d.promises, 'the sourced pipeline', d.currency);
        return view;
      },
      b(d) {
        const marketing = new Set(d.sources.filter((s) => s.marketing).map((s) => s.id));
        const deals = d.deals.filter((x) => marketing.has(x.source)).sort((a, b) => a.closeAt - b.closeAt);
        const start = d.today - 2 * DAY;
        const end = Math.max(d.today + 14 * DAY, ...deals.map((x) => x.closeAt + 3 * DAY));
        return {
          kind: 'timeline',
          start,
          end,
          today: d.today,
          lanes: deals.map((x): Lane => ({
            id: x.id,
            label: x.name,
            sub: say`${money(x.value, d.currency)}, ${x.stage.toLowerCase()}`,
            bars: [
              {
                start: x.closeAt,
                end: x.closeAt,
                tone: x.stalled ? 'crit' : 'neutral',
                label: x.stalled ? 'Stalled' : 'Expected close',
              },
            ],
          })),
        };
      },
    },
  ],
});

/** The marketing chief's cards, in the order of the brief. */
export const CMO_CARDS: AnyExecCardSpec[] = [funnel, cac, calendar, pipeline];

/**
 * The marketing chief's headline (JK-76): the share of the open pipeline marketing sourced, from the pipeline card's
 * data. `crit` 15 points or more under the target, `warn` 5 points or more under, as the card's own rule.
 */
export const CMO_HEADLINE = defineExecHeadline(pipeline, {
  label: 'Pipeline marketing sourced',
  unit: 'percent',
  goodWhen: 'up',
  read(d) {
    const { share } = pipelineShare(d);
    const under = share === null ? 0 : d.targetShare - share;
    const tone: Tone = under >= 15 ? 'crit' : under >= 5 ? 'warn' : 'neutral';
    return {
      value: share === null ? null : Math.round(share * 10) / 10,
      tone,
      target: d.targetShare,
      targetLabel: 'Target',
    };
  },
});
