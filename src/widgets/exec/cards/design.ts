// The head of design and brand's four cards: the queue of requests from the other teams, the screens and assets
// waiting for sign-off, the week's gallery of what shipped, and the usability friction customers report. Per card: a
// typed, source-agnostic data schema, an attention rule with its thresholds, and four takes with two treatments each.
// Plain data and pure functions: no JSX, no provider names, no clock, no formatted numbers.
import { count, date, days, percent, ratio, say, shareOf, sum } from '../format';
import { defineExecCard, defineExecHeadline } from '../spec';
import type {
  AgendaBlock,
  AnyExecCardSpec,
  Cell,
  HeatCell,
  PersonPulse,
  PromiseRowData,
  PromiseStatus,
  RankedRowData,
  Thumb,
  ThumbBadge,
  Tone,
  Who,
} from '../types';

const DAY = 86_400_000;
const WEEK = 7 * DAY;

const first = (name: string): string => name.split(/\s+/)[0] ?? name;
const fin = (n: number): number => (Number.isFinite(n) ? n : 0);
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** A promise made to someone, as the design cards show it. It comes from the promise tracker. */
export interface PromiseRef {
  /** Stable id of the promise. */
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
}

const PROMISE_TONE: Record<PromiseStatus, Tone> = { open: 'neutral', kept: 'good', 'at-risk': 'warn', late: 'crit' };
const PROMISE_WORD: Record<PromiseStatus, string> = { open: 'Open', kept: 'Kept', 'at-risk': 'At risk', late: 'Late' };
const PROMISE_ORDER: Record<PromiseStatus, number> = { late: 0, 'at-risk': 1, open: 2, kept: 3 };
const dueKey = (p: { due: number | null }): number => p.due ?? Number.MAX_SAFE_INTEGER;

/** Promises as rows: late first, then at risk, open and kept, each by date. A promise listed twice shows once. */
function promiseRows(list: readonly PromiseRef[], limit = 8): PromiseRowData[] {
  const seen = new Set<string>();
  return list
    .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
    .sort((a, b) => PROMISE_ORDER[a.status] - PROMISE_ORDER[b.status] || dueKey(a) - dueKey(b))
    .slice(0, limit)
    .map((p) => ({ id: p.id, text: p.text, owner: p.owner, due: p.due, status: p.status, to: p.to }));
}

// =============================================================================================== design.queue

/** Where a request stands. `queued` has nobody on it yet, `in-progress` has a designer, `blocked` waits on something. */
export type RequestStatus = 'queued' | 'in-progress' | 'blocked';

/** One open request to the design team. */
export interface DesignRequest {
  /** Stable id. */
  id: string;
  /** What is asked for, in a few words. */
  title: string;
  /** The team that asked ("Marketing"). */
  team: string;
  /** Who asked: usually the head of that team. */
  requester: Who;
  /** The launch or campaign it belongs to ("Pricing page refresh"). */
  launch?: string;
  /** When it is needed, epoch ms. `null` when no date was given. */
  due: number | null;
  /** The designer on it. Without one, nobody has picked it up. */
  assignee?: Who;
  /** Where it stands. */
  status: RequestStatus;
  /** Why it is blocked, or any one line worth a look. */
  note?: string;
  /** Design days of work still to do. Zero or less counts as nothing left. */
  daysLeft: number;
  /** A promise someone made that rides on this request. */
  promise?: PromiseRef;
}

/** Input of `design.queue`. A host fills it from its task tracker and the chat where requests arrive. */
export interface DesignQueueData {
  /** When the queue was read, epoch ms. */
  today: number;
  /** Open requests. */
  requests: DesignRequest[];
  /** The designers, with the design days each has in the next seven days, after meetings, reviews and time off. */
  designers: Array<{ who: Who; capacityDays: number }>;
}

/** Work due within a week counts to the end of the seventh day, so a week is 7.5 days from the moment it is read. */
const WEEK_AHEAD = 7.5 * DAY;
/** "Soon" is three days, counted to the end of the third day. */
const SOON = 3.5 * DAY;

/** A request with the facts the card judges it by. */
export interface QueueRow extends DesignRequest {
  /** Days of work left, never below zero. */
  left: number;
  /** Past its date. */
  overdue: boolean;
  /** Due within the next seven days (or already past). */
  dueWeek: boolean;
  /** Due within three days (or already past) with nobody on it. */
  nobodySoon: boolean;
}

/** Every request with its derived facts, in the order given. */
export function queueRows(d: DesignQueueData): QueueRow[] {
  return d.requests.map((r) => {
    const gap = r.due === null ? null : r.due - d.today;
    return {
      ...r,
      left: Math.max(0, fin(r.daysLeft)),
      overdue: gap !== null && gap < 0,
      dueWeek: gap !== null && gap <= WEEK_AHEAD,
      nobodySoon: !r.assignee && gap !== null && gap <= SOON,
    };
  });
}

/** What is due in the next seven days against the design days the team has: the load, as a share of capacity. */
export function queueLoad(d: DesignQueueData) {
  const rows = queueRows(d);
  const dueWeek = sum(rows.filter((r) => r.dueWeek).map((r) => r.left));
  const capacity = sum(d.designers.map((x) => Math.max(0, fin(x.capacityDays))));
  return {
    rows,
    dueWeek,
    capacity,
    load: capacity > 0 ? dueWeek / capacity : null,
    /** Overdue, or due within three days with nobody on it: the requests that need a decision today. */
    urgent: rows.filter((r) => r.overdue || r.nobodySoon),
  };
}

const loadTone = (load: number | null): Tone =>
  load === null ? 'neutral' : load >= 1.2 ? 'crit' : load >= 0.9 ? 'warn' : 'neutral';
const rowTone = (r: QueueRow): Tone =>
  r.overdue ? 'crit' : r.nobodySoon || r.status === 'blocked' ? 'warn' : 'neutral';

