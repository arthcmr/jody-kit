// Card data for the chief technology officer's four cards, for any day of the week. The deliveries, the incident, the
// promises and the infrastructure spend come from the world and the week through the selectors, so the same project,
// outage and bill read the same on every board (the infra figures are the finance chief's own spend categories). Only
// what no selector has is made here with seeded generators: the engineers, the pull requests and blocked tasks, the
// older incidents and the milestones. Invented names only.
import { execCto } from 'jody-kit/exec';
import { HOUR } from '../../clock';
import { pickMany, streamFor } from '../../helpers';
import { FIRST_NAMES, LAST_NAMES } from '../../people';
import {
  incidentsOn,
  projectsOn,
  promisesMoving,
  promisesOn,
  spendByCategory,
  spendDays,
  type ProjectOnDay,
} from '../selectors';
import { WEEK_EVENTS, dayIndex, dayNow, dayStart, seen, type ExecDay } from '../week';
import { EXEC_SEED, EXEC_WORLD, STORY, jan, whoOf } from '../world';
import type { PersonaData } from './types';

type DeliveriesData = execCto.DeliveriesData;
type IncidentsData = execCto.IncidentsData;
type BottlenecksData = execCto.BottlenecksData;
type InfraCostData = execCto.InfraCostData;

const DAY = 86_400_000;
const who = (id: string) => whoOf(id);

// ---------------------------------------------------------------------------------------------- deliveries

/** The quarter on the axis: January 1 to the end of March. */
const QUARTER = { start: jan(1), end: jan(90) };

/** The next milestone of each project: its name, and how many days before the committed end it falls. */
const MILESTONES: ReadonlyArray<readonly [string, number]> = [
  ['Provider handshake', 10],
  ['Format sign-off', 12],
  ['Metering live', 14],
  ['Offline beta', 18],
  ['Relevance review', 16],
  ['Frankfurt ready', 20],
];

function toProject(p: ProjectOnDay, i: number, today: number): execCto.DeliveryProject {
  const [label, ahead] = MILESTONES[i % MILESTONES.length]!;
  // a milestone moves with the slip, and is never in the past
  const at = Math.min(p.end, Math.max(today + 2 * DAY, p.committedEnd - ahead * DAY + p.slipDays * DAY));
  return {
    id: p.id,
    name: p.name,
    owner: p.owner,
    start: p.start,
    committedEnd: p.committedEnd,
    end: p.end,
    progress: p.progress,
    next: { label, at },
  };
}

function deliveries(day: ExecDay): DeliveriesData {
  const today = dayNow(day);
  const projects = projectsOn(day).map((p, i) => toProject(p, i, today));
  // how the quarter looked when the week began
  const monday = dayNow('mon');
  const began = execCto.deliveryCounts(
    projectsOn('mon').map((p, i) => ({ status: execCto.deliveryStatus(toProject(p, i, monday), monday) })),
  );
  const ids = new Set(EXEC_WORLD.projects.map((p) => p.id));
  const cash = promisesMoving(day, 'cash');
  return {
    today,
    quarter: QUARTER,
    projects,
    weekStart: began,
    currency: STORY.currency,
    promises: promisesMoving(day, 'delivery')
      .filter((p) => p.ref && ids.has(p.ref))
      .map((p) => ({
        id: p.id,
        text: p.text,
        owner: p.owner,
        due: p.due,
        status: p.status,
        to: p.to,
        project: p.ref!,
        amount: cash.find((c) => c.id === p.id)?.amount,
      })),
  };
}

// ---------------------------------------------------------------------------------------------- incidents

/** Four weeks of days, starting on the Monday three weeks before the week of the story. */
const WINDOW_START = dayStart('mon') - 21 * DAY;
/** Minutes of downtime the service level allows in four weeks (99.9%). */
const BUDGET_MINUTES = 40;
/** Minutes of downtime in the four weeks before the window. */
const PREVIOUS_MINUTES = 31;

