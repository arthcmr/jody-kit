// Card data for the chief product officer's four cards, for any day of the week. Shared figures come from the world and
// the week through the selectors: the single sign-on delivery that slips, the two customer promises that ride on it,
// the product promises and their statuses. What only product needs (usage, launches, what customers say) is generated
// here with the kit's seeded streams, and tied to the week where it can be: a launch crosses its check day on
// Wednesday, mentions of single sign-on climb after the customers hear about the new date.
import type { execCpo } from 'jody-kit/exec';
import { streamFor } from '../../helpers';
import { noonOf, promisesMoving, promisesOn, projectsOn, type PromiseOnDay } from '../selectors';
import { dayNow, dayOfMonth, type ExecDay } from '../week';
import { EXEC_SEED, EXEC_WORLD, STORY, jan, whoOf } from '../world';
import type { PersonaData } from './types';

type UsageHealthData = execCpo.UsageHealthData;
type LaunchResultsData = execCpo.LaunchResultsData;
type CustomerVoiceData = execCpo.CustomerVoiceData;
type RoadmapPromisesData = execCpo.RoadmapPromisesData;
type PromiseItem = execCpo.PromiseItem;

const DAY = 86_400_000;
const HOUR = 3_600_000;
const K = EXEC_WORLD.keys;

/** "Jan 5" for a day of the month counted from January 1 (zero and below reach into December). */
function shortDate(dom: number): string {
  return dom <= 0 ? `Dec ${31 + dom}` : dom <= 31 ? `Jan ${dom}` : `Feb ${dom - 31}`;
}
/** "February 12", the way a promise is worded. */
function longDate(dom: number): string {
  return dom <= 31 ? `January ${dom}` : dom <= 59 ? `February ${dom - 31}` : `March ${dom - 59}`;
}
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekdayOf = (dom: number): string => WEEKDAYS[(((dom - 12) % 7) + 7) % 7] as string;
/** The day of the month a timestamp falls on, counted from January 1 (Pacific). */
const domOf = (t: number): number => Math.floor((t - jan(1)) / DAY) + 1;

const item = (p: PromiseOnDay): PromiseItem => ({
  id: p.id,
  text: p.text,
  owner: p.owner,
  due: p.due,
  status: p.status,
  to: p.to,
  why: p.why,
});
const promiseById = (day: ExecDay, id: string): PromiseOnDay | undefined => promisesOn(day).find((p) => p.id === id);
const some = <T>(list: Array<T | undefined>): T[] => list.filter((x): x is T => x !== undefined);

// ---------------------------------------------------------------------------------------------- usage

const WEEKS = 10;
const SEGMENTS = [
  { id: 'enterprise', label: 'Enterprise', base: 16_800, growth: 0.014 },
  { id: 'business', label: 'Business', base: 15_200, growth: 0.011 },
  { id: 'team', label: 'Team', base: 12_400, growth: 0.004 },
] as const;
/** Week-to-week wobble of each segment, the same every day. */
const WOBBLE = (() => {
  const r = streamFor(EXEC_SEED, 'cpo:usage');
  return SEGMENTS.map(() => Array.from({ length: WEEKS }, () => (r.next() - 0.5) * 0.016));
})();
/**
 * Wednesday's outage fell on the morning of two regions of enterprise customers: their weekly actives dip on the days
 * after it, and are back by Friday.
 */
const OUTAGE_DENT: Record<ExecDay, number> = { mon: 1, tue: 1.004, wed: 0.93, thu: 0.94, fri: 1.006 };

/** Weekly actives of a segment `k` weeks before the morning of `day` (0 is the 7 days up to now). */
function segmentWau(i: number, k: number, day: ExecDay): number {
  const s = SEGMENTS[i]!;
  const idx = WEEKS - 1 - k;
  const level = s.base * (1 + s.growth) ** idx * (1 + WOBBLE[i]![idx]!);
  return Math.round((level * (k === 0 && i === 0 ? OUTAGE_DENT[day] : 1)) / 10) * 10;
}

const COHORTS: Array<{ label: string; at: number; size: number; retained: number[] }> = [
  { label: 'Nov 24', at: -37, size: 1180, retained: [66, 56, 44, 39] },
  { label: 'Dec 1', at: -30, size: 1240, retained: [65, 55, 42.5, 38.5] },
  { label: 'Dec 8', at: -23, size: 1310, retained: [63, 53, 39.6, 36] },
  { label: 'Dec 15', at: -16, size: 1090, retained: [62, 52, 38.4, 35] },
  { label: 'Dec 22', at: -9, size: 760, retained: [61, 51, 38, 35] },
  { label: 'Dec 29', at: -2, size: 840, retained: [63, 52, 40, 36] },
];
const CHECKPOINTS = [1, 2, 4, 6];

