// The chief technology officer's four cards: Quarter deliveries, Incidents, Bottlenecks and Infra cost. Per card, a
// typed and source-agnostic data schema, an attention rule with its thresholds, and four takes with two treatments each.
// Plain data and pure functions: no JSX, no provider names, no clock, no formatted numbers (docs/exec-cards.md).
import { count, date, days, minutes, money, percent, ratio, say, shareOf, sum } from '../format';
import { defineExecCard, defineExecHeadline } from '../spec';
import type {
  AnyExecCardSpec,
  Cell,
  Lane,
  LaneBar,
  PromiseRowData,
  PromiseStatus,
  RankedRowData,
  Rich,
  SegmentTone,
  Tone,
  Who,
} from '../types';

const DAY = 86_400_000;
const MINUTE = 60_000;

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
const first = (name: string): string => name.split(/\s+/)[0] ?? name;
const plural = (n: number, one: string, many = `${one}s`): string => (n === 1 ? one : many);

const STATUS_TONE: Record<PromiseStatus, Tone> = { open: 'neutral', kept: 'good', 'at-risk': 'warn', late: 'crit' };
/** Late first, then at risk, then open, then kept. */
const PROMISE_RANK: Record<PromiseStatus, number> = { late: 0, 'at-risk': 1, open: 2, kept: 3 };
const byPromise = (
  a: { status: PromiseStatus; due: number | null },
  b: { status: PromiseStatus; due: number | null },
) =>
  PROMISE_RANK[a.status] - PROMISE_RANK[b.status] ||
  (a.due ?? Number.MAX_SAFE_INTEGER) - (b.due ?? Number.MAX_SAFE_INTEGER);

/** An open or settled promise as the engineering cards receive it. A host fills it from its promise records. */
export interface CtoPromise {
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

// =============================================================================================== cto.deliveries

/** One big delivery of the quarter. */
export interface DeliveryProject {
  /** Stable id. */
  id: string;
  /** Name of the project. */
  name: string;
  /** Who answers for it. */
  owner: Who;
  /** When work began, epoch ms (it may be before the quarter). */
  start: number;
  /** The end the team committed to, epoch ms. */
  committedEnd: number;
  /** Where the team's forecast puts the end now, epoch ms. After `committedEnd` when it has slipped. */
  end: number;
  /** Share of the work done, 0 to 1. */
  progress: number;
  /** The next milestone, when there is one. */
  next?: { label: string; at: number };
}

/** Input of `cto.deliveries`. A host fills it from its project tracker and its promise records. */
export interface DeliveriesData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** The quarter drawn on the axis, epoch ms. */
  quarter: { start: number; end: number };
  /** The quarter's big deliveries. */
  projects: DeliveryProject[];
  /** How many projects were on track, at risk and late when the week began (judged by `deliveryStatus` then). */
  weekStart: { on: number; risk: number; late: number };
  /** Promises to customers that depend on a project. */
  promises: Array<
    CtoPromise & {
      /** Id of the project it depends on. */
      project: string;
      /** Who is waiting, usually a customer. */
      to?: string;
      /** Yearly revenue at stake with that customer. */
      amount?: number;
    }
  >;
  /** Currency prefix. Default `$`. */
  currency?: string;
}

/** Where a delivery stands: on track, at risk or late. */
export type DeliveryStatus = 'on' | 'risk' | 'late';

/** How far behind a straight line from start to committed end the progress may fall before a project is at risk. */
const BEHIND = 0.15;

/** The share of the work that should be done by `today` if it went in a straight line to the committed end. */
function expectedShare(p: Pick<DeliveryProject, 'start' | 'committedEnd'>, today: number): number {
  const span = p.committedEnd - p.start;
  if (!(span > 0)) return today >= p.committedEnd ? 1 : 0;
  return clamp01((today - p.start) / span);
}

/**
 * Where a project stands. `late`: the forecast end is after the committed end, or the end has passed with work left.
 * `risk`: progress is 15 points or more behind a straight line to the committed end. Otherwise `on`.
 */
export function deliveryStatus(
  p: Pick<DeliveryProject, 'start' | 'committedEnd' | 'end' | 'progress'>,
  today: number,
): DeliveryStatus {
  if (p.end > p.committedEnd + DAY / 2) return 'late';
  if (p.progress < 1 && p.end < today) return 'late';
  return expectedShare(p, today) - p.progress >= BEHIND ? 'risk' : 'on';
}

/** A project with its status, the days it has slipped, where it should be by now and the days left. */
export interface DeliveryRow extends DeliveryProject {
  status: DeliveryStatus;
  /** Whole days the forecast end is past the committed end. */
  slip: number;
  /** Share of the work that should be done by now. */
  expected: number;
  /** Days to the forecast end (negative when past). */
  left: number;
}

const DELIVERY_RANK: Record<DeliveryStatus, number> = { late: 0, risk: 1, on: 2 };
const DELIVERY_TONE: Record<DeliveryStatus, Tone> = { on: 'good', risk: 'warn', late: 'crit' };
const DELIVERY_WORD: Record<DeliveryStatus, string> = { on: 'On track', risk: 'At risk', late: 'Late' };

/** Every project with its status, the worst first, then the soonest end. */
export function deliveryRows(d: DeliveriesData): DeliveryRow[] {
  return d.projects
    .map((p) => ({
      ...p,
      status: deliveryStatus(p, d.today),
      slip: Math.max(0, Math.round((p.end - p.committedEnd) / DAY)),
      expected: expectedShare(p, d.today),
      left: Math.ceil((p.end - d.today) / DAY),
    }))
    .sort((a, b) => DELIVERY_RANK[a.status] - DELIVERY_RANK[b.status] || a.end - b.end);
}

/** How many projects are on track, at risk and late. */
export function deliveryCounts(rows: ReadonlyArray<{ status: DeliveryStatus }>): Record<DeliveryStatus, number> {
  const out: Record<DeliveryStatus, number> = { on: 0, risk: 0, late: 0 };
  for (const r of rows) out[r.status] += 1;
  return out;
}

const pct = (share: number): number => Math.round(clamp01(share) * 100);

/**
 * Quarter deliveries: each big project marked on track, at risk or late, and who is waiting on it.
 * Attention: `act` when a late project has a customer promise that is late, or at risk with a date the project now
 * misses, or two projects are late;
 * `watch` when one project is late, or two are at risk; else `calm`. A project is late once its forecast end passes
 * its committed end, and at risk when it is 15 points behind a straight line to that end.
 */
