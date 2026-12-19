// Card data for the chief financial officer's five cards, for any day of the week. Nothing here is typed in by hand
// per card: every figure comes from the world and the week through the selectors, so the deal value on this board is
// the deal value on every board. This file is the worked example for the other personas (docs/exec-cards.md).
import type { execCfo } from 'jody-kit/widgets';
import { streamFor, walk } from '../../helpers';
import {
  burnOn,
  cashOn,
  invoicesOn,
  monthDays,
  overdueLastWeek,
  promisesMoving,
  revenueBooked,
  revenueOn,
  revenuePlan,
  runwayChanges,
  spendByCategory,
  spendDays,
  weekStarts,
} from '../selectors';
import { dayNow, dayOfMonth, type ExecDay } from '../week';
import { EXEC_SEED, EXEC_WORLD, STORY, whoOf } from '../world';
import type { PersonaData } from './types';

type RunwayData = execCfo.RunwayData;
type UnusualSpendData = execCfo.UnusualSpendData;
type RevenueData = execCfo.RevenueData;
type ReceivablesData = execCfo.ReceivablesData;
type PromiseImpactData = execCfo.PromiseImpactData;

const DAY = 86_400_000;
const MONTHS = ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'];
/** Share of gross spend in each burn category (world.burnCategories), and gross spend as a multiple of net burn. */
const BURN_SHARES = [0.62, 0.13, 0.07, 0.11, 0.07];
const GROSS = 2.9;

function runway(day: ExecDay): RunwayData {
  const cash = cashOn(day);
  const burn = burnOn(day);
  const r = streamFor(EXEC_SEED, 'runway-history');
  // five closed months that end at last month's figures, then the current month at today's rate
  const burns = walk(r, 5, 0.94, 0.03, 0.012).map((v) => Math.round(((v / 0.99) * STORY.lastMonth.burn) / 1000) * 1000);
  burns[4] = STORY.lastMonth.burn;
  let c = STORY.lastMonth.cash + burns.slice(1).reduce((a, b) => a + b, 0);
  const history = burns.map((b, i) => {
    if (i > 0) c -= b;
    return row(MONTHS[i]!, Date.UTC(2025, 7 + i, 15), i === 4 ? STORY.lastMonth.cash : c, b);
  });
  history.push(row(MONTHS[5]!, Date.UTC(2026, 0, 15), cash, burn));
  return {
    cash,
    burn,
    currency: STORY.currency,
    lastMonth: { ...STORY.lastMonth },
    floorMonths: STORY.floorMonths,
    today: dayNow(day),
    history,
    burnCategories: [...EXEC_WORLD.burnCategories],
    // the month of operating burn is context, not a cause: the card names what changed
    changes: runwayChanges(day),
  };
}

function row(label: string, t: number, cash: number, burn: number): RunwayData['history'][number] {
  return { label, t, cash, burn, parts: BURN_SHARES.map((s) => Math.round((burn * GROSS * s) / 1000) * 1000) };
}

function spend(day: ExecDay): UnusualSpendData {
  return { currency: STORY.currency, days: spendDays(day), categories: spendByCategory(day), band: 1.25 };
}

/** Shares of the plan by revenue line, and how each has run against its plan (new business absorbs the rest). */
const LINES: ReadonlyArray<[string, string, number, number]> = [
  ['new', 'New business', 0.34, 0],
  ['renewals', 'Renewals', 0.36, 0.99],
  ['expansion', 'Expansion', 0.2, 1.02],
  ['services', 'Services', 0.1, 0.97],
];

function revenue(day: ExecDay): RevenueData {
  const now = revenueOn(day);
  const others = LINES.slice(1).map(([id, label, share, pace]) => ({
    id,
    label,
    plan: Math.round(now.planToDate * share),
    actual: Math.round(now.planToDate * share * pace),
  }));
  const [id, label, share] = LINES[0]!;
  const lines = [
    {
      id,
      label,
      plan: Math.round(now.planToDate * share),
      actual: now.booked - others.reduce((a, l) => a + l.actual, 0),
    },
    ...others,
  ];
  // what open promises would still add this month
  const committed = promisesMoving(day, 'revenue')
    .filter((p) => p.status !== 'kept' && p.id === 'p-deal')
    .map((p) => ({ id: p.id, label: p.text, amount: p.amount }));
  const promised = committed.reduce((a, c) => a + c.amount, 0);
  const left = (STORY.monthDays - dayOfMonth(day)) / STORY.monthDays;
  // the rest of the month at 96% of plan pace, the key deal counted once (booked, or promised)
  const rest = Math.round((STORY.monthPlan - STORY.dealValue) * left * 0.96);
  return {
    currency: STORY.currency,
    days: monthDays(),
    actual: revenueBooked(day),
    plan: revenuePlan(),
    lines,
    projected: now.booked + promised + rest,
    committed,
  };
}

function receivables(day: ExecDay): ReceivablesData {
  return {
    currency: STORY.currency,
    today: dayNow(day),
    invoices: invoicesOn(day).map(({ id, customer, amount, dueAt, owner }) => ({ id, customer, amount, dueAt, owner })),
    overdueLastWeek: overdueLastWeek(),
  };
}