/** The incidents before the week of the story: two small ones, invented. */
const EARLIER: execCto.IncidentInput[] = [
  {
    id: 'i-search-lag',
    title: 'Search results delayed for some customers',
    severity: 3,
    at: WINDOW_START + 7 * DAY + 14 * HOUR,
    minutes: 6,
    fixed: true,
    postmortem: 'none',
    owner: who('cto-report-2'),
  },
  {
    id: 'i-webhooks',
    title: 'Webhook deliveries delayed',
    severity: 2,
    at: WINDOW_START + 15 * DAY + 9 * HOUR,
    minutes: 14,
    fixed: true,
    postmortem: 'published',
    postmortemAt: WINDOW_START + 16 * DAY + 15 * HOUR,
    owner: who('cto-report-4'),
  },
];

function incidents(day: ExecDay): IncidentsData {
  const today = dayNow(day);
  const owedFor = promisesOn(day).find((p) => p.madeIn === 'm-incident');
  // the review of the week's outage is the promise made in the incident review: owed until it is kept
  const week = incidentsOn(day).map((i): execCto.IncidentInput => ({
    id: i.id,
    title: i.title,
    severity: i.severity,
    at: i.at,
    minutes: i.minutes,
    fixed: i.fixed,
    postmortem: owedFor?.status === 'kept' ? 'published' : 'owed',
    postmortemAt: owedFor?.status === 'kept' ? dayStart('thu') + 15 * HOUR : owedFor?.due,
    owner: who('cto-report-4'),
  }));
  const list = [...EARLIER, ...week];
  const n = 21 + dayIndex(day) + 1;
  return {
    today,
    weekStart: dayStart('mon'),
    days: Array.from({ length: n }, (_, k) => {
      const here = list.filter((i) => Math.floor((i.at - WINDOW_START) / DAY) === k);
      return {
        t: WINDOW_START + k * DAY + 12 * HOUR,
        count: here.length,
        minutes: here.reduce((a, i) => a + i.minutes, 0),
      };
    }),
    incidents: list,
    budgetMinutes: BUDGET_MINUTES,
    previousMinutes: PREVIOUS_MINUTES,
    promises: promisesOn(day)
      .filter((p) => p.madeIn === 'm-incident')
      .map((p) => ({ id: p.id, text: p.text, owner: p.owner, due: p.due, status: p.status })),
  };
}

// ---------------------------------------------------------------------------------------------- bottlenecks

const H = HOUR;
const T0 = dayNow('mon');
const hours = (h: number): number => T0 + h * H;

const engineers = (() => {
  const r = streamFor(EXEC_SEED, 'cto:engineers');
  const firsts = pickMany(r, FIRST_NAMES, 12);
  const lasts = pickMany(r, LAST_NAMES, 12);
  return firsts.map((f, i): ReturnType<typeof who> => ({
    id: `eng-${i + 1}`,
    name: `${f} ${lasts[i]}`,
    role: i === 10 ? 'Senior engineer' : 'Engineer',
  }));
})();
/** Who is asked to review: the staff engineer, two engineering managers, a senior engineer and the reliability lead. */
const REVIEWERS = [who('cto-report-3'), who('cto-report-1'), who('cto-report-2'), engineers[10]!, who('cto-report-4')];
const project = (i: number): string => EXEC_WORLD.projects[i]!.name;