export const deliveries = defineExecCard<DeliveriesData>({
  id: 'cto.deliveries',
  persona: 'cto',
  title: 'Quarter deliveries',
  question: 'Which of the quarter’s big deliveries will slip?',
  sources: ['tracker', 'promises'],
  emptyText:
    'Each of the quarter’s big projects, marked on track, at risk or late, will show here. Connect a project tracker.',
  attention(d) {
    const rows = deliveryRows(d);
    const late = rows.filter((r) => r.status === 'late');
    const risk = rows.filter((r) => r.status === 'risk');
    // a promise rides on a late project while it is late, or at risk with a date the project's forecast end misses
    // (once the customer has accepted a new date, it no longer does)
    const riding = late.some((r) =>
      d.promises.some(
        (p) =>
          p.project === r.id && (p.status === 'late' || (p.status === 'at-risk' && (p.due === null || p.due < r.end))),
      ),
    );
    if (riding || late.length >= 2) return 'act';
    if (late.length >= 1 || risk.length >= 2) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'every-project',
      label: 'Every project, on track or not',
      kinds: { a: 'timeline', b: 'ranked' },
      a(d) {
        const rows = deliveryRows(d).slice(0, 8);
        return {
          kind: 'timeline',
          start: d.quarter.start,
          end: d.quarter.end,
          today: d.today,
          lanes: rows.map((r): Lane => {
            const bars: LaneBar[] = [
              {
                start: r.start,
                end: Math.max(r.start, r.end),
                tone: DELIVERY_TONE[r.status],
                label: DELIVERY_WORD[r.status],
                progress: clamp01(r.progress),
              },
            ];
            if (r.slip > 0)
              bars.push({ start: r.committedEnd, end: r.committedEnd, tone: 'neutral', label: 'Date promised' });
            return {
              id: r.id,
              label: r.name,
              sub: say`${first(r.owner.name)}, ${percent(pct(r.progress))} done`,
              bars,
            };
          }),
        };
      },
      b(d) {
        return {
          kind: 'ranked',
          rows: deliveryRows(d).map((r): RankedRowData => ({
            id: r.id,
            label: r.name,
            sub:
              r.slip > 0
                ? say`${first(r.owner.name)}, due ${date(r.end)}, ${days(r.slip)} later than promised`
                : say`${first(r.owner.name)}, due ${date(r.end)}`,
            value: percent(pct(r.progress)),
            share: clamp01(r.progress),
            mark: clamp01(r.expected),
            tone: DELIVERY_TONE[r.status],
            status: r.status === 'on' ? undefined : DELIVERY_WORD[r.status],
            who: r.owner,
          })),
        };
      },
    },
    {
      id: 'how-many-on-track',
      label: 'How many are on track',
      kinds: { a: 'stat', b: 'stacked' },
      a(d) {
        const c = deliveryCounts(deliveryRows(d));
        const n = d.projects.length;
        return {
          kind: 'stat',
          value: count(n ? c.on : null),
          label: 'Projects on track',
          tone: c.late ? 'crit' : c.risk ? 'warn' : 'good',
          delta: n ? { value: c.on - d.weekStart.on, unit: 'count', goodWhen: 'up', label: 'since Monday' } : undefined,
          note: n
            ? say`${count(c.on)} of ${count(n)} are on track. ${count(c.risk)} at risk, ${count(c.late)} late.`
            : undefined,
        };
      },
      b(d) {
        const c = deliveryCounts(deliveryRows(d));
        const w = d.weekStart;
        return {
          kind: 'stacked',
          bars: d.projects.length
            ? [
                { label: 'This morning', values: [c.on, c.risk, c.late] },
                { label: 'When the week began', values: [w.on, w.risk, w.late] },
              ]
            : [],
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
      id: 'customer-promises',
      label: 'Customer promises riding on them',
      kinds: { a: 'promises', b: 'agenda' },
      a(d) {
        const rows = [...d.promises].sort(byPromise);
        const off = rows.filter((p) => p.status === 'at-risk' || p.status === 'late');
        return {
          kind: 'promises',
          summary: !rows.length
            ? 'No customer is waiting on a delivery this quarter.'
            : off.length
              ? say`${count(off.length)} of ${count(rows.length)} customer promises at risk, ${money(sum(off.map((p) => p.amount)), d.currency)} a year.`
              : say`All ${count(rows.length)} customer promises are on track, ${money(sum(rows.map((p) => p.amount)), d.currency)} a year.`,
          rows: rows.map((p): PromiseRowData => ({
            id: p.id,
            text: p.text,
            owner: p.owner,
            due: p.due,
            status: p.status,
            stake: p.amount === undefined ? undefined : money(p.amount, d.currency),
            stakeLabel: p.amount === undefined ? undefined : 'a year',
            to: p.to,
          })),
        };
      },
      b(d) {
        const ends = new Map(d.projects.map((p) => [p.id, p.end]));
        const sorted = [...d.promises]
          .filter((p) => p.due !== null)
          .sort((a, b) => (a.due as number) - (b.due as number));
        const dues = [...new Set(sorted.map((p) => p.due as number))];
        return {
          kind: 'agenda',
          blocks: dues.map((due) => ({
            id: String(due),
            at: due,
            items: sorted
              .filter((p) => p.due === due)
              .map((p) => {
                const end = ends.get(p.project);
                return {
                  id: p.id,
                  title: p.text,
                  sub:
                    end === undefined
                      ? first(p.owner.name)
                      : say`${first(p.owner.name)}, delivery forecast ${date(end)}`,
                  tone: STATUS_TONE[p.status],
                  value: p.amount === undefined ? undefined : money(p.amount, d.currency),
                };
              }),
          })),
        };
      },
    },
    {
      id: 'owners-and-next',
      label: 'Who owns them, and what is next',
      kinds: { a: 'people', b: 'table' },
      a(d) {
        const owners = new Map<string, { who: Who; rows: DeliveryRow[] }>();
        for (const r of deliveryRows(d)) {
          const o = owners.get(r.owner.id) ?? { who: r.owner, rows: [] };
          o.rows.push(r);
          owners.set(r.owner.id, o);
        }
        const weight = (rows: DeliveryRow[]) =>
          rows.reduce((a, r) => a + (r.status === 'late' ? 3 : r.status === 'risk' ? 1 : 0), 0);
        return {
          kind: 'people',
          rows: [...owners.values()]
            .sort((a, b) => weight(b.rows) - weight(a.rows) || b.rows.length - a.rows.length)
            .map(({ who, rows }) => {
              const late = rows.filter((r) => r.status === 'late').length;
              const risk = rows.filter((r) => r.status === 'risk').length;
              const next = rows
                .filter((r) => r.next)
                .sort((a, b) => (a.next as { at: number }).at - (b.next as { at: number }).at)[0]?.next;
              return {
                who,
                tone: late ? 'crit' : risk ? 'warn' : 'neutral',
                chips: [
                  { label: say`${count(rows.length)} ${plural(rows.length, 'project')}` },
                  ...(late ? [{ label: say`${count(late)} late`, tone: 'crit' as const }] : []),
                  ...(risk ? [{ label: say`${count(risk)} at risk`, tone: 'warn' as const }] : []),
                ],
                note: next ? say`Next: ${next.label}, ${date(next.at)}` : undefined,
              };
            }),
        };
      },
      b(d) {
        const rows = deliveryRows(d).sort(
          (a, b) => (a.next?.at ?? Number.MAX_SAFE_INTEGER) - (b.next?.at ?? Number.MAX_SAFE_INTEGER),
        );
        return {
          kind: 'table',
          columns: [
            { label: 'Project' },
            { label: 'Next milestone', priority: 2 },
            { label: 'By', align: 'end' },
            { label: 'Status' },
          ],
          rows: rows.map((r): Cell[] => [
            r.name,
            r.next?.label ?? '',
            date(r.next?.at ?? null),
            { text: DELIVERY_WORD[r.status], tone: r.status === 'on' ? 'neutral' : DELIVERY_TONE[r.status] },
          ]),
        };
      },
    },
  ],
});

// =============================================================================================== cto.incidents

/** One incident. */
export interface IncidentInput {
  /** Stable id. */
  id: string;
  /** What broke, in a few words. */
  title: string;
  /** 1 is a customer-facing outage, 3 is minor. */
  severity: 1 | 2 | 3;
  /** When it began, epoch ms. */
  at: number;
  /** Minutes customers were affected. */
  minutes: number;
  /** True once it is fixed. */
  fixed: boolean;
  /** `owed`: a written review is due; `published`: it is out; `none`: this one does not need one. */
  postmortem: 'none' | 'owed' | 'published';
  /** When the review is due (`owed`) or came out (`published`), epoch ms. */
  postmortemAt?: number | null;
  /** Who is handling it. */
  owner?: Who;
}

/** Input of `cto.incidents`. A host fills it from its paging and error-tracking sources and its promise records. */
export interface IncidentsData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** The start of this week, epoch ms. */
  weekStart: number;
  /** One entry per day, oldest first, ending today. The first day starts a week: the grid draws rows of seven. */
  days: Array<{ t: number; count: number; minutes: number }>;
  /** Incidents in that window. */
  incidents: IncidentInput[];
  /** Minutes of downtime the service level allows in the window. */
  budgetMinutes: number;
  /** Minutes of downtime in the window before. */
  previousMinutes: number;
  /** Promises made after incidents (a review to publish, a fix to ship). */
  promises: CtoPromise[];
}

