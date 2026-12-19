// The chief financial officer's five cards. This file is the worked example for every persona (docs/exec-cards.md):
// per card, a typed and source-agnostic data schema, an attention rule with its thresholds, and four takes with two
// treatments each. Plain data and pure functions: no JSX, no provider names, no clock, no formatted numbers.
import { count, date, days, money, monthYear, months, percent, ratio, say, shareOf, sum } from '../format';
import { defineExecCard, defineExecHeadline } from '../spec';
import type { AnyExecCardSpec, PromiseStatus, RankedRowData, Tone, Who } from '../types';

const DAY = 86_400_000;
/** Average length of a month in days, to turn months of runway into a date. */
const MONTH_DAYS = 30.44;

const by =
  <T>(key: (x: T) => number) =>
  (a: T, b: T) =>
    key(b) - key(a);
const first = (name: string): string => name.split(/\s+/)[0] ?? name;

// =============================================================================================== cfo.runway

/** Input of `cfo.runway`. A host fills it from its bank balance and its spend records. */
export interface RunwayData {
  /** Cash in the bank now. */
  cash: number;
  /** Net burn a month at today's commitments (spend less revenue collected). Zero or less means cash is growing. */
  burn: number;
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** The same two numbers a month ago. */
  lastMonth: { cash: number; burn: number };
  /** Months of cash the board wants kept in hand. */
  floorMonths: number;
  /** When the figures were read, epoch ms. */
  today: number;
  /** Recent months, oldest first, the current month last (at its current rate). */
  history: Array<{
    /** Name of the month as the host writes it ("Dec"). */
    label: string;
    /** A day in the month, epoch ms (UTC). */
    t: number;
    /** Cash at the end of the month (now, for the current one). */
    cash: number;
    /** Net burn of the month. */
    burn: number;
    /** Gross spend of the month by category, in the order of `burnCategories`. */
    parts: number[];
  }>;
  /** Names of the spend categories of `history[].parts`. */
  burnCategories: string[];
  /** What moved the runway since last month: a change to the monthly burn, or a one-off change to cash. */
  changes: Array<{
    /** Stable id. */
    id: string;
    /** What happened, in a few words ("Four engineers approved"). */
    label: string;
    /** Change to the net burn a month (positive burns more). */
    burnDelta?: number;
    /** One-off change to cash (positive adds cash). */
    cashDelta?: number;
  }>;
}

/** Months of cash at a burn. `null` when nothing is burning. */
export function runwayMonths(cash: number, burn: number): number | null {
  return burn > 0 && Number.isFinite(cash) ? cash / burn : null;
}

/** What one change is worth in months of runway, holding everything else as it is today. */
export function runwayEffect(d: RunwayData, c: RunwayData['changes'][number]): number {
  const now = runwayMonths(d.cash, d.burn);
  if (now === null) return 0;
  const withoutBurn = runwayMonths(d.cash, d.burn - (c.burnDelta ?? 0));
  const burnPart = c.burnDelta && withoutBurn !== null ? now - withoutBurn : 0;
  return burnPart + (c.cashDelta ?? 0) / d.burn;
}

const cashOut = (today: number, m: number | null): number | null => (m === null ? null : today + m * MONTH_DAYS * DAY);
const runwayTone = (m: number | null, floor: number): Tone =>
  m === null ? 'good' : m < 12 ? 'crit' : m < floor ? 'warn' : 'neutral';

/**
 * Runway: months of cash at the current burn, and what changed it.
 * Attention: `act` under 12 months, or when it fell 3 months or more since last month; `watch` under the board's floor
 * (`floorMonths`), or when it fell 1.5 months or more; else `calm`.
 */