/** Each designer with the requests on them: how many, how much work, how much of it is due this week. */
export function designerLoads(d: DesignQueueData) {
  const rows = queueRows(d);
  return d.designers.map((x) => {
    const mine = rows.filter((r) => r.assignee?.id === x.who.id);
    const dueWeek = sum(mine.filter((r) => r.dueWeek).map((r) => r.left));
    const capacity = Math.max(0, fin(x.capacityDays));
    return {
      who: x.who,
      open: mine.length,
      left: sum(mine.map((r) => r.left)),
      dueWeek,
      capacity,
      load: capacity > 0 ? dueWeek / capacity : null,
      next: [...mine].sort((a, b) => (a.due ?? Number.MAX_SAFE_INTEGER) - (b.due ?? Number.MAX_SAFE_INTEGER))[0],
    };
  });
}

/** The requesting teams, with their open requests, the work in them and what is wrong with them. Most work first. */
export function teamsOf(d: DesignQueueData) {
  const groups = new Map<string, QueueRow[]>();
  for (const r of queueRows(d)) groups.set(r.team, [...(groups.get(r.team) ?? []), r]);
  return [...groups.entries()]
    .map(([team, rows]) => ({
      team,
      rows,
      left: sum(rows.map((r) => r.left)),
      overdue: rows.filter((r) => r.overdue).length,
      nobody: rows.filter((r) => r.nobodySoon && !r.overdue).length,
      nextDue: Math.min(...rows.map((r) => r.due ?? Number.MAX_SAFE_INTEGER)),
    }))
    .sort((a, b) => b.left - a.left || b.rows.length - a.rows.length);
}

/**
 * Design queue: open requests from the other teams, with the deadline and who is on each.
 * Attention: `act` when two or more requests are overdue, or due within three days with nobody on them, or when the
 * work due in the next seven days is 120% of the team's capacity or more; `watch` when one request is, or the work
 * due is 90% of capacity or more; else `calm`.
 */