/** Minutes of downtime in the window. */
export const downtimeMinutes = (d: IncidentsData): number => sum(d.days.map((x) => x.minutes));
/** Minutes of downtime since the week began. */
export const weekMinutes = (d: IncidentsData): number =>
  sum(d.days.filter((x) => x.t >= d.weekStart).map((x) => x.minutes));

const incidentTone = (i: Pick<IncidentInput, 'severity' | 'fixed'>): Tone =>
  !i.fixed || i.severity === 1 ? 'crit' : i.severity === 2 ? 'warn' : 'neutral';
const budgetTone = (used: number, budget: number): Tone =>
  used > budget ? 'crit' : used >= budget * 0.75 ? 'warn' : 'neutral';

/** Newest first. */
const newest = (d: IncidentsData): IncidentInput[] => [...d.incidents].sort((a, b) => b.at - a.at);

const POSTMORTEM_WORD: Record<IncidentInput['postmortem'], string> = { none: '', owed: 'Owed', published: 'Published' };

/**
 * Incidents: this week's outages, downtime and what was fixed.
 * Attention: `act` while an incident is open, or within 24 hours of a severity 1 incident ending; `watch` when downtime
 * in the four-week window is over its budget, or a postmortem is owed; else `calm`.
 */
export const incidents = defineExecCard<IncidentsData>({
  id: 'cto.incidents',
  persona: 'cto',
  title: 'Incidents',
  question: 'Is the system healthy, and what broke this week?',
  sources: ['incidents', 'promises'],
  emptyText: 'This week’s outages, downtime and what was fixed will show here. Connect an incident source.',
  attention(d) {
    const open = d.incidents.some((i) => !i.fixed);
    const fresh = d.incidents.some(
      (i) => i.severity === 1 && i.at <= d.today && d.today - (i.at + i.minutes * MINUTE) < DAY,
    );
    if (open || fresh) return 'act';
    if (downtimeMinutes(d) > d.budgetMinutes || d.incidents.some((i) => i.postmortem === 'owed')) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'downtime-vs-budget',
      label: 'Downtime against the budget',
      kinds: { a: 'stat', b: 'target' },
      a(d) {
        const used = downtimeMinutes(d);
        const week = weekMinutes(d);
        let run = 0;
        const gap = d.budgetMinutes - used;
        return {
          kind: 'stat',
          value: minutes(d.days.length ? used : null),
          label: 'Downtime in four weeks',
          tone: budgetTone(used, d.budgetMinutes),
          delta: d.days.length
            ? { value: used - d.previousMinutes, unit: 'minutes', goodWhen: 'down', label: 'vs the four weeks before' }
            : undefined,
          spark: d.days.map((x) => (run += x.minutes)),
          note: !d.days.length
            ? undefined
            : gap >= 0
              ? say`${minutes(week)} this week. ${minutes(gap)} left of the ${minutes(d.budgetMinutes)} allowed.`
              : say`${minutes(week)} this week. ${minutes(-gap)} over the ${minutes(d.budgetMinutes)} allowed.`,
        };
      },
      b(d) {
        const used = downtimeMinutes(d);
        const tone = budgetTone(used, d.budgetMinutes);
        return {
          kind: 'target',
          segments: d.days.length
            ? [{ label: 'Downtime', value: Math.max(0, used), tone: tone === 'neutral' ? 'accent' : tone }]
            : [],
          target: Math.max(0, d.budgetMinutes),
          targetLabel: 'Allowed',
          unit: 'minutes',
          max: Math.max(d.budgetMinutes * 1.5, used * 1.1, 1),
          caption:
            used > d.budgetMinutes
              ? say`${minutes(used - d.budgetMinutes)} past the budget. Risky launches wait until the window clears.`
              : say`${minutes(d.budgetMinutes - used)} of the budget left.`,
        };
      },
    },
    {
      id: 'incident-list',
      label: 'Incidents, newest first',
      kinds: { a: 'ranked', b: 'table' },
      a(d) {
        const list = newest(d).slice(0, 6);
        const top = Math.max(...list.map((i) => i.minutes), 0);
        return {
          kind: 'ranked',
          total: minutes(list.length ? sum(list.map((i) => i.minutes)) : null),
          totalLabel: 'Down in these',
          rows: list.map((i): RankedRowData => ({
            id: i.id,
            label: i.title,
            sub: say`Severity ${count(i.severity)}, ${date(i.at)}`,
            value: minutes(i.minutes),
            share: shareOf(i.minutes, top),
            tone: incidentTone(i),
            status: !i.fixed ? 'Open' : i.at >= d.weekStart ? 'Fixed' : undefined,
            who: i.owner,
          })),
        };
      },
      b(d) {
        return {
          kind: 'table',
          columns: [
            { label: 'Date', priority: 2 },
            { label: 'Incident' },
            { label: 'Downtime', align: 'end' },
            { label: 'Postmortem', priority: 3 },
          ],
          rows: newest(d)
            .slice(0, 6)
            .map((i): Cell[] => [
              date(i.at),
              i.title,
              { value: minutes(i.minutes), tone: incidentTone(i) },
              {
                text: !i.fixed ? 'Open' : POSTMORTEM_WORD[i.postmortem],
                tone: !i.fixed
                  ? 'crit'
                  : i.postmortem === 'owed'
                    ? 'warn'
                    : i.postmortem === 'published'
                      ? 'good'
                      : 'neutral',
              },
            ]),
        };
      },
    },
    {
      id: 'day-by-day',
      label: 'Downtime, day by day',
      kinds: { a: 'heat', b: 'series' },
      a(d) {
        const weeks = Math.max(1, Math.ceil(d.days.length / 7));
        const last = d.days[d.days.length - 1];
        const cells = Array.from({ length: weeks * 7 }, (_, i) => {
          const day = d.days[i];
          if (day) return { at: day.t, value: day.minutes };
          return { at: (last?.t ?? 0) + (i - d.days.length + 1) * DAY, value: null };
        });
        const peak = [...d.days].sort((a, b) => b.minutes - a.minutes)[0];
        const names = ['This week', 'Last week', '2 weeks ago', '3 weeks ago'];
        return {
          kind: 'heat',
          scale: 'sequential',
          columns: 7,
          cols: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          rows: Array.from({ length: weeks }, (_, r) => names[weeks - 1 - r] ?? 'Earlier'),
          unit: 'minutes',
          cells: d.days.length ? cells : [],
          caption:
            peak && peak.minutes > 0
              ? say`Each row is a week. The worst day is ${date(peak.t)}, ${minutes(peak.minutes)}.`
              : 'Each row is a week. No downtime in this window.',
        };
      },
      b: (d) => ({
        kind: 'series',
        series: [{ label: 'Downtime a day', values: d.days.map((x) => x.minutes) }],
        unit: 'minutes',
        x: d.days.map((x) => x.t),
      }),
    },
    {
      id: 'follow-ups',
      label: 'What is owed after an incident',
      kinds: { a: 'promises', b: 'timeline' },
      a(d) {
        const rows = [...d.promises].sort(byPromise);
        const open = rows.filter((p) => p.status !== 'kept');
        return {
          kind: 'promises',
          summary: !rows.length
            ? 'Nothing is owed after an incident.'
            : open.length
              ? say`${count(open.length)} open, ${count(rows.length - open.length)} kept.`
              : say`All ${count(rows.length)} kept.`,
          rows: rows.map((p): PromiseRowData => ({
            id: p.id,
            text: p.text,
            owner: p.owner,
            due: p.due,
            status: p.status,
          })),
        };
      },
      b(d) {
        const list = [...d.incidents].sort((a, b) => a.at - b.at);
        const ends = list.map((i) => i.postmortemAt ?? i.at);
        const from = (d.days[0]?.t ?? d.today - 28 * DAY) - DAY / 2;
        return {
          kind: 'timeline',
          start: from,
          end: Math.max(d.today, ...ends) + 3 * DAY,
          today: d.today,
          lanes: list.map((i): Lane => ({
            id: i.id,
            label: i.title,
            sub: say`Severity ${count(i.severity)}, ${minutes(i.minutes)}`,
            bars: [
              {
                start: i.at,
                end: Math.max(i.at, i.postmortemAt ?? i.at),
                tone: i.postmortem === 'published' ? 'good' : i.postmortem === 'owed' ? 'warn' : 'neutral',
                label:
                  i.postmortem === 'published'
                    ? 'Postmortem published'
                    : i.postmortem === 'owed'
                      ? 'Postmortem owed'
                      : 'No postmortem needed',
              },
            ],
          })),
        };
      },
    },
  ],
});

