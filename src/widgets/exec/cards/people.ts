// The head of people's four cards: Hiring plan, Stuck candidates, 1:1 rhythm and Team movement. All four are people
// data, so every spec is `privacy: 'restricted'`: a host shows them only on the head of people's board and the chief
// executive's. They hold roles, stages, dates and counts, never pay, health or reasons for leaving.
// Per card: a typed, source-agnostic schema, helpers the takes and the attention rule share, and four takes of two
// treatments each. Plain data and pure functions: no JSX, no provider names, no clock, no formatted numbers.
import { count, date, days, percent, say, shareOf, sum } from '../format';
import { defineExecCard, defineExecHeadline } from '../spec';
import type { AnyExecCardSpec, PromiseRowData, PromiseStatus, Tone, Who } from '../types';

const DAY = 86_400_000;

const by =
  <T>(key: (x: T) => number) =>
  (a: T, b: T) =>
    key(b) - key(a);
const first = (name: string): string => name.split(/\s+/)[0] ?? name;
/** Whole days from `from` to `to`, never negative. */
const daysBetween = (from: number, to: number): number =>
  Number.isFinite(from) && Number.isFinite(to) ? Math.max(0, Math.floor((to - from) / DAY)) : 0;
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/** A promise as the people cards carry it: a person said they would do something by a date. */
export interface PeoplePromise {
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
  /** Who is waiting on it. */
  to?: string;
  /** When it was made, epoch ms. */
  madeAt?: number;
  /** Roles it opens, when it is about hiring. */
  roles?: number;
}

const promiseRow = (p: PeoplePromise): PromiseRowData => ({
  id: p.id,
  text: p.text,
  owner: p.owner,
  due: p.due,
  status: p.status,
  to: p.to,
  stake: p.roles ? count(p.roles) : undefined,
  stakeLabel: p.roles ? (p.roles === 1 ? 'role to open' : 'roles to open') : undefined,
});

const promiseTone = (s: PromiseStatus): Tone =>
  s === 'kept' ? 'good' : s === 'late' ? 'crit' : s === 'at-risk' ? 'warn' : 'neutral';
/** Late first, then at risk, then open, then kept; the soonest due first inside each. */
const byUrgency = (a: PeoplePromise, b: PeoplePromise): number => {
  const rank = (p: PeoplePromise) => ({ late: 0, 'at-risk': 1, open: 2, kept: 3 })[p.status];
  return rank(a) - rank(b) || (a.due ?? Infinity) - (b.due ?? Infinity);
};

// =============================================================================================== people.hiring

/** Where a role is in hiring. `approved` is signed off but not posted, `open` is recruiting, `offer` has an offer out or accepted, `filled` has started. */
export type RoleStage = 'approved' | 'open' | 'offer' | 'filled';

/** A role in the annual plan that has been released. */
export interface HiringRole {
  /** Stable id. */
  id: string;
  /** Job title ("Senior backend engineer"). */
  title: string;
  /** Team it hires into. */
  team: string;
  /** Where it is. */
  stage: RoleStage;
  /** When the headcount was approved, epoch ms. */
  approvedAt: number;
  /** When the role was posted, epoch ms. `null` until it is. */
  openedAt: number | null;
  /** Start date: of the person who started (`filled`) or is due to (`offer`), epoch ms. */
  startAt?: number | null;
  /** Days a posted role may take before it counts as late. */
  targetDays: number;
  /** The recruiter running it. */
  recruiter?: Who;
}

/** Input of `people.hiring`. A host fills it from its recruiting system and its headcount plan. */
export interface HiringPlanData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Hires the annual plan calls for. */
  planned: number;
  /** Hires the plan's phasing expects to have started by today. */
  plannedToDate: number;
  /** Every role released from the plan this year: started, in offer, posted, or approved and waiting. */
  roles: HiringRole[];
  /** Open promises about hiring: opening roles, deciding what they need. */
  promises: PeoplePromise[];
}

/** Whole days a role has been posted. Zero until it is. */
export const daysOpen = (r: HiringRole, today: number): number =>
  r.openedAt === null ? 0 : daysBetween(r.openedAt, today);
/** A posted role past its target days. */
export const isLate = (r: HiringRole, today: number): boolean =>
  r.stage === 'open' && daysOpen(r, today) > r.targetDays;

/** Where the plan stands: counts by stage, late roles, roles not yet released, and how far behind its phasing. */
export function hiringCounts(d: HiringPlanData) {
  const roles = d.roles;
  const filled = roles.filter((r) => r.stage === 'filled').length;
  const offer = roles.filter((r) => r.stage === 'offer').length;
  const approved = roles.filter((r) => r.stage === 'approved').length;
  const late = roles.filter((r) => isLate(r, d.today)).length;
  const open = roles.filter((r) => r.stage === 'open').length;
  const released = roles.length;
  return {
    planned: d.planned,
    filled,
    offer,
    approved,
    open,
    late,
    onTime: open - late,
    released,
    unreleased: Math.max(0, d.planned - released),
    behind: Math.max(0, d.plannedToDate - filled),
    /** Approved roles that have waited a whole day or more to be posted. */
    waiting: roles.filter((r) => r.stage === 'approved' && daysBetween(r.approvedAt, d.today) >= 1).length,
  };
}

const hiringTone = (c: ReturnType<typeof hiringCounts>): Tone =>
  c.late >= 4 || c.behind >= 3 ? 'crit' : c.late >= 2 || c.waiting > 0 || c.behind >= 2 ? 'warn' : 'neutral';

/**
 * Hiring plan: roles started, in offer, open and late against the annual plan.
 * Attention: `act` when 4 or more open roles are past their target days, or hiring is 3 or more starts behind the
 * plan's phasing; `watch` when 2 or more roles are late, an approved role has waited a day or more to be posted, or
 * hiring is 2 starts behind; else `calm`.
 */
