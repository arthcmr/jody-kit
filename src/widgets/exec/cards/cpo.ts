// The chief product officer's four cards: Usage health, Launch results, Voice of the customer and Roadmap promises.
// Per card: a typed and source-agnostic data schema, an attention rule with its thresholds, and four takes with two
// treatments each. Plain data and pure functions: no JSX, no provider names, no clock, no formatted numbers.
import { count, date, days, money, percent, ratio, say, shareOf, sum } from '../format';
import { defineExecCard, defineExecHeadline } from '../spec';
import type {
  AgendaBlock,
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
/** A date far enough away to sort a promise with no date last. */
const NO_DATE = 8.64e15;

const by =
  <T>(key: (x: T) => number) =>
  (a: T, b: T) =>
    key(b) - key(a);
const first = (name: string): string => name.split(/\s+/)[0] ?? name;
/** Percent change from `before` to `now`; `null` when either is missing or there was nothing before. */
const change = (now: number | null | undefined, before: number | null | undefined): number | null =>
  now === null || now === undefined || before === null || before === undefined || !(before > 0)
    ? null
    : ((now - before) / before) * 100;

// ---------------------------------------------------------------------------------------------- promises, shared

/** A promise as the product cards show it: who made it, what, by when, and where it stands. */
export interface PromiseItem {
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
  /** Who is waiting on it: a customer, the board, a person. */
  to?: string;
  /** Why it has that status, when the record says. */
  why?: string;
}

const STATUS_TONE: Record<PromiseStatus, Tone> = { open: 'neutral', kept: 'good', 'at-risk': 'warn', late: 'crit' };
const STATUS_WORD: Record<PromiseStatus, string> = {
  open: 'On track',
  kept: 'Kept',
  'at-risk': 'At risk',
  late: 'Late',
};
const STATUS_ORDER: Record<PromiseStatus, number> = { late: 0, 'at-risk': 1, open: 2, kept: 3 };
/** Late first, then at risk, then open and kept; within a status, the soonest date first. */
const byUrgency = (a: PromiseItem, b: PromiseItem): number =>
  STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (a.due ?? NO_DATE) - (b.due ?? NO_DATE);

const promiseRow = (p: PromiseItem, stake?: number | null, currency?: string): PromiseRowData => ({
  id: p.id,
  text: p.text,
  owner: p.owner,
  due: p.due,
  status: p.status,
  to: p.to,
  ...(stake ? { stake: money(stake, currency), stakeLabel: 'a year riding on it' } : {}),
});

/** Promises as rows, the ones that need a look first, with a one-line summary. */
function promiseRows(
  items: PromiseItem[],
  what: string,
  stakes: Record<string, number> = {},
  currency?: string,
): ExecView {
  const open = items.filter((p) => p.status !== 'kept');
  const risk = items.filter((p) => p.status === 'at-risk' || p.status === 'late');
  return {
    kind: 'promises',
    summary: items.length
      ? say`${count(open.length)} open ${open.length === 1 ? 'promise' : 'promises'} ${what}${risk.length ? `, ${risk.length} at risk or late` : ''}.`
      : undefined,
    rows: [...items].sort(byUrgency).map((p) => promiseRow(p, stakes[p.id], currency)),
  };
}

/** The time axis that holds today and every date: two days before the first, three after the last. */
function axisOf(points: number[], today: number): { start: number; end: number } {
  return {
    start: Math.min(today, ...points) - 2 * DAY,
    end: Math.max(today, ...points) + 3 * DAY,
  };
}

/** One lane per promise, with a point on its date: late and at-risk ones are coloured. */
function promiseDates(items: PromiseItem[], today: number): ExecView {
  const dated = items.filter((p) => p.due !== null).sort((a, b) => (a.due as number) - (b.due as number));
  return {
    kind: 'timeline',
    ...axisOf(
      dated.map((p) => p.due as number),
      today,
    ),
    today,
    lanes: dated.map((p): Lane => ({
      id: p.id,
      label: p.text,
      sub: say`${first(p.owner.name)}, due ${date(p.due)}`,
      bars: [
        { start: p.due as number, end: p.due as number, tone: STATUS_TONE[p.status], label: STATUS_WORD[p.status] },
      ],
    })),
  };
}

// =============================================================================================== cpo.usage

/** Input of `cpo.usage`. A host fills it from its product analytics: who was active, and who came back. */
export interface UsageHealthData {
  /** When the figures were read, epoch ms. */
  today: number;
  /**
   * Weekly active users, one point a week, oldest first. Each point counts the people active in the 7 days up to that
   * weekday (so the last point is the 7 days up to today). At least five points for the month-ago comparison.
   */
  weeks: Array<{
    /** Name of the point as the host writes it ("Jan 5"). */
    label: string;
    /** A day, epoch ms (noon in the host's zone is safest, so a chart axis reads the same date). */
    t: number;
    /** People active in the 7 days up to that day. */
    wau: number;
  }>;
  /** Parts of the user base (a plan, a region, a role), each with its weekly actives now, a week ago and four weeks ago. */
  segments: Array<{ id: string; label: string; wau: number; prev: number; monthAgo: number }>;
  /** Retention by signup week: the share of each cohort still active some weeks later. */
  retention: {
    /** Weeks after signup that are measured, for example `[1, 2, 4, 6]`. */
    checkpoints: number[];
    /** Signup cohorts, oldest first. */
    cohorts: Array<{
      /** Name of the signup week ("Dec 8"). */
      label: string;
      /** Start of the signup week, epoch ms. */
      t: number;
      /** People who signed up that week. */
      size: number;
      /** Percent still active at each checkpoint; `null` while that week has not been fully lived yet. */
      retained: Array<number | null>;
    }>;
  };
  /** The share (percent) the team wants to keep active at week 4. */
  retentionFloor: number;
  /** Open promises that could move usage (a fix for an outage, a readout that changes onboarding). */
  promises: PromiseItem[];
}

/** Weekly actives now, a week ago and four weeks ago, with the percent change against each. */
export function usageNow(d: UsageHealthData) {
  const n = d.weeks.length;
  const now = d.weeks[n - 1]?.wau ?? null;
  const prev = d.weeks[n - 2]?.wau ?? null;
  const monthAgo = d.weeks[n - 5]?.wau ?? null;
  return { now, prev, monthAgo, change: change(now, prev), monthChange: change(now, monthAgo) };
}

/** Retention at a checkpoint: the latest cohort that has lived it, and the one before. `value` is a percent. */
export function retentionAt(d: UsageHealthData, week: number) {
  const i = d.retention.checkpoints.indexOf(week);
  const lived = d.retention.cohorts.filter((c) => i >= 0 && c.retained[i] !== null && c.retained[i] !== undefined);
  const latest = lived[lived.length - 1];
  const before = lived[lived.length - 2];
  return {
    index: i,
    latest,
    before,
    value: latest ? (latest.retained[i] as number) : null,
    previous: before ? (before.retained[i] as number) : null,
  };
}

const usageTone = (pct: number | null): Tone =>
  pct === null ? 'neutral' : pct <= -5 ? 'crit' : pct <= -1 ? 'warn' : 'neutral';

/**
 * Usage health: weekly active users, retention, and what could move them.
 * Attention: `act` when weekly actives are 5% or more below a week ago, or week-4 retention of the latest cohort is
 * 5 points or more under the floor; `watch` when they are 1% or more below a week ago, or retention is under the floor;
 * else `calm`.
 */
export const usage = defineExecCard<UsageHealthData>({
  id: 'cpo.usage',
  persona: 'cpo',
  title: 'Usage health',
  question: 'Are people using the product, and are they coming back?',
  sources: ['analytics', 'promises'],
  emptyText: 'Weekly active users and retention will show here. Connect a product analytics source.',
  attention(d) {
    const u = usageNow(d);
    const r = retentionAt(d, 4);
    const short = r.value === null ? 0 : d.retentionFloor - r.value;
    if ((u.change !== null && u.change <= -5) || short >= 5) return 'act';
    if ((u.change !== null && u.change <= -1) || short > 0) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'weekly-active',
      label: 'Weekly active users',
      kinds: { a: 'stat', b: 'series' },
      a(d) {
        const u = usageNow(d);
        const r = retentionAt(d, 4);
        return {
          kind: 'stat',
          value: count(u.now),
          label: 'Active in the last 7 days',
          tone: usageTone(u.change),
          delta: { value: u.change, unit: 'percent', goodWhen: 'up', label: 'vs a week ago' },
          spark: d.weeks.map((w) => w.wau),
          note:
            u.monthAgo === null
              ? undefined
              : r.value === null
                ? say`${count(u.monthAgo)} four weeks ago.`
                : say`${count(u.monthAgo)} four weeks ago. ${percent(r.value)} of the latest signups were still active at week 4.`,
        };
      },
      b: (d) => ({
        kind: 'series',
        series: [{ label: 'Weekly active users', values: d.weeks.map((w) => w.wau) }],
        // usage moves a few percent a week: from zero the line would look flat
        yDomain: 'fit',
        unit: 'count',
        x: d.weeks.map((w) => w.t),
      }),
    },
    {
      id: 'retention',
      label: 'Who comes back after signup',
      kinds: { a: 'heat', b: 'funnel' },
      a(d) {
        const cohorts = d.retention.cohorts.slice(-6);
        const r = retentionAt(d, 4);
        return {
          kind: 'heat',
          scale: 'sequential',
          unit: 'percent',
          columns: d.retention.checkpoints.length,
          rows: cohorts.map((c) => c.label),
          cols: d.retention.checkpoints.map((w) => `Week ${w}`),
          cells: cohorts.flatMap((c) =>
            d.retention.checkpoints.map((w, i) => ({
              label: `${c.label} signups, week ${w}`,
              value: c.retained[i] ?? null,
            })),
          ),
          caption:
            r.value === null
              ? undefined
              : say`Week 4: ${percent(r.value)} for the ${r.latest?.label ?? ''} signups, against ${percent(d.retentionFloor)} wanted.`,
        };
      },
      b(d) {
        const r = retentionAt(d, 4);
        const c = r.latest;
        if (!c) return { kind: 'funnel', stages: [] };
        const at = (cohort: typeof c | undefined, i: number): number | null =>
          cohort && cohort.retained[i] !== null && cohort.retained[i] !== undefined
            ? Math.max(0, Math.round((cohort.size * (cohort.retained[i] as number)) / 100))
            : null;
        return {
          kind: 'funnel',
          stages: [
            { label: 'Signed up', value: c.size, previous: r.before?.size ?? null },
            ...d.retention.checkpoints.flatMap((w, i) =>
              w <= 4 && c.retained[i] !== null && c.retained[i] !== undefined
                ? [{ label: `Still active at week ${w}`, value: at(c, i) ?? 0, previous: at(r.before, i) }]
                : [],
            ),
          ],
        };
      },
    },
    {
      id: 'by-segment',
      label: 'Weekly actives by segment',
      kinds: { a: 'ranked', b: 'table' },
      a(d) {
        const top = Math.max(...d.segments.flatMap((s) => [s.wau, s.prev]), 0);
        return {
          kind: 'ranked',
          total: count(sum(d.segments.map((s) => s.wau))),
          totalLabel: 'All segments',
          rows: [...d.segments].sort(by((s) => s.wau)).map((s): RankedRowData => {
            const tone = usageTone(change(s.wau, s.prev));
            return {
              id: s.id,
              label: s.label,
              value: count(s.wau),
              sub: say`${count(s.prev)} a week ago`,
              share: shareOf(s.wau, top),
              mark: shareOf(s.prev, top),
              tone,
              status: tone === 'neutral' ? undefined : 'Down',
            };
          }),
        };
      },
      b: (d) => ({
        kind: 'table',
        columns: [
          { label: 'Segment' },
          { label: 'Now', align: 'end' },
          { label: 'Week ago', align: 'end' },
          { label: 'Change', align: 'end' },
        ],
        rows: [...d.segments].sort(by((s) => s.wau)).map((s) => {
          const c = change(s.wau, s.prev);
          return [
            s.label,
            count(s.wau),
            count(s.prev),
            {
              value: { value: c === null ? null : Math.round(c * 10) / 10, unit: 'percent' as const },
              tone: usageTone(c),
            },
          ];
        }),
      }),
    },
    {
      id: 'promises',
      label: 'Promises that could move usage',
      kinds: { a: 'promises', b: 'timeline' },
      a: (d) => promiseRows(d.promises, 'could move usage'),
      b: (d) => promiseDates(d.promises, d.today),
    },
  ],
});