// =============================================================================================== cto.bottlenecks

/** A pull request, or any change waiting for a person to look at it. */
export interface ReviewInput {
  /** Stable id. */
  id: string;
  /** What it changes, in a few words. */
  title: string;
  /** Who wrote it. */
  author: Who;
  /** Who was asked to review it. */
  reviewer?: Who;
  /** When review was asked for, epoch ms. */
  openedAt: number;
  /** When someone first reviewed it, epoch ms. Empty while nobody has. */
  reviewedAt?: number | null;
  /** When it was approved, epoch ms. */
  approvedAt?: number | null;
  /** When it was merged, epoch ms. */
  mergedAt?: number | null;
  /** The project it belongs to, by name. */
  project?: string;
}

/** A task that cannot move until something outside the team does. */
export interface BlockedInput {
  /** Stable id. */
  id: string;
  /** What the task is. */
  title: string;
  /** Who is stuck with it. */
  owner: Who;
  /** When it became blocked, epoch ms. */
  since: number;
  /** When it was unblocked, epoch ms. Empty while it is still blocked. */
  clearedAt?: number | null;
  /** What it is waiting for, in a few words. */
  reason: string;
  /** The project it belongs to, by name. */
  project?: string;
}

/** Input of `cto.bottlenecks`. A host fills it from its code host and its project tracker. */
export interface BottlenecksData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Days a change may wait for its first review before it counts as stuck. */
  reviewLimit: number;
  /** Changes opened in the last two weeks and still open, plus those merged in that time. Timestamps are up to `today`. */
  reviews: ReviewInput[];
  /** Tasks blocked now, and those unblocked in the last two weeks. */
  blocked: BlockedInput[];
  /** Open promises that depend on a project with stuck work. */
  promises: Array<
    CtoPromise & {
      /** The project it depends on, by name. */
      project?: string;
      /** Who is waiting. */
      to?: string;
      /** Yearly revenue at stake. */
      amount?: number;
    }
  >;
  /** Currency prefix. Default `$`. */
  currency?: string;
}