export const hiring = defineExecCard<HiringPlanData>({
  id: 'people.hiring',
  persona: 'people',
  title: 'Hiring plan',
  question: 'Will we hire in time: which roles are open, filled or late against the plan?',
  sources: ['hiring', 'promises'],
  privacy: 'restricted',
  emptyText: 'Open, filled and late roles against the annual plan will show here. Connect a recruiting source.',
  attention(d) {
    const t = hiringTone(hiringCounts(d));
    return t === 'crit' ? 'act' : t === 'warn' ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'against-plan',
      label: 'Filled, open and late against the plan',
      kinds: { a: 'target', b: 'stat' },
      a(d) {
        const c = hiringCounts(d);
        const segments = [
          { label: 'Started', value: c.filled, tone: 'good' as const },
          { label: 'In offer', value: c.offer, tone: 'accent' as const },
          { label: 'Open', value: c.onTime, tone: 'muted' as const },
          { label: 'Late', value: c.late, tone: 'crit' as const },
          { label: 'Approved', value: c.approved, tone: 'warn' as const },
        ].filter((s) => s.value !== 0);
        return {
          kind: 'target',
          segments: c.released === 0 ? [] : segments,
          target: d.planned,
          targetLabel: 'Annual plan',
          unit: 'count',
          max: Math.max(d.planned, c.released),
          caption: say`${count(c.released)} of ${count(d.planned)} planned roles are released. ${count(c.unreleased)} still to approve.`,
        };
      },
      b(d) {
        const c = hiringCounts(d);
        return {
          kind: 'stat',
          value: count(c.open),
          label: c.open === 1 ? 'Role open now' : 'Roles open now',
          tone: hiringTone(c),
          target: { value: c.filled, target: d.plannedToDate, unit: 'count', label: 'Started, plan to date' },
          note:
            c.late > 0
              ? say`${count(c.late)} past ${c.late === 1 ? 'its' : 'their'} target days. ${count(c.offer)} in offer, ${count(c.approved)} approved and not posted.`
              : say`None past target days. ${count(c.offer)} in offer, ${count(c.approved)} approved and not posted.`,
        };
      },
    },
    {
      id: 'by-team',
      label: 'Roles by team',
      kinds: { a: 'stacked', b: 'ranked' },
      a(d) {
        const teams = teamRows(d);
        return {
          kind: 'stacked',
          bars: teams.slice(0, 6).map((t) => ({
            label: t.team,
            values: [t.filled, t.offer, t.onTime, t.late, t.approved],
          })),
          legend: [
            { label: 'Started', tone: 'good' },
            { label: 'In offer', tone: 'accent' },
            { label: 'Open', tone: 'muted' },
            { label: 'Late', tone: 'crit' },
            { label: 'Approved', tone: 'warn' },
          ],
          unit: 'count',
        };
      },
      b(d) {
        const teams = teamRows(d).slice(0, 7);
        const top = Math.max(...teams.map((t) => t.active), 0);
        return {
          kind: 'ranked',
          total: count(sum(teams.map((t) => t.active))),
          totalLabel: 'Roles in progress',
          rows: teams.map((t) => ({
            id: t.team,
            label: t.team,
            value: count(t.active),
            sub: say`${count(t.filled)} started, ${count(t.late)} late`,
            share: shareOf(t.active, top),
            tone: t.late > 0 ? ('crit' as const) : t.approved > 0 ? ('warn' as const) : ('neutral' as const),
            status: t.late > 0 ? 'Late' : undefined,
          })),
        };
      },
    },
    {
      id: 'open-longest',
      label: 'Roles open the longest',
      kinds: { a: 'timeline', b: 'table' },
      a(d) {
        const open = d.roles
          .filter((r) => r.stage === 'open' && r.openedAt !== null)
          .sort(by((r) => daysOpen(r, d.today)))
          .slice(0, 6);
        const starts = open.map((r) => r.openedAt as number);
        const targets = open.map((r) => (r.openedAt as number) + r.targetDays * DAY);
        return {
          kind: 'timeline',
          start: Math.min(...starts, d.today) - 3 * DAY,
          end: Math.max(...targets, d.today) + 10 * DAY,
          today: d.today,
          lanes: open.map((r) => {
            const n = daysOpen(r, d.today);
            const tone: Tone = isLate(r, d.today) ? 'crit' : n >= r.targetDays * 0.85 ? 'warn' : 'good';
            return {
              id: r.id,
              label: r.title,
              sub: say`${days(n)} of ${days(r.targetDays)}, ${r.team}`,
              bars: [
                { start: r.openedAt as number, end: Math.max(d.today, r.openedAt as number), tone },
                {
                  start: (r.openedAt as number) + r.targetDays * DAY,
                  end: (r.openedAt as number) + r.targetDays * DAY,
                  tone: 'neutral' as const,
                  label: 'Target',
                },
              ],
            };
          }),
        };
      },
      b(d) {
        const open = d.roles
          .filter((r) => r.stage === 'open')
          .sort(by((r) => daysOpen(r, d.today)))
          .slice(0, 8);
        return {
          kind: 'table',
          columns: [
            { label: 'Role' },
            { label: 'Team', priority: 2 },
            { label: 'Recruiter', priority: 3 },
            { label: 'Open', align: 'end' },
            { label: 'Target', align: 'end' },
          ],
          rows: open.map((r) => [
            r.title,
            r.team,
            r.recruiter ? r.recruiter.name.split(/\s+/)[0]! : 'None yet',
            { value: days(daysOpen(r, d.today)), tone: isLate(r, d.today) ? 'crit' : 'neutral' },
            days(r.targetDays),
          ]),
        };
      },
    },
    {
      id: 'promises',
      label: 'Promises that open the roles',
      kinds: { a: 'promises', b: 'agenda' },
      a(d) {
        const open = d.promises.filter((p) => p.status !== 'kept');
        const roles = sum(open.map((p) => p.roles));
        return {
          kind: 'promises',
          summary: d.promises.length
            ? open.length
              ? say`${count(open.length)} open ${plural(open.length, 'promise', 'promises')} behind the plan${roles ? `, ${roles} ${plural(roles, 'role', 'roles')} to open` : ''}.`
              : 'Every hiring promise has been kept.'
            : undefined,
          rows: [...d.promises].sort(byUrgency).map(promiseRow),
        };
      },
      b(d) {
        const dated = [...d.promises]
          .filter((p) => p.due !== null)
          .sort((a, b) => (a.due as number) - (b.due as number));
        const dayKey = (t: number) => Math.floor(t / DAY);
        const blocks: Array<{ at: number; items: typeof dated }> = [];
        for (const p of dated) {
          const k = dayKey(p.due as number);
          const hit = blocks.find((b) => dayKey(b.at) === k);
          if (hit) hit.items.push(p);
          else blocks.push({ at: p.due as number, items: [p] });
        }
        return {
          kind: 'agenda',
          blocks: blocks.map((b) => ({
            id: `due-${dayKey(b.at)}`,
            at: b.at,
            today: dayKey(b.at) === dayKey(d.today),
            items: b.items.map((p) => ({
              id: p.id,
              title: p.text,
              sub: p.to ? say`${p.owner.name}, for ${p.to}` : p.owner.name,
              tone: promiseTone(p.status),
              who: p.owner,
            })),
          })),
        };
      },
    },
  ],
});