// =============================================================================================== cpo.launches

/** A launch whose adoption was given a target beforehand. */
export interface Launch {
  /** Stable id. */
  id: string;
  /** Name of the launch ("Saved views"). */
  name: string;
  /** Who owns it. */
  owner: Who;
  /** When it went out, epoch ms. */
  launchedAt: number;
  /** Days after launch when the target is measured. */
  checkDays: number;
  /** Adoption wanted at that check, in percent of the accounts that could use it. */
  target: number;
  /** Adoption now, in the same percent. */
  adoption: number;
  /** Adoption over time, oldest first: the launch itself (0) to now. `t` is epoch ms. */
  history: Array<{ t: number; v: number }>;
}

/** Input of `cpo.launches`. A host fills it from product analytics and its tracker: what went out, and who uses it. */
export interface LaunchResultsData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Recent launches, the newest first. */
  launches: Launch[];
  /** Open promises that could move a launch's adoption. */
  promises: Array<PromiseItem & { launchId?: string }>;
}

/** How a launch is doing: its age, the adoption it should have by now, and a judgement. */
export function launchPace(l: Launch, today: number) {
  const age = (today - l.launchedAt) / DAY;
  const past = age >= l.checkDays;
  const expected = l.target * Math.min(1, Math.max(0, age) / Math.max(1, l.checkDays));
  if (age < 3 || !(l.target > 0))
    return {
      age,
      past,
      expected,
      ratio: null as number | null,
      tone: 'neutral' as Tone,
      word: undefined as string | undefined,
    };
  if (past) {
    const r = l.adoption / l.target;
    return r >= 1
      ? { age, past, expected, ratio: r, tone: 'good' as Tone, word: 'Met' }
      : r >= 0.8
        ? { age, past, expected, ratio: r, tone: 'warn' as Tone, word: 'Below target' }
        : { age, past, expected, ratio: r, tone: 'crit' as Tone, word: 'Missed' };
  }
  const r = expected > 0 ? l.adoption / expected : 1;
  return r >= 1
    ? { age, past, expected, ratio: r, tone: 'good' as Tone, word: 'Ahead' }
    : r >= 0.8
      ? { age, past, expected, ratio: r, tone: 'neutral' as Tone, word: undefined as string | undefined }
      : { age, past, expected, ratio: r, tone: (r >= 0.6 ? 'warn' : 'crit') as Tone, word: 'Behind' };
}