export const runway = defineExecCard<RunwayData>({
  id: 'cfo.runway',
  persona: 'cfo',
  title: 'Runway',
  question: 'How many months of cash do we have left, and what is changing it?',
  sources: ['bank', 'spend'],
  emptyText: 'Months of cash left at the current burn will show here. Connect a bank account and a spend source.',
  attention(d) {
    const m = runwayMonths(d.cash, d.burn);
    const last = runwayMonths(d.lastMonth.cash, d.lastMonth.burn);
    if (m === null) return 'calm';
    const fell = last === null ? 0 : last - m;
    if (m < 12 || fell >= 3) return 'act';
    if (m < d.floorMonths || fell >= 1.5) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'months-left',
      label: 'Months of cash left',
      kinds: { a: 'stat', b: 'target' },
      a(d) {
        const m = runwayMonths(d.cash, d.burn);
        const last = runwayMonths(d.lastMonth.cash, d.lastMonth.burn);
        return {
          kind: 'stat',
          value: months(m),
          label: 'At the current burn',
          tone: runwayTone(m, d.floorMonths),
          delta: {
            value: m === null || last === null ? null : m - last,
            unit: 'months',
            goodWhen: 'up',
            label: 'vs last month',
          },
          spark: d.history.flatMap((h) => runwayMonths(h.cash, h.burn) ?? []),
          note:
            m === null
              ? say`Cash is growing: ${money(d.cash, d.currency)} in the bank and nothing burning.`
              : say`${money(d.cash, d.currency)} in the bank, burning ${money(d.burn, d.currency)} a month.`,
        };
      },
      b(d) {
        const m = runwayMonths(d.cash, d.burn);
        const tone = runwayTone(m, d.floorMonths);
        return {
          kind: 'target',
          segments: m === null ? [] : [{ label: 'Cash left', value: m, tone: tone === 'neutral' ? 'accent' : tone }],
          target: d.floorMonths,
          targetLabel: 'Board floor',
          unit: 'months',
          max: Math.max(24, (m ?? 0) * 1.1, d.floorMonths * 1.2),
          caption: say`Cash runs out ${monthYear(cashOut(d.today, m))} at ${money(d.burn, d.currency)} a month.`,
        };
      },
    },
    {
      id: 'burn-trend',
      label: 'Burn, month by month',
      kinds: { a: 'series', b: 'stacked' },
      a: (d) => ({
        kind: 'series',
        series: [{ label: 'Net burn', values: d.history.map((h) => h.burn), partial: true }],
        unit: 'money',
        currency: d.currency,
        x: d.history.map((h) => h.t),
      }),
      b: (d) => ({
        kind: 'stacked',
        bars: d.history.slice(-3).map((h) => ({ label: h.label, values: h.parts })),
        legend: d.burnCategories.map((label) => ({ label })),
        unit: 'money',
        currency: d.currency,
      }),
    },
    {
      id: 'change-and-cause',
      label: 'Change since last month, and why',
      kinds: { a: 'ranked', b: 'split' },
      a(d) {
        const m = runwayMonths(d.cash, d.burn);
        const last = runwayMonths(d.lastMonth.cash, d.lastMonth.burn);
        const effects = d.changes.map((c) => ({ c, e: runwayEffect(d, c) })).sort(by((x) => Math.abs(x.e)));
        const top = Math.max(...effects.map((x) => Math.abs(x.e)), 0);
        return {
          kind: 'ranked',
          total: months(m === null || last === null ? null : m - last),
          totalLabel: 'Runway since last month',
          rows: effects.map(({ c, e }) => ({
            id: c.id,
            label: c.label,
            value: months(Math.round(e * 10) / 10),
            sub: c.burnDelta
              ? say`${money(Math.abs(c.burnDelta), d.currency)} a month ${c.burnDelta > 0 ? 'more' : 'less'} burn`
              : say`${money(Math.abs(c.cashDelta ?? 0), d.currency)} ${(c.cashDelta ?? 0) >= 0 ? 'in' : 'out'}, once`,
            share: shareOf(Math.abs(e), top),
            tone: e < -0.05 ? 'crit' : e > 0.05 ? 'good' : 'neutral',
          })),
        };
      },
      b(d) {
        const m = runwayMonths(d.cash, d.burn);
        const last = runwayMonths(d.lastMonth.cash, d.lastMonth.burn);
        const cause = d.changes.map((c) => ({ c, e: runwayEffect(d, c) })).sort(by((x) => Math.abs(x.e)))[0];
        return {
          kind: 'split',
          parts: [
            {
              kind: 'stat',
              value: months(last),
              label: 'A month ago',
              note: say`${money(d.lastMonth.burn, d.currency)} a month.`,
            },
            {
              kind: 'stat',
              value: months(m),
              label: 'Now',
              tone: runwayTone(m, d.floorMonths),
              delta: { value: m === null || last === null ? null : m - last, unit: 'months', goodWhen: 'up' },
              note: cause ? say`Mostly: ${cause.c.label.toLowerCase()}.` : say`${money(d.burn, d.currency)} a month.`,
            },
          ],
        };
      },
    },
    {
      id: 'cash-out-date',
      label: 'When the cash runs out',
      kinds: { a: 'stat', b: 'timeline' },
      a(d) {
        const m = runwayMonths(d.cash, d.burn);
        const last = runwayMonths(d.lastMonth.cash, d.lastMonth.burn);
        return {
          kind: 'stat',
          value: monthYear(cashOut(d.today, m)),
          label: 'Cash runs out',
          tone: runwayTone(m, d.floorMonths),
          // a change to a date is said in words that fit a date, not as a signed number under it
          note:
            m === null
              ? 'Nothing is burning, so there is no date.'
              : last === null || Math.abs(m - last) < 0.05
                ? say`${months(m)} from now, at ${money(d.burn, d.currency)} a month. The board wants ${months(d.floorMonths)} in hand.`
                : say`${months(Math.abs(m - last))} ${m < last ? 'sooner' : 'later'} than it stood a month ago: ${months(m)} from now, at ${money(d.burn, d.currency)} a month. The board wants ${months(d.floorMonths)} in hand.`,
        };
      },
      b(d) {
        const m = runwayMonths(d.cash, d.burn);
        const last = runwayMonths(d.lastMonth.cash, d.lastMonth.burn);
        const end = cashOut(d.today, m);
        const lastEnd = cashOut(d.today, last);
        const floorEnd = d.today + d.floorMonths * MONTH_DAYS * DAY;
        const far = Math.max(end ?? 0, lastEnd ?? 0, floorEnd) + 45 * DAY;
        return {
          kind: 'timeline',
          start: d.today,
          end: far,
          today: d.today,
          lanes: [
            ...(end === null
              ? []
              : [
                  {
                    id: 'now',
                    label: 'At today’s burn',
                    sub: say`until ${monthYear(end)}`,
                    bars: [{ start: d.today, end, tone: runwayTone(m, d.floorMonths), label: 'cash lasts' }],
                  },
                ]),
            ...(lastEnd === null
              ? []
              : [
                  {
                    id: 'last',
                    label: 'At last month’s burn',
                    sub: say`until ${monthYear(lastEnd)}`,
                    bars: [{ start: d.today, end: lastEnd, tone: 'neutral' as const, label: 'cash would last' }],
                  },
                ]),
            {
              id: 'floor',
              label: 'Board floor',
              sub: say`${months(d.floorMonths)} in hand`,
              bars: [{ start: floorEnd, end: floorEnd, tone: 'neutral' as const, label: 'cash should last to here' }],
            },
          ],
        };
      },
    },
  ],
});

// =============================================================================================== cfo.spend

/** Input of `cfo.spend`. A host fills it from its spend source: card and bill payments by category and day. */
export interface UnusualSpendData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** The days of the month so far, epoch ms (noon in the host's zone is safest), oldest first. */
  days: number[];
  /** Spend categories. */
  categories: Array<{
    /** Stable id. */
    id: string;
    /** Name ("Cloud", "AI inference"). */
    label: string;
    /** Spend on each day of `days`. */
    daily: number[];
    /** Normal spend a day (the host's trailing average). */
    usualPerDay: number;
    /** The vendor with the most spend in the category this month. */
    topVendor?: { name: string; spent: number; usual: number };
  }>;
  /** How far over normal still counts as normal: 1.25 is 25% over. */
  band: number;
  /** Smallest overspend worth a signal, so a small category cannot ring the bell. Default 2,000. */
  floor?: number;
}

interface SpendRow {
  id: string;
  label: string;
  spent: number;
  usual: number;
  over: number;
  times: number;
  daily: number[];
  topVendor?: { name: string; spent: number; usual: number };
}