interface TeamRow {
  team: string;
  filled: number;
  offer: number;
  onTime: number;
  late: number;
  approved: number;
  /** Roles in progress: offer, open and approved. */
  active: number;
}

/** Roles by team, the team with the most in progress first. */
export function teamRows(d: HiringPlanData): TeamRow[] {
  const teams = new Map<string, TeamRow>();
  for (const r of d.roles) {
    const t = teams.get(r.team) ?? { team: r.team, filled: 0, offer: 0, onTime: 0, late: 0, approved: 0, active: 0 };
    if (r.stage === 'filled') t.filled += 1;
    else if (r.stage === 'offer') t.offer += 1;
    else if (r.stage === 'approved') t.approved += 1;
    else if (isLate(r, d.today)) t.late += 1;
    else t.onTime += 1;
    teams.set(r.team, t);
  }
  return [...teams.values()]
    .map((t) => ({ ...t, active: t.offer + t.onTime + t.late + t.approved }))
    .sort(by((t) => t.active * 100 + t.late * 10 + t.filled));
}

// =============================================================================================== people.stuck

/** A candidate waiting for an answer from the company. */
export interface WaitingCandidate {
  /** Stable id. */
  id: string;
  /** The candidate. `role` is the job they applied for. */
  who: Who;
  /** Name of the stage they are in, one of `StuckCandidatesData.stages`. */
  stage: string;
  /** When they last heard from the company, epoch ms. The wait runs from here. */
  waitingSince: number;
  /** Who owes the answer: a recruiter or the hiring manager. */
  owner: Who;
  /** The day the company said it would answer, epoch ms. `null` when it gave none. */
  promisedBy: number | null;
}

/** Input of `people.stuck`. A host fills it from its recruiting system: candidates whose next step is the company's. */
export interface StuckCandidatesData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Days of waiting after which a candidate counts as stuck. */
  limitDays: number;
  /** Stage names in hiring order ("Recruiter screen", "Final interview"). */
  stages: string[];
  /** Everyone waiting on an answer, stuck or not. */
  candidates: WaitingCandidate[];
  /** How many were stuck at each of the last mornings, oldest first, today last. */
  trend: number[];
}

/** Whole days a candidate has waited. */
export const waitingDays = (c: WaitingCandidate, today: number): number => daysBetween(c.waitingSince, today);

/** Candidates past the limit, the longest wait first. */
export const stuckList = (d: StuckCandidatesData): WaitingCandidate[] =>
  d.candidates.filter((c) => waitingDays(c, d.today) > d.limitDays).sort(by((c) => waitingDays(c, d.today)));

/** How a promised reply stands: late once its day has passed, at risk on its last day, else open. */
export function replyStatus(c: WaitingCandidate, today: number): PromiseStatus {
  if (c.promisedBy === null) return 'open';
  return c.promisedBy < today ? 'late' : c.promisedBy - today < DAY ? 'at-risk' : 'open';
}

const waitTone = (n: number, limit: number): Tone => (n > limit + 3 ? 'crit' : n > limit ? 'warn' : 'neutral');

/**
 * Stuck candidates: candidates who have waited more than 5 days (`limitDays`) for an answer.
 * Attention: `act` when any candidate has waited 3 days past the limit (8 days) or 3 or more are stuck; `watch` when
 * any candidate is past the limit; else `calm`.
 */