function usage(day: ExecDay): UsageHealthData {
  const now = dayNow(day);
  const dom = dayOfMonth(day);
  const weeks = Array.from({ length: WEEKS }, (_, j) => {
    const k = WEEKS - 1 - j;
    return {
      label: shortDate(dom - 7 * k),
      t: noonOf(dom - 7 * k),
      wau: SEGMENTS.reduce((a, _s, i) => a + segmentWau(i, k, day), 0),
    };
  });
  return {
    today: now,
    weeks,
    segments: SEGMENTS.map((s, i) => ({
      id: s.id,
      label: s.label,
      wau: segmentWau(i, 0, day),
      prev: segmentWau(i, 1, day),
      monthAgo: segmentWau(i, 4, day),
    })),
    retention: {
      checkpoints: CHECKPOINTS,
      cohorts: COHORTS.map((c) => ({
        label: c.label,
        t: jan(c.at),
        size: c.size,
        // a week counts once it has been fully lived
        retained: CHECKPOINTS.map((w, i) => (jan(c.at) + (w + 1) * 7 * DAY <= now ? (c.retained[i] ?? null) : null)),
      })),
    },
    retentionFloor: 38,
    // the readout may change onboarding; the postmortem is about the outage that hit enterprise usage
    promises: some(['p-readout', 'p-postmortem'].map((id) => promiseById(day, id))).map(item),
  };
}

// ---------------------------------------------------------------------------------------------- launches

interface LaunchSpec {
  id: string;
  name: string;
  owner: string;
  at: number;
  target: number;
  /** Adoption the curve levels off at. */
  cap: number;
  /** How fast it gets there, in days. */
  tau: number;
}
const LAUNCH_SPECS: LaunchSpec[] = [
  {
    id: 'launch-calendar-sync',
    name: 'Calendar sync',
    owner: 'cpo-report-2',
    at: jan(13) + 14 * HOUR,
    target: 30,
    cap: 26,
    tau: 15,
  },
  {
    id: 'launch-comment-threads',
    name: 'Comment threads',
    owner: 'cpo-report-1',
    at: noonOf(5),
    target: 30,
    cap: 34,
    tau: 14,
  },
  {
    id: 'launch-guided-setup',
    name: 'Guided setup',
    owner: 'cpo-report-2',
    at: noonOf(-17),
    target: 55,
    cap: 52,
    tau: 13.4,
  },
  {
    id: 'launch-saved-views',
    name: 'Saved views',
    owner: 'cpo-report-1',
    at: noonOf(-23),
    target: 40,
    cap: 50,
    tau: 12,
  },
];
/** Which launch a promise could move. */
const PROMISE_LAUNCH: Record<string, string> = {
  'p-readout': 'launch-guided-setup',
  'p-pricing-page': 'launch-saved-views',
};

const adoptionAt = (s: LaunchSpec, age: number): number =>
  Math.round(s.cap * (1 - Math.exp(-Math.max(0, age) / s.tau)) * 10) / 10;

function launches(day: ExecDay): LaunchResultsData {
  const now = dayNow(day);
  return {
    today: now,
    launches: LAUNCH_SPECS.filter((s) => s.at <= now).map((s) => {
      const age = (now - s.at) / DAY;
      const weekly = Array.from({ length: Math.floor(age / 7) + 1 }, (_, w) => w * 7);
      return {
        id: s.id,
        name: s.name,
        owner: whoOf(s.owner),
        launchedAt: s.at,
        checkDays: 30,
        target: s.target,
        adoption: adoptionAt(s, age),
        history: [...weekly, age].map((a) => ({ t: s.at + a * DAY, v: adoptionAt(s, a) })),
      };
    }),
    promises: some(Object.keys(PROMISE_LAUNCH).map((id) => promiseById(day, id))).map((p) => ({
      ...item(p),
      launchId: PROMISE_LAUNCH[p.id],
    })),
  };
}

// ---------------------------------------------------------------------------------------------- voice