/** Each category with its spend so far, its usual level by now, the overspend and the multiple. Worst multiple first. */
export function spendRows(d: UnusualSpendData): SpendRow[] {
  return d.categories
    .map((c) => {
      const spent = sum(c.daily);
      const usual = c.usualPerDay * d.days.length;
      return {
        id: c.id,
        label: c.label,
        spent,
        usual,
        over: spent - usual,
        times: usual > 0 ? spent / usual : 0,
        daily: c.daily,
        topVendor: c.topVendor,
      };
    })
    .sort(by((r) => r.times));
}

const spendTone = (r: SpendRow, d: UnusualSpendData): Tone => {
  if (r.over < (d.floor ?? 2000)) return 'neutral';
  return r.times >= 2 ? 'crit' : r.times > d.band ? 'warn' : 'neutral';
};

/**
 * Unusual spend: categories that rose above their normal level.
 * Attention: `act` when a category is at twice its usual level or more, or the total is 15% over, and the latest day
 * is still over the band (the spike is still running); `watch` when a category is over the band (`band`, 1.25 by
 * default in the fixtures), or the total is 5% over, or a spike has stopped but still weighs on the month; else
 * `calm`. A category counts only once it is over by `floor` (2,000) or more.
 */
export const spend = defineExecCard<UnusualSpendData>({
  id: 'cfo.spend',
  persona: 'cfo',
  title: 'Unusual spend',
  question: 'What spiked this month?',
  sources: ['spend'],
  emptyText: 'Categories that rise above their normal level will show here. Connect a spend source.',
  attention(d) {
    const rows = spendRows(d);
    if (!rows.length) return 'calm';
    const total = sum(rows.map((r) => r.spent));
    const usual = sum(rows.map((r) => r.usual));
    const tones = rows.map((r) => spendTone(r, d));
    const over = usual > 0 ? total / usual : 1;
    // a spike that stopped (its category's latest day is back inside the band) no longer needs action
    const running = rows.some(
      (r, i) =>
        tones[i] === 'crit' &&
        r.daily.length > 0 &&
        r.usual > 0 &&
        (r.daily[r.daily.length - 1] ?? 0) > (r.usual / r.daily.length) * d.band,
    );
    const lastDay = d.categories.reduce((a, c) => a + (c.daily[c.daily.length - 1] ?? 0), 0);
    const lastUsual = d.categories.reduce((a, c) => a + c.usualPerDay, 0);
    if (running || (over >= 1.15 && lastUsual > 0 && lastDay / lastUsual >= 1.05)) return 'act';
    if (tones.includes('crit') || tones.includes('warn') || over >= 1.05) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'above-normal',
      label: 'Against each category’s normal',
      kinds: { a: 'ranked', b: 'stacked' },
      a(d) {
        const rows = spendRows(d).slice(0, 6);
        const top = Math.max(...rows.flatMap((r) => [r.spent, r.usual]), 0);
        return {
          kind: 'ranked',
          rows: rows.map((r) => {
            const tone = spendTone(r, d);
            return {
              id: r.id,
              label: r.label,
              value: money(r.spent, d.currency),
              sub:
                tone === 'neutral'
                  ? say`Usual by now: ${money(r.usual, d.currency)}`
                  : say`${ratio(r.times)} its usual ${money(r.usual, d.currency)}`,
              share: shareOf(r.spent, top),
              mark: shareOf(r.usual, top),
              tone,
              status: tone === 'neutral' ? undefined : 'Above normal',
            };
          }),
        };
      },
      b(d) {
        const rows = spendRows(d).sort(by((r) => r.spent));
        const head = rows.slice(0, 5);
        const rest = rows.slice(5);
        const cols = [
          ...head,
          ...(rest.length
            ? [{ label: 'Other', spent: sum(rest.map((r) => r.spent)), usual: sum(rest.map((r) => r.usual)) }]
            : []),
        ];
        return {
          kind: 'stacked',
          bars: [
            { label: 'This month so far', values: cols.map((c) => c.spent) },
            { label: 'Usual by now', values: cols.map((c) => c.usual) },
          ],
          legend: cols.map((c) => ({ label: c.label })),
          unit: 'money',
          currency: d.currency,
        };
      },
    },
    {
      id: 'top-over',
      label: 'Top three by dollars over',
      kinds: { a: 'ranked', b: 'stat' },
      a(d) {
        const rows = spendRows(d)
          .sort(by((r) => r.over))
          .slice(0, 3);
        const top = Math.max(...rows.map((r) => Math.abs(r.over)), 0);
        return {
          kind: 'ranked',
          rows: rows.map((r) => ({
            id: r.id,
            label: r.label,
            value: money(Math.round(r.over), d.currency),
            sub: say`${money(r.spent, d.currency)} against a usual ${money(r.usual, d.currency)}`,
            share: shareOf(Math.max(0, r.over), top),
            tone: spendTone(r, d),
          })),
        };
      },
      b(d) {
        const rows = spendRows(d).sort(by((r) => r.over));
        const over = sum(rows.map((r) => Math.max(0, r.over)));
        const usual = sum(rows.map((r) => r.usual));
        const worst = rows[0];
        const tones = rows.map((r) => spendTone(r, d));
        return {
          kind: 'stat',
          value: money(rows.length ? Math.round(over) : null, d.currency),
          label: 'Over normal this month',
          tone: tones.includes('crit') ? 'crit' : tones.includes('warn') ? 'warn' : 'neutral',
          delta: {
            value: usual > 0 ? (over / usual) * 100 : null,
            unit: 'percent',
            goodWhen: 'down',
            label: 'over the usual',
          },
          note:
            worst && worst.over > 0
              ? say`Mostly ${worst.label}: ${money(Math.round(worst.over), d.currency)} over, ${ratio(worst.times)} its usual.`
              : 'Every category is at or under its normal level.',
        };
      },
    },
    {
      id: 'month-vs-normal',
      label: 'Month to date against normal',
      kinds: { a: 'series', b: 'target' },
      a(d) {
        let spent = 0;
        let usual = 0;
        const perDay = sum(d.categories.map((c) => c.usualPerDay));
        const actual: number[] = [];
        const normal: number[] = [];
        d.days.forEach((_, i) => {
          spent += sum(d.categories.map((c) => c.daily[i] ?? 0));
          usual += perDay;
          actual.push(Math.round(spent));
          normal.push(Math.round(usual));
        });
        return {
          kind: 'series',
          series: [{ label: 'Spent', values: actual }],
          plan: { label: 'Usual', values: normal },
          unit: 'money',
          currency: d.currency,
          x: d.days,
        };
      },
      b(d) {
        const rows = spendRows(d);
        const usual = sum(rows.map((r) => r.usual));
        const total = sum(rows.map((r) => r.spent));
        const hot = rows.filter((r) => spendTone(r, d) !== 'neutral');
        const calm = rows.filter((r) => spendTone(r, d) === 'neutral');
        return {
          kind: 'target',
          segments: [
            ...(calm.length
              ? [{ label: 'At normal levels', value: sum(calm.map((r) => r.spent)), tone: 'accent' as const }]
              : []),
            ...hot.map((r) => ({ label: r.label, value: r.spent, tone: spendTone(r, d) })),
          ],
          target: usual,
          targetLabel: 'Usual by now',
          unit: 'money',
          currency: d.currency,
          caption:
            total >= usual
              ? say`${money(Math.round(total - usual), d.currency)} over the usual, ${count(d.days.length)} days in.`
              : say`${money(Math.round(usual - total), d.currency)} under the usual, ${count(d.days.length)} days in.`,
        };
      },
    },
    {
      id: 'vendor-behind',
      label: 'The vendor behind the spike',
      kinds: { a: 'table', b: 'heat' },
      a(d) {
        const rows = spendRows(d)
          .filter((r) => r.topVendor)
          .sort(by((r) => r.topVendor!.spent - r.topVendor!.usual))
          .slice(0, 6);
        return {
          kind: 'table',
          columns: [
            { label: 'Vendor' },
            { label: 'Category' },
            { label: 'This month', align: 'end' },
            { label: 'Usual', align: 'end' },
          ],
          rows: rows.map((r) => [
            r.topVendor!.name,
            r.label,
            { value: money(r.topVendor!.spent, d.currency), tone: spendTone(r, d) },
            money(r.topVendor!.usual, d.currency),
          ]),
        };
      },
      b(d) {
        const worst = spendRows(d)[0];
        if (!worst) return { kind: 'heat', cells: [], scale: 'sequential' };
        const peak = Math.max(...worst.daily, 0);
        const day = d.days[worst.daily.indexOf(peak)];
        return {
          kind: 'heat',
          scale: 'sequential',
          columns: Math.min(worst.daily.length, 16),
          unit: 'money',
          currency: d.currency,
          cells: worst.daily.map((v, i) => ({ at: d.days[i], value: v })),
          caption: worst.topVendor
            ? say`${worst.label} by day. The peak is ${money(peak, d.currency)} on ${date(day ?? null)}, mostly ${worst.topVendor.name}.`
            : say`${worst.label} by day. The peak is ${money(peak, d.currency)} on ${date(day ?? null)}.`,
        };
      },
    },
  ],
});