export const stuck = defineExecCard<StuckCandidatesData>({
  id: 'people.stuck',
  persona: 'people',
  title: 'Stuck candidates',
  question: 'Who has been waiting on us for an answer for more than 5 days?',
  sources: ['hiring', 'promises'],
  privacy: 'restricted',
  emptyText: 'Candidates waiting on a reply for more than 5 days will show here. Connect a recruiting source.',
  attention(d) {
    const list = stuckList(d);
    if (!list.length) return 'calm';
    return waitingDays(list[0]!, d.today) >= d.limitDays + 3 || list.length >= 3 ? 'act' : 'watch';
  },
  takes: [
    {
      id: 'over-limit',
      label: 'Waiting more than 5 days',
      kinds: { a: 'ranked', b: 'stat' },
      a(d) {
        const all = [...d.candidates].sort(by((c) => waitingDays(c, d.today))).slice(0, 8);
        const top = Math.max(...all.map((c) => waitingDays(c, d.today)), d.limitDays, 1);
        return {
          kind: 'ranked',
          total: count(stuckList(d).length),
          totalLabel: `Waiting more than ${d.limitDays} days`,
          rows: all.map((c) => {
            const n = waitingDays(c, d.today);
            return {
              id: c.id,
              label: c.who.name,
              sub: say`${c.who.role ?? 'Candidate'}, ${c.stage}`,
              value: days(n),
              share: shareOf(n, top),
              mark: shareOf(d.limitDays, top),
              tone: waitTone(n, d.limitDays),
              who: c.owner,
              status: n > d.limitDays ? 'Stuck' : undefined,
            };
          }),
        };
      },
      b(d) {
        const list = stuckList(d);
        const worst = list[0];
        const prev = d.trend.length > 1 ? d.trend[d.trend.length - 2]! : null;
        return {
          kind: 'stat',
          value: count(list.length),
          label: `${list.length === 1 ? 'Candidate' : 'Candidates'} waiting more than ${d.limitDays} days`,
          tone: waitTone(worst ? waitingDays(worst, d.today) : 0, d.limitDays),
          delta: {
            value: prev === null ? null : list.length - prev,
            unit: 'count',
            goodWhen: 'down',
            label: 'since yesterday',
          },
          spark: d.trend,
          note: worst
            ? say`Longest: ${worst.who.name}, ${days(waitingDays(worst, d.today))} for the ${(worst.who.role ?? 'open').toLowerCase()} role. ${count(d.candidates.length - list.length)} more ${d.candidates.length - list.length === 1 ? 'is' : 'are'} waiting, not yet past the limit.`
            : say`Nobody is past the limit. ${count(d.candidates.length)} ${d.candidates.length === 1 ? 'candidate is' : 'candidates are'} waiting on an answer.`,
        };
      },
    },
    {
      id: 'by-stage',
      label: 'Where they are stuck',
      kinds: { a: 'stacked', b: 'heat' },
      a(d) {
        return {
          kind: 'stacked',
          bars: d.stages.map((stage) => {
            const here = d.candidates.filter((c) => c.stage === stage);
            const over = here.filter((c) => waitingDays(c, d.today) > d.limitDays).length;
            return { label: stage, values: [here.length - over, over] };
          }),
          legend: [
            { label: 'Within the limit', tone: 'muted' },
            { label: 'Past the limit', tone: 'crit' },
          ],
          unit: 'count',
        };
      },
      b(d) {
        const buckets = waitBuckets(d.limitDays);
        const cells = d.stages.flatMap((stage) =>
          buckets.map((b) => ({
            label: `${stage}, ${b.label}`,
            value: d.candidates.filter((c) => {
              const n = waitingDays(c, d.today);
              return c.stage === stage && n >= b.from && n <= b.to;
            }).length,
          })),
        );
        const over = stuckList(d).length;
        return {
          kind: 'heat',
          scale: 'sequential',
          columns: buckets.length,
          rows: d.stages,
          cols: buckets.map((b) => b.label),
          unit: 'count',
          cells,
          caption: over
            ? say`${count(over)} of ${count(d.candidates.length)} waiting ${d.candidates.length === 1 ? 'candidate is' : 'candidates are'} past ${days(d.limitDays)}.`
            : say`${count(d.candidates.length)} waiting, none past ${days(d.limitDays)}.`,
        };
      },
    },
    {
      id: 'by-owner',
      label: 'Who owes the answer',
      kinds: { a: 'people', b: 'table' },
      a(d) {
        const owners = ownerRows(d);
        return {
          kind: 'people',
          rows: owners.slice(0, 6).map((o) => ({
            who: o.who,
            tone: waitTone(o.oldest, d.limitDays),
            chips: [
              { label: say`${count(o.waiting)} waiting`, tone: 'neutral' as const },
              ...(o.over
                ? [{ label: say`${count(o.over)} past the limit`, tone: waitTone(o.oldest, d.limitDays) }]
                : []),
            ],
            value: days(o.oldest),
            note: say`Longest: ${o.names[0] ?? ''}`,
          })),
        };
      },
      b(d) {
        const owners = ownerRows(d);
        return {
          kind: 'table',
          columns: [
            { label: 'Owner' },
            { label: 'Waiting', align: 'end' },
            { label: 'Past limit', align: 'end' },
            { label: 'Longest', align: 'end' },
          ],
          rows: owners
            .slice(0, 8)
            .map((o) => [
              o.who.name,
              count(o.waiting),
              { value: count(o.over), tone: o.over ? waitTone(o.oldest, d.limitDays) : 'neutral' },
              days(o.oldest),
            ]),
        };
      },
    },
    {
      id: 'promised-replies',
      label: 'Replies we promised',
      kinds: { a: 'promises', b: 'timeline' },
      a(d) {
        const list = promisedReplies(d);
        const late = list.filter((p) => p.status === 'late').length;
        return {
          kind: 'promises',
          summary: list.length
            ? late
              ? say`${count(late)} promised ${plural(late, 'reply is', 'replies are')} late.`
              : 'No promised reply is late.'
            : undefined,
          rows: list.map(promiseRow),
        };
      },
      b(d) {
        const list = d.candidates
          .filter((c) => c.promisedBy !== null)
          .sort(by((c) => waitingDays(c, d.today)))
          .slice(0, 6);
        const times = list.flatMap((c) => [c.waitingSince, c.promisedBy as number]);
        return {
          kind: 'timeline',
          start: Math.min(...times, d.today) - DAY,
          end: Math.max(...times, d.today) + 2 * DAY,
          today: d.today,
          lanes: list.map((c) => {
            const status = replyStatus(c, d.today);
            return {
              id: c.id,
              label: c.who.name,
              sub: say`${c.owner.name}, ${days(waitingDays(c, d.today))} waiting`,
              bars: [
                { start: c.waitingSince, end: Math.max(c.waitingSince, d.today), tone: promiseTone(status) },
                {
                  start: c.promisedBy as number,
                  end: c.promisedBy as number,
                  tone: 'neutral' as const,
                  label: 'Promised',
                },
              ],
            };
          }),
        };
      },
    },
  ],
});