/** The launch furthest from where it should be: lowest share of its pace, or of its target once the check has passed. */
export function furthestBehind(d: LaunchResultsData): Launch | undefined {
  const judged = d.launches.filter((l) => launchPace(l, d.today).ratio !== null);
  const pool = judged.length ? judged : d.launches;
  return [...pool].sort((a, b) => (launchPace(a, d.today).ratio ?? 9) - (launchPace(b, d.today).ratio ?? 9))[0];
}

const TONE_RANK: Record<Tone, number> = { crit: 0, warn: 1, neutral: 2, good: 3 };

/**
 * Launch results: how recent launches are adopted against the target set beforehand.
 * Attention: judged by pace until a launch's check day, then by its target. `act` when a launch is under 60% of its
 * pace, or ends its check under 80% of its target; `watch` when one is under 80% of its pace, or ends its check under
 * its target; else `calm`. A launch younger than 3 days is not judged.
 */
export const launches = defineExecCard<LaunchResultsData>({
  id: 'cpo.launches',
  persona: 'cpo',
  title: 'Launch results',
  question: 'Did what we shipped get used, against the target we set?',
  sources: ['analytics', 'tracker', 'promises'],
  emptyText:
    'Adoption of each recent launch against its target will show here. Connect a product analytics source and a tracker.',
  attention(d) {
    const tones = d.launches.map((l) => launchPace(l, d.today).tone);
    return tones.includes('crit') ? 'act' : tones.includes('warn') ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'adoption-vs-target',
      label: 'Adoption against target',
      kinds: { a: 'ranked', b: 'table' },
      a(d) {
        const top = Math.max(...d.launches.flatMap((l) => [l.adoption, l.target]), 0);
        return {
          kind: 'ranked',
          rows: [...d.launches]
            .sort((a, b) => TONE_RANK[launchPace(a, d.today).tone] - TONE_RANK[launchPace(b, d.today).tone])
            .map((l): RankedRowData => {
              const p = launchPace(l, d.today);
              return {
                id: l.id,
                label: l.name,
                value: percent(l.adoption),
                sub: say`Target ${percent(l.target)} by day ${count(l.checkDays)}`,
                share: shareOf(l.adoption, top),
                mark: shareOf(l.target, top),
                tone: p.tone,
                status: p.word,
              };
            }),
        };
      },
      b: (d) => ({
        kind: 'table',
        columns: [
          { label: 'Launch' },
          { label: 'Day', align: 'end' },
          { label: 'Adoption', align: 'end' },
          { label: 'Target', align: 'end' },
        ],
        rows: [...d.launches].map((l) => {
          const p = launchPace(l, d.today);
          return [l.name, days(Math.floor(p.age)), { value: percent(l.adoption), tone: p.tone }, percent(l.target)];
        }),
      }),
    },
    {
      id: 'days-since-launch',
      label: 'Days into the check window',
      kinds: { a: 'timeline', b: 'stat' },
      a(d) {
        const checks = d.launches.map((l) => l.launchedAt + l.checkDays * DAY);
        const starts = d.launches.map((l) => l.launchedAt);
        return {
          kind: 'timeline',
          start: Math.min(d.today, ...starts) - 2 * DAY,
          end: Math.max(d.today, ...checks) + 3 * DAY,
          today: d.today,
          lanes: d.launches.map((l): Lane => {
            const p = launchPace(l, d.today);
            return {
              id: l.id,
              label: l.name,
              sub: p.past ? 'Check done' : say`Day ${count(Math.floor(p.age))} of ${count(l.checkDays)}`,
              bars: [
                {
                  start: l.launchedAt,
                  end: l.launchedAt + l.checkDays * DAY,
                  tone: p.tone,
                  progress: l.target > 0 ? Math.min(1, l.adoption / l.target) : 0,
                },
              ],
            };
          }),
        };
      },
      b(d) {
        const next = d.launches
          .filter((l) => (d.today - l.launchedAt) / DAY < l.checkDays)
          .sort((a, b) => a.launchedAt + a.checkDays * DAY - (b.launchedAt + b.checkDays * DAY))[0];
        if (!next)
          return {
            kind: 'stat',
            value: days(null),
            label: 'Until the next check',
            note: 'No launch has a check coming up.',
          };
        const p = launchPace(next, d.today);
        const left = Math.max(0, Math.ceil((next.launchedAt + next.checkDays * DAY - d.today) / DAY));
        return {
          kind: 'stat',
          value: days(left),
          label: `Until ${next.name} is checked`,
          tone: p.tone,
          note: say`${percent(next.adoption)} adopted so far, against ${percent(next.target)} wanted by then.`,
        };
      },
    },
    {
      id: 'furthest-behind',
      label: 'The launch furthest behind',
      kinds: { a: 'target', b: 'series' },
      a(d) {
        const l = furthestBehind(d);
        if (!l) return { kind: 'target', segments: [], target: 0, unit: 'percent' };
        const p = launchPace(l, d.today);
        return {
          kind: 'target',
          segments: [
            { label: l.name, value: l.adoption, tone: p.tone === 'neutral' || p.tone === 'good' ? 'accent' : p.tone },
          ],
          target: l.target,
          targetLabel: 'Target',
          unit: 'percent',
          max: Math.max(20, Math.ceil((Math.max(l.target, l.adoption) * 1.25) / 10) * 10),
          caption: p.past
            ? say`${l.name} ended its ${count(l.checkDays)} days at ${percent(l.adoption)}, against a target of ${percent(l.target)}.`
            : say`${l.name}, day ${count(Math.floor(p.age))} of ${count(l.checkDays)}: ${percent(l.adoption)} adopted, ${percent(p.expected)} wanted by now.`,
        };
      },
      b(d) {
        const l = furthestBehind(d);
        if (!l || l.history.length === 0) return { kind: 'series', series: [], unit: 'percent', x: [] };
        return {
          kind: 'series',
          series: [{ label: l.name, values: l.history.map((h) => h.v) }],
          plan: {
            label: 'Path to target',
            values: l.history.map(
              (h) => Math.round(l.target * Math.min(1, (h.t - l.launchedAt) / (l.checkDays * DAY)) * 10) / 10,
            ),
          },
          unit: 'percent',
          x: l.history.map((h) => h.t),
        };
      },
    },
    {
      id: 'promises',
      label: 'Promises that could move adoption',
      kinds: { a: 'promises', b: 'agenda' },
      a: (d) => promiseRows(d.promises, 'could move adoption'),
      b(d) {
        const groups = new Map<number, typeof d.promises>();
        for (const p of [...d.promises].sort(byUrgency)) {
          const key = p.due ?? NO_DATE;
          groups.set(key, [...(groups.get(key) ?? []), p]);
        }
        return {
          kind: 'agenda',
          blocks: [...groups.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([key, items]): AgendaBlock => ({
              id: `due-${key}`,
              ...(key === NO_DATE ? { label: 'No date' } : { at: key }),
              items: items.map((p) => {
                const l = d.launches.find((x) => x.id === p.launchId);
                return {
                  id: p.id,
                  title: p.text,
                  sub: l ? `${STATUS_WORD[p.status]}. Moves ${l.name}.` : STATUS_WORD[p.status],
                  tone: STATUS_TONE[p.status],
                };
              }),
            })),
        };
      },
    },
  ],
});