// =============================================================================================== cfo.revenue

/** Input of `cfo.revenue`. A host fills it from its billing source and its forecast. */
export interface RevenueData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** Every day of the month, epoch ms (noon in the host's zone is safest). */
  days: number[];
  /** Revenue booked so far, cumulative, one value per day; `null` for the days that have not happened. */
  actual: Array<number | null>;
  /** The plan, cumulative, one value per day. The last value is the month's plan. */
  plan: number[];
  /** Revenue lines, with what each has booked and its plan to date. */
  lines: Array<{ id: string; label: string; actual: number; plan: number }>;
  /** Where the host's forecast says the month ends. */
  projected: number;
  /** Open promises that add revenue this month if kept. */
  committed: Array<{ id: string; label: string; amount: number }>;
}

/** Where the month stands today: booked, plan to date, the gap in dollars and in percent, and the month's plan. */
export function revenueToDate(d: RevenueData) {
  let i = -1;
  d.actual.forEach((v, k) => {
    if (v !== null && Number.isFinite(v)) i = k;
  });
  const booked = i < 0 ? null : (d.actual[i] as number);
  const planToDate = i < 0 ? null : (d.plan[i] ?? null);
  const gap = booked === null || planToDate === null ? null : booked - planToDate;
  const gapPct = gap === null || !planToDate ? null : (gap / planToDate) * 100;
  return { index: i, booked, planToDate, gap, gapPct, monthPlan: d.plan[d.plan.length - 1] ?? 0 };
}

const gapTone = (pct: number | null): Tone =>
  pct === null ? 'neutral' : pct <= -10 ? 'crit' : pct <= -5 ? 'warn' : 'neutral';

/**
 * Revenue vs. forecast: this month's revenue against plan, with the gap in dollars.
 * Attention: `act` when booked revenue is 10% or more behind plan to date; `watch` at 5% or more behind; else `calm`.
 */