/** Buckets of waiting time, from the limit: "0 to 2 days" up to "9 days or more". */
function waitBuckets(limit: number): Array<{ label: string; from: number; to: number }> {
  const l = Math.max(1, Math.round(limit));
  const lo = Math.max(0, Math.round(l / 2) - 1);
  return [
    { label: `0 to ${lo}`, from: 0, to: lo },
    { label: `${lo + 1} to ${l}`, from: lo + 1, to: l },
    { label: `${l + 1} to ${l + 3}`, from: l + 1, to: l + 3 },
    { label: `${l + 4}+`, from: l + 4, to: Infinity },
  ];
}

/** The people who owe candidates an answer, the longest wait first. */
function ownerRows(d: StuckCandidatesData) {
  const owners = new Map<string, { who: Who; waiting: number; over: number; oldest: number; names: string[] }>();
  for (const c of [...d.candidates].sort(by((x) => waitingDays(x, d.today)))) {
    const n = waitingDays(c, d.today);
    const o = owners.get(c.owner.id) ?? { who: c.owner, waiting: 0, over: 0, oldest: 0, names: [] };
    o.waiting += 1;
    if (n > d.limitDays) o.over += 1;
    o.oldest = Math.max(o.oldest, n);
    o.names.push(c.who.name);
    owners.set(c.owner.id, o);
  }
  return [...owners.values()].sort(by((o) => o.oldest));
}

/** The replies the company promised its candidates, as promises: late first. */
export function promisedReplies(d: StuckCandidatesData): PeoplePromise[] {
  return d.candidates
    .filter((c) => c.promisedBy !== null)
    .map((c): PeoplePromise => ({
      id: `reply-${c.id}`,
      text: `Tell ${c.who.name} where the ${(c.who.role ?? 'open').toLowerCase()} role stands`,
      owner: c.owner,
      due: c.promisedBy,
      status: replyStatus(c, d.today),
      to: c.who.name,
      madeAt: c.waitingSince,
    }))
    .sort(byUrgency);
}

// =============================================================================================== people.oneonone

/** A person and their manager, with when they last met one to one. */
export interface OneOnOnePair {
  /** Stable id. */
  id: string;
  /** The report. */
  who: Who;
  /** Their manager. */
  manager: Who;
  /** Team of the report. */
  team: string;
  /** The report is on the leadership team (reports to the chief executive). */
  leadership: boolean;
  /** Last 1:1 held, epoch ms. `null` when none is on record. */
  lastAt: number | null;
  /** 1:1s held in each of the weeks of `OneOnOneData.weeks`, oldest first. */
  held: number[];
}

/** Input of `people.oneonone`. A host fills it from the calendar: a 1:1 is a meeting of one manager and one report. */
export interface OneOnOneData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Days without a 1:1 after which a pair counts as overdue. */
  limitDays: number;
  /** The weeks `held` counts, oldest first, the current week last. `label` is how the host writes the week's first day. */
  weeks: Array<{ label: string; t: number }>;
  /** Every manager and report pair. */
  pairs: OneOnOnePair[];
  /** What managers promised about the gaps: "I will book time with her this week". */
  bookings: Array<{
    /** Stable id. */
    id: string;
    /** The promise, in the manager's words. */
    text: string;
    /** The manager. */
    owner: Who;
    /** The report. */
    with: Who;
    /** When it is due, epoch ms. */
    due: number | null;
    /** Where it stands. */
    status: PromiseStatus;
    /** When the 1:1 is on the calendar, epoch ms. `null` when it is not booked. */
    at: number | null;
  }>;
}

/** Whole days since a pair last met. `null` when there is no record. */
export const sinceLast = (p: OneOnOnePair, today: number): number | null =>
  p.lastAt === null ? null : daysBetween(p.lastAt, today);
/** A pair past the limit, or with no 1:1 on record. */
export const isOverdue = (p: OneOnOnePair, today: number, limit: number): boolean => {
  const n = sinceLast(p, today);
  return n === null || n > limit;
};
/** Overdue pairs, the longest gap first (no record counts as the longest). */
export const overduePairs = (d: OneOnOneData): OneOnOnePair[] =>
  d.pairs
    .filter((p) => isOverdue(p, d.today, d.limitDays))
    .sort(by((p) => sinceLast(p, d.today) ?? Number.MAX_SAFE_INTEGER));

const gapTone = (n: number | null, limit: number): Tone =>
  n === null || n > limit + 14 ? 'crit' : n > limit ? 'warn' : 'neutral';

/**
 * 1:1 rhythm: people who have had no 1:1 with their manager in over 3 weeks (`limitDays`, 21).
 * Attention: `act` when 7 or more people are past the limit, or a leadership team member has gone 5 weeks (35 days);
 * `watch` when 4 or more are past the limit, or any member of the leadership team is; else `calm`.
 */