// =============================================================================================== cpo.voice

/** Input of `cpo.voice`. A host fills it from support, sales and interview notes: what customers brought up, by theme. */
export interface CustomerVoiceData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Where mentions come from, in order ("Support", "Sales calls", "Interviews"). */
  sources: string[];
  /** The last 14 days, oldest first: the first 7 are last week's window, the last 7 are this week's. */
  days: Array<{ t: number; label: string }>;
  /** Themes people raised. */
  themes: Array<{
    /** Stable id. */
    id: string;
    /** Name of the theme ("Single sign-on"). */
    label: string;
    /** Mentions on each of `days`. */
    daily: number[];
    /** Mentions in the last 7 days by source, in the order of `sources`. */
    bySource: number[];
    /** One customer's words, to put a voice to the number. */
    quote?: { text: string; from: string };
  }>;
  /** Open promises that answer a theme. */
  promises: Array<PromiseItem & { themeId?: string; stake?: number }>;
  /** Currency prefix for `stake`. Default `$`. */
  currency?: string;
}

interface ThemeRow {
  id: string;
  label: string;
  /** Mentions in the last 7 days. */
  now: number;
  /** Mentions in the 7 days before. */
  last: number;
  /** `now` against `last`: 2 is twice as many. `null` when nothing was said last week. */
  times: number | null;
  daily: number[];
  bySource: number[];
  quote?: { text: string; from: string };
}