export const revenue = defineExecCard<RevenueData>({
  id: 'cfo.revenue',
  persona: 'cfo',
  title: 'Revenue vs. forecast',
  question: 'Is this month’s revenue on plan, and how big is the gap?',
  sources: ['billing', 'forecast'],
  emptyText: 'This month’s revenue against plan will show here. Connect a billing source and a forecast.',
  attention: (d) => {
    const tone = gapTone(revenueToDate(d).gapPct);
    return tone === 'crit' ? 'act' : tone === 'warn' ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'gap',
      label: 'The gap to plan, in dollars',
      kinds: { a: 'target', b: 'stat' },
      a(d) {
        const s = revenueToDate(d);
        const tone = gapTone(s.gapPct);
        return {
          kind: 'target',
          segments:
            s.booked === null ? [] : [{ label: 'Booked', value: s.booked, tone: tone === 'neutral' ? 'accent' : tone }],
          target: s.planToDate ?? 0,
          targetLabel: 'Plan to date',
          unit: 'money',
          currency: d.currency,
          caption:
            s.gap === null
              ? undefined
              : s.gap < 0
                ? say`${money(Math.abs(s.gap), d.currency)} behind plan to date, on a month plan of ${money(s.monthPlan, d.currency)}.`
                : say`${money(s.gap, d.currency)} ahead of plan to date, on a month plan of ${money(s.monthPlan, d.currency)}.`,
        };
      },
      b(d) {
        const s = revenueToDate(d);
        return {
          kind: 'stat',
          value: money(s.gap === null ? null : Math.abs(s.gap), d.currency),
          label: s.gap !== null && s.gap < 0 ? 'Behind plan to date' : 'Ahead of plan to date',
          tone: gapTone(s.gapPct),
          delta: { value: s.gapPct, unit: 'percent', goodWhen: 'up', label: 'against plan' },
          spark: d.actual.flatMap((v, i) => (v === null ? [] : [v - (d.plan[i] ?? 0)])),
          note:
            s.booked === null
              ? undefined
              : say`${money(s.booked, d.currency)} booked against ${money(s.planToDate, d.currency)} planned by today.`,
        };
      },
    },
    {
      id: 'cumulative',
      label: 'Booked against plan, day by day',
      kinds: { a: 'series', b: 'table' },
      a: (d) => ({
        kind: 'series',
        series: [{ label: 'Booked', values: d.actual }],
        plan: { label: 'Plan', values: d.plan },
        unit: 'money',
        currency: d.currency,
        x: d.days,
      }),
      b(d) {
        const s = revenueToDate(d);
        const ends: number[] = [];
        for (let i = 6; i <= s.index; i += 7) ends.push(i);
        if (s.index >= 0 && ends[ends.length - 1] !== s.index) ends.push(s.index);
        return {
          kind: 'table',
          columns: [
            { label: 'Through' },
            { label: 'Booked', align: 'end' },
            { label: 'Plan', align: 'end' },
            { label: 'Gap', align: 'end' },
          ],
          rows: ends.map((i) => {
            const gap = (d.actual[i] ?? 0) - (d.plan[i] ?? 0);
            const pct = d.plan[i] ? (gap / (d.plan[i] as number)) * 100 : null;
            return [
              date(d.days[i] ?? null),
              money(d.actual[i] ?? null, d.currency),
              money(d.plan[i] ?? null, d.currency),
              { value: money(Math.round(gap), d.currency), tone: gapTone(pct) },
            ];
          }),
        };
      },
    },
    {
      id: 'by-line',
      label: 'By revenue line',
      kinds: { a: 'ranked', b: 'stacked' },
      a(d) {
        const top = Math.max(...d.lines.flatMap((l) => [l.actual, l.plan]), 0);
        return {
          kind: 'ranked',
          rows: [...d.lines].sort(by((l) => l.actual)).map((l): RankedRowData => {
            const tone = gapTone(l.plan ? ((l.actual - l.plan) / l.plan) * 100 : null);
            return {
              id: l.id,
              label: l.label,
              value: money(l.actual, d.currency),
              sub: say`${money(l.plan, d.currency)} planned by today`,
              share: shareOf(l.actual, top),
              mark: shareOf(l.plan, top),
              tone,
              status: tone === 'neutral' ? undefined : 'Behind',
            };
          }),
        };
      },
      b: (d) => ({
        kind: 'stacked',
        bars: [
          { label: 'Booked', values: d.lines.map((l) => l.actual) },
          { label: 'Plan to date', values: d.lines.map((l) => l.plan) },
        ],
        legend: d.lines.map((l) => ({ label: l.label })),
        unit: 'money',
        currency: d.currency,
      }),
    },
    {
      id: 'projected',
      label: 'Where the month will end',
      kinds: { a: 'stat', b: 'target' },
      a(d) {
        const s = revenueToDate(d);
        const promised = sum(d.committed.map((c) => c.amount));
        const pct = s.monthPlan ? ((d.projected - s.monthPlan) / s.monthPlan) * 100 : null;
        return {
          kind: 'stat',
          value: money(s.booked === null ? null : d.projected, d.currency),
          label: 'Projected month end',
          tone: gapTone(pct),
          delta: { value: pct, unit: 'percent', goodWhen: 'up', label: 'against plan' },
          target: { value: d.projected, target: s.monthPlan, unit: 'money', currency: d.currency, label: 'Plan' },
          note: d.committed.length
            ? say`Counts on ${count(d.committed.length)} open ${d.committed.length === 1 ? 'promise' : 'promises'} worth ${money(promised, d.currency)}.`
            : 'No open promise is counted in this.',
        };
      },
      b(d) {
        const s = revenueToDate(d);
        const booked = s.booked ?? 0;
        const promised = sum(d.committed.map((c) => c.amount));
        const rest = Math.max(0, d.projected - booked - promised);
        return {
          kind: 'target',
          segments:
            s.booked === null
              ? []
              : [
                  { label: 'Booked', value: booked, tone: 'accent' },
                  ...(promised > 0 ? [{ label: 'Promised, not booked', value: promised, tone: 'warn' as const }] : []),
                  { label: 'Forecast for the rest', value: rest, tone: 'muted' },
                ],
          target: s.monthPlan,
          targetLabel: 'Plan',
          unit: 'money',
          currency: d.currency,
          caption:
            d.projected >= s.monthPlan
              ? say`On course to end ${money(d.projected - s.monthPlan, d.currency)} over plan.`
              : say`On course to end ${money(s.monthPlan - d.projected, d.currency)} short of plan.`,
        };
      },
    },
  ],
});

// =============================================================================================== cfo.receivables

/** Input of `cfo.receivables`. A host fills it from its billing or accounting source: invoices sent and not paid. */
export interface ReceivablesData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the list was read, epoch ms. */
  today: number;
  /** Open invoices. */
  invoices: Array<{
    /** Stable id. */
    id: string;
    /** Who owes it. */
    customer: string;
    /** How much. */
    amount: number;
    /** When it was due, epoch ms. */
    dueAt: number;
    /** Who chases it. */
    owner?: Who;
  }>;
  /** Total overdue a week ago, for the change. */
  overdueLastWeek?: number | null;
  /** Overdue total above which the card asks for a look. Default 150,000. */
  watchAbove?: number;
}