export const oneonone = defineExecCard<OneOnOneData>({
  id: 'people.oneonone',
  persona: 'people',
  title: '1:1 rhythm',
  question: 'Who has had no 1:1 with their manager in over 3 weeks?',
  sources: ['calendar', 'promises'],
  privacy: 'restricted',
  emptyText: 'People with no 1:1 with their manager in over 3 weeks will show here. Connect a calendar.',
  attention(d) {
    const over = overduePairs(d);
    const longestLeader = Math.max(
      0,
      ...over.filter((p) => p.leadership).map((p) => sinceLast(p, d.today) ?? Number.MAX_SAFE_INTEGER),
    );
    if (over.length >= 7 || longestLeader > d.limitDays + 14) return 'act';
    if (over.length >= 4 || over.some((p) => p.leadership)) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'overdue',
      label: 'People past 3 weeks',
      kinds: { a: 'people', b: 'stat' },
      a(d) {
        return {
          kind: 'people',
          rows: overduePairs(d)
            .slice(0, 6)
            .map((p) => {
              const n = sinceLast(p, d.today);
              return {
                who: p.who,
                tone: gapTone(n, d.limitDays),
                chips: [
                  { label: n === null ? 'No 1:1 on record' : say`${days(n)} without`, tone: gapTone(n, d.limitDays) },
                  ...(p.leadership ? [{ label: 'Leadership team', tone: 'neutral' as const }] : []),
                ],
                lastAt: p.lastAt,
                note: say`Manager: ${p.manager.name}`,
              };
            }),
        };
      },
      b(d) {
        const over = overduePairs(d);
        const worst = over[0];
        const n = worst ? sinceLast(worst, d.today) : null;
        return {
          kind: 'stat',
          value: count(over.length),
          label: `${over.length === 1 ? 'Person' : 'People'} without a 1:1 in over ${Math.round(d.limitDays / 7)} weeks`,
          tone:
            gapTone(n, d.limitDays) === 'neutral'
              ? 'neutral'
              : over.length >= 4 || over.some((p) => p.leadership)
                ? 'warn'
                : 'neutral',
          target: {
            value: d.pairs.length - over.length,
            target: d.pairs.length,
            unit: 'count',
            label: 'Pairs on rhythm',
          },
          note: worst
            ? n === null
              ? say`${worst.who.name} has no 1:1 on record with ${worst.manager.name}.`
              : say`Longest gap: ${worst.who.name} and ${worst.manager.name}, ${days(n)}.`
            : say`Every one of ${count(d.pairs.length)} pairs has met within ${days(d.limitDays)}.`,
        };
      },
    },
    {
      id: 'by-manager',
      label: 'By manager',
      kinds: { a: 'stacked', b: 'ranked' },
      a(d) {
        const rows = managerRows(d).slice(0, 8);
        return {
          kind: 'stacked',
          bars: rows.map((m) => ({ label: m.manager.name, values: [m.total - m.over, m.over] })),
          legend: [
            { label: 'On rhythm', tone: 'accent' },
            { label: 'Past 3 weeks', tone: 'crit' },
          ],
          unit: 'count',
        };
      },
      b(d) {
        const rows = managerRows(d).slice(0, 8);
        return {
          kind: 'ranked',
          total: count(sum(rows.map((m) => m.over))),
          totalLabel: 'Past 3 weeks',
          rows: rows.map((m) => ({
            id: m.manager.id,
            label: m.manager.name,
            sub: say`${count(m.over)} of ${count(m.total)} ${m.total === 1 ? 'report' : 'reports'}`,
            value: count(m.over),
            share: shareOf(m.over, m.total),
            tone: m.over / Math.max(1, m.total) >= 0.5 ? 'crit' : m.over > 0 ? 'warn' : 'neutral',
          })),
        };
      },
    },
    {
      id: 'eight-weeks',
      label: 'The last 8 weeks',
      kinds: { a: 'heat', b: 'series' },
      a(d) {
        const rows = [...d.pairs].sort(by((p) => sinceLast(p, d.today) ?? Number.MAX_SAFE_INTEGER)).slice(0, 6);
        return {
          kind: 'heat',
          scale: 'sequential',
          columns: Math.max(1, d.weeks.length),
          rows: rows.map((p) => p.who.name),
          cols: d.weeks.length ? d.weeks.map((w) => w.label) : undefined,
          unit: 'count',
          cells: rows.flatMap((p) =>
            d.weeks.map((w, i) => ({ label: `${p.who.name}, week of ${w.label}`, value: p.held[i] ?? 0 })),
          ),
          caption: 'The six people with the longest gaps, 1:1s held each week.',
        };
      },
      b(d) {
        return {
          kind: 'series',
          series: [
            { label: '1:1s held', values: d.weeks.map((_, i) => sum(d.pairs.map((p) => p.held[i]))), partial: true },
          ],
          unit: 'count',
          x: d.weeks.map((w) => w.t),
        };
      },
    },
    {
      id: 'bookings',
      label: 'Booked and promised',
      kinds: { a: 'promises', b: 'agenda' },
      a(d) {
        const rows = bookingPromises(d);
        const booked = d.bookings.filter((b) => b.at !== null).length;
        return {
          kind: 'promises',
          summary: d.bookings.length
            ? say`${count(booked)} of ${count(d.bookings.length)} ${plural(d.bookings.length, 'promised 1:1 is', 'promised 1:1s are')} on the calendar.`
            : undefined,
          rows,
        };
      },
      b(d) {
        const booked = d.bookings.filter((b) => b.at !== null).sort((a, b) => (a.at as number) - (b.at as number));
        const unbooked = d.bookings.filter((b) => b.at === null);
        const dayKey = (t: number) => Math.floor(t / DAY);
        const blocks: Array<{ at: number; items: typeof booked }> = [];
        for (const b of booked) {
          const hit = blocks.find((x) => dayKey(x.at) === dayKey(b.at as number));
          if (hit) hit.items.push(b);
          else blocks.push({ at: b.at as number, items: [b] });
        }
        return {
          kind: 'agenda',
          blocks: [
            ...blocks.map((b) => ({
              id: `day-${dayKey(b.at)}`,
              at: b.at,
              today: dayKey(b.at) === dayKey(d.today),
              items: b.items.map((x) => ({
                id: x.id,
                title: `${x.owner.name} and ${x.with.name}`,
                sub: '1:1 on the calendar',
                tone: promiseTone(x.status),
                who: x.owner,
              })),
            })),
            ...(unbooked.length
              ? [
                  {
                    id: 'not-booked',
                    label: 'Promised, not on the calendar',
                    items: unbooked.map((x) => ({
                      id: x.id,
                      title: `${x.owner.name} and ${x.with.name}`,
                      sub: x.due === null ? 'No date given' : say`Due ${date(x.due)}`,
                      tone: promiseTone(x.status),
                      who: x.owner,
                    })),
                  },
                ]
              : []),
          ],
        };
      },
    },
  ],
});