/** Each theme with this week's and last week's mentions and the multiple. Most-mentioned first. */
export function themeRows(d: CustomerVoiceData): ThemeRow[] {
  return d.themes
    .map((t) => {
      const now = sum(t.daily.slice(-7));
      const last = sum(t.daily.slice(-14, -7));
      return {
        id: t.id,
        label: t.label,
        now,
        last,
        times: last > 0 ? now / last : null,
        daily: t.daily,
        bySource: t.bySource,
        quote: t.quote,
      };
    })
    .sort(by((t) => t.now));
}

const themeTone = (t: ThemeRow): Tone =>
  t.times !== null && t.times >= 2 && t.now >= 12
    ? 'crit'
    : t.times !== null && t.times >= 1.5 && t.now >= 8
      ? 'warn'
      : 'neutral';

/** The fastest riser: the theme with the biggest multiple among those with at least 4 mentions. */
export function riser(d: CustomerVoiceData): ThemeRow | undefined {
  return themeRows(d)
    .filter((t) => t.times !== null && t.now >= 4)
    .sort(by((t) => t.times ?? 0))[0];
}

/**
 * Voice of the customer: the themes raised most across support, sales calls and interviews in the last 7 days.
 * Attention: `act` when a theme is up to twice last week's level or more and was raised 12 times or more; `watch` when
 * it is up 1.5 times and was raised 8 times or more; else `calm`.
 */