/** A pull request: title, author, reviewer, project, then hours from Monday 9:41 that it opened, was first reviewed, approved and merged. */
type Pr = readonly [string, number, number, string | undefined, number, number | null, number | null, number | null];
const PRS: readonly Pr[] = [
  // opened before the week: the cohort of the week before
  ['Clean up unused feature flags', 0, 0, undefined, -330, -310, -300, -296],
  ['Upgrade the queue library', 1, 1, undefined, -300, -280, -270, -250],
  ['Retry failed webhook deliveries', 2, 0, undefined, -290, -250, -245, -240],
  ['Add structured logging to the API gateway', 3, 2, undefined, -260, -240, -220, -200],
  ['Tighten permissions on the audit log', 4, 1, project(1), -250, -150, -140, -130],
  ['Update dependencies in the mobile app', 5, 2, project(3), -230, -160, -150, -140],
  ['Speed up the nightly billing run', 6, 0, project(2), -300, -100, -90, -80],
  // opened in the days before the week, some of them slow to be reviewed
  ['Add pagination to the activity feed', 1, 2, undefined, -160, -130, -125, -100],
  ['Fix the time zone bug in reports', 2, 1, undefined, -150, -120, -115, -110],
  ['Add a health check to the worker pool', 3, 3, undefined, -130, -100, -95, -70],
  ['Update the onboarding checklist copy', 4, 2, undefined, -110, -80, -75, -40],
  ['Handle empty states in the export dialog', 5, 3, undefined, -90, -60, -50, -30],
  ['Rework the invite flow for new workspaces', 6, 0, undefined, -200, -90, -85, -60],
  ['Add a read replica for reports', 7, 0, undefined, -190, -110, -100, -80],
  ['Cut the cold start time of the worker', 8, 1, undefined, -170, -60, -55, -45],
  ['Log slow queries to the review channel', 9, 0, undefined, -150, -50, -45, -20],
  // this week
  ['Identity provider adapter for single sign-on', 7, 0, project(0), -120, 85, 95, null],
  ['Export audit events as CSV', 8, 0, project(1), -100, 30, 40, 44],
  ['Fix the slow query behind the dashboard', 9, 3, undefined, -80, -5, -2, 1],
  ['Meter API calls per workspace', 0, 1, project(2), -72, 60, 70, 100],
  ['Rate limit the public export endpoint', 1, 2, undefined, -60, -3, 12, 18],
  ['Cache offline drafts on the device', 2, 3, project(3), -40, 50, 58, 66],
  ['Rebuild the ranking function for search', 3, 0, project(4), -20, 80, 90, 98],
  ['Add the Frankfurt storage region', 4, 0, project(5), -10, 120, 125, 130],
  ['Move session storage to the new cluster', 5, 4, undefined, -22, 62, 70, 86],
  ['Bump the base image', 3, 2, undefined, -12, 3, 8, 20],
  ['Add request tracing to the API gateway', 6, 0, undefined, 2, 130, 135, 140],
  ['Retire the old billing endpoints', 7, 1, project(2), 5, 20, 22, 30],
  ['Add sample data to the sandbox', 5, 1, undefined, 8, 30, 34, 40],
  ['Add a retry queue for exports', 8, 4, project(1), 10, 110, 115, 120],
  ['Show sync status in the mobile app', 9, 3, project(3), 20, 90, 92, 94],
  ['Tune the alert thresholds', 6, 4, undefined, 28, 45, 50, 52],
  ['Update the on-call escalation policy', 6, 4, undefined, 30, 140, 142, 144],
  ['Speed up search indexing', 1, 2, project(4), 55, 75, 80, 90],
  ['Add an audit trail to data exports', 2, 2, project(1), 60, 150, 155, 160],
  ['Fix the retry limit for exports', 3, 3, undefined, 85, 160, 165, 170],
];

/** A blocked task: title, owner, project, reason, then hours from Monday 9:41 that it was blocked and cleared. */
type Blocked = readonly [string, string, string | undefined, string, number, number | null];
const BLOCKED: readonly Blocked[] = [
  ['Security review of the audit log export', 'cto-report-2', project(1), 'Waiting on the security team', -170, 90],
  ['Tax rates for usage-based billing', 'cto-report-3', project(2), 'Waiting on finance', -60, 20],
  ['App store review for the offline beta', 'cto-report-4', project(3), 'Waiting on the store', -200, -120],
  ['Test tenant for the identity provider', 'cto-report-1', project(0), 'Waiting on the customer’s IT team', 28, null],
  ['Failover test in staging', 'cto-report-4', undefined, 'Waiting for the staging freeze to end', 50, null],
];