/** Each manager's reports, how many are past the limit, the most past the limit first. */
function managerRows(d: OneOnOneData) {
  const rows = new Map<string, { manager: Who; total: number; over: number }>();
  for (const p of d.pairs) {
    const r = rows.get(p.manager.id) ?? { manager: p.manager, total: 0, over: 0 };
    r.total += 1;
    if (isOverdue(p, d.today, d.limitDays)) r.over += 1;
    rows.set(p.manager.id, r);
  }
  return [...rows.values()].sort(by((m) => m.over * 100 + (m.over / Math.max(1, m.total)) * 10 + m.total));
}

const bookingPromises = (d: OneOnOneData): PromiseRowData[] =>
  [...d.bookings]
    .sort(
      (a, b) =>
        ({ late: 0, 'at-risk': 1, open: 2, kept: 3 })[a.status] -
          { late: 0, 'at-risk': 1, open: 2, kept: 3 }[b.status] || (a.due ?? Infinity) - (b.due ?? Infinity),
    )
    .map((b) => ({ id: b.id, text: b.text, owner: b.owner, due: b.due, status: b.status, to: b.with.name }));

// =============================================================================================== people.movement

/** A person who joined or is leaving. */
export interface TeamMover {
  /** Stable id. */
  id: string;
  /** The person. `role` is their job title. */
  who: Who;
  /** Team they join or leave. */
  team: string;
  /** Start date of a joiner, last day of a leaver, epoch ms. */
  at: number;
  /** When a leaver told the company, epoch ms. */
  announcedAt?: number;
}

/** Input of `people.movement`. A host fills it from its HR system: starts, last days and monthly headcount. */
export interface TeamMovementData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** People on the payroll now. */
  headcount: number;
  /** Joiners of the current month: started, or due to start. */
  joiners: TeamMover[];
  /** Leavers of the current month: gone, or on notice with a last day still to come. */
  leavers: TeamMover[];
  /** The last twelve months, oldest first, the current month (so far) last. */
  months: Array<{
    /** The host's name for the month ("Jan"). */
    label: string;
    /** A day in the month, epoch ms. */
    t: number;
    /** Headcount at the end of the month (now, for the current one). */
    headcount: number;
    /** People who started in the month. */
    joined: number;
    /** People whose last day fell in the month, up to today. */
    left: number;
  }>;
  /** The most the board accepts for attrition over twelve months, in percent. */
  attritionCeiling: number;
  /** Open promises about the moves: setting up joiners, handing over leavers' work, backfills. */
  promises: PeoplePromise[];
}

/** The month so far: who started, who left, who is on notice, who starts soon. */
export function monthSoFar(d: TeamMovementData) {
  const started = d.joiners.filter((j) => j.at <= d.today);
  const upcoming = d.joiners.filter((j) => j.at > d.today);
  const left = d.leavers.filter((l) => l.at <= d.today);
  const notice = d.leavers.filter((l) => l.at > d.today);
  return { started, upcoming, left, notice };
}

/** Attrition over the twelve months: people who left, as a percent of the average headcount. `null` with no history. */
export function attritionRate(d: TeamMovementData): number | null {
  const heads = d.months.map((m) => m.headcount).filter((h) => Number.isFinite(h) && h > 0);
  if (!heads.length) return null;
  return (sum(d.months.map((m) => m.left)) / (sum(heads) / heads.length)) * 100;
}

/** The running attrition at each month's end: the people who left up to then, as a percent of the average headcount. */
export function attritionRun(d: TeamMovementData): number[] {
  const heads = d.months.map((m) => m.headcount).filter((h) => Number.isFinite(h) && h > 0);
  const avg = heads.length ? sum(heads) / heads.length : 0;
  let left = 0;
  return d.months.map((m) => {
    left += m.left;
    return avg > 0 ? (left / avg) * 100 : 0;
  });
}

const movementTone = (leavers: number, rate: number | null, ceiling: number): Tone =>
  leavers >= 4 || (rate !== null && rate >= ceiling + 5)
    ? 'crit'
    : leavers >= 2 || (rate !== null && rate >= ceiling)
      ? 'warn'
      : 'neutral';

/**
 * Team movement: who joined and who is leaving this month, and attrition over twelve months.
 * Attention: `act` with 4 or more leavers this month (gone or on notice), or attrition 5 points over the board's
 * ceiling; `watch` with 2 or more leavers this month, or attrition at the ceiling; else `calm`.
 */