/** Where a change is in review. `waiting`: nobody has looked. */
export type ReviewState = 'waiting' | 'reviewed' | 'approved' | 'merged';

const reached = (t: number | null | undefined, at: number): boolean => typeof t === 'number' && t <= at;

/** Where a change stood at a time, or `null` before it was opened. */
export function reviewState(r: ReviewInput, at: number): ReviewState | null {
  if (r.openedAt > at) return null;
  if (reached(r.mergedAt, at)) return 'merged';
  if (reached(r.approvedAt, at)) return 'approved';
  if (reached(r.reviewedAt, at)) return 'reviewed';
  return 'waiting';
}

/** Changes still waiting for a first review for longer than the limit, oldest first, with whole days waited. */
export function stuckReviews(d: BottlenecksData, at: number = d.today): Array<ReviewInput & { waited: number }> {
  return d.reviews
    .filter((r) => reviewState(r, at) === 'waiting' && at - r.openedAt > d.reviewLimit * DAY)
    .sort((a, b) => a.openedAt - b.openedAt)
    .map((r) => ({ ...r, waited: Math.floor((at - r.openedAt) / DAY) }));
}

/** Tasks blocked at a time, longest first, with whole days blocked. */
export function blockedTasks(d: BottlenecksData, at: number = d.today): Array<BlockedInput & { waited: number }> {
  return d.blocked
    .filter((b) => b.since <= at && !reached(b.clearedAt, at))
    .sort((a, b) => a.since - b.since)
    .map((b) => ({ ...b, waited: Math.floor((at - b.since) / DAY) }));
}

/** What is stuck now and a week ago. `oldest` is the longest wait in whole days. */
export function bottleneckCounts(d: BottlenecksData) {
  const reviews = stuckReviews(d);
  const blocked = blockedTasks(d);
  return {
    reviews: reviews.length,
    blocked: blocked.length,
    lastWeek: {
      reviews: stuckReviews(d, d.today - 7 * DAY).length,
      blocked: blockedTasks(d, d.today - 7 * DAY).length,
    },
    oldestReview: reviews[0]?.waited ?? 0,
    oldestBlocked: blocked[0]?.waited ?? 0,
    oldest: Math.max(reviews[0]?.waited ?? 0, blocked[0]?.waited ?? 0),
  };
}

/** Stuck reviews on each of the last `n` mornings, oldest first, ending today. */
export function stuckTrend(d: BottlenecksData, n = 10): number[] {
  return Array.from({ length: n }, (_, i) => stuckReviews(d, d.today - (n - 1 - i) * DAY).length);
}

/** How many of the changes opened in the seven days up to `at` have been reviewed, approved and merged by `at`. */
export function reviewFlow(d: BottlenecksData, at: number = d.today) {
  const cohort = d.reviews.filter((r) => r.openedAt > at - 7 * DAY && r.openedAt <= at);
  const merged = cohort.filter((r) => reached(r.mergedAt, at));
  const approved = cohort.filter((r) => reached(r.approvedAt, at) || reached(r.mergedAt, at));
  const reviewed = cohort.filter(
    (r) => reached(r.reviewedAt, at) || reached(r.approvedAt, at) || reached(r.mergedAt, at),
  );
  return { opened: cohort.length, reviewed: reviewed.length, approved: approved.length, merged: merged.length };
}

/** Where the changes opened in the seven days up to `at` stand: merged, approved, in review, waiting, stuck. */
function reviewSplit(d: BottlenecksData, at: number): number[] {
  const out = [0, 0, 0, 0, 0];
  for (const r of d.reviews) {
    if (!(r.openedAt > at - 7 * DAY && r.openedAt <= at)) continue;
    const s = reviewState(r, at);
    if (s === 'merged') out[0]! += 1;
    else if (s === 'approved') out[1]! += 1;
    else if (s === 'reviewed') out[2]! += 1;
    else if (at - r.openedAt > d.reviewLimit * DAY) out[4]! += 1;
    else out[3]! += 1;
  }
  return out;
}

/** One thing that has waited: a change for review, or a blocked task. */
export interface Wait {
  id: string;
  title: string;
  kind: 'review' | 'blocked';
  /** The author, or the owner of the blocked task. */
  who: Who;
  /** When the wait began, epoch ms. */
  since: number;
  /** Whole days waited. */
  waited: number;
  /** One line: who it waits for, or what it waits for. */
  note: Rich;
  project?: string;
}

/** Stuck reviews and blocked tasks together, the longest wait first. */
export function waits(d: BottlenecksData): Wait[] {
  const reviews = stuckReviews(d).map((r): Wait => ({
    id: r.id,
    title: r.title,
    kind: 'review',
    who: r.author,
    since: r.openedAt,
    waited: r.waited,
    note: r.reviewer ? say`Waiting for ${first(r.reviewer.name)}` : 'Nobody is assigned',
    project: r.project,
  }));
  const blocked = blockedTasks(d).map((b): Wait => ({
    id: b.id,
    title: b.title,
    kind: 'blocked',
    who: b.owner,
    since: b.since,
    waited: b.waited,
    note: b.reason,
    project: b.project,
  }));
  return [...reviews, ...blocked].sort((a, b) => a.since - b.since);
}

const waitTone = (w: Pick<Wait, 'kind' | 'waited'>): Tone =>
  w.waited >= 7 ? 'crit' : w.kind === 'review' || w.waited >= 3 ? 'warn' : 'neutral';