/** Days an invoice is past due (zero or less: not due yet). */
export const daysLate = (today: number, dueAt: number): number => Math.floor((today - dueAt) / DAY);

const BUCKETS = [
  { label: 'Not due', from: -Infinity, to: 0, tone: 'neutral' as Tone, segment: 'muted' as const },
  { label: 'Under 30 days', from: 1, to: 29, tone: 'neutral' as Tone, segment: 'accent' as const },
  { label: '30 to 59 days', from: 30, to: 59, tone: 'warn' as Tone, segment: 'warn' as const },
  { label: '60 days or more', from: 60, to: Infinity, tone: 'crit' as Tone, segment: 'crit' as const },
];
const bucketOf = (late: number): number => BUCKETS.findIndex((b) => late >= b.from && late <= b.to);
const lateTone = (late: number): Tone => (late <= 0 ? 'neutral' : BUCKETS[bucketOf(late)]!.tone);

/** Invoices with their days late, and the overdue ones grouped by customer, largest first. */
export function receivables(d: ReceivablesData) {
  const all = d.invoices.map((v) => ({ ...v, late: daysLate(d.today, v.dueAt) }));
  const overdue = all.filter((v) => v.late > 0);
  const byCustomer = new Map<
    string,
    { customer: string; amount: number; late: number; n: number; owner?: Who; amounts: number[] }
  >();
  for (const v of overdue) {
    const c = byCustomer.get(v.customer) ?? {
      customer: v.customer,
      amount: 0,
      late: 0,
      n: 0,
      owner: v.owner,
      amounts: BUCKETS.map(() => 0),
    };
    c.amount += v.amount;
    c.late = Math.max(c.late, v.late);
    c.n += 1;
    c.amounts[bucketOf(v.late)]! += v.amount;
    byCustomer.set(v.customer, c);
  }
  return {
    all,
    overdue,
    total: sum(overdue.map((v) => v.amount)),
    oldest: Math.max(...overdue.map((v) => v.late), 0),
    customers: [...byCustomer.values()].sort(by((c) => c.amount)),
    buckets: BUCKETS.map((b, i) => {
      const inIt = all.filter((v) => bucketOf(v.late) === i);
      return { ...b, amount: sum(inIt.map((v) => v.amount)), n: inIt.length };
    }),
  };
}

/**
 * Receivables: who owes money, how much, and for how many days.
 * Attention: `act` when an invoice is 60 days late or more; `watch` when one is 45 days late or more, or the overdue
 * total is above `watchAbove` (150,000 by default); else `calm`.
 */
export const receivablesCard = defineExecCard<ReceivablesData>({
  id: 'cfo.receivables',
  persona: 'cfo',
  title: 'Receivables',
  question: 'Who owes us money, how much, and for how long?',
  sources: ['billing', 'accounting'],
  emptyText:
    'Open invoices, with who owes them and for how long, will show here. Connect a billing or accounting source.',
  attention(d) {
    const r = receivables(d);
    if (r.oldest >= 60) return 'act';
    if (r.oldest >= 45 || r.total > (d.watchAbove ?? 150_000)) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'total-overdue',
      label: 'Total overdue',
      kinds: { a: 'stat', b: 'ranked' },
      a(d) {
        const r = receivables(d);
        return {
          kind: 'stat',
          value: money(d.invoices.length ? r.total : null, d.currency),
          label: 'Overdue',
          tone: r.oldest >= 60 ? 'crit' : r.oldest >= 45 || r.total > (d.watchAbove ?? 150_000) ? 'warn' : 'neutral',
          delta: {
            value: d.overdueLastWeek === null || d.overdueLastWeek === undefined ? null : r.total - d.overdueLastWeek,
            unit: 'money',
            currency: d.currency,
            goodWhen: 'down',
            label: 'vs last week',
          },
          note: r.overdue.length
            ? say`${count(r.overdue.length)} ${r.overdue.length === 1 ? 'invoice' : 'invoices'} from ${count(r.customers.length)} ${r.customers.length === 1 ? 'customer' : 'customers'}. The oldest is ${days(r.oldest)} late.`
            : 'Nothing is past its due date.',
        };
      },
      b(d) {
        const r = receivables(d);
        const top = Math.max(...r.buckets.map((b) => b.amount), 0);
        return {
          kind: 'ranked',
          total: money(r.total, d.currency),
          totalLabel: 'Overdue',
          rows: d.invoices.length
            ? r.buckets.slice(1).map((b) => ({
                id: b.label,
                label: b.label,
                value: money(b.amount, d.currency),
                sub: say`${count(b.n)} ${b.n === 1 ? 'invoice' : 'invoices'}`,
                share: shareOf(b.amount, top),
                tone: b.amount > 0 ? b.tone : 'neutral',
              }))
            : [],
        };
      },
    },
    {
      id: 'top-debtors',
      label: 'Who owes the most',
      kinds: { a: 'ranked', b: 'table' },
      a(d) {
        const r = receivables(d);
        const top = r.customers[0]?.amount ?? 0;
        return {
          kind: 'ranked',
          rows: r.customers.map((c) => ({
            id: c.customer,
            label: c.customer,
            value: money(c.amount, d.currency),
            sub: say`${days(c.late)} late, ${count(c.n)} ${c.n === 1 ? 'invoice' : 'invoices'}`,
            share: shareOf(c.amount, top),
            tone: lateTone(c.late),
          })),
        };
      },
      b(d) {
        const r = receivables(d);
        return {
          kind: 'table',
          columns: [
            { label: 'Customer' },
            { label: 'Overdue', align: 'end' },
            { label: 'Late', align: 'end' },
            { label: 'Chased by' },
          ],
          rows: r.customers.map((c) => [
            c.customer,
            money(c.amount, d.currency),
            { value: days(c.late), tone: lateTone(c.late) },
            c.owner ? first(c.owner.name) : '',
          ]),
        };
      },
    },
    {
      id: 'ageing',
      label: 'By how late it is',
      kinds: { a: 'stacked', b: 'heat' },
      a(d) {
        const r = receivables(d);
        return {
          kind: 'stacked',
          bars: d.invoices.length ? [{ label: 'Open invoices', values: r.buckets.map((b) => b.amount) }] : [],
          legend: BUCKETS.map((b) => ({ label: b.label, tone: b.segment })),
          unit: 'money',
          currency: d.currency,
        };
      },
      b(d) {
        const r = receivables(d);
        const rows = r.customers.slice(0, 6);
        const late = BUCKETS.slice(1);
        return {
          kind: 'heat',
          scale: 'status',
          columns: late.length,
          cols: late.map((b) => b.label),
          rows: rows.map((c) => c.customer),
          unit: 'money',
          currency: d.currency,
          cells: rows.flatMap((c) =>
            late.map((b, i) => ({ label: b.label, value: c.amounts[i + 1] ? c.amounts[i + 1]! : null, tone: b.tone })),
          ),
        };
      },
    },
    {
      id: 'longest-late',
      label: 'Late the longest',
      kinds: { a: 'timeline', b: 'ranked' },
      a(d) {
        const r = receivables(d);
        const rows = [...r.overdue].sort(by((v) => v.late)).slice(0, 6);
        const from = Math.min(...rows.map((v) => v.dueAt), d.today - 14 * DAY);
        return {
          kind: 'timeline',
          start: from - 3 * DAY,
          end: d.today + 5 * DAY,
          today: d.today,
          lanes: rows.map((v) => ({
            id: v.id,
            label: v.customer,
            sub: say`${money(v.amount, d.currency)}, ${days(v.late)} late`,
            bars: [{ start: v.dueAt, end: d.today, tone: lateTone(v.late), label: 'past due' }],
          })),
        };
      },
      b(d) {
        const r = receivables(d);
        const rows = [...r.overdue].sort(by((v) => v.late));
        return {
          kind: 'ranked',
          rows: rows.map((v) => ({
            id: v.id,
            label: v.customer,
            value: days(v.late),
            sub: say`${money(v.amount, d.currency)}, due ${date(v.dueAt)}`,
            share: shareOf(v.late, r.oldest),
            tone: lateTone(v.late),
          })),
        };
      },
    },
  ],
});

