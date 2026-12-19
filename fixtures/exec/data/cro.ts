// Card data for the chief revenue officer's four cards, for any day of the week. The deals, their stages, owners and
// values, the key deal's stall and close, the customers and the promises about them come from the world and the week
// through the selectors, so the deal value on this board is the deal value on every board. Only what no selector has
// is made here with the seeded generators: the deals already closed this quarter, the long tail of small deals, weekly
// use per customer, support cases, and the promises about the other deals and customers.
import { execCro, type PromiseStatus } from 'jody-kit/exec';
import { HOUR } from '../../clock';
import { pickMany, streamFor, walk } from '../../helpers';
import { dealsOn, noonOf, promisesOn } from '../selectors';
import { EXEC_DAYS, WEEK_EVENTS, dayNow, dayOfMonth, dayStart, seen, type ExecDay } from '../week';
import { EXEC_SEED, EXEC_WORLD, STORY, jan, whoOf, type DealStage } from '../world';
import type { PersonaData } from './types';

type QuarterTargetData = execCro.QuarterTargetData;
type DecidingDealsData = execCro.DecidingDealsData;
type StalledDealsData = execCro.StalledDealsData;
type AtRiskData = execCro.AtRiskData;
type PipelineDeal = execCro.PipelineDeal;
type ClosedDeal = execCro.ClosedDeal;
type DealPromise = execCro.DealPromise;
type AtRiskCustomer = execCro.AtRiskCustomer;

const DAY = 86_400_000;
/** What the quarter should bring in, in first-year value (new and expansion deals). */
const QUARTER_TARGET = 1_080_000;
const QUARTER = { label: 'Q1', start: jan(1), end: Date.UTC(2026, 3, 1, 7, 59, 59) };

const STAGES = ['Discovery', 'Proposal', 'Negotiation', 'Verbal commit'];
const STAGE_LABEL: Record<DealStage, string> = {
  discovery: 'Discovery',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  verbal: 'Verbal commit',
  won: 'Won',
  lost: 'Lost',
};
/** Chance a deal closes, by stage. A deal that has gone quiet counts for half. */
const ODDS: Record<DealStage, number> = {
  discovery: 0.1,
  proposal: 0.25,
  negotiation: 0.5,
  verbal: 0.8,
  won: 1,
  lost: 0,
};
const at = (monthDay: number, hour = 17): number => jan(monthDay) + hour * HOUR;

// ---------------------------------------------------------------------------------------------- promises

interface PlannedPromise {
  id: string;
  text: (name: string) => string;
  /** Day of January it is due. */
  due: number;
  from: ExecDay | 'before';
  states: Array<{ from: ExecDay | 'before'; status: PromiseStatus }>;
}

/** The promise as it stands on a morning, or undefined before it was made. */
function promiseOn(plan: PlannedPromise, ownerId: string, name: string, day: ExecDay): DealPromise | undefined {
  if (!seen(plan.from, day)) return undefined;
  const state = [...plan.states].reverse().find((s) => seen(s.from, day)) ?? plan.states[0]!;
  return { id: plan.id, text: plan.text(name), owner: whoOf(ownerId), due: at(plan.due), status: state.status };
}