export const queue = defineExecCard<DesignQueueData>({
  id: 'design.queue',
  persona: 'design',
  title: 'Design queue',
  question: 'How much is waiting on my team, and who is on each request?',
  sources: ['tracker', 'chat', 'design', 'promises'],
  emptyText:
    'Open design requests, with the team that asked, the deadline and who is on each, will show here. Connect a task tracker and a design source.',
  attention(d) {
    const l = queueLoad(d);
    if (l.urgent.length >= 2 || (l.load !== null && l.load >= 1.2)) return 'act';
    if (l.urgent.length >= 1 || (l.load !== null && l.load >= 0.9)) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'by-team',
      label: 'Open requests by team',
      kinds: { a: 'ranked', b: 'stacked' },
      a(d) {
        const teams = teamsOf(d);
        const top = Math.max(...teams.map((t) => t.left), 0);
        return {
          kind: 'ranked',
          total: count(d.requests.length),
          totalLabel: 'Open requests',
          rows: teams.slice(0, 7).map((t): RankedRowData => ({
            id: t.team,
            label: t.team,
            value: count(t.rows.length),
            sub:
              t.nextDue < Number.MAX_SAFE_INTEGER
                ? say`${days(Math.round(t.left * 10) / 10)} of work, next due ${date(t.nextDue)}`
                : say`${days(Math.round(t.left * 10) / 10)} of work, no date`,
            share: shareOf(t.left, top),
            tone: t.overdue ? 'crit' : t.nobody ? 'warn' : 'neutral',
            status: t.overdue ? 'Overdue' : t.nobody ? 'Nobody on it' : undefined,
          })),
        };
      },
      b(d) {
        const teams = teamsOf(d)
          .sort((a, b) => b.rows.length - a.rows.length)
          .slice(0, 7);
        return {
          kind: 'stacked',
          unit: 'count',
          legend: [
            { label: 'In progress', tone: 'accent' },
            { label: 'Waiting for a designer', tone: 'muted' },
            { label: 'Blocked', tone: 'warn' },
          ],
          bars: teams.map((t) => ({
            label: t.team,
            values: (['in-progress', 'queued', 'blocked'] as const).map(
              (s) => t.rows.filter((r) => r.status === s).length,
            ),
          })),
        };
      },
    },
    {
      id: 'due-next',
      label: 'What is due next',
      kinds: { a: 'timeline', b: 'agenda' },
      a(d) {
        const rows = queueRows(d)
          .filter((r) => r.due !== null)
          .sort((a, b) => (a.due as number) - (b.due as number))
          .slice(0, 8);
        const dues = rows.map((r) => r.due as number);
        return {
          kind: 'timeline',
          start: Math.min(d.today - 2 * DAY, ...dues) - DAY,
          end: Math.max(d.today + 7 * DAY, ...dues) + DAY,
          today: d.today,
          lanes: rows.map((r) => ({
            id: r.id,
            label: r.title,
            sub: say`${r.team}, ${r.assignee ? first(r.assignee.name) : 'nobody yet'}`,
            bars: [
              {
                start: Math.min(d.today, r.due as number),
                end: Math.max(d.today, r.due as number),
                tone: rowTone(r),
                label: r.overdue ? 'overdue' : 'due',
              },
            ],
          })),
        };
      },
      b(d) {
        const BUCKETS = [
          ['overdue', 'Overdue'],
          ['today', 'Today'],
          ['tomorrow', 'Tomorrow'],
          ['week', 'Later this week'],
          ['later', 'Next week or later'],
          ['none', 'No date'],
        ] as const;
        const bucket = (r: QueueRow): (typeof BUCKETS)[number][0] => {
          if (r.due === null) return 'none';
          if (r.overdue) return 'overdue';
          const n = Math.floor((r.due - d.today) / DAY);
          return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : n < 7 ? 'week' : 'later';
        };
        const rows = queueRows(d).sort(
          (a, b) => (a.due ?? Number.MAX_SAFE_INTEGER) - (b.due ?? Number.MAX_SAFE_INTEGER),
        );
        // the soonest seven, each with its team and who has it: as many as a card holds without scrolling
        const shown = new Set(rows.slice(0, AGENDA_ITEMS).map((r) => r.id));
        const blocks: AgendaBlock[] = BUCKETS.flatMap(([id, label]) => {
          const mine = rows.filter((r) => bucket(r) === id && shown.has(r.id));
          return mine.length || id === 'today'
            ? [
                {
                  id,
                  label,
                  today: id === 'today',
                  items: mine.slice(0, 8).map((r) => ({
                    id: r.id,
                    title: r.title,
                    sub: say`${r.team}, ${r.assignee ? first(r.assignee.name) : 'nobody yet'}`,
                    tone: rowTone(r),
                    value: days(Math.round(r.left * 10) / 10),
                  })),
                },
              ]
            : [];
        });
        return { kind: 'agenda', blocks: rows.length ? blocks : [] };
      },
    },
    {
      id: 'who-has-the-work',
      label: 'Who has the work',
      kinds: { a: 'people', b: 'target' },
      a(d) {
        const rows = queueRows(d);
        const loads = designerLoads(d).sort((a, b) => (b.load ?? -1) - (a.load ?? -1) || b.left - a.left);
        const nobody = rows.filter((r) => !r.assignee);
        const people: PersonPulse[] = loads.map((x) => ({
          who: x.who,
          chips: [
            { label: say`${count(x.open)} open` },
            { label: say`${days(Math.round(x.dueWeek * 10) / 10)} due this week`, tone: loadTone(x.load) },
          ],
          value: x.load === null ? undefined : percent(Math.round(x.load * 100)),
          tone: loadTone(x.load),
          note: x.next ? x.next.title : 'Nothing on them',
        }));
        if (nobody.length)
          people.push({
            who: { id: 'nobody', name: 'Nobody yet', role: 'Not picked up' },
            chips: [
              { label: say`${count(nobody.length)} open` },
              {
                label: say`${days(Math.round(sum(nobody.filter((r) => r.dueWeek).map((r) => r.left)) * 10) / 10)} due this week`,
                tone: nobody.some((r) => r.nobodySoon) ? 'warn' : 'neutral',
              },
            ],
            tone: nobody.some((r) => r.nobodySoon) ? 'warn' : 'neutral',
            note: nobody[0]?.title,
          });
        return { kind: 'people', rows: people };
      },
      b(d) {
        const l = queueLoad(d);
        const week = l.rows.filter((r) => r.dueWeek);
        const overdue = sum(week.filter((r) => r.overdue).map((r) => r.left));
        const nobody = sum(week.filter((r) => !r.overdue && !r.assignee).map((r) => r.left));
        const rest = sum(week.filter((r) => !r.overdue && r.assignee).map((r) => r.left));
        return {
          kind: 'target',
          unit: 'days',
          target: l.capacity,
          targetLabel: 'Design days this week',
          max: Math.max(l.capacity, l.dueWeek) * 1.15 || undefined,
          segments: week.length
            ? [
                { label: 'Due this week, on a designer', value: rest, tone: 'accent' },
                { label: 'Due this week, nobody on it', value: nobody, tone: 'warn' },
                { label: 'Overdue', value: overdue, tone: 'crit' },
              ]
            : [],
          caption: say`${days(Math.round(l.dueWeek * 10) / 10)} of work is due in the next 7 days, against ${days(l.capacity)} of design time.`,
        };
      },
    },
    {
      id: 'promises-on-the-queue',
      label: 'Promises that ride on the queue',
      kinds: { a: 'promises', b: 'table' },
      a(d) {
        const list = d.requests.flatMap((r) => (r.promise ? [r.promise] : []));
        const open = list.filter((p) => p.status !== 'kept').length;
        return {
          kind: 'promises',
          summary: d.requests.length
            ? list.length
              ? say`${count(open)} open ${plural(open, 'promise rides', 'promises ride')} on ${count(d.requests.filter((r) => r.promise).length)} ${plural(list.length, 'request', 'requests')}.`
              : 'No promise rides on an open request.'
            : undefined,
          rows: promiseRows(list, 5),
        };
      },
      b(d) {
        const rows = queueRows(d)
          .filter((r) => r.promise)
          .sort(
            (a, b) =>
              PROMISE_ORDER[a.promise!.status] - PROMISE_ORDER[b.promise!.status] ||
              dueKey(a.promise!) - dueKey(b.promise!),
          )
          .slice(0, 8);
        return {
          kind: 'table',
          columns: [
            { label: 'Request' },
            { label: 'Promised by' },
            { label: 'Due', align: 'end' },
            { label: 'Work left', align: 'end' },
          ],
          rows: rows.map((r): Cell[] => {
            const tone = PROMISE_TONE[r.promise!.status];
            return [
              r.title,
              first(r.promise!.owner.name),
              { value: date(r.promise!.due), tone },
              { value: days(Math.round(r.left * 10) / 10), tone },
            ];
          }),
        };
      },
    },
  ],
});

// =============================================================================================== design.approval

/** One screen or asset waiting for sign-off. */
export interface ApprovalItem {
  /** Stable id. */
  id: string;
  /** What is waiting, in a few words. */
  title: string;
  /** A screen of the product, or an asset (a deck, an image, a template). */
  kind: 'screen' | 'asset';
  /** The launch or project it belongs to. */
  project: string;
  /** When it was sent for sign-off, epoch ms. */
  submittedAt: number;
  /** Who has to approve it. */
  approver: Who;
  /** The designer who made it. */
  designer?: Who;
  /** A preview image URL. A neutral placeholder shows without it. */
  thumb?: string;
  /** A promise that waits on this sign-off. */
  promise?: PromiseRef;
}