function bottlenecks(day: ExecDay): BottlenecksData {
  const today = dayNow(day);
  const upTo = (h: number | null): number | null => (h !== null && hours(h) <= today ? hours(h) : null);
  const reviews = PRS.filter((p) => hours(p[4]) <= today).map((p, i): execCto.ReviewInput => ({
    id: `pr-${i + 1}`,
    title: p[0],
    author: engineers[p[1]]!,
    reviewer: REVIEWERS[p[2]],
    openedAt: hours(p[4]),
    reviewedAt: upTo(p[5]),
    approvedAt: upTo(p[6]),
    mergedAt: upTo(p[7]),
    project: p[3],
  }));
  const blocked = BLOCKED.filter((b) => hours(b[4]) <= today).map((b, i): execCto.BlockedInput => ({
    id: `blocked-${i + 1}`,
    title: b[0],
    owner: who(b[1]),
    since: hours(b[4]),
    clearedAt: upTo(b[5]),
    reason: b[3],
    project: b[2],
  }));
  const base: BottlenecksData = { today, reviewLimit: 2, reviews, blocked, promises: [], currency: STORY.currency };
  // the promises that wait on a project with stuck work: customers promised a delivery that this work is part of
  const stuck = new Set(execCto.waits(base).flatMap((w) => (w.project ? [w.project] : [])));
  const names = new Map(EXEC_WORLD.projects.map((p) => [p.id, p.name]));
  const cash = promisesMoving(day, 'cash');
  return {
    ...base,
    promises: promisesMoving(day, 'delivery')
      .filter((p) => p.ref && names.has(p.ref) && stuck.has(names.get(p.ref)!))
      .map((p) => ({
        id: p.id,
        text: p.text,
        owner: p.owner,
        due: p.due,
        status: p.status,
        to: p.to,
        project: names.get(p.ref!),
        amount: cash.find((c) => c.id === p.id)?.amount,
      })),
  };
}

// ---------------------------------------------------------------------------------------------- infra cost

/** The infrastructure categories of the spend source: the same ones the finance chief's unusual-spend card reads. */
const INFRA = ['cloud', 'ai'];

function infra(day: ExecDay): InfraCostData {
  const cap = WEEK_EVENTS.spendCapped;
  return {
    currency: STORY.currency,
    today: dayNow(day),
    days: spendDays(day),
    daysInMonth: STORY.monthDays,
    categories: spendByCategory(day).filter((c) => INFRA.includes(c.id)),
    band: 1.25,
    capped: seen(cap.from, day) ? [cap.categoryId] : [],
    promises: promisesMoving(day, 'cost')
      .filter((p) => p.ref && INFRA.includes(p.ref))
      .map((p) => ({
        id: p.id,
        text: p.text,
        owner: p.owner,
        due: p.due,
        status: p.status,
        category: p.ref!,
        saving: p.amount,
      })),
  };
}

// ---------------------------------------------------------------------------------------------- edge cases

const LONG =
  'A very long name that goes on well past the width of any card, to prove that text wraps or truncates with a tooltip and never spills out of its row';
const longWho = {
  ...who('exec-cto'),
  id: 'edge-long',
  name: `${who('exec-cto').name} of the Department of Extraordinarily Long Titles and Names`,
};
const STATUSES = ['late', 'at-risk', 'open', 'kept'] as const;