/** Per deal of the world, in the world's order: when the next step is due, and the promise made about it, if any. */
const DEAL_PLAN: Array<{ nextDue: number; why?: string; promise?: PlannedPromise } | undefined> = [
  { nextDue: 14 },
  {
    nextDue: 15,
    promise: {
      id: 'cro-p-security',
      text: (n) => `Return ${n}’s security questionnaire by Thursday`,
      due: 15,
      from: 'mon',
      states: [
        { from: 'mon', status: 'open' },
        { from: 'thu', status: 'kept' },
      ],
    },
  },
  {
    nextDue: 16,
    promise: {
      id: 'cro-p-pricing-call',
      text: (n) => `Hold the pricing call with ${n} by Friday`,
      due: 16,
      from: 'mon',
      states: [
        { from: 'mon', status: 'open' },
        { from: 'fri', status: 'kept' },
      ],
    },
  },
  {
    nextDue: 14,
    why: 'Their champion has gone quiet',
    promise: {
      id: 'cro-p-budget',
      text: (n) => `Get ${n}’s budget owner on a call by Wednesday`,
      due: 14,
      from: 'mon',
      states: [
        { from: 'mon', status: 'open' },
        { from: 'wed', status: 'at-risk' },
        { from: 'thu', status: 'late' },
      ],
    },
  },
  {
    nextDue: 15,
    promise: {
      id: 'cro-p-second-demo',
      text: (n) => `Run the second demo for ${n} by Thursday`,
      due: 15,
      from: 'mon',
      states: [
        { from: 'mon', status: 'open' },
        { from: 'wed', status: 'at-risk' },
        { from: 'fri', status: 'late' },
      ],
    },
  },
  { nextDue: 19 },
  { nextDue: 20 },
  { nextDue: 15 },
  {
    nextDue: 16,
    promise: {
      id: 'cro-p-start-date',
      text: (n) => `Agree a start date for ${n} by Friday`,
      due: 16,
      from: 'mon',
      states: [
        { from: 'mon', status: 'open' },
        { from: 'fri', status: 'at-risk' },
      ],
    },
  },
];

// ---------------------------------------------------------------------------------------------- deals

/** The deals as a card reads them: the week's deals, with their odds, next step and the promise about each. */
function pipeline(day: ExecDay): PipelineDeal[] {
  const keyPromise = promisesOn(day).find((p) => p.id === 'p-deal');
  return dealsOn(day).map((d) => {
    const i = EXEC_WORLD.deals.findIndex((x) => x.id === d.id);
    const plan = DEAL_PLAN[i];
    const won = d.stage === 'won';
    const quiet = d.stalled || d.idleDays > 14;
    const isKey = d.id === EXEC_WORLD.keys.deal;
    return {
      id: d.id,
      name: d.name,
      value: d.value,
      stage: STAGE_LABEL[d.stage],
      owner: d.owner,
      kind: d.kind,
      closeAt: d.closeAt,
      lastActivityAt: d.lastActivityAt,
      status: won ? 'won' : 'open',
      wonAt: won ? d.lastActivityAt : undefined,
      next: won ? undefined : d.next,
      nextDue: won || !plan ? null : at(plan.nextDue),
      stalled: quiet || undefined,
      why: d.stalled ? 'Counsel has not replied since Friday' : quiet ? plan?.why : undefined,
      probability: ODDS[d.stage] * (quiet ? 0.5 : 1),
      promise: isKey
        ? keyPromise && {
            id: keyPromise.id,
            text: keyPromise.text,
            owner: keyPromise.owner,
            due: keyPromise.due,
            status: keyPromise.status,
          }
        : plan?.promise && promiseOn(plan.promise, d.ownerId, d.name, day),
    };
  });
}

/** The long tail of small open deals: not listed one by one. One of them closes on Friday morning. */
function tail(day: ExecDay): QuarterTargetData['tail'] {
  return day === 'fri'
    ? { count: 18, value: 288_000, weighted: 49_600 }
    : { count: 19, value: 312_000, weighted: 52_000 };
}

// ---------------------------------------------------------------------------------------------- what is already closed

const NAME_START = ['Larkspur', 'Northgate', 'Emberly', 'Quarry Hill', 'Wickham', 'Starling', 'Juniper', 'Ashgrove'];
const NAME_END = ['Group', 'Works', 'Labs', 'Supply', 'Partners', 'Foods', 'Systems', 'Media'];