/** Input of `design.approval`. A host fills it from its design files and the chat where sign-off is asked. */
export interface ApprovalData {
  /** When the list was read, epoch ms. */
  today: number;
  /** Everything waiting for sign-off. */
  items: ApprovalItem[];
  /** Days a sign-off may take before it counts as slow. Default 3. */
  windowDays?: number;
  /** How many were waiting each recent working day, and how many were cleared that day. Oldest first. */
  history: Array<{ at: number; waiting: number; cleared: number }>;
}

const windowOf = (d: ApprovalData): number => Math.max(1, Math.round(fin(d.windowDays ?? 3)));

/** Whole days since it was sent, never below zero. */
export const waitedDays = (today: number, submittedAt: number): number =>
  Math.max(0, Math.floor((fin(today) - fin(submittedAt)) / DAY));

const waitTone = (waited: number, win: number): Tone =>
  waited >= win + 2 ? 'crit' : waited >= win ? 'warn' : 'neutral';

/** Items with the days they have waited and a judgement, longest wait first. */
export function approvals(d: ApprovalData) {
  const win = windowOf(d);
  return d.items
    .map((it) => {
      const waited = waitedDays(d.today, it.submittedAt);
      return { ...it, waited, tone: waitTone(waited, win) };
    })
    .sort((a, b) => b.waited - a.waited);
}

/** The people who hold sign-offs, with how many each holds and the oldest wait. Oldest wait first. */
export function approvers(d: ApprovalData) {
  const groups = new Map<string, { who: Who; items: ReturnType<typeof approvals> }>();
  for (const it of approvals(d)) {
    const g = groups.get(it.approver.id) ?? { who: it.approver, items: [] };
    g.items.push(it);
    groups.set(it.approver.id, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, oldest: g.items[0]?.waited ?? 0 }))
    .sort((a, b) => b.oldest - a.oldest || b.items.length - a.items.length);
}

/** Items with a second line an agenda card holds without scrolling. */
const AGENDA_ITEMS = 7;

const ageBadge = (waited: number, tone?: Tone): ThumbBadge => ({
  label: waited < 1 ? 'Today' : say`${days(waited)}`,
  tone,
});

/**
 * Awaiting approval: screens and assets waiting for sign-off, for how many days, and from whom.
 * Attention: `act` when anything has waited 5 days or more (the window plus two); `watch` when anything has waited 3
 * days or more (`windowDays`); else `calm`.
 */
export const approval = defineExecCard<ApprovalData>({
  id: 'design.approval',
  persona: 'design',
  title: 'Awaiting approval',
  question: 'What is waiting for sign-off, for how long, and from whom?',
  sources: ['design', 'chat', 'promises'],
  emptyText:
    'Screens and assets waiting for sign-off, with how many days and from whom, will show here. Connect a design source and a chat source.',
  attention(d) {
    const win = windowOf(d);
    const oldest = Math.max(0, ...d.items.map((it) => waitedDays(d.today, it.submittedAt)));
    if (oldest >= win + 2) return 'act';
    if (oldest >= win) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'longest-wait',
      label: 'Waiting the longest',
      kinds: { a: 'ranked', b: 'thumbs' },
      a(d) {
        const win = windowOf(d);
        const rows = approvals(d);
        const top = Math.max(win, ...rows.map((r) => r.waited));
        return {
          kind: 'ranked',
          total: count(rows.length),
          totalLabel: 'Waiting for sign-off',
          rows: rows.slice(0, 8).map((r): RankedRowData => ({
            id: r.id,
            label: r.title,
            sub: say`${r.project}, waiting on ${r.approver.name}`,
            value: days(r.waited),
            share: shareOf(r.waited, top),
            mark: shareOf(win, top),
            tone: r.tone,
            who: r.approver,
            status: r.waited >= win ? 'Past the window' : undefined,
          })),
        };
      },
      b(d) {
        // the one waiting longest is the hero: it is the card's answer
        return {
          kind: 'thumbs',
          layout: 'hero',
          items: approvals(d)
            .slice(0, 5)
            .map((r): Thumb => ({
              id: r.id,
              title: r.title,
              src: r.thumb,
              meta: `${first(r.approver.name)}, ${r.project}`,
              badge: ageBadge(r.waited, r.tone),
            })),
        };
      },
    },
    {
      id: 'by-approver',
      label: 'Who is holding sign-off',
      kinds: { a: 'people', b: 'stacked' },
      a(d) {
        return {
          kind: 'people',
          rows: approvers(d)
            .slice(0, 8)
            .map((g): PersonPulse => ({
              who: g.who,
              chips: [
                { label: say`${count(g.items.length)} waiting` },
                { label: say`oldest ${days(g.oldest)}`, tone: waitTone(g.oldest, windowOf(d)) },
              ],
              value: count(g.items.length),
              tone: waitTone(g.oldest, windowOf(d)),
              note: g.items[0]?.title,
            })),
        };
      },
      b(d) {
        const win = windowOf(d);
        const band = (waited: number): 0 | 1 | 2 => (waited >= win + 2 ? 2 : waited >= win ? 1 : 0);
        return {
          kind: 'stacked',
          unit: 'count',
          legend: [
            { label: `Under ${win} days`, tone: 'muted' },
            { label: `${win} to ${win + 1} days`, tone: 'warn' },
            { label: `${win + 2} days or more`, tone: 'crit' },
          ],
          bars: approvers(d)
            .slice(0, 7)
            .map((g) => ({
              label: g.who.name,
              values: [0, 1, 2].map((b) => g.items.filter((it) => band(it.waited) === b).length),
            })),
        };
      },
    },
    {
      id: 'promises-held-up',
      label: 'Promises waiting on a sign-off',
      kinds: { a: 'promises', b: 'timeline' },
      a(d) {
        const held = approvals(d).filter((it) => it.promise);
        return {
          kind: 'promises',
          summary: d.items.length
            ? held.length
              ? say`${count(held.length)} ${plural(held.length, 'promise waits', 'promises wait')} on a sign-off.`
              : 'No promise waits on a sign-off.'
            : undefined,
          rows: promiseRows(held.map((it) => it.promise!)),
        };
      },
      b(d) {
        const win = windowOf(d);
        const held = approvals(d)
          .filter((it) => it.promise)
          .sort((a, b) => dueKey(a.promise!) - dueKey(b.promise!))
          .slice(0, 6);
        const times = held.flatMap((it) => [it.submittedAt, ...(it.promise!.due === null ? [] : [it.promise!.due])]);
        return {
          kind: 'timeline',
          start: Math.min(d.today - 3 * DAY, ...times) - DAY,
          end: Math.max(d.today + 4 * DAY, ...times) + DAY,
          today: d.today,
          lanes: held.map((it) => ({
            id: it.id,
            label: it.title,
            sub:
              it.promise!.due === null
                ? say`${first(it.approver.name)} to approve`
                : say`${first(it.approver.name)} to approve, promised for ${date(it.promise!.due)}`,
            bars: [
              {
                start: Math.min(it.submittedAt, d.today),
                end: Math.max(it.submittedAt, d.today),
                tone: waitTone(it.waited, win),
                label: 'waiting',
              },
              ...(it.promise!.due === null
                ? []
                : [
                    {
                      start: it.promise!.due,
                      end: it.promise!.due,
                      tone: PROMISE_TONE[it.promise!.status],
                      label: PROMISE_WORD[it.promise!.status],
                    },
                  ]),
            ],
          })),
        };
      },
    },
    {
      id: 'day-by-day',
      label: 'Waiting, day by day',
      kinds: { a: 'heat', b: 'series' },
      a(d) {
        const h = [...d.history].sort((x, y) => x.at - y.at);
        const last = h[h.length - 1];
        return {
          kind: 'heat',
          scale: 'sequential',
          unit: 'count',
          columns: Math.max(1, h.length),
          cells: h.map((x): HeatCell => ({ at: x.at, value: x.waiting })),
          caption: last
            ? say`${count(last.waiting)} waiting now, ${count(last.cleared)} cleared since the last working day.`
            : undefined,
        };
      },
      b(d) {
        const h = [...d.history].sort((x, y) => x.at - y.at);
        return {
          kind: 'series',
          unit: 'count',
          x: h.map((x) => x.at),
          series: [
            { label: 'Waiting', values: h.map((x) => x.waiting) },
            { label: 'Cleared', values: h.map((x) => x.cleared) },
          ],
        };
      },
    },
  ],
});