export const voice = defineExecCard<CustomerVoiceData>({
  id: 'cpo.voice',
  persona: 'cpo',
  title: 'Voice of the customer',
  question: 'What are customers asking for and complaining about most?',
  sources: ['support', 'notes', 'promises'],
  emptyText: 'The themes customers raise will show here. Connect a support tool and your meeting notes.',
  attention(d) {
    const tones = themeRows(d).map(themeTone);
    return tones.includes('crit') ? 'act' : tones.includes('warn') ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'top-themes',
      label: 'Most-mentioned themes',
      kinds: { a: 'ranked', b: 'table' },
      a(d) {
        const rows = themeRows(d).slice(0, 6);
        const top = Math.max(...rows.flatMap((t) => [t.now, t.last]), 0);
        return {
          kind: 'ranked',
          rows: rows.map((t): RankedRowData => {
            const tone = themeTone(t);
            return {
              id: t.id,
              label: t.label,
              value: count(t.now),
              sub: t.quote ? `“${t.quote.text}”` : say`${count(t.last)} the week before`,
              share: shareOf(t.now, top),
              mark: shareOf(t.last, top),
              tone,
              status: tone === 'neutral' ? undefined : 'Rising',
            };
          }),
        };
      },
      b: (d) => ({
        kind: 'table',
        columns: [
          { label: 'Theme' },
          { label: 'This week', align: 'end' },
          { label: 'Before', align: 'end' },
          { label: 'Change', align: 'end' },
        ],
        rows: themeRows(d)
          .slice(0, 6)
          .map((t) => [
            t.label,
            count(t.now),
            count(t.last),
            {
              value: { value: t.times === null ? null : Math.round(t.times * 10) / 10, unit: 'ratio' as const },
              tone: themeTone(t),
            },
          ]),
      }),
    },
    {
      id: 'by-source',
      label: 'Where each theme is heard',
      kinds: { a: 'stacked', b: 'heat' },
      a: (d) => ({
        kind: 'stacked',
        bars: themeRows(d)
          .slice(0, 5)
          .map((t) => ({ label: t.label, values: d.sources.map((_, i) => t.bySource[i] ?? 0) })),
        legend: d.sources.map((label) => ({ label })),
        unit: 'count',
      }),
      b(d) {
        const rows = themeRows(d).slice(0, 6);
        return {
          kind: 'heat',
          scale: 'sequential',
          unit: 'count',
          columns: d.sources.length,
          rows: rows.map((t) => t.label),
          cols: d.sources,
          cells: rows.flatMap((t) =>
            d.sources.map((s, i) => ({ label: `${t.label}, ${s}`, value: t.bySource[i] ?? 0 })),
          ),
          caption: say`${count(sum(rows.map((t) => sum(t.bySource))))} mentions in the last 7 days, across ${count(d.sources.length)} sources.`,
        };
      },
    },
    {
      id: 'rising',
      label: 'Themes on the rise',
      kinds: { a: 'series', b: 'stat' },
      a(d) {
        const top = themeRows(d)
          .filter((t) => t.times !== null && t.now >= 4)
          .sort(by((t) => t.times ?? 0))
          .slice(0, 3);
        return {
          kind: 'series',
          series: top.map((t) => ({ label: t.label, values: t.daily })),
          unit: 'count',
          x: d.days.map((x) => x.t),
        };
      },
      b(d) {
        const t = riser(d);
        if (!t)
          return { kind: 'stat', value: ratio(null), label: 'Fastest rising theme', note: 'Nothing is rising yet.' };
        return {
          kind: 'stat',
          value: ratio(t.times === null ? null : Math.round(t.times * 10) / 10),
          label: `${t.label} against the week before`,
          tone: themeTone(t),
          spark: t.daily,
          note: say`${count(t.now)} mentions in the last 7 days, ${count(t.last)} the week before.`,
        };
      },
    },
    {
      id: 'promises',
      label: 'Promises that answer the themes',
      kinds: { a: 'promises', b: 'timeline' },
      a(d) {
        const stakes = Object.fromEntries(d.promises.flatMap((p) => (p.stake ? [[p.id, p.stake]] : [])));
        return promiseRows(d.promises, 'answer what customers raise', stakes, d.currency);
      },
      b(d) {
        const themes = themeRows(d);
        const dated = d.promises.filter((p) => p.due !== null);
        const lanes = themes.flatMap((t): Lane[] => {
          const own = dated.filter((p) => p.themeId === t.id).sort(byUrgency);
          return own.length
            ? [
                {
                  id: t.id,
                  label: t.label,
                  sub: say`${count(t.now)} mentions this week`,
                  bars: own.map((p) => ({
                    start: p.due as number,
                    end: p.due as number,
                    tone: STATUS_TONE[p.status],
                    label: STATUS_WORD[p.status],
                  })),
                },
              ]
            : [];
        });
        return {
          kind: 'timeline',
          ...axisOf(
            dated.map((p) => p.due as number),
            d.today,
          ),
          today: d.today,
          lanes,
        };
      },
    },
  ],
});

// =============================================================================================== cpo.promises

/** A feature promised to a customer or to the board. */
export interface RoadmapPromise extends PromiseItem {
  /** Who it was promised to. */
  audience: 'customer' | 'board';
  /** Yearly revenue riding on it, when it is promised to a customer. */
  stake?: number;
  /** Id of the delivery it depends on. */
  deliveryId?: string;
}

/** A delivery on the roadmap that promises depend on. */
export interface Delivery {
  /** Stable id. */
  id: string;
  /** Name ("Single sign-on"). */
  name: string;
  /** Who owns it. */
  owner: Who;
  /** When work started, epoch ms. */
  start: number;
  /** The end it was committed to, epoch ms. */
  committedEnd: number;
  /** The end it is expected to reach now, epoch ms. Later than `committedEnd` once it has slipped. */
  end: number;
  /** Share done, 0 to 1. */
  progress: number;
}