/** Deals signed this quarter: eight before the week, the key deal on Wednesday evening, a small one on Friday morning. */
const CLOSED: ClosedDeal[] = (() => {
  const r = streamFor(EXEC_SEED, 'cro:closed');
  const starts = pickMany(r, NAME_START, 8);
  const ends = pickMany(r, NAME_END, 8);
  const customers = EXEC_WORLD.customers;
  // value in thousands, day of January, owner (1 to 3 are the account executives), and which are more for a customer
  const plan: Array<[number, number, number, number | null]> = [
    [96, 2, 1, null],
    [48, 5, 1, 8],
    [120, 6, 2, null],
    [72, 7, 3, null],
    [84, 8, 1, null],
    [60, 9, 2, 9],
    [90, 9, 3, null],
    [70, 11, 2, null],
  ];
  const before = plan.map(([k, day, owner, expands], i): ClosedDeal => {
    const c = expands === null ? undefined : customers[expands];
    return {
      id: `closed-${i + 1}`,
      name: c ? `${c.name} expansion` : `${starts[i]} ${ends[i]}`,
      value: k * 1000,
      owner: whoOf(`cro-report-${owner}`),
      kind: c ? 'expansion' : 'new',
      closedAt: noonOf(day) - 2 * HOUR,
    };
  });
  const key = EXEC_WORLD.deals.find((x) => x.id === EXEC_WORLD.keys.deal)!;
  return [
    ...before,
    {
      id: 'closed-key',
      name: key.name,
      value: STORY.dealValue,
      owner: whoOf(key.ownerId),
      kind: 'new',
      closedAt: WEEK_EVENTS.dealClosed.at,
    },
    {
      id: 'closed-fri',
      name: `${starts[7]} ${ends[7]}`,
      value: 24_000,
      owner: whoOf('cro-report-3'),
      kind: 'new',
      closedAt: dayStart('fri') + 8 * HOUR + 50 * 60_000,
    },
  ];
})();

/** What a morning's board knows is closed. */
const closedBy = (day: ExecDay): ClosedDeal[] => CLOSED.filter((c) => c.closedAt <= dayNow(day));

// ---------------------------------------------------------------------------------------------- the quarter

const weightedOn = (day: ExecDay): number =>
  execCro.quarterFigures({
    today: dayNow(day),
    quarter: QUARTER,
    target: QUARTER_TARGET,
    closed: [],
    deals: pipeline(day),
    tail: tail(day),
    trend: [],
  }).weighted;

let weightedBefore: number[] | undefined;
/** The weighted pipeline on each day of January up to the 11th: a walk that arrives at Monday's figure. Built on first use. */
function weightedBeforeWeek(): number[] {
  if (!weightedBefore) {
    const w = walk(streamFor(EXEC_SEED, 'cro:weighted'), 11, 330_000, 0.025, 0.018);
    const scale = (weightedOn('mon') * 0.985) / w[10]!;
    weightedBefore = w.map((v) => Math.round((v * scale) / 1000) * 1000);
  }
  return weightedBefore;
}

function quarterTrend(day: ExecDay): QuarterTargetData['trend'] {
  const live = EXEC_DAYS.slice(0, EXEC_DAYS.indexOf(day) + 1);
  const days = [
    ...weightedBeforeWeek().map((w, i) => ({ t: noonOf(i + 1), weighted: w })),
    ...live.map((d) => ({ t: d === day ? dayNow(d) : noonOf(dayOfMonth(d)), weighted: weightedOn(d) })),
  ];
  return days.map(({ t, weighted }) => ({
    t,
    closed: CLOSED.filter((c) => c.closedAt <= t).reduce((a, c) => a + c.value, 0),
    weighted,
  }));
}

function target(day: ExecDay): QuarterTargetData {
  return {
    currency: STORY.currency,
    today: dayNow(day),
    quarter: QUARTER,
    target: QUARTER_TARGET,
    closed: closedBy(day),
    deals: pipeline(day),
    tail: tail(day),
    trend: quarterTrend(day),
  };
}

function deals(day: ExecDay): DecidingDealsData {
  return {
    currency: STORY.currency,
    today: dayNow(day),
    deals: pipeline(day),
    limit: 7,
    target: QUARTER_TARGET,
    closed: closedBy(day).reduce((a, c) => a + c.value, 0),
  };
}