// =============================================================================================== design.gallery

/** One piece of work that shipped or was finished. */
export interface ShippedItem {
  /** Stable id. */
  id: string;
  /** What it is, in a few words. */
  title: string;
  /** A screen of the product, an asset (a deck, a template), or a page (a web page, a landing page). */
  kind: 'screen' | 'asset' | 'page';
  /** The launch or project it belongs to. */
  project: string;
  /** The team it was made for ("Sales"). */
  team: string;
  /** When it shipped or was finished, epoch ms. */
  finishedAt: number;
  /** Who made it. Not a designer when it shipped without design. */
  madeBy: Who;
  /** True when it went through a design review before it shipped. */
  reviewed: boolean;
  /** A preview image URL. A neutral placeholder shows without it. */
  thumb?: string;
}

/** Input of `design.gallery`. A host fills it from its design files and the record of what shipped. */
export interface GalleryData {
  /** When the gallery was read, epoch ms. */
  today: number;
  /** Days the gallery looks back. Default 7. */
  windowDays?: number;
  /** Everything that shipped or was finished. Older work is left out by the card. */
  items: ShippedItem[];
  /** Promises to ship design work, open and kept. */
  promised: PromiseRef[];
}

const galleryWindow = (d: GalleryData): number => Math.max(1, Math.round(fin(d.windowDays ?? 7)));

/** What shipped inside the window, newest first. */
export function shipped(d: GalleryData): ShippedItem[] {
  const from = d.today - galleryWindow(d) * DAY;
  return d.items
    .filter((it) => it.finishedAt <= d.today && it.finishedAt >= from)
    .sort((a, b) => b.finishedAt - a.finishedAt);
}

/** What shipped inside the window without a design review. */
export const unreviewed = (d: GalleryData): ShippedItem[] => shipped(d).filter((it) => !it.reviewed);

const KIND_LABEL: Record<ShippedItem['kind'], string> = { screen: 'Screens', asset: 'Assets', page: 'Pages' };
const KINDS: ShippedItem['kind'][] = ['screen', 'asset', 'page'];

/** The people who made what shipped, with their count, what went without review, and the latest piece. Most first. */
export function makers(d: GalleryData) {
  const groups = new Map<string, { who: Who; items: ShippedItem[] }>();
  for (const it of shipped(d)) {
    const g = groups.get(it.madeBy.id) ?? { who: it.madeBy, items: [] };
    g.items.push(it);
    groups.set(it.madeBy.id, g);
  }
  return [...groups.values()]
    .map((g) => ({
      ...g,
      unreviewed: g.items.filter((it) => !it.reviewed).length,
      latest: g.items[0] as ShippedItem,
    }))
    .sort((a, b) => b.items.length - a.items.length || b.latest.finishedAt - a.latest.finishedAt);
}

/**
 * Weekly gallery: thumbnails of what shipped or was finished, with what went out without a design review.
 * Attention: `act` when three or more pieces shipped without a design review in the window (7 days); `watch` when one
 * or two did; else `calm`. Two pieces out without review is worth a look, not an alarm.
 */