function impact(day: ExecDay): PromiseImpactData {
  return {
    currency: STORY.currency,
    today: dayNow(day),
    week: weekStarts(),
    monthPlan: STORY.monthPlan,
    promises: promisesMoving(day, 'cash').map((p) => ({
      id: p.id,
      text: p.text,
      owner: p.owner,
      due: p.due,
      status: p.status,
      amount: p.amount,
      to: p.to,
    })),
  };
}

// ---------------------------------------------------------------------------------------------- edge cases

const LONG =
  'A very long name that goes on well past the width of any card, to prove that text wraps or truncates with a tooltip and never spills out of its row';
const who = whoOf('exec-cfo');
const longWho = {
  ...who,
  id: 'edge-long',
  name: `${who.name} of the Department of Extraordinarily Long Titles and Names`,
};

export const cfoData: PersonaData = {
  data: {
    'cfo.runway': runway,
    'cfo.spend': spend,
    'cfo.revenue': revenue,
    'cfo.receivables': receivables,
    'cfo.impact': impact,
  },
  edges: {
    'cfo.runway': () => {
      const base = runway('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          changes: Array.from({ length: 50 }, (_, i) => ({
            id: `c${i}`,
            label: `${i + 1}. ${LONG}`,
            ...(i % 2 ? { burnDelta: (i - 25) * 3100 } : { cashDelta: (25 - i) * 21_000 }),
          })),
        },
        'zero burn': { ...base, burn: 0, lastMonth: { cash: 0, burn: 0 }, history: [], changes: [] },
        'negative burn, one row': {
          ...base,
          cash: 1,
          burn: -40_000,
          history: base.history.slice(-1),
          changes: [{ id: 'only', label: 'One change', burnDelta: -40_000 }],
        },
        'almost out of cash': { ...base, cash: 90_000, burn: 640_000 },
      } satisfies Record<string, RunwayData>;
    },
    'cfo.spend': () => {
      const base = spend('thu');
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
        },
        'all zero': {
          ...base,
          categories: base.categories.map((c) => ({ ...c, daily: c.daily.map(() => 0), usualPerDay: 0 })),
        },
        'one row, one day': {
          ...base,
          days: base.days.slice(0, 1),
          categories: [{ id: 'only', label: 'Only category', daily: [120], usualPerDay: 100 }],
        },
      } satisfies Record<string, UnusualSpendData>;
    },
    'cfo.revenue': () => {
      const base = revenue('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          actual: base.actual.map((v, i) => (v === null ? null : i % 3 ? -v : v)),
          lines: Array.from({ length: 50 }, (_, i) => ({
            id: `l${i}`,
            label: `${i + 1}. ${LONG}`,
            actual: (i - 10) * 9000,
            plan: i * 7000,
          })),
          committed: Array.from({ length: 50 }, (_, i) => ({ id: `p${i}`, label: LONG, amount: i * 1000 })),
          projected: -120_000,
        },
        'all zero': {
          ...base,
          actual: base.actual.map((v) => (v === null ? null : 0)),
          plan: base.plan.map(() => 0),
          lines: base.lines.map((l) => ({ ...l, actual: 0, plan: 0 })),
          projected: 0,
          committed: [],
        },
        'one day, one line': {
          ...base,
          days: base.days.slice(0, 1),
          actual: [1200],
          plan: [1000],
          lines: base.lines.slice(0, 1),
          committed: [],
          projected: 1200,
        },
        'nothing booked yet': { ...base, actual: base.actual.map(() => null), lines: [], committed: [] },
      } satisfies Record<string, RevenueData>;
    },
    'cfo.receivables': () => {
      const base = receivables('thu');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          invoices: Array.from({ length: 50 }, (_, i) => ({
            id: `inv${i}`,
            customer: `${i + 1}. ${LONG}`,
            amount: i === 4 ? -3000 : 1000 + i * 2750,
            dueAt: base.today - (i * 4 - 20) * DAY,
            owner: i % 2 ? longWho : undefined,
          })),
          overdueLastWeek: null,
        },
        'all zero': { ...base, invoices: base.invoices.map((v) => ({ ...v, amount: 0 })), overdueLastWeek: 0 },
        'one row, not due': {
          ...base,
          invoices: [{ id: 'only', customer: 'Only customer', amount: 4200, dueAt: base.today + 9 * DAY }],
        },
      } satisfies Record<string, ReceivablesData>;
    },
    'cfo.impact': () => {
      const base = impact('thu');
      const statuses = ['late', 'at-risk', 'open', 'kept'] as const;
      return {
        'fifty rows, long names, negatives': {
          ...base,
          monthPlan: null,
          promises: Array.from({ length: 50 }, (_, i) => ({
            id: `p${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? who : longWho,
            due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
            status: statuses[i % 4]!,
            amount: i === 3 ? -5000 : i * 12_500,
            to: i % 2 ? LONG : undefined,
          })),
        },
        'all zero': { ...base, monthPlan: 0, promises: base.promises.map((p) => ({ ...p, amount: 0 })) },
        'one row, no date': {
          ...base,
          promises: [{ id: 'only', text: 'One promise', owner: who, due: null, status: 'open', amount: 100 }],
        },
      } satisfies Record<string, PromiseImpactData>;
    },
  },
};