function stalled(day: ExecDay): StalledDealsData {
  return { currency: STORY.currency, today: dayNow(day), after: 14, stages: STAGES, deals: pipeline(day) };
}

// ---------------------------------------------------------------------------------------------- customers

/** Weekly use per customer, as multiples of its base: seven finished weeks, then this week by day. Others stay level. */
const USE: Record<number, { weeks: number[]; now: Record<ExecDay, number> }> = {
  0: {
    weeks: [1.0, 1.02, 0.99, 1.0, 0.97, 0.94, 0.91],
    now: { mon: 0.88, tue: 0.88, wed: 0.87, thu: 0.86, fri: 0.86 },
  },
  1: {
    weeks: [1.0, 1.01, 1.0, 1.02, 1.01, 1.0, 1.01],
    now: { mon: 1.0, tue: 1.0, wed: 1.01, thu: 1.0, fri: 1.0 },
  },
  // falls a little more each day and crosses the 20% line on Thursday
  2: {
    weeks: [1.0, 1.01, 1.0, 0.97, 0.92, 0.88, 0.84],
    now: { mon: 0.84, tue: 0.83, wed: 0.82, thu: 0.795, fri: 0.78 },
  },
  3: {
    weeks: [1.0, 0.99, 1.0, 1.01, 0.98, 0.97, 0.96],
    now: { mon: 0.95, tue: 0.95, wed: 0.95, thu: 0.94, fri: 0.94 },
  },
};

function usageOf(index: number, arr: number, day: ExecDay): number[] {
  const base = Math.round(arr / 500);
  const use = USE[index];
  if (use) return [...use.weeks, use.now[day]].map((m) => Math.round(base * m!));
  const r = streamFor(EXEC_SEED, `cro:usage:${index}`);
  return Array.from({ length: 8 }, () => Math.round(base * (0.98 + r.next() * 0.05)));
}

/** Promises made to customers: the week's, and the ones the account owners made about them. */
const CUSTOMER_PLAN: Record<number, PlannedPromise & { ownerId: string }> = {
  0: {
    id: 'cro-p-told-moonrake',
    ownerId: 'cro-report-1',
    text: (n) => `Tell ${n} the new single sign-on date by Friday`,
    due: 16,
    from: 'wed',
    states: [
      { from: 'wed', status: 'open' },
      { from: 'fri', status: 'kept' },
    ],
  },
  1: {
    id: 'cro-p-told-tessera',
    ownerId: 'cro-report-2',
    text: (n) => `Tell ${n} the new pilot date by Friday`,
    due: 16,
    from: 'wed',
    states: [
      { from: 'wed', status: 'open' },
      { from: 'fri', status: 'kept' },
    ],
  },
  2: {
    id: 'cro-p-usage-review',
    ownerId: 'cro-report-3',
    text: (n) => `Hold a usage review with ${n} by Friday`,
    due: 16,
    from: 'thu',
    states: [{ from: 'thu', status: 'open' }],
  },
  3: {
    id: 'cro-p-export-date',
    ownerId: 'cro-report-4',
    text: (n) => `Give ${n} a date for the export fix by Thursday`,
    due: 15,
    from: 'tue',
    states: [
      { from: 'tue', status: 'open' },
      { from: 'thu', status: 'kept' },
    ],
  },
};

/** Open support cases, with the morning each shows and the morning each is closed. */
const CASES: Record<
  number,
  { from: ExecDay; until?: ExecDay; id: string; title: string; hour: number; severity: 'normal' | 'high' }
> = {
  0: {
    from: 'wed',
    until: 'fri',
    id: 'case-credit',
    title: 'Asked for a credit if single sign-on slips again',
    hour: 8,
    severity: 'high',
  },
  3: { from: 'tue', id: 'case-exports', title: 'Exports time out on large workspaces', hour: 8, severity: 'normal' },
};