export const gallery = defineExecCard<GalleryData>({
  id: 'design.gallery',
  persona: 'design',
  title: 'Weekly gallery',
  question: 'What shipped this week, and did it go through design?',
  sources: ['design', 'promises'],
  emptyText: 'Thumbnails of what shipped or was finished this week will show here. Connect a design source.',
  attention(d) {
    const n = unreviewed(d).length;
    return n >= 3 ? 'act' : n >= 1 ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'shipped',
      label: 'Shipped or finished in the last 7 days',
      kinds: { a: 'thumbs', b: 'agenda' },
      a(d) {
        return {
          kind: 'thumbs',
          items: shipped(d)
            .slice(0, 6)
            .map((it): Thumb => ({
              id: it.id,
              title: it.title,
              src: it.thumb,
              meta: `${it.team}, ${first(it.madeBy.name)}`,
              badge: it.reviewed
                ? ageBadge(waitedDays(d.today, it.finishedAt), 'neutral')
                : { label: 'No review', tone: 'warn' },
            })),
        };
      },
      b(d) {
        const groups = new Map<string, ShippedItem[]>();
        // the newest seven, grouped by team: as many as a card holds without scrolling
        for (const it of shipped(d).slice(0, AGENDA_ITEMS)) groups.set(it.team, [...(groups.get(it.team) ?? []), it]);
        return {
          kind: 'agenda',
          blocks: [...groups.entries()].map(([team, list]) => ({
            id: team,
            label: team,
            items: list.slice(0, 4).map((it) => ({
              id: it.id,
              title: it.title,
              sub: it.reviewed
                ? say`${first(it.madeBy.name)}, ${date(it.finishedAt)}`
                : say`${first(it.madeBy.name)}, ${date(it.finishedAt)}, no design review`,
              who: it.madeBy,
              tone: it.reviewed ? undefined : ('warn' as const),
            })),
          })),
        };
      },
    },
    {
      id: 'who-made-it',
      label: 'Who made it',
      kinds: { a: 'people', b: 'stacked' },
      a(d) {
        return {
          kind: 'people',
          rows: makers(d)
            .slice(0, 8)
            .map((m): PersonPulse => ({
              who: m.who,
              chips: [
                { label: say`${count(m.items.length)} shipped` },
                ...(m.unreviewed ? [{ label: say`${count(m.unreviewed)} without review`, tone: 'warn' as const }] : []),
              ],
              value: count(m.items.length),
              lastAt: m.latest.finishedAt,
              tone: m.unreviewed ? 'warn' : undefined,
              note: m.latest.title,
            })),
        };
      },
      b(d) {
        return {
          kind: 'stacked',
          unit: 'count',
          legend: KINDS.map((k) => ({ label: KIND_LABEL[k] })),
          bars: makers(d)
            .slice(0, 7)
            .map((m) => ({
              label: m.who.name,
              values: KINDS.map((k) => m.items.filter((it) => it.kind === k).length),
            })),
        };
      },
    },
    {
      id: 'without-review',
      label: 'Shipped without a design review',
      kinds: { a: 'split', b: 'table' },
      a(d) {
        const all = shipped(d);
        const bad = unreviewed(d);
        return {
          kind: 'split',
          parts: [
            {
              kind: 'stat',
              value: count(all.length),
              label: 'Shipped or finished',
              note: say`In the last ${count(galleryWindow(d))} days.`,
            },
            {
              kind: 'stat',
              value: count(bad.length),
              label: 'Without a design review',
              tone: bad.length >= 3 ? 'crit' : bad.length >= 1 ? 'warn' : 'good',
              note: bad.length
                ? say`${bad
                    .slice(0, 3)
                    .map((it) => it.title)
                    .join(', ')}.`
                : 'Everything went through design.',
            },
          ],
        };
      },
      b(d) {
        const rows = shipped(d).sort((a, b) => Number(a.reviewed) - Number(b.reviewed) || b.finishedAt - a.finishedAt);
        return {
          kind: 'table',
          columns: [{ label: 'Piece' }, { label: 'For' }, { label: 'Made by' }, { label: 'Review', align: 'end' }],
          rows: rows
            .slice(0, 10)
            .map((it): Cell[] => [
              it.title,
              it.team,
              first(it.madeBy.name),
              { text: it.reviewed ? 'Yes' : 'No', tone: it.reviewed ? 'good' : 'crit' },
            ]),
        };
      },
    },
    {
      id: 'promised-to-ship',
      label: 'Promised, and still to ship',
      kinds: { a: 'promises', b: 'timeline' },
      a(d) {
        const open = d.promised.filter((p) => p.status !== 'kept').length;
        const kept = d.promised.length - open;
        return {
          kind: 'promises',
          summary: d.promised.length
            ? say`${count(open)} promised and not yet shipped, ${count(kept)} kept.`
            : undefined,
          rows: promiseRows(d.promised),
        };
      },
      b(d) {
        const list = [...d.promised].sort((a, b) => dueKey(a) - dueKey(b)).slice(0, 7);
        const dues = list.flatMap((p) => (p.due === null ? [] : [p.due]));
        return {
          kind: 'timeline',
          start: Math.min(d.today - 3 * DAY, ...dues) - DAY,
          end: Math.max(d.today + 5 * DAY, ...dues) + DAY,
          today: d.today,
          lanes: list.map((p) => ({
            id: p.id,
            label: p.text,
            sub: say`${first(p.owner.name)}${p.to ? `, for ${p.to}` : ''}`,
            bars:
              p.due === null
                ? []
                : [{ start: p.due, end: p.due, tone: PROMISE_TONE[p.status], label: PROMISE_WORD[p.status] }],
          })),
        };
      },
    },
  ],
});

// =============================================================================================== design.friction