// =============================================================================================== cfo.impact

/** Input of `cfo.impact`. A host fills it from its record of promises, joined to the amounts they move. */
export interface PromiseImpactData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the list was read, epoch ms. */
  today: number;
  /** Promises that move cash: open ones, and the ones settled this week. */
  promises: Array<{
    /** Stable id. */
    id: string;
    /** What was promised. */
    text: string;
    /** Who promised. */
    owner: Who;
    /** When it is due, epoch ms. */
    due: number | null;
    /** Where it stands. */
    status: PromiseStatus;
    /** The cash it moves if kept. */
    amount: number;
    /** Who is waiting, usually a customer. */
    to?: string;
  }>;
  /** The days of the week shown (their starts, epoch ms), in order. */
  week: number[];
  /** This month's revenue plan, to size a promise against it. */
  monthPlan?: number | null;
}

const STATUS_TONE: Record<PromiseStatus, Tone> = { open: 'neutral', kept: 'good', 'at-risk': 'warn', late: 'crit' };
const STATUS_WORD: Record<PromiseStatus, string | undefined> = {
  open: undefined,
  kept: 'Kept',
  'at-risk': 'At risk',
  late: 'Late',
};
const amountOf = (p: PromiseImpactData['promises'], ...status: PromiseStatus[]): number =>
  sum(p.filter((x) => status.includes(x.status)).map((x) => x.amount));

/**
 * Promise impact: open promises that move cash, with the amount at stake.
 * Attention: `act` when a cash promise is late, or the promises at risk add up to 10% or more of the month's plan;
 * `watch` when any is at risk; else `calm`.
 */