/** Input of `cpo.promises`. A host fills it from meeting notes, its CRM and its tracker. */
export interface RoadmapPromisesData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** Features promised to customers or the board. */
  promises: RoadmapPromise[];
  /** The deliveries those promises depend on. */
  deliveries: Delivery[];
}

/** Days a delivery has moved out from its committed end. */
export const slipDays = (x: Delivery): number => Math.max(0, Math.round((x.end - x.committedEnd) / DAY));

/** Days a promise's delivery now ends after the promise is due (0 when it lands in time or has no delivery). */
export function missBy(p: RoadmapPromise, deliveries: Delivery[]): number {
  const x = deliveries.find((v) => v.id === p.deliveryId);
  return x && p.due !== null && p.status !== 'kept' ? Math.max(0, Math.round((x.end - p.due) / DAY)) : 0;
}

const counts = (items: PromiseItem[]) => {
  const c = { open: 0, kept: 0, 'at-risk': 0, late: 0 } satisfies Record<PromiseStatus, number>;
  for (const p of items) c[p.status] += 1;
  return c;
};

/** The delivery a view centres on: the one that slipped most, else the one with most promises riding on it. */
export function focusDelivery(d: RoadmapPromisesData): Delivery | undefined {
  const riding = (x: Delivery) => d.promises.filter((p) => p.deliveryId === x.id).length;
  return [...d.deliveries].sort((a, b) => slipDays(b) - slipDays(a) || riding(b) - riding(a))[0];
}

/**
 * Roadmap promises: features promised to customers or the board, with date and status, and the delivery behind them.
 * Attention: `act` when a promise is late, or a customer promise's delivery now ends 7 days or more after the date
 * promised; `watch` when a promise is at risk, or a delivery now ends after a promised date; else `calm`.
 */