/** One customer complaint about the experience of the product. */
export interface Complaint {
  /** Stable id. */
  id: string;
  /** The screen it is about ("Onboarding checklist"). */
  screen: string;
  /** When it was said, epoch ms. */
  at: number;
  /** `blocked` the customer could not finish what they came to do; `slowed` they finished, but it was hard. */
  severity: 'blocked' | 'slowed';
  /** Where it was heard. */
  channel: 'support' | 'call' | 'interview';
  /** Who said it. */
  customer?: string;
  /** What they said, short. */
  quote: string;
}

/** Input of `design.friction`. A host fills it from its support inbox and its meeting notes. */
export interface FrictionData {
  /** When the data was read, epoch ms. */
  today: number;
  /** How many 7-day windows are compared, the last one ending today. Default 6. */
  weeks?: number;
  /** Complaints, any order. Anything older than the windows is left out by the card. */
  complaints: Complaint[];
  /** Promises that answer a complaint: a fix, or a date for a customer. */
  promises: Array<PromiseRef & { screen: string }>;
}

const weeksOf = (d: FrictionData): number => Math.min(12, Math.max(2, Math.round(fin(d.weeks ?? 6))));
const CHANNEL_WORD: Record<Complaint['channel'], string> = {
  support: 'support',
  call: 'a sales call',
  interview: 'an interview',
};

/** What one screen's complaints look like: the count in each 7-day window, the usual, the multiple, a judgement. */
export interface ScreenStat {
  screen: string;
  /** Complaints in each window, oldest first. The last is the 7 days to today. */
  counts: number[];
  /** Complaints in the last 7 days. */
  now: number;
  /** Of those, how many left the customer unable to finish. */
  stuck: number;
  /** The mean of the three windows before. */
  usual: number;
  /** `now` against the usual (a usual under one counts as one). */
  times: number;
  /** The newest complaint in the last 7 days, or the newest ever when there is none. */
  latest: Complaint;
  /** The last 7 days' complaints, newest first. */
  recent: Complaint[];
  tone: Tone;
}

const frictionTone = (now: number, times: number): Tone =>
  now >= 6 && times >= 2.5 ? 'crit' : now >= 4 && times >= 1.5 ? 'warn' : 'neutral';

/** Screens ranked by this week's complaints, with their windows. */
export function frictionScreens(d: FrictionData): ScreenStat[] {
  const n = weeksOf(d);
  const groups = new Map<string, Complaint[]>();
  for (const c of d.complaints) {
    const age = d.today - c.at;
    if (!(age >= 0 && age < n * WEEK)) continue;
    groups.set(c.screen, [...(groups.get(c.screen) ?? []), c]);
  }
  return [...groups.entries()]
    .map(([screen, list]): ScreenStat => {
      const counts = new Array<number>(n).fill(0);
      for (const c of list) counts[n - 1 - Math.floor((d.today - c.at) / WEEK)]! += 1;
      const before = counts.slice(Math.max(0, n - 4), n - 1);
      const usual = before.length ? sum(before) / before.length : 0;
      const now = counts[n - 1]!;
      const times = now / Math.max(usual, 1);
      const sorted = [...list].sort((a, b) => b.at - a.at);
      const recent = sorted.filter((c) => d.today - c.at < WEEK);
      return {
        screen,
        counts,
        now,
        stuck: recent.filter((c) => c.severity === 'blocked').length,
        usual,
        times,
        latest: recent[0] ?? (sorted[0] as Complaint),
        recent,
        tone: frictionTone(now, times),
      };
    })
    .sort((a, b) => b.now - a.now || b.times - a.times || a.screen.localeCompare(b.screen));
}

const weekLabel = (i: number, n: number): string => (i === n - 1 ? 'Now' : `${n - 1 - i}w`);
const quoted = (c: Complaint): string => `“${c.quote}”`;

/**
 * Usability friction: customer complaints about the experience, grouped by screen.
 * Attention: `act` when a screen has 6 or more complaints in the last 7 days and at least 2.5 times its usual (the
 * mean of the three weeks before, counting a usual under one as one); `watch` at 4 or more and 1.5 times; else `calm`.
 */