export const movement = defineExecCard<TeamMovementData>({
  id: 'people.movement',
  persona: 'people',
  title: 'Team movement',
  question: 'Who joined and who is leaving this month, and how fast are we losing people?',
  sources: ['hr', 'promises'],
  privacy: 'restricted',
  emptyText: 'Joiners and leavers this month, and attrition for the year, will show here. Connect an HR source.',
  attention(d) {
    const t = movementTone(d.leavers.length, attritionRate(d), d.attritionCeiling);
    return t === 'crit' ? 'act' : t === 'warn' ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'this-month',
      label: 'Joiners and leavers this month',
      kinds: { a: 'split', b: 'agenda' },
      a(d) {
        const m = monthSoFar(d);
        return {
          kind: 'split',
          parts: [
            {
              kind: 'stat',
              value: count(m.started.length),
              label: 'Joined this month',
              tone: 'good',
              note: m.upcoming.length
                ? say`${count(m.upcoming.length)} more ${plural(m.upcoming.length, 'starts', 'start')} soon.`
                : 'Nobody else is due to start.',
            },
            {
              kind: 'stat',
              value: count(m.left.length),
              label: 'Left this month',
              tone: movementTone(d.leavers.length, null, d.attritionCeiling),
              note: m.notice.length ? say`${count(m.notice.length)} on notice.` : 'Nobody is on notice.',
            },
          ],
        };
      },
      b(d) {
        const rows = [
          ...d.joiners.map((j) => ({ ...j, kind: 'start' as const })),
          ...d.leavers.map((l) => ({ ...l, kind: 'last' as const })),
        ].sort((a, b) => a.at - b.at);
        const dayKey = (t: number) => Math.floor(t / DAY);
        const blocks: Array<{ at: number; items: typeof rows }> = [];
        for (const r of rows) {
          const hit = blocks.find((b) => dayKey(b.at) === dayKey(r.at));
          if (hit) hit.items.push(r);
          else blocks.push({ at: r.at, items: [r] });
        }
        return {
          kind: 'agenda',
          blocks: blocks.slice(-6).map((b) => ({
            id: `day-${dayKey(b.at)}`,
            at: b.at,
            today: dayKey(b.at) === dayKey(d.today),
            items: b.items.map((r) => ({
              id: r.id,
              title: r.who.name,
              sub: `${r.kind === 'start' ? 'Starts' : 'Last day'}, ${r.who.role ?? 'Team member'}, ${r.team}`,
              tone: r.kind === 'start' ? ('good' as const) : ('warn' as const),
              who: r.who,
            })),
          })),
        };
      },
    },
    {
      id: 'attrition',
      label: 'Attrition over 12 months',
      kinds: { a: 'stat', b: 'target' },
      a(d) {
        const rate = attritionRate(d);
        const left = sum(d.months.map((m) => m.left));
        return {
          kind: 'stat',
          value: percent(rate === null ? null : Math.round(rate * 10) / 10),
          label: 'Attrition, last 12 months',
          tone: movementTone(0, rate, d.attritionCeiling),
          spark: attritionRun(d).map((v) => Math.round(v * 10) / 10),
          note: say`${count(left)} ${plural(left, 'person', 'people')} left in 12 months, from a headcount of ${count(d.headcount)}. The board accepts up to ${percent(d.attritionCeiling)}.`,
        };
      },
      b(d) {
        const rate = attritionRate(d);
        const tone = movementTone(0, rate, d.attritionCeiling);
        return {
          kind: 'target',
          segments:
            rate === null
              ? []
              : [{ label: 'Attrition', value: Math.round(rate * 10) / 10, tone: tone === 'neutral' ? 'accent' : tone }],
          target: Math.max(0, d.attritionCeiling),
          targetLabel: 'Board ceiling',
          unit: 'percent',
          max: Math.max(d.attritionCeiling * 1.6, (rate ?? 0) * 1.2, 1),
          caption:
            rate === null
              ? undefined
              : rate > d.attritionCeiling
                ? say`${percent(Math.round((rate - d.attritionCeiling) * 10) / 10)} over the ceiling.`
                : say`${percent(Math.round((d.attritionCeiling - rate) * 10) / 10)} under the ceiling.`,
        };
      },
    },
    {
      id: 'trend',
      label: 'Joined and left, month by month',
      kinds: { a: 'series', b: 'heat' },
      a(d) {
        return {
          kind: 'series',
          series: [
            { label: 'Joined', values: d.months.map((m) => m.joined), partial: true },
            { label: 'Left', values: d.months.map((m) => m.left), partial: true },
          ],
          unit: 'count',
          x: d.months.map((m) => m.t),
        };
      },
      b(d) {
        const net = sum(d.months.map((m) => m.joined - m.left));
        return {
          kind: 'heat',
          scale: 'sequential',
          columns: Math.max(1, d.months.length),
          rows: ['Joined', 'Left'],
          cols: d.months.length ? d.months.map((m) => m.label) : undefined,
          unit: 'count',
          cells: [
            ...d.months.map((m) => ({ label: `Joined in ${m.label}`, value: m.joined })),
            ...d.months.map((m) => ({ label: `Left in ${m.label}`, value: m.left })),
          ],
          caption: say`${count(Math.abs(net))} ${net >= 0 ? 'more joined than left' : 'more left than joined'} over the 12 months.`,
        };
      },
    },
    {
      id: 'promises',
      label: 'Promises behind the moves',
      kinds: { a: 'promises', b: 'timeline' },
      a(d) {
        const open = d.promises.filter((p) => p.status !== 'kept');
        return {
          kind: 'promises',
          summary: d.promises.length
            ? open.length
              ? say`${count(open.length)} open ${plural(open.length, 'promise', 'promises')} about joiners and leavers.`
              : 'Every promise about joiners and leavers has been kept.'
            : undefined,
          rows: [...d.promises].sort(byUrgency).map(promiseRow),
        };
      },
      b(d) {
        const dated = d.promises
          .filter((p) => p.due !== null)
          .sort((a, b) => (a.due as number) - (b.due as number))
          .slice(0, 6);
        const times = dated.flatMap((p) => [p.madeAt ?? (p.due as number), p.due as number]);
        return {
          kind: 'timeline',
          start: Math.min(...times, d.today) - DAY,
          end: Math.max(...times, d.today) + 3 * DAY,
          today: d.today,
          lanes: dated.map((p) => ({
            id: p.id,
            label: p.text,
            sub: say`${first(p.owner.name)}, due ${date(p.due)}`,
            bars: [
              {
                start: Math.min(p.madeAt ?? (p.due as number), p.due as number),
                end: p.due as number,
                tone: promiseTone(p.status),
                label: p.status === 'kept' ? 'Kept' : undefined,
              },
              { start: p.due as number, end: p.due as number, tone: 'neutral' as const },
            ],
          })),
        };
      },
    },
  ],
});

/** The people persona's cards, in the order of the brief. */
export const PEOPLE_CARDS: AnyExecCardSpec[] = [hiring, stuck, oneonone, movement];

/**
 * The head of people's headline (JK-76): posted roles past their target days, from the hiring plan card's data,
 * judged by the card's own rule (late roles, approved roles not yet posted, starts behind the plan).
 */
export const PEOPLE_HEADLINE = defineExecHeadline(hiring, {
  label: 'Roles past their target',
  unit: 'count',
  goodWhen: 'down',
  read(d) {
    const c = hiringCounts(d);
    return { value: c.late, tone: hiringTone(c), target: 0, targetLabel: 'None' };
  },
});