const reviewsTone = (n: number): Tone => (n >= 8 ? 'crit' : n >= 5 ? 'warn' : 'neutral');
const blockedTone = (n: number): Tone => (n >= 6 ? 'crit' : n >= 3 ? 'warn' : 'neutral');

/**
 * Bottlenecks: pull requests waiting for review over the limit, and blocked tasks.
 * Attention: `act` at 8 or more reviews waiting over the limit, 6 or more blocked tasks, or anything stuck for 14 days
 * or more; `watch` at 5 or more reviews over the limit, or 3 or more blocked tasks; else `calm`.
 */
export const bottlenecks = defineExecCard<BottlenecksData>({
  id: 'cto.bottlenecks',
  persona: 'cto',
  title: 'Bottlenecks',
  question: 'Where is the team stuck?',
  sources: ['code', 'tracker', 'promises'],
  emptyText:
    'Pull requests waiting for review and blocked tasks will show here. Connect a code host and a project tracker.',
  attention(d) {
    const c = bottleneckCounts(d);
    if (c.reviews >= 8 || c.blocked >= 6 || c.oldest >= 14) return 'act';
    if (c.reviews >= 5 || c.blocked >= 3) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'stuck-now',
      label: 'How much is stuck',
      kinds: { a: 'stat', b: 'split' },
      a(d) {
        const c = bottleneckCounts(d);
        const total = c.reviews + c.blocked;
        return {
          kind: 'stat',
          value: count(d.reviews.length || d.blocked.length ? total : null),
          label: 'Reviews and tasks stuck',
          tone: c.reviews >= 8 || c.blocked >= 6 ? 'crit' : c.reviews >= 5 || c.blocked >= 3 ? 'warn' : 'neutral',
          delta: {
            value: total - c.lastWeek.reviews - c.lastWeek.blocked,
            unit: 'count',
            goodWhen: 'down',
            label: 'vs a week ago',
          },
          spark: stuckTrend(d),
          note: say`${count(c.reviews)} waiting more than ${days(d.reviewLimit)} for a first review, ${count(c.blocked)} blocked. The longest wait is ${days(c.oldest)}.`,
        };
      },
      b(d) {
        const c = bottleneckCounts(d);
        return {
          kind: 'split',
          parts: [
            {
              kind: 'stat',
              value: count(c.reviews),
              label: 'Reviews waiting',
              tone: reviewsTone(c.reviews),
              delta: { value: c.reviews - c.lastWeek.reviews, unit: 'count', goodWhen: 'down', label: 'vs a week ago' },
              note: c.reviews ? say`Oldest: ${days(c.oldestReview)}.` : 'None over the limit.',
            },
            {
              kind: 'stat',
              value: count(c.blocked),
              label: 'Tasks blocked',
              tone: blockedTone(c.blocked),
              delta: { value: c.blocked - c.lastWeek.blocked, unit: 'count', goodWhen: 'down', label: 'vs a week ago' },
              note: c.blocked ? say`Oldest: ${days(c.oldestBlocked)}.` : 'Nothing blocked.',
            },
          ],
        };
      },
    },
    {
      id: 'review-flow',
      label: 'Where pull requests stall',
      kinds: { a: 'funnel', b: 'stacked' },
      a(d) {
        const now = reviewFlow(d);
        const before = reviewFlow(d, d.today - 7 * DAY);
        return {
          kind: 'funnel',
          stages: d.reviews.length
            ? [
                // more opened is more work coming in, not good news: its change is shown unjudged
                { label: 'Opened', value: now.opened, previous: before.opened, goodWhen: 'none' },
                { label: 'Reviewed', value: now.reviewed, previous: before.reviewed },
                { label: 'Approved', value: now.approved, previous: before.approved },
                { label: 'Merged', value: now.merged, previous: before.merged },
              ]
            : [],
        };
      },
      b(d) {
        return {
          kind: 'stacked',
          bars: d.reviews.length
            ? [
                { label: 'Opened in the last 7 days', values: reviewSplit(d, d.today) },
                { label: 'Opened the 7 days before', values: reviewSplit(d, d.today - 7 * DAY) },
              ]
            : [],
          legend: [
            { label: 'Merged', tone: 'good' },
            { label: 'Approved', tone: 'accent' },
            { label: 'In review', tone: 'muted' },
            { label: 'Waiting', tone: 'warn' },
            { label: 'Stuck', tone: 'crit' },
          ] satisfies Array<{ label: string; tone: SegmentTone }>,
          unit: 'count',
        };
      },
    },
    {
      id: 'longest-waits',
      label: 'What has waited longest',
      kinds: { a: 'ranked', b: 'timeline' },
      a(d) {
        const list = waits(d).slice(0, 8);
        const top = Math.max(...list.map((w) => w.waited), d.reviewLimit, 1);
        return {
          kind: 'ranked',
          rows: list.map((w): RankedRowData => ({
            id: w.id,
            label: w.title,
            sub: w.note,
            value: days(w.waited),
            share: shareOf(w.waited, top),
            mark: w.kind === 'review' ? shareOf(d.reviewLimit, top) : undefined,
            tone: waitTone(w),
            status: w.kind === 'blocked' ? 'Blocked' : undefined,
            who: w.who,
          })),
        };
      },
      b(d) {
        const list = waits(d).slice(0, 6);
        const from = Math.min(...list.map((w) => w.since), d.today - 3 * DAY) - DAY;
        return {
          kind: 'timeline',
          start: from,
          end: d.today + 2 * DAY,
          today: d.today,
          lanes: list.map((w): Lane => ({
            id: w.id,
            label: w.title,
            sub: say`${first(w.who.name)}, ${days(w.waited)}`,
            bars: [
              {
                start: w.since,
                end: Math.max(w.since, d.today),
                tone: waitTone(w),
                label: w.kind === 'blocked' ? 'Blocked' : 'Waiting for review',
              },
            ],
          })),
        };
      },
    },
    {
      id: 'held-up-promises',
      label: 'Promises held up by stuck work',
      kinds: { a: 'promises', b: 'ranked' },
      a(d) {
        const rows = [...d.promises].sort(byPromise);
        const stake = sum(rows.filter((p) => p.status !== 'kept').map((p) => p.amount));
        return {
          kind: 'promises',
          summary: !rows.length
            ? 'No customer promise depends on stuck work right now.'
            : stake
              ? say`${count(rows.length)} ${plural(rows.length, 'promise depends', 'promises depend')} on projects with stuck work: ${money(stake, d.currency)} a year.`
              : say`${count(rows.length)} ${plural(rows.length, 'promise depends', 'promises depend')} on projects with stuck work.`,
          rows: rows.map((p): PromiseRowData => ({
            id: p.id,
            text: p.text,
            owner: p.owner,
            due: p.due,
            status: p.status,
            stake: p.amount === undefined ? undefined : money(p.amount, d.currency),
            stakeLabel: p.amount === undefined ? undefined : 'a year',
            to: p.to,
          })),
        };
      },
      b(d) {
        const byProject = new Map<string, number>();
        for (const w of waits(d)) if (w.project) byProject.set(w.project, (byProject.get(w.project) ?? 0) + 1);
        const top = Math.max(...byProject.values(), 0);
        return {
          kind: 'ranked',
          rows: [...byProject.entries()]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .map(([project, n]): RankedRowData => {
              const ps = d.promises.filter((p) => p.project === project && p.status !== 'kept');
              const tone: Tone = ps.some((p) => p.status === 'late')
                ? 'crit'
                : ps.some((p) => p.status === 'at-risk')
                  ? 'warn'
                  : 'neutral';
              return {
                id: project,
                label: project,
                value: count(n),
                sub: ps.length
                  ? say`${count(ps.length)} customer ${plural(ps.length, 'promise')} riding on it, ${money(sum(ps.map((p) => p.amount)), d.currency)} a year`
                  : 'No customer promise depends on it',
                share: shareOf(n, top),
                tone,
                status: tone === 'neutral' ? undefined : tone === 'crit' ? 'Promise late' : 'Promise at risk',
              };
            }),
        };
      },
    },
  ],
});