export const impact = defineExecCard<PromiseImpactData>({
  id: 'cfo.impact',
  persona: 'cfo',
  title: 'Promise impact',
  question: 'Which open promises move cash, and how much is riding on them?',
  sources: ['promises', 'billing'],
  emptyText:
    'Promises that move cash, with the amount at stake, will show here. They come from the promise tracker and a billing source.',
  attention(d) {
    if (d.promises.some((p) => p.status === 'late')) return 'act';
    const risk = amountOf(d.promises, 'at-risk');
    if (risk > 0 && d.monthPlan && risk >= d.monthPlan * 0.1) return 'act';
    return risk > 0 || d.promises.some((p) => p.status === 'at-risk') ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'cash-promises',
      label: 'Promises that move cash',
      kinds: { a: 'promises', b: 'timeline' },
      a(d) {
        const open = d.promises.filter((p) => p.status !== 'kept');
        return {
          kind: 'promises',
          summary: d.promises.length
            ? say`${count(open.length)} open ${open.length === 1 ? 'promise moves' : 'promises move'} ${money(sum(open.map((p) => p.amount)), d.currency)}.`
            : undefined,
          rows: [...d.promises].sort(by((p) => (p.status === 'kept' ? -1 : p.amount))).map((p) => ({
            id: p.id,
            text: p.text,
            owner: p.owner,
            due: p.due,
            status: p.status,
            stake: money(p.amount, d.currency),
            stakeLabel: d.monthPlan ? say`${percent((p.amount / d.monthPlan) * 100)} of plan` : undefined,
            to: p.to,
          })),
        };
      },
      b(d) {
        const dated = d.promises.filter((p) => p.due !== null).sort((a, b) => (a.due as number) - (b.due as number));
        const last = Math.max(...dated.map((p) => p.due as number), d.today);
        const firstDay = Math.min(...dated.map((p) => p.due as number), d.week[0] ?? d.today, d.today);
        return {
          kind: 'timeline',
          start: firstDay - DAY,
          end: last + 2 * DAY,
          today: d.today,
          lanes: dated.map((p) => ({
            id: p.id,
            label: p.text,
            sub: say`${money(p.amount, d.currency)}, ${first(p.owner.name)}`,
            bars: [
              {
                start: p.due as number,
                end: p.due as number,
                tone: STATUS_TONE[p.status],
                label: STATUS_WORD[p.status] ?? 'Open',
              },
            ],
          })),
        };
      },
    },
    {
      id: 'at-stake',
      label: 'Cash riding on open promises',
      kinds: { a: 'stat', b: 'stacked' },
      a(d) {
        const open = d.promises.filter((p) => p.status !== 'kept');
        const late = open.filter((p) => p.status === 'late').length;
        const risk = open.filter((p) => p.status === 'at-risk').length;
        return {
          kind: 'stat',
          value: money(d.promises.length ? sum(open.map((p) => p.amount)) : null, d.currency),
          label: 'Riding on open promises',
          tone: late ? 'crit' : risk ? 'warn' : 'neutral',
          note: say`${count(open.length)} open: ${count(risk)} at risk, ${count(late)} late. ${money(amountOf(d.promises, 'kept'), d.currency)} kept this week.`,
        };
      },
      b: (d) => ({
        kind: 'stacked',
        bars: d.promises.length
          ? [
              {
                label: 'Still open',
                values: [
                  amountOf(d.promises, 'open'),
                  amountOf(d.promises, 'at-risk'),
                  amountOf(d.promises, 'late'),
                  0,
                ],
              },
              { label: 'Kept this week', values: [0, 0, 0, amountOf(d.promises, 'kept')] },
            ]
          : [],
        legend: [
          { label: 'On track', tone: 'accent' },
          { label: 'At risk', tone: 'warn' },
          { label: 'Late', tone: 'crit' },
          { label: 'Kept', tone: 'good' },
        ],
        unit: 'money',
        currency: d.currency,
      }),
    },
    {
      id: 'due-this-week',
      label: 'Due this week',
      kinds: { a: 'agenda', b: 'ranked' },
      a: (d) => ({
        kind: 'agenda',
        blocks: d.promises.length
          ? d.week.map((start) => ({
              id: String(start),
              at: start,
              today: d.today >= start && d.today < start + DAY,
              items: d.promises
                .filter((p) => p.due !== null && p.due >= start && p.due < start + DAY)
                .map((p) => ({
                  id: p.id,
                  title: p.text,
                  sub: say`${first(p.owner.name)}${STATUS_WORD[p.status] ? `, ${STATUS_WORD[p.status]!.toLowerCase()}` : ''}`,
                  tone: STATUS_TONE[p.status],
                  value: money(p.amount, d.currency),
                })),
            }))
          : [],
      }),
      b(d) {
        const from = d.week[0] ?? d.today;
        const to = (d.week[d.week.length - 1] ?? d.today) + DAY;
        const due = d.promises.filter((p) => p.due !== null && p.due >= from && p.due < to).sort(by((p) => p.amount));
        const top = due[0]?.amount ?? 0;
        return {
          kind: 'ranked',
          total: money(sum(due.map((p) => p.amount)), d.currency),
          totalLabel: 'Due this week',
          rows: due.map((p) => ({
            id: p.id,
            label: p.text,
            value: money(p.amount, d.currency),
            sub: say`${first(p.owner.name)}, due ${date(p.due)}`,
            share: shareOf(p.amount, top),
            tone: STATUS_TONE[p.status],
            status: STATUS_WORD[p.status],
            who: p.owner,
          })),
        };
      },
    },
    {
      id: 'late-and-delayed',
      label: 'Late and at risk',
      kinds: { a: 'promises', b: 'people' },
      a(d) {
        const off = d.promises.filter((p) => p.status === 'late' || p.status === 'at-risk');
        return {
          kind: 'promises',
          summary: !d.promises.length
            ? undefined
            : off.length
              ? say`${money(sum(off.map((p) => p.amount)), d.currency)} is late or at risk.`
              : 'Nothing that moves cash is late or at risk.',
          rows: off.sort(by((p) => (p.status === 'late' ? 1e15 : 0) + p.amount)).map((p) => ({
            id: p.id,
            text: p.text,
            owner: p.owner,
            due: p.due,
            status: p.status,
            stake: money(p.amount, d.currency),
            to: p.to,
          })),
        };
      },
      b(d) {
        const owners = new Map<string, { who: Who; late: number; risk: number; open: number; amount: number }>();
        for (const p of d.promises) {
          if (p.status === 'kept') continue;
          const o = owners.get(p.owner.id) ?? { who: p.owner, late: 0, risk: 0, open: 0, amount: 0 };
          if (p.status === 'late') o.late += 1;
          else if (p.status === 'at-risk') o.risk += 1;
          else o.open += 1;
          if (p.status !== 'open') o.amount += p.amount;
          owners.set(p.owner.id, o);
        }
        return {
          kind: 'people',
          rows: [...owners.values()].sort(by((o) => o.amount)).map((o) => ({
            who: o.who,
            tone: o.late ? 'crit' : o.risk ? 'warn' : 'neutral',
            chips: [
              ...(o.late ? [{ label: say`${count(o.late)} late`, tone: 'crit' as const }] : []),
              ...(o.risk ? [{ label: say`${count(o.risk)} at risk`, tone: 'warn' as const }] : []),
              ...(o.open ? [{ label: say`${count(o.open)} on track` }] : []),
            ],
            value: o.amount ? money(o.amount, d.currency) : undefined,
          })),
        };
      },
    },
  ],
});

/** The chief financial officer's cards, in the order of the brief. */
export const CFO_CARDS: AnyExecCardSpec[] = [runway, spend, revenue, receivablesCard, impact];

/**
 * The finance chief's headline (JK-76): months of cash, from the runway card's data. Off track as the card's own rule
 * says: `crit` under 12 months or 3 months down on last month, `warn` under the board's floor or 1.5 months down.
 */
export const CFO_HEADLINE = defineExecHeadline(runway, {
  label: 'Months of cash',
  unit: 'months',
  goodWhen: 'up',
  read(d) {
    const m = runwayMonths(d.cash, d.burn);
    const last = runwayMonths(d.lastMonth.cash, d.lastMonth.burn);
    const fell = m === null || last === null ? 0 : last - m;
    const tone: Tone =
      m === null ? 'neutral' : m < 12 || fell >= 3 ? 'crit' : m < d.floorMonths || fell >= 1.5 ? 'warn' : 'neutral';
    return { value: m, tone, target: d.floorMonths, targetLabel: 'Board floor' };
  },
});