function customers(day: ExecDay): AtRiskCustomer[] {
  const week = promisesOn(day);
  return EXEC_WORLD.customers.map((c, i) => {
    const c0 = CASES[i];
    const showCase = c0 && seen(c0.from, day) && !(c0.until && seen(c0.until, day));
    const plan = CUSTOMER_PLAN[i];
    const mine = plan && promiseOn(plan, plan.ownerId, c.name, day);
    return {
      id: c.id,
      name: c.name,
      arr: c.arr,
      renewAt: c.renewAt,
      owner: whoOf(c.ownerId),
      usage: usageOf(i, c.arr, day),
      cases:
        c0 && showCase
          ? [
              {
                id: c0.id,
                title: c0.title,
                openedAt: dayStart(c0.from) + c0.hour * HOUR + 20 * 60_000,
                severity: c0.severity,
              },
            ]
          : [],
      promises: [
        // the week's promises to this customer (the delivery that slipped, the renewal quote)
        ...week
          .filter((p) => p.to === c.name)
          .map((p) => ({ id: p.id, text: p.text, owner: p.owner, due: p.due, status: p.status })),
        ...(mine ? [mine] : []),
      ],
    };
  });
}

function risk(day: ExecDay): AtRiskData {
  return { currency: STORY.currency, today: dayNow(day), fall: 20, window: 90, customers: customers(day) };
}

// ---------------------------------------------------------------------------------------------- edge cases

const LONG =
  'A very long name that goes on well past the width of any card, to prove that text wraps or truncates with a tooltip and never spills out of its row';
const who = whoOf('exec-cro');
const longWho = {
  ...who,
  id: 'edge-long',
  name: `${who.name} of the Department of Extraordinarily Long Titles and Names`,
};
const STATUSES = ['late', 'at-risk', 'open', 'kept'] as const;