// =============================================================================================== cto.infra

/** Input of `cto.infra`. A host fills it from its cloud bill and its spend source: the infrastructure categories only. */
export interface InfraCostData {
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** When the figures were read, epoch ms. */
  today: number;
  /** The days of the month so far, epoch ms (noon in the host's zone is safest), oldest first. */
  days: number[];
  /** Days in the month, to project the month's end. */
  daysInMonth: number;
  /** Infrastructure categories (cloud, AI inference). */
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
  /** Smallest overspend worth a signal. Default 2,000. */
  floor?: number;
  /** Ids of categories that have a hard spend cap in place. */
  capped: string[];
  /** Promises to bring a category down. */
  promises: Array<
    CtoPromise & {
      /** Id of the category it is about. */
      category: string;
      /** Monthly saving if kept. */
      saving?: number;
    }
  >;
}

/** One category with its spend so far, its usual level by now, the overspend and the multiple. */
export interface InfraRow {
  id: string;
  label: string;
  spent: number;
  usual: number;
  over: number;
  /** Spend as a multiple of usual (0 when usual is 0). */
  times: number;
  daily: number[];
  usualPerDay: number;
  topVendor?: { name: string; spent: number; usual: number };
  capped: boolean;
}

/** Each category, worst multiple first. */
export function infraRows(d: InfraCostData): InfraRow[] {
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
        usualPerDay: c.usualPerDay,
        topVendor: c.topVendor,
        capped: d.capped.includes(c.id),
      };
    })
    .sort((a, b) => b.times - a.times);
}

/** All categories together: spent, usual by now, and where the month ends if the rest of it runs at the usual level. */
export function infraTotals(d: InfraCostData) {
  const rows = infraRows(d);
  const spent = sum(rows.map((r) => r.spent));
  const usual = sum(rows.map((r) => r.usual));
  const perDay = sum(d.categories.map((c) => c.usualPerDay));
  return {
    spent,
    usual,
    over: spent - usual,
    times: usual > 0 ? spent / usual : 0,
    projected: spent + perDay * Math.max(0, d.daysInMonth - d.days.length),
    normalMonth: perDay * d.daysInMonth,
  };
}

const infraTone = (r: InfraRow, d: InfraCostData): Tone => {
  if (r.over < (d.floor ?? 2000)) return 'neutral';
  return r.times >= 2 ? 'crit' : r.times > d.band ? 'warn' : 'neutral';
};
const segmentOf = (t: Tone): SegmentTone => (t === 'neutral' ? 'accent' : t);

/**
 * Infra cost: cloud and AI spend this month against normal, with an alert when it rises.
 * Attention: `act` when a category is at twice its usual level or more and has no cap in place; `watch` when a
 * category is over the band (`band`, 1.25 in the fixtures), is capped but still at twice normal, or the total is 5% over;
 * else `calm`. A category counts only once it is over by `floor` (2,000) or more.
 */