export const ctoData: PersonaData = {
  data: {
    'cto.deliveries': deliveries,
    'cto.incidents': incidents,
    'cto.bottlenecks': bottlenecks,
    'cto.infra': infra,
  },
  edges: {
    'cto.deliveries': () => {
      const base = deliveries('wed');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          weekStart: { on: 20, risk: 20, late: 10 },
          projects: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-p${i}`,
            name: `${i + 1}. ${LONG}`,
            owner: i % 3 ? longWho : base.projects[0]!.owner,
            start: base.today - (60 + i) * DAY,
            committedEnd: base.today + (i - 10) * DAY,
            end: base.today + (i - 10 + (i % 4) * 7) * DAY,
            progress: i === 3 ? -0.2 : (i % 11) / 10,
            next: i % 5 ? { label: LONG, at: base.today + i * DAY } : undefined,
          })),
          promises: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-c${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? longWho : base.projects[0]!.owner,
            due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
            status: STATUSES[i % 4]!,
            to: i % 2 ? LONG : undefined,
            project: `edge-p${i}`,
            amount: i === 3 ? -5000 : i * 12_500,
          })),
        },
        'all zero': {
          ...base,
          weekStart: { on: 0, risk: 0, late: 0 },
          projects: base.projects.map((p) => ({ ...p, progress: 0, start: p.committedEnd, end: p.committedEnd })),
          promises: base.promises.map((p) => ({ ...p, amount: 0 })),
        },
        'one project, nothing promised': {
          ...base,
          weekStart: { on: 1, risk: 0, late: 0 },
          projects: base.projects.slice(1, 2),
          promises: [],
        },
      } satisfies Record<string, DeliveriesData>;
    },
    'cto.incidents': () => {
      const base = incidents('wed');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          days: Array.from({ length: 56 }, (_, i) => ({
            t: WINDOW_START + i * DAY + 12 * HOUR,
            count: i % 5 === 0 ? 2 : 0,
            minutes: i === 9 ? -4 : (i * 7) % 61,
          })),
          incidents: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-i${i}`,
            title: `${i + 1}. ${LONG}`,
            severity: ((i % 3) + 1) as 1 | 2 | 3,
            at: WINDOW_START + i * DAY,
            minutes: i === 4 ? -5 : i * 3,
            fixed: i % 9 !== 0,
            postmortem: (['none', 'owed', 'published'] as const)[i % 3]!,
            postmortemAt: i % 4 ? WINDOW_START + (i + 2) * DAY : null,
            owner: i % 2 ? longWho : undefined,
          })),
          promises: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-q${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? longWho : who('exec-cto'),
            due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
            status: STATUSES[i % 4]!,
          })),
        },
        'all zero': {
          ...base,
          days: base.days.map((x) => ({ ...x, count: 0, minutes: 0 })),
          incidents: [],
          budgetMinutes: 0,
          previousMinutes: 0,
          promises: [],
        },
        'one day, one incident': {
          ...base,
          days: [{ t: base.days[0]!.t, count: 1, minutes: 12 }],
          incidents: [EARLIER[0]!],
          promises: [],
        },
      } satisfies Record<string, IncidentsData>;
    },
    'cto.bottlenecks': () => {
      const base = bottlenecks('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          reviewLimit: 2,
          reviews: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-r${i}`,
            title: `${i + 1}. ${LONG}`,
            author: i % 3 ? longWho : engineers[0]!,
            reviewer: i % 4 ? longWho : undefined,
            openedAt: base.today - (i + 1) * 9 * HOUR,
            reviewedAt: i % 3 === 0 ? base.today - i * 5 * HOUR : null,
            approvedAt: null,
            mergedAt: null,
            project: i % 2 ? LONG : undefined,
          })),
          blocked: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-b${i}`,
            title: `${i + 1}. ${LONG}`,
            owner: longWho,
            since: i === 7 ? base.today + 3 * DAY : base.today - (i + 1) * 13 * HOUR,
            clearedAt: null,
            reason: LONG,
            project: LONG,
          })),
          promises: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-p${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? longWho : who('exec-cto'),
            due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
            status: STATUSES[i % 4]!,
            to: i % 2 ? LONG : undefined,
            project: LONG,
            amount: i === 3 ? -5000 : i * 12_500,
          })),
        },
        'all zero': { ...base, reviews: [], blocked: [], promises: [] },
        'one review': {
          ...base,
          reviews: base.reviews.slice(0, 1),
          blocked: [],
          promises: [],
        },
      } satisfies Record<string, BottlenecksData>;
    },
    'cto.infra': () => {
      const base = infra('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          categories: Array.from({ length: 50 }, (_, i) => ({
            id: `cat${i}`,
            label: `${i + 1}. ${LONG}`,
            daily: base.days.map((_, k) => (i === 7 && k === 3 ? -4200 : (i * 137 + k * 53) % 2600)),
            usualPerDay: i % 5 === 0 ? 0 : 900,
            topVendor: { name: `${LONG} Incorporated`, spent: i * 811, usual: 400 },
          })),
          capped: ['cat3'],
          promises: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-c${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? longWho : who('exec-cto'),
            due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
            status: STATUSES[i % 4]!,
            category: `cat${i}`,
            saving: i === 3 ? -5000 : i * 1500,
          })),
        },
        'all zero': {
          ...base,
          categories: base.categories.map((c) => ({ ...c, daily: c.daily.map(() => 0), usualPerDay: 0 })),
          promises: [],
          capped: [],
        },
        'one category, one day': {
          ...base,
          days: base.days.slice(0, 1),
          categories: [{ id: 'only', label: 'Only category', daily: [120], usualPerDay: 100 }],
          promises: [],
          capped: [],
        },
      } satisfies Record<string, InfraCostData>;
    },
  },
};