export const promises = defineExecCard<RoadmapPromisesData>({
  id: 'cpo.promises',
  persona: 'cpo',
  title: 'Roadmap promises',
  question: 'What have we promised customers and the board, and is it still on?',
  sources: ['notes', 'crm', 'tracker', 'promises'],
  emptyText:
    'Features promised to customers or the board will show here. Connect your meeting notes, a CRM and a tracker.',
  attention(d) {
    const miss = d.promises.map((p) => ({ p, by: missBy(p, d.deliveries) }));
    if (d.promises.some((p) => p.status === 'late') || miss.some((m) => m.p.audience === 'customer' && m.by >= 7))
      return 'act';
    if (d.promises.some((p) => p.status === 'at-risk') || miss.some((m) => m.by > 0)) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'by-date',
      label: 'What we promised, by date',
      kinds: { a: 'promises', b: 'agenda' },
      a(d) {
        const stakes = Object.fromEntries(d.promises.flatMap((p) => (p.stake ? [[p.id, p.stake]] : [])));
        return promiseRows(d.promises, 'on the roadmap', stakes, d.currency);
      },
      b(d) {
        const week = d.today + 7 * DAY;
        const fortnight = d.today + 21 * DAY;
        const live = d.promises.filter((p) => p.status !== 'kept');
        const groups: Array<[string, PromiseItem[]]> = [
          ['Past due', live.filter((p) => p.due !== null && p.due < d.today)],
          ['Within a week', live.filter((p) => p.due !== null && p.due >= d.today && p.due < week)],
          ['Within three weeks', live.filter((p) => p.due !== null && p.due >= week && p.due < fortnight)],
          ['Later', live.filter((p) => p.due === null || p.due >= fortnight)],
          ['Kept', d.promises.filter((p) => p.status === 'kept')],
        ];
        return {
          kind: 'agenda',
          blocks: groups
            .filter(([, items]) => items.length)
            .map(([label, items]): AgendaBlock => ({
              id: label,
              label,
              items: [...items].sort(byUrgency).map((p) => ({
                id: p.id,
                title: p.text,
                sub: say`${p.owner.name}, ${p.due === null ? 'no date' : date(p.due)}`,
                tone: STATUS_TONE[p.status],
              })),
            })),
        };
      },
    },
    {
      id: 'slipped-delivery',
      label: 'The delivery behind the promises',
      kinds: { a: 'timeline', b: 'split' },
      a(d) {
        const x = focusDelivery(d);
        if (!x) return { kind: 'timeline', start: d.today - DAY, end: d.today + DAY, lanes: [] };
        const riding = d.promises
          .filter((p) => p.deliveryId === x.id && p.due !== null)
          .sort((a, b) => (a.due as number) - (b.due as number));
        const slip = slipDays(x);
        const axis = axisOf([x.end, x.committedEnd, ...riding.map((p) => p.due as number)], d.today);
        const start = Math.min(axis.start, d.today - 14 * DAY);
        return {
          kind: 'timeline',
          start,
          end: axis.end,
          today: d.today,
          lanes: [
            {
              id: x.id,
              label: x.name,
              sub: slip > 0 ? say`Slipped ${days(slip)}` : say`Ends ${date(x.end)}`,
              bars: [
                { start: Math.max(start, x.start), end: x.committedEnd, tone: 'neutral', progress: x.progress },
                ...(slip > 0 ? [{ start: x.committedEnd, end: x.end, tone: 'crit' as const, label: 'Slip' }] : []),
              ],
            },
            ...riding.map((p): Lane => {
              const miss = missBy(p, d.deliveries);
              return {
                id: p.id,
                label: p.to ?? p.text,
                sub: miss > 0 ? say`${days(miss)} short` : say`Due ${date(p.due)}`,
                bars: [
                  {
                    start: p.due as number,
                    end: p.due as number,
                    tone: miss > 0 && p.status !== 'late' ? 'crit' : STATUS_TONE[p.status],
                    label: STATUS_WORD[p.status],
                  },
                ],
              };
            }),
          ],
        };
      },
      b(d) {
        const x = focusDelivery(d);
        if (!x) return { kind: 'split', parts: [{ kind: 'stat', value: days(null), label: 'Behind schedule' }] };
        const slip = slipDays(x);
        const riding = d.promises.filter((p) => p.deliveryId === x.id && p.status !== 'kept');
        const stake = sum(riding.map((p) => p.stake));
        return {
          kind: 'split',
          parts: [
            {
              kind: 'stat',
              value: days(slip),
              label: 'Behind schedule',
              tone: slip >= 7 ? 'crit' : slip > 0 ? 'warn' : 'good',
              note:
                slip > 0
                  ? say`${x.name} now ends ${date(x.end)}, not ${date(x.committedEnd)}.`
                  : say`${x.name} ends ${date(x.end)}.`,
            },
            {
              kind: 'stat',
              value: money(stake, d.currency),
              label: 'A year riding on it',
              tone: stake > 0 && slip > 0 ? 'warn' : 'neutral',
              note: say`${count(riding.length)} open ${riding.length === 1 ? 'promise depends' : 'promises depend'} on it.`,
            },
          ],
        };
      },
    },
    {
      id: 'to-whom',
      label: 'Promised to whom',
      kinds: { a: 'ranked', b: 'stacked' },
      a: (d) => ({
        kind: 'ranked',
        rows: [...d.promises].sort(byUrgency).map((p): RankedRowData => {
          const miss = missBy(p, d.deliveries);
          return {
            id: p.id,
            label: p.to ?? 'Unnamed',
            sub: p.text,
            value: date(p.due),
            who: p.owner,
            tone: miss > 0 && p.status === 'open' ? 'warn' : STATUS_TONE[p.status],
            status: p.status === 'open' ? undefined : STATUS_WORD[p.status],
          };
        }),
      }),
      b(d) {
        const groups: Array<[string, RoadmapPromise[]]> = [
          ['Customers', d.promises.filter((p) => p.audience === 'customer')],
          ['The board', d.promises.filter((p) => p.audience === 'board')],
        ];
        return {
          kind: 'stacked',
          bars: groups
            .filter(([, items]) => items.length)
            .map(([label, items]) => {
              const c = counts(items);
              return { label, values: [c.kept, c.open, c['at-risk'], c.late] };
            }),
          legend: [
            { label: 'Kept', tone: 'good' },
            { label: 'On track', tone: 'accent' },
            { label: 'At risk', tone: 'warn' },
            { label: 'Late', tone: 'crit' },
          ],
          unit: 'count',
        };
      },
    },
    {
      id: 'status',
      label: 'How many are still on track',
      kinds: { a: 'stat', b: 'heat' },
      a(d) {
        const c = counts(d.promises);
        const onTrack = c.open + c.kept;
        return {
          kind: 'stat',
          value: count(d.promises.length ? onTrack : null),
          label: 'Promises on track or kept',
          tone: c.late > 0 ? 'crit' : c['at-risk'] > 0 ? 'warn' : 'neutral',
          target: { value: onTrack, target: d.promises.length, unit: 'count', label: 'Promised' },
          note: say`${count(c['at-risk'])} at risk, ${count(c.late)} late. ${count(c.kept)} already kept.`,
        };
      },
      b(d) {
        const rows = [...d.promises].sort(byUrgency);
        return {
          kind: 'heat',
          scale: 'status',
          unit: 'days',
          columns: 4,
          cells: rows.map((p) => ({
            label: `${p.to ?? p.text}, ${STATUS_WORD[p.status].toLowerCase()}`,
            value: p.due === null ? null : Math.round((p.due - d.today) / DAY),
            tone: STATUS_TONE[p.status],
          })),
          caption: 'One square a promise, the worst first. The number is days until its date.',
        };
      },
    },
  ],
});

/** The chief product officer's cards, in the order of the brief. */
export const CPO_CARDS: AnyExecCardSpec[] = [usage, launches, voice, promises];

/**
 * The product chief's headline (JK-76): customer promises at risk or late, from the roadmap promises card's data.
 * `crit` when one is late, `warn` when one is at risk.
 */
export const CPO_HEADLINE = defineExecHeadline(promises, {
  label: 'Customer promises at risk',
  unit: 'count',
  goodWhen: 'down',
  read(d) {
    const list = d.promises.filter((p) => p.audience === 'customer' && (p.status === 'at-risk' || p.status === 'late'));
    const tone: Tone = list.some((p) => p.status === 'late') ? 'crit' : list.length ? 'warn' : 'neutral';
    return { value: list.length, tone, target: 0, targetLabel: 'None' };
  },
});