export const friction = defineExecCard<FrictionData>({
  id: 'design.friction',
  persona: 'design',
  title: 'Usability friction',
  question: 'Where do customers struggle with the experience?',
  sources: ['support', 'notes', 'promises'],
  emptyText:
    'Customer complaints about the experience, grouped by screen, will show here. Connect a support inbox and your meeting notes.',
  attention(d) {
    const tones = frictionScreens(d).map((s) => s.tone);
    return tones.includes('crit') ? 'act' : tones.includes('warn') ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'by-screen',
      label: 'Complaints by screen, last 7 days',
      kinds: { a: 'ranked', b: 'stacked' },
      a(d) {
        const rows = frictionScreens(d);
        const top = Math.max(...rows.map((s) => Math.max(s.now, s.usual)), 0);
        const worst = rows.find((s) => s.tone === 'crit') ?? rows.find((s) => s.tone === 'warn');
        return {
          kind: 'ranked',
          // why it is loud: the count is over the last 7 days, so a spike keeps the card urgent until it rolls out
          summary:
            worst && worst.usual > 0
              ? say`${worst.screen}: ${count(worst.now)} complaints in 7 days, ${ratio(worst.now / worst.usual)} the usual. It stays urgent while the last 7 days hold them.`
              : undefined,
          total: count(sum(rows.map((s) => s.now))),
          totalLabel: 'Complaints in 7 days',
          rows: rows.slice(0, 7).map((s): RankedRowData => ({
            id: s.screen,
            label: s.screen,
            value: count(s.now),
            sub:
              s.tone === 'neutral'
                ? say`Usual ${count(Math.round(s.usual))} a week`
                : say`${count(s.stuck)} could not finish, usual ${count(Math.round(s.usual))} a week`,
            share: shareOf(s.now, top),
            mark: shareOf(s.usual, top),
            tone: s.tone,
            status: s.tone === 'neutral' ? undefined : 'Rising',
          })),
        };
      },
      b(d) {
        return {
          kind: 'stacked',
          unit: 'count',
          legend: [
            { label: 'Could not finish', tone: 'crit' },
            { label: 'Slowed down', tone: 'warn' },
          ],
          bars: frictionScreens(d)
            .slice(0, 6)
            .map((s) => ({ label: s.screen, values: [s.stuck, s.now - s.stuck] })),
        };
      },
    },
    {
      id: 'week-by-week',
      label: 'Week by week',
      kinds: { a: 'heat', b: 'series' },
      a(d) {
        const n = weeksOf(d);
        const rows = frictionScreens(d).slice(0, 5);
        return {
          kind: 'heat',
          scale: 'sequential',
          unit: 'count',
          columns: n,
          cols: Array.from({ length: n }, (_, i) => weekLabel(i, n)),
          rows: rows.map((s) => s.screen),
          cells: rows.flatMap((s) =>
            s.counts.map((v, i): HeatCell => ({ label: `${s.screen}, ${weekLabel(i, n)}`, value: v })),
          ),
          caption: rows.length ? 'Complaints in each 7 days. 1w is the week before now.' : undefined,
        };
      },
      b(d) {
        const n = weeksOf(d);
        return {
          kind: 'series',
          unit: 'count',
          x: Array.from({ length: n }, (_, i) => d.today - (n - 1 - i) * WEEK),
          series: frictionScreens(d)
            .slice(0, 3)
            .map((s) => ({ label: s.screen, values: s.counts })),
        };
      },
    },
    {
      id: 'in-their-words',
      label: 'In their words',
      kinds: { a: 'agenda', b: 'table' },
      a(d) {
        return {
          kind: 'agenda',
          blocks: frictionScreens(d)
            .slice(0, 4)
            .map((s) => ({
              id: s.screen,
              label: s.screen,
              items: (s.recent.length ? s.recent : [s.latest]).slice(0, 2).map((c) => ({
                id: c.id,
                title: quoted(c),
                sub: say`${c.customer ?? 'A customer'}, ${CHANNEL_WORD[c.channel]}, ${date(c.at)}`,
                tone: c.severity === 'blocked' ? ('crit' as const) : ('warn' as const),
              })),
            })),
        };
      },
      b(d) {
        return {
          kind: 'table',
          columns: [{ label: 'Screen' }, { label: 'Latest complaint' }, { label: 'This week', align: 'end' }],
          rows: frictionScreens(d)
            .slice(0, 7)
            .map((s): Cell[] => [s.screen, quoted(s.latest), { value: count(s.now), tone: s.tone }]),
        };
      },
    },
    {
      id: 'promised-fixes',
      label: 'Promised, and who is waiting',
      kinds: { a: 'promises', b: 'people' },
      a(d) {
        const open = d.promises.filter((p) => p.status !== 'kept').length;
        return {
          kind: 'promises',
          summary: d.promises.length
            ? say`${count(open)} open ${plural(open, 'promise answers', 'promises answer')} a complaint.`
            : undefined,
          rows: promiseRows(d.promises),
        };
      },
      b(d) {
        const byCustomer = new Map<string, { name: string; list: Complaint[] }>();
        for (const c of d.complaints) {
          const age = d.today - c.at;
          if (!c.customer || !(age >= 0 && age < WEEK)) continue;
          const g = byCustomer.get(c.customer) ?? { name: c.customer, list: [] };
          g.list.push(c);
          byCustomer.set(c.customer, g);
        }
        for (const p of d.promises)
          if (p.to && !byCustomer.has(p.to) && p.status !== 'kept') byCustomer.set(p.to, { name: p.to, list: [] });
        const rows = [...byCustomer.values()]
          .map((g) => {
            const promise = d.promises.find((p) => p.to === g.name);
            const latest = [...g.list].sort((a, b) => b.at - a.at)[0];
            const tone: Tone = promise
              ? PROMISE_TONE[promise.status]
              : g.list.some((c) => c.severity === 'blocked')
                ? 'warn'
                : 'neutral';
            return { g, promise, latest, tone };
          })
          .sort((a, b) => Number(!!b.promise) - Number(!!a.promise) || b.g.list.length - a.g.list.length)
          .slice(0, 7);
        return {
          kind: 'people',
          rows: rows.map(({ g, promise, latest, tone }): PersonPulse => ({
            who: { id: `customer-${slug(g.name)}`, name: g.name, role: 'Customer' },
            chips: [
              { label: say`${count(g.list.length)} ${plural(g.list.length, 'complaint', 'complaints')}` },
              ...(promise
                ? [
                    {
                      label: promise.due === null ? 'Promised' : say`Promised for ${date(promise.due)}`,
                      tone: PROMISE_TONE[promise.status],
                    },
                  ]
                : []),
            ],
            lastAt: latest?.at ?? null,
            tone,
            note: promise ? promise.text : latest?.screen,
          })),
        };
      },
    },
  ],
});

/** The head of design and brand's cards, in the order of the brief. */
export const DESIGN_CARDS: AnyExecCardSpec[] = [queue, approval, gallery, friction];

/**
 * The head of design's headline (JK-76): the longest wait for a sign-off, in days, from the approval card's data.
 * `crit` at the window plus two days, `warn` at the window, as the card's own rule.
 */
export const DESIGN_HEADLINE = defineExecHeadline(approval, {
  label: 'Longest wait for sign-off',
  unit: 'days',
  goodWhen: 'down',
  read(d) {
    const win = windowOf(d);
    const oldest = Math.max(0, ...d.items.map((it) => waitedDays(d.today, it.submittedAt)));
    return { value: oldest, tone: waitTone(oldest, win), target: win, targetLabel: 'Window' };
  },
});