export const infra = defineExecCard<InfraCostData>({
  id: 'cto.infra',
  persona: 'cto',
  title: 'Infra cost',
  question: 'Are cloud and AI costs normal this month?',
  sources: ['cloud', 'spend', 'promises'],
  emptyText:
    'Cloud and AI spend this month, against its normal level, will show here. Connect a cloud account and a spend source.',
  attention(d) {
    const rows = infraRows(d);
    if (!rows.length) return 'calm';
    const tones = rows.map((r) => infraTone(r, d));
    if (rows.some((r, i) => tones[i] === 'crit' && !r.capped)) return 'act';
    if (tones.some((t) => t !== 'neutral') || infraTotals(d).times >= 1.05) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'against-normal',
      label: 'Month to date against normal',
      kinds: { a: 'stat', b: 'target' },
      a(d) {
        const t = infraTotals(d);
        const rows = infraRows(d);
        const worst = rows[0];
        const tones = rows.map((r) => infraTone(r, d));
        let run = 0;
        const perDay = d.days.map((_, i) => sum(d.categories.map((c) => c.daily[i] ?? 0)));
        return {
          kind: 'stat',
          value: money(rows.length ? Math.round(t.spent) : null, d.currency),
          label: 'Cloud and AI so far this month',
          tone: tones.includes('crit') ? 'crit' : tones.includes('warn') ? 'warn' : 'neutral',
          delta: {
            value: t.usual > 0 ? (t.spent / t.usual - 1) * 100 : null,
            unit: 'percent',
            goodWhen: 'down',
            label: 'against the usual by now',
          },
          spark: perDay.map((v) => Math.round((run += v))),
          note:
            worst && worst.over >= (d.floor ?? 2000)
              ? say`Mostly ${worst.label}: ${money(Math.round(worst.over), d.currency)} over, ${ratio(worst.times)} its usual. On course for ${money(Math.round(t.projected), d.currency)} this month.`
              : say`Every category is at its usual level. On course for ${money(Math.round(t.projected), d.currency)} this month.`,
        };
      },
      b(d) {
        const t = infraTotals(d);
        const rows = infraRows(d).sort((a, b) => b.spent - a.spent);
        return {
          kind: 'target',
          segments: rows.map((r) => ({ label: r.label, value: r.spent, tone: segmentOf(infraTone(r, d)) })),
          target: t.usual,
          targetLabel: 'Usual by now',
          unit: 'money',
          currency: d.currency,
          caption:
            t.spent >= t.usual
              ? say`${money(Math.round(t.spent - t.usual), d.currency)} over the usual, ${count(d.days.length)} days in.`
              : say`${money(Math.round(t.usual - t.spent), d.currency)} under the usual, ${count(d.days.length)} days in.`,
        };
      },
    },
    {
      id: 'cloud-and-ai',
      label: 'Cloud against AI inference',
      kinds: { a: 'stacked', b: 'ranked' },
      a(d) {
        const rows = d.categories.map((c) => infraRows({ ...d, categories: [c] })[0]!);
        return {
          kind: 'stacked',
          bars: rows.length
            ? [
                { label: 'This month so far', values: rows.map((r) => r.spent) },
                { label: 'Usual by now', values: rows.map((r) => r.usual) },
              ]
            : [],
          legend: rows.map((r) => ({ label: r.label })),
          unit: 'money',
          currency: d.currency,
        };
      },
      b(d) {
        const rows = infraRows(d);
        const top = Math.max(...rows.flatMap((r) => [r.spent, r.usual]), 0);
        return {
          kind: 'ranked',
          total: money(rows.length ? Math.round(sum(rows.map((r) => r.spent))) : null, d.currency),
          totalLabel: 'Cloud and AI so far',
          rows: rows.map((r): RankedRowData => {
            const tone = infraTone(r, d);
            return {
              id: r.id,
              label: r.label,
              value: money(Math.round(r.spent), d.currency),
              sub: r.topVendor
                ? say`${r.topVendor.name}: ${money(r.topVendor.spent, d.currency)}, usual ${money(r.topVendor.usual, d.currency)}`
                : say`Usual by now: ${money(Math.round(r.usual), d.currency)}`,
              share: shareOf(r.spent, top),
              mark: shareOf(r.usual, top),
              tone,
              status: r.capped ? 'Capped' : tone === 'neutral' ? undefined : 'Above normal',
            };
          }),
        };
      },
    },
    {
      id: 'day-by-day',
      label: 'Day by day',
      kinds: { a: 'series', b: 'heat' },
      a(d) {
        const perDay = d.days.map((_, i) => Math.round(sum(d.categories.map((c) => c.daily[i] ?? 0))));
        const usual = Math.round(sum(d.categories.map((c) => c.usualPerDay)));
        return {
          kind: 'series',
          series: [{ label: 'Cloud and AI', values: perDay }],
          plan: { label: 'Usual', values: perDay.map(() => usual) },
          unit: 'money',
          currency: d.currency,
          x: d.days,
        };
      },
      b(d) {
        const perDay = d.days.map((_, i) => Math.round(sum(d.categories.map((c) => c.daily[i] ?? 0))));
        const usual = sum(d.categories.map((c) => c.usualPerDay));
        const peak = Math.max(...perDay, 0);
        const at = d.days[perDay.indexOf(peak)];
        return {
          kind: 'heat',
          scale: 'sequential',
          columns: Math.max(1, Math.min(perDay.length, 16)),
          unit: 'money',
          currency: d.currency,
          cells: perDay.map((v, i) => ({ at: d.days[i], value: v })),
          caption:
            usual > 0 && peak > usual * 1.25
              ? say`The peak is ${money(peak, d.currency)} on ${date(at ?? null)}, ${ratio(peak / usual)} a normal day.`
              : say`No day stands out. The peak is ${money(peak, d.currency)} on ${date(at ?? null)}.`,
        };
      },
    },
    {
      id: 'caps-and-promises',
      label: 'Who is bringing it down',
      kinds: { a: 'promises', b: 'table' },
      a(d) {
        const rows = [...d.promises].sort(byPromise);
        const open = rows.filter((p) => p.status !== 'kept');
        const saving = sum(rows.map((p) => p.saving));
        return {
          kind: 'promises',
          summary: !rows.length
            ? 'No one has promised to bring cloud or AI spend down.'
            : open.length
              ? say`${money(sum(open.map((p) => p.saving)), d.currency)} a month promised off, ${count(open.length)} still open.`
              : say`All ${count(rows.length)} kept: ${money(saving, d.currency)} a month off.`,
          rows: rows.map((p): PromiseRowData => ({
            id: p.id,
            text: p.text,
            owner: p.owner,
            due: p.due,
            status: p.status,
            stake: p.saving === undefined ? undefined : money(p.saving, d.currency),
            stakeLabel: p.saving === undefined ? undefined : 'a month off',
          })),
        };
      },
      b(d) {
        return {
          kind: 'table',
          columns: [
            { label: 'Category' },
            { label: 'Top vendor', priority: 3 },
            { label: 'Over normal', align: 'end' },
            { label: 'Cap' },
          ],
          rows: infraRows(d).map((r): Cell[] => {
            const promised = d.promises.some((p) => p.category === r.id && p.status !== 'kept');
            return [
              r.label,
              r.topVendor?.name ?? '',
              { value: money(Math.round(r.over), d.currency), tone: infraTone(r, d) },
              r.capped ? { text: 'In place', tone: 'good' } : promised ? { text: 'Promised', tone: 'warn' } : 'None',
            ];
          }),
        };
      },
    },
  ],
});

/** The chief technology officer's cards, in the order of the brief. */
export const CTO_CARDS: AnyExecCardSpec[] = [deliveries, incidents, bottlenecks, infra];

/**
 * The engineering chief's headline (JK-76): how many of the quarter's deliveries are late, from the deliveries card's
 * data. `crit` at two late, `warn` at one (the card itself also weighs the customer promises riding on it).
 */
export const CTO_HEADLINE = defineExecHeadline(deliveries, {
  label: 'Deliveries late',
  unit: 'count',
  goodWhen: 'down',
  read(d) {
    const late = deliveryRows(d).filter((r) => r.status === 'late');
    const tone: Tone = late.length >= 2 ? 'crit' : late.length === 1 ? 'warn' : 'neutral';
    return { value: d.projects.length ? late.length : null, tone, target: 0, targetLabel: 'None' };
  },
});