function edgeDeal(i: number, today: number): PipelineDeal {
  const won = i % 11 === 0;
  return {
    id: `edge-deal-${i}`,
    name: `${i + 1}. ${LONG}`,
    value: i === 3 ? -5000 : i * 7000,
    stage: STAGES[i % STAGES.length]!,
    owner: i % 3 ? who : longWho,
    kind: i % 2 ? 'new' : 'expansion',
    closeAt: today + (i - 10) * DAY,
    lastActivityAt: today - i * 2 * DAY,
    status: won ? 'won' : 'open',
    wonAt: won ? today - i * DAY : undefined,
    next: i % 5 ? LONG : undefined,
    nextDue: i % 4 ? today + i * DAY : null,
    stalled: i % 6 === 0 || undefined,
    why: i % 2 ? LONG : undefined,
    probability: (i % 10) / 10,
    promise:
      i % 3 === 0
        ? {
            id: `edge-promise-${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 2 ? who : longWho,
            due: i % 7 ? today + (i - 20) * DAY : null,
            status: STATUSES[i % 4]!,
          }
        : undefined,
  };
}

const one = (today: number): PipelineDeal => ({
  id: 'only',
  name: 'Only deal',
  value: 12_000,
  stage: 'Proposal',
  owner: who,
  kind: 'new',
  closeAt: today + 20 * DAY,
  lastActivityAt: today - 20 * DAY,
  status: 'open',
  probability: 0.25,
});

export const croData: PersonaData = {
  data: {
    'cro.target': target,
    'cro.deals': deals,
    'cro.stalled': stalled,
    'cro.risk': risk,
  },
  edges: {
    'cro.target': () => {
      const base = target('thu');
      const closed: ClosedDeal[] = Array.from({ length: 50 }, (_, i) => ({
        id: `edge-closed-${i}`,
        name: `${i + 1}. ${LONG}`,
        value: i === 4 ? -9000 : 5000 + i * 3100,
        owner: i % 3 ? who : longWho,
        kind: i % 2 ? 'new' : 'expansion',
        closedAt: base.today - i * DAY,
      }));
      return {
        'fifty rows, long names, negatives': {
          ...base,
          target: 2_000_000,
          closed,
          deals: Array.from({ length: 50 }, (_, i) => edgeDeal(i, base.today)),
          tail: { count: 400, value: 900_000, weighted: 80_000 },
          trend: Array.from({ length: 50 }, (_, i) => ({
            t: base.today - (49 - i) * DAY,
            closed: i * 20_000,
            weighted: 300_000 - (i % 7) * 30_000,
          })),
        },
        'all zero': {
          ...base,
          target: 0,
          closed: [],
          deals: [],
          tail: { count: 0, value: 0, weighted: 0 },
          trend: Array.from({ length: 10 }, (_, i) => ({ t: base.today - (9 - i) * DAY, closed: 0, weighted: 0 })),
        },
        'one row': {
          ...base,
          target: 100_000,
          closed: closed.slice(0, 1),
          deals: [one(base.today)],
          tail: { count: 0, value: 0, weighted: 0 },
          trend: [{ t: base.today, closed: 5000, weighted: 3000 }],
        },
        'ahead of the target': { ...base, target: 600_000 },
      } satisfies Record<string, QuarterTargetData>;
    },
    'cro.deals': () => {
      const base = deals('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          limit: 50,
          deals: Array.from({ length: 50 }, (_, i) => edgeDeal(i, base.today)),
          target: null,
        },
        'all zero': {
          ...base,
          target: 0,
          closed: 0,
          deals: base.deals.map((x) => ({ ...x, value: 0, nextDue: null, next: undefined })),
        },
        'one row, no target': { ...base, deals: [one(base.today)], target: null, closed: 0 },
      } satisfies Record<string, DecidingDealsData>;
    },
    'cro.stalled': () => {
      const base = stalled('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          deals: Array.from({ length: 50 }, (_, i) => ({
            ...edgeDeal(i, base.today),
            status: 'open' as const,
            lastActivityAt: base.today - (15 + i) * DAY,
          })),
        },
        'all zero': { ...base, deals: base.deals.map((x) => ({ ...x, value: 0, probability: 0 })) },
        'one row': { ...base, deals: [one(base.today)] },
        'nothing stalled': {
          ...base,
          deals: base.deals.map((x) => ({ ...x, stalled: undefined, lastActivityAt: base.today - 2 * DAY })),
        },
      } satisfies Record<string, StalledDealsData>;
    },
    'cro.risk': () => {
      const base = risk('thu');
      const edgeCustomer = (i: number): AtRiskCustomer => ({
        id: `edge-customer-${i}`,
        name: `${i + 1}. ${LONG}`,
        arr: i === 5 ? -4000 : i * 11_000,
        renewAt: base.today + (i % 85) * DAY + DAY,
        owner: i % 3 ? who : longWho,
        usage: Array.from({ length: 8 }, (_, k) => Math.max(0, 200 - ((i % 5) + 1) * k * 7)),
        cases:
          i % 2
            ? [
                {
                  id: `edge-case-${i}`,
                  title: LONG,
                  openedAt: base.today - i * DAY,
                  severity: i % 4 === 1 ? 'high' : 'normal',
                },
              ]
            : [],
        promises:
          i % 3 === 0
            ? [
                {
                  id: `edge-promise-${i}`,
                  text: LONG,
                  owner: who,
                  due: i % 7 ? base.today + i * DAY : null,
                  status: STATUSES[i % 4]!,
                },
              ]
            : [],
      });
      return {
        'fifty rows, long names, negatives': {
          ...base,
          customers: Array.from({ length: 50 }, (_, i) => edgeCustomer(i)),
        },
        'all zero': {
          ...base,
          customers: base.customers.map((c) => ({
            ...c,
            arr: 0,
            usage: c.usage.map(() => 0),
            cases: [],
            promises: [],
          })),
        },
        'one row': { ...base, customers: [edgeCustomer(7)] },
        'nobody renewing': {
          ...base,
          customers: base.customers.map((c) => ({ ...c, renewAt: base.today + 200 * DAY })),
        },
      } satisfies Record<string, AtRiskData>;
    },
  },
};