const SOURCES = ['Support', 'Sales calls', 'Interviews'];
interface ThemeSpec {
  id: string;
  label: string;
  /** Mentions a day, usually. */
  rate: number;
  /** Share by source, in the order of SOURCES. */
  shares: [number, number, number];
  quote: { text: string; from: string };
}
const customerName = (i: number): string => EXEC_WORLD.customers[i]!.name;
const THEMES: ThemeSpec[] = [
  {
    id: 'sso',
    label: 'Single sign-on',
    rate: 1.5,
    shares: [0.3, 0.6, 0.1],
    quote: { text: 'We cannot add seats without single sign-on', from: customerName(0) },
  },
  {
    id: 'slow',
    label: 'Slow dashboards',
    rate: 5,
    shares: [0.7, 0.1, 0.2],
    quote: { text: 'The overview takes ten seconds to load', from: customerName(4) },
  },
  {
    id: 'setup',
    label: 'Confusing setup',
    rate: 4.5,
    shares: [0.4, 0.05, 0.55],
    quote: { text: 'I got lost on step three of setup', from: customerName(6) },
  },
  {
    id: 'export',
    label: 'Data export',
    rate: 4,
    shares: [0.55, 0.35, 0.1],
    quote: { text: 'I still copy the table into a sheet by hand', from: customerName(5) },
  },
  {
    id: 'notifications',
    label: 'Notification noise',
    rate: 3,
    shares: [0.5, 0, 0.5],
    quote: { text: 'Too many emails about things I do not own', from: customerName(8) },
  },
  {
    id: 'offline',
    label: 'Mobile offline',
    rate: 2.5,
    shares: [0.25, 0.45, 0.3],
    quote: { text: 'Field teams lose notes when the signal drops', from: customerName(7) },
  },
];
/** Extra mentions of single sign-on on a day of the month: the sales team hears the new date on Tuesday, the two customers on Wednesday. */
const SSO_EXTRA: Record<number, number> = { 12: 1, 13: 5, 14: 12, 15: 14 };

const mentions = (t: ThemeSpec, dom: number): number =>
  Math.round(t.rate * (0.85 + 0.3 * streamFor(EXEC_SEED, `cpo:voice:${t.id}:${dom}`).next())) +
  (t.id === 'sso' ? (SSO_EXTRA[dom] ?? 0) : 0);

/** Splits a total across sources by share, so the parts add up to the total. */
function split(total: number, shares: readonly number[]): number[] {
  const raw = shares.map((s) => s * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, v) => a + v, 0);
  const order = raw.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r);
  for (const { i } of order) {
    if (left <= 0) break;
    out[i] = (out[i] ?? 0) + 1;
    left -= 1;
  }
  return out;
}

/** What each open promise answers, and the revenue riding on it where it is a customer's. */
const PROMISE_THEME: Record<string, string> = { 'p-sso-a': 'sso', 'p-sso-b': 'sso', 'p-readout': 'setup' };

function voice(day: ExecDay): CustomerVoiceData {
  const dom = dayOfMonth(day);
  const cash = promisesMoving(day, 'cash');
  return {
    today: dayNow(day),
    sources: SOURCES,
    currency: STORY.currency,
    days: Array.from({ length: 14 }, (_, i) => ({ t: noonOf(dom - 14 + i), label: weekdayOf(dom - 14 + i) })),
    themes: THEMES.map((t) => {
      const daily = Array.from({ length: 14 }, (_, i) => mentions(t, dom - 14 + i));
      return {
        id: t.id,
        label: t.label,
        daily,
        bySource: split(
          daily.slice(-7).reduce((a, v) => a + v, 0),
          t.shares,
        ),
        quote: t.quote,
      };
    }),
    promises: some(Object.keys(PROMISE_THEME).map((id) => promiseById(day, id))).map((p) => ({
      ...item(p),
      themeId: PROMISE_THEME[p.id],
      stake: cash.find((c) => c.id === p.id)?.amount,
    })),
  };
}

// ---------------------------------------------------------------------------------------------- roadmap promises

/** Promises that are only on the product roadmap, with the project each depends on. Same shape of word as the week's. */
const LOCAL: Array<{
  id: string;
  projectIndex: number | null;
  owner: string;
  audience: 'customer' | 'board';
  to: (i: number) => string;
  customer?: number;
  text: (dom: number, to: string) => string;
  status: execCpo.RoadmapPromise['status'];
  /** For a promise with no project: the day of the month it was due. */
  dueDom?: number;
  why?: string;
}> = [
  {
    id: 'rm-audit',
    projectIndex: 1,
    owner: 'cpo-report-1',
    audience: 'customer',
    customer: 3,
    to: () => customerName(3),
    text: (dom, to) => `Ship audit log export to ${to} by ${longDate(dom)}`,
    status: 'open',
  },
  {
    id: 'rm-billing',
    projectIndex: 2,
    owner: 'exec-cpo',
    audience: 'board',
    to: () => 'The board',
    text: (dom) => `Launch usage-based billing by ${longDate(dom)}`,
    status: 'open',
  },
  {
    id: 'rm-search',
    projectIndex: 4,
    owner: 'cpo-report-1',
    audience: 'board',
    to: () => 'The board',
    text: (dom) => `Ship the search rewrite by ${longDate(dom)}`,
    status: 'open',
  },
  {
    id: 'rm-residency',
    projectIndex: 5,
    owner: 'cpo-report-2',
    audience: 'customer',
    customer: 8,
    to: () => customerName(8),
    text: (dom, to) => `Give ${to} data residency in Europe by ${longDate(dom)}`,
    status: 'open',
  },
  {
    id: 'rm-checklist',
    projectIndex: null,
    owner: 'exec-cpo',
    audience: 'board',
    to: () => 'The board',
    text: () => 'Ship the new onboarding checklist by January 9',
    status: 'kept',
    dueDom: 9,
    why: 'Live on January 8',
  },
];

function roadmap(day: ExecDay): RoadmapPromisesData {
  const projects = projectsOn(day);
  const cash = promisesMoving(day, 'cash');
  const ripple = promisesMoving(day, 'delivery')
    .filter((p) => p.ref === K.project)
    .map((p): execCpo.RoadmapPromise => ({
      ...item(p),
      audience: 'customer',
      stake: cash.find((c) => c.id === p.id)?.amount,
      deliveryId: K.project,
    }));
  const local = LOCAL.map((l): execCpo.RoadmapPromise => {
    const p = l.projectIndex === null ? undefined : projects[l.projectIndex]!;
    const due = p ? p.committedEnd + 17 * HOUR : jan(l.dueDom ?? 1) + 17 * HOUR;
    const to = l.to(0);
    return {
      id: l.id,
      text: l.text(domOf(due - 17 * HOUR), to),
      owner: whoOf(l.owner),
      due,
      status: l.status,
      to,
      why: l.why,
      audience: l.audience,
      stake: l.customer === undefined ? undefined : EXEC_WORLD.customers[l.customer]!.arr,
      deliveryId: p?.id,
    };
  });
  const used = new Set([K.project, ...local.flatMap((p) => (p.deliveryId ? [p.deliveryId] : []))]);
  return {
    today: dayNow(day),
    currency: STORY.currency,
    promises: [...ripple, ...local],
    deliveries: projects
      .filter((p) => used.has(p.id))
      .map((p) => ({
        id: p.id,
        name: p.name,
        owner: p.owner,
        start: p.start,
        committedEnd: p.committedEnd,
        end: p.end,
        progress: p.progress,
      })),
  };
}

// ---------------------------------------------------------------------------------------------- edge cases

const LONG =
  'A very long name that goes on well past the width of any card, to prove that text wraps or truncates with a tooltip and never spills out of its row';
const who = whoOf('exec-cpo');
const longWho = {
  ...who,
  id: 'edge-long',
  name: `${who.name} of the Department of Extraordinarily Long Titles and Names`,
};
const STATUSES = ['late', 'at-risk', 'open', 'kept'] as const;
const NOW = dayNow('thu');

const manyPromises = (n: number): Array<PromiseItem & { themeId?: string; launchId?: string; stake?: number }> =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    text: `${i + 1}. ${LONG}`,
    owner: i % 3 ? who : longWho,
    due: i % 7 === 0 ? null : NOW + (i - 20) * DAY,
    status: STATUSES[i % 4]!,
    to: i % 2 ? LONG : undefined,
    stake: i === 3 ? -5000 : i * 4000,
  }));

export const cpoData: PersonaData = {
  data: {
    'cpo.usage': usage,
    'cpo.launches': launches,
    'cpo.voice': voice,
    'cpo.promises': roadmap,
  },
  edges: {
    'cpo.usage': () => {
      const base = usage('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          weeks: Array.from({ length: 50 }, (_, i) => ({
            label: `W${i}`,
            t: noonOf(-340 + i * 7),
            wau: i === 7 ? -400 : 20_000 + ((i * 937) % 9000),
          })),
          segments: Array.from({ length: 50 }, (_, i) => ({
            id: `s${i}`,
            label: `${i + 1}. ${LONG}`,
            wau: i === 4 ? -300 : i * 410,
            prev: i % 5 === 0 ? 0 : i * 450,
            monthAgo: i * 380,
          })),
          retention: {
            checkpoints: CHECKPOINTS,
            cohorts: Array.from({ length: 50 }, (_, i) => ({
              label: `${i + 1}. ${LONG}`,
              t: jan(-400 + i * 7),
              size: i === 2 ? 0 : 900 + i * 13,
              retained: CHECKPOINTS.map((_w, k) => (i % 6 === 5 ? null : Math.max(-5, 70 - k * 12 - i))),
            })),
          },
          promises: manyPromises(50),
        },
        'all zero': {
          ...base,
          weeks: base.weeks.map((w) => ({ ...w, wau: 0 })),
          segments: base.segments.map((s) => ({ ...s, wau: 0, prev: 0, monthAgo: 0 })),
          retention: {
            checkpoints: CHECKPOINTS,
            cohorts: base.retention.cohorts.map((c) => ({ ...c, size: 0, retained: CHECKPOINTS.map(() => 0) })),
          },
          retentionFloor: 0,
          promises: [],
        },
        'one row': {
          ...base,
          weeks: base.weeks.slice(-1),
          segments: base.segments.slice(0, 1),
          retention: { checkpoints: [1], cohorts: [{ label: 'Dec 29', t: jan(-2), size: 120, retained: [58] }] },
          promises: base.promises.slice(0, 1),
        },
      } satisfies Record<string, UsageHealthData>;
    },
    'cpo.launches': () => {
      const base = launches('thu');
      const one = base.launches[0]!;
      return {
        'fifty rows, long names, negatives': {
          ...base,
          launches: Array.from({ length: 50 }, (_, i) => ({
            id: `l${i}`,
            name: `${i + 1}. ${LONG}`,
            owner: i % 2 ? who : longWho,
            launchedAt: NOW - (i * 3 + 1) * DAY,
            checkDays: 30,
            target: i % 9 === 0 ? 0 : 20 + (i % 40),
            adoption: i === 3 ? -2 : (i * 7) % 60,
            history: [
              { t: NOW - (i * 3 + 1) * DAY, v: 0 },
              { t: NOW, v: (i * 7) % 60 },
            ],
          })),
          promises: manyPromises(50).map((p, i) => ({ ...p, launchId: `l${i}` })),
        },
        'all zero': {
          ...base,
          launches: base.launches.map((l) => ({
            ...l,
            target: 0,
            adoption: 0,
            history: l.history.map((h) => ({ ...h, v: 0 })),
          })),
          promises: [],
        },
        'one row, no history': { ...base, launches: [{ ...one, history: [] }], promises: base.promises.slice(0, 1) },
      } satisfies Record<string, LaunchResultsData>;
    },
    'cpo.voice': () => {
      const base = voice('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          themes: Array.from({ length: 50 }, (_, i) => ({
            id: `t${i}`,
            label: `${i + 1}. ${LONG}`,
            daily: Array.from({ length: 14 }, (_, k) => (i === 5 && k === 3 ? -4 : (i * 3 + k * 5) % 11)),
            bySource: [i % 7, (i * 2) % 5, i % 3],
            quote: i % 2 ? { text: LONG, from: LONG } : undefined,
          })),
          promises: manyPromises(50).map((p, i) => ({ ...p, themeId: `t${i}` })),
        },
        'all zero': {
          ...base,
          themes: base.themes.map((t) => ({ ...t, daily: t.daily.map(() => 0), bySource: t.bySource.map(() => 0) })),
          promises: [],
        },
        'one row, one source': {
          ...base,
          sources: ['Support'],
          themes: base.themes.slice(0, 1).map((t) => ({ ...t, bySource: [t.bySource.reduce((a, v) => a + v, 0)] })),
          promises: base.promises.slice(0, 1),
        },
      } satisfies Record<string, CustomerVoiceData>;
    },
    'cpo.promises': () => {
      const base = roadmap('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          promises: Array.from({ length: 50 }, (_, i) => ({
            id: `r${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? who : longWho,
            due: i % 7 === 0 ? null : NOW + (i - 20) * DAY,
            status: STATUSES[i % 4]!,
            to: i % 4 === 1 ? undefined : LONG,
            audience: i % 3 ? 'customer' : 'board',
            stake: i === 3 ? -5000 : i * 4000,
            deliveryId: base.deliveries[i % base.deliveries.length]?.id,
          })),
        },
        'all zero': {
          ...base,
          promises: base.promises.map((p) => ({ ...p, stake: 0 })),
          deliveries: base.deliveries.map((x) => ({ ...x, end: x.committedEnd, progress: 0 })),
        },
        'one row, no delivery': {
          ...base,
          promises: [{ id: 'only', text: 'One promise', owner: who, due: null, status: 'open', audience: 'board' }],
          deliveries: [],
        },
        'nothing promised': { ...base, promises: [], deliveries: [] },
      } satisfies Record<string, RoadmapPromisesData>;
    },
  },
};
