// One week at the company, Monday January 12 to Friday January 16 2026: meetings and what they decided, messages,
// promises made, kept and slipped, one incident, one deal that stalls and then closes, one spend spike, one delivery
// that slips and ripples into two customer promises, and one hiring decision that moves the runway.
//
// This is the single source of truth. Cards never hold their own copy of a figure: each persona's data file derives
// its card data from the world and this week through the selectors (selectors.ts), so shared figures agree.
//
// A board shows the company as it stood at 9:41 that morning. Every fact has a `from` day: the first morning whose
// board shows it. Something that happened on Tuesday afternoon is `from: 'wed'`.
import type { PromiseStatus } from 'jody-kit/widgets';
import { DAY, HOUR, MINUTE, januaryDay } from '../clock';
import { EXEC_WORLD, STORY, execCustomer, jan } from './world';

/** A day of the week. */
export type ExecDay = 'mon' | 'tue' | 'wed' | 'thu' | 'fri';
/** The days, in order. */
export const EXEC_DAYS: readonly ExecDay[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
/** Day names for a day switch. */
export const EXEC_DAY_LABELS: Record<ExecDay, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
};

/** 0 for Monday to 4 for Friday. */
export const dayIndex = (day: ExecDay): number => EXEC_DAYS.indexOf(day);
/** The day of January a week day falls on (12 to 16). */
export const dayOfMonth = (day: ExecDay): number => 12 + dayIndex(day);
/** Midnight Pacific at the start of a day, epoch ms. */
export const dayStart = (day: ExecDay): number => januaryDay(dayOfMonth(day));
/** The moment a day's board is read: 9:41 that morning, Pacific. Thursday's is the kit's FIXED_NOW. */
export const dayNow = (day: ExecDay): number => dayStart(day) + 9 * HOUR + 41 * MINUTE;
/** True when a fact that shows `from` a day is on the board of `day`. */
export const seen = (from: ExecDay | 'before', day: ExecDay): boolean =>
  from === 'before' || dayIndex(from) <= dayIndex(day);

const at = (day: ExecDay, hour: number, minute = 0): number => dayStart(day) + hour * HOUR + minute * MINUTE;
const K = EXEC_WORLD.keys;
const dealName = EXEC_WORLD.deals.find((d) => d.id === K.deal)!.name;
const debtor = execCustomer(K.debtor).name;
const custA = execCustomer(K.rippleA).name;
const custB = execCustomer(K.rippleB).name;
const quoteCustomer = EXEC_WORLD.customers[5]!;
const project = EXEC_WORLD.projects.find((p) => p.id === K.project)!;
const seller = EXEC_WORLD.deals.find((d) => d.id === K.deal)!.ownerId;

// ---------------------------------------------------------------------------------------------- meetings, messages

/** A meeting of the week. */
export interface WeekMeeting {
  id: string;
  day: ExecDay;
  start: number;
  end: number;
  title: string;
  /** Person ids. */
  attendees: string[];
  /** What was decided, one line each. */
  decisions: string[];
}

const ALL = EXEC_WORLD.people.filter((p) => p.persona).map((p) => p.id);

export const WEEK_MEETINGS: WeekMeeting[] = [
  {
    id: 'm-staff',
    day: 'mon',
    start: at('mon', 9),
    end: at('mon', 10),
    title: 'Executive staff meeting',
    attendees: ALL,
    decisions: [
      `Closing ${dealName} by Friday is the week's first priority`,
      `Finance collects ${debtor}'s overdue invoice by Thursday`,
      'Paid marketing spend comes down by a fixed amount this month',
    ],
  },
  {
    id: 'm-pipeline',
    day: 'mon',
    start: at('mon', 14),
    end: at('mon', 14, 45),
    title: 'Pipeline review',
    attendees: ['exec-cro', 'exec-cfo', 'exec-ceo', seller],
    decisions: [`${dealName} stays in the January forecast at full value`],
  },
  {
    id: 'm-product',
    day: 'tue',
    start: at('tue', 10),
    end: at('tue', 11),
    title: 'Product and engineering sync',
    attendees: ['exec-cto', 'exec-cpo', 'exec-design', project.ownerId],
    decisions: [`${project.name} moves out two weeks: the identity provider work is larger than scoped`],
  },
  {
    id: 'm-headcount',
    day: 'tue',
    start: at('tue', 16),
    end: at('tue', 17),
    title: 'Headcount review',
    attendees: ['exec-ceo', 'exec-cfo', 'exec-cto', 'exec-people'],
    decisions: ['Four engineering roles are approved, to open this week'],
  },
  {
    id: 'm-incident',
    day: 'wed',
    start: at('wed', 9, 30),
    end: at('wed', 10),
    title: 'Incident review',
    attendees: ['exec-cto', 'exec-cpo', 'exec-ceo', 'cto-report-4'],
    decisions: ['The postmortem is published by Thursday', 'Failover is tested every month from now on'],
  },
  {
    id: 'm-escalation',
    day: 'wed',
    start: at('wed', 13),
    end: at('wed', 13, 45),
    title: `Customer escalation: ${custA}`,
    attendees: ['exec-cro', 'exec-cto', 'exec-cpo', 'cro-report-4'],
    decisions: [`${custA} and ${custB} are told about the new date this week, by their account owners`],
  },
  {
    id: 'm-marketing',
    day: 'thu',
    start: at('thu', 11),
    end: at('thu', 12),
    title: 'Marketing review',
    attendees: ['exec-cmo', 'exec-cro', 'exec-ceo', 'exec-design'],
    decisions: ['The pricing page refresh ships today', 'Two paid channels are paused for the rest of the month'],
  },
  {
    id: 'm-one-on-one',
    day: 'thu',
    start: at('thu', 15),
    end: at('thu', 15, 30),
    title: 'Chief executive and finance chief, 1:1',
    attendees: ['exec-ceo', 'exec-cfo'],
    decisions: ['The board gets the January forecast on Friday, with the new runway'],
  },
  {
    id: 'm-close',
    day: 'fri',
    start: at('fri', 9),
    end: at('fri', 9, 45),
    title: 'Week close',
    attendees: ALL,
    decisions: ['Next week opens with the two customers waiting on the new delivery date'],
  },
  {
    id: 'm-board-prep',
    day: 'fri',
    start: at('fri', 13),
    end: at('fri', 14),
    title: 'Board meeting preparation',
    attendees: ['exec-ceo', 'exec-cfo'],
    decisions: [],
  },
];

/** A message in a channel. */
export interface WeekMessage {
  id: string;
  /** First morning whose board shows it. */
  from: ExecDay;
  at: number;
  /** Person id of the sender. */
  by: string;
  channel: string;
  text: string;
}

export const WEEK_MESSAGES: WeekMessage[] = [
  {
    id: 'msg-1',
    from: 'mon',
    at: at('mon', 8, 12),
    by: 'exec-cro',
    channel: 'exec',
    text: `${dealName} are with their legal team. I will have it signed by Friday.`,
  },
  {
    id: 'msg-2',
    from: 'tue',
    at: at('mon', 17, 40),
    by: seller,
    channel: 'deals',
    text: `No reply from ${dealName}'s counsel since Friday. Chasing again in the morning.`,
  },
  {
    id: 'msg-3',
    from: 'tue',
    at: at('tue', 7, 55),
    by: 'cfo-report-1',
    channel: 'finance',
    text: 'The inference bill for yesterday is many times a normal day. It looks like one evaluation job.',
  },
  {
    id: 'msg-4',
    from: 'tue',
    at: at('tue', 8, 30),
    by: 'exec-cto',
    channel: 'finance',
    text: 'That was the overnight evaluation run. I will cap it by Friday.',
  },
  {
    id: 'msg-5',
    from: 'wed',
    at: at('tue', 11, 20),
    by: 'exec-cto',
    channel: 'exec',
    text: `${project.name} slips two weeks. Two customers were promised the old date.`,
  },
  {
    id: 'msg-6',
    from: 'wed',
    at: at('tue', 17, 15),
    by: 'exec-ceo',
    channel: 'exec',
    text: 'Four engineering roles approved. Finance, please show what it does to runway.',
  },
  {
    id: 'msg-7',
    from: 'wed',
    at: at('wed', 3, 5),
    by: 'cto-report-4',
    channel: 'incidents',
    text: 'The API is back. Errors lasted 47 minutes. Postmortem to follow.',
  },
  {
    id: 'msg-8',
    from: 'thu',
    at: at('wed', 15, 10),
    by: 'cfo-report-4',
    channel: 'finance',
    text: `${debtor} paid the overdue invoice this afternoon.`,
  },
  {
    id: 'msg-9',
    from: 'thu',
    at: at('wed', 17, 10),
    by: 'exec-cro',
    channel: 'exec',
    text: `${dealName} signed, a day early. Paid up front.`,
  },
  {
    id: 'msg-10',
    from: 'fri',
    at: at('thu', 16, 45),
    by: 'exec-cmo',
    channel: 'exec',
    text: 'Two paid channels are paused. The cut is done.',
  },
  {
    id: 'msg-11',
    from: 'fri',
    at: at('thu', 18, 5),
    by: 'exec-cto',
    channel: 'finance',
    text: 'The evaluation job now has a daily cap.',
  },
];

// ---------------------------------------------------------------------------------------------- promises

/** What a promise moves when it is kept. A promise can move more than one thing. */
export type PromiseMoveKind = 'cash' | 'revenue' | 'delivery' | 'hiring' | 'cost' | 'customer' | 'process';

/** One thing a promise moves. */
export interface PromiseMove {
  kind: PromiseMoveKind;
  /** The amount it moves, where it has one. */
  amount?: number;
  /** Id of the deal, customer, project or invoice it is about. */
  ref?: string;
}

/** A promise someone made, and how it went over the week. */
export interface WeekPromise {
  id: string;
  /** What was promised. */
  text: string;
  /** Person id of who promised. */
  ownerId: string;
  /** First morning whose board shows it (`before`: made before the week). */
  from: ExecDay | 'before';
  /** Meeting it was made in. */
  madeIn?: string;
  /** When it is due, epoch ms. */
  due: number;
  /** Who is waiting: a customer or a person's name. */
  to?: string;
  /** What it moves. */
  moves: PromiseMove[];
  /** Status changes, in order: the status on a day is the last one whose `from` has come. */
  states: Array<{ from: ExecDay | 'before'; status: PromiseStatus; why?: string }>;
}

const due = (day: number): number => jan(day) + 17 * HOUR;

export const WEEK_PROMISES: WeekPromise[] = [
  {
    id: 'p-deal',
    text: `Close the ${dealName} deal by Friday`,
    ownerId: 'exec-cro',
    from: 'mon',
    madeIn: 'm-staff',
    due: due(16),
    to: dealName,
    moves: [
      { kind: 'cash', amount: STORY.dealValue, ref: K.deal },
      { kind: 'revenue', amount: STORY.dealValue, ref: K.deal },
    ],
    states: [
      { from: 'mon', status: 'open' },
      { from: 'tue', status: 'at-risk', why: 'Their counsel has not replied since Friday' },
      { from: 'thu', status: 'kept', why: 'Signed on Wednesday evening, a day early' },
    ],
  },
  {
    id: 'p-invoice',
    text: `Collect ${debtor}'s overdue invoice by Thursday`,
    ownerId: 'cfo-report-4',
    from: 'mon',
    madeIn: 'm-staff',
    due: due(15),
    to: debtor,
    moves: [{ kind: 'cash', amount: STORY.invoiceAmount, ref: 'inv-1' }],
    states: [
      { from: 'mon', status: 'open' },
      { from: 'thu', status: 'kept', why: 'Paid on Wednesday afternoon' },
    ],
  },
  {
    id: 'p-sso-a',
    text: `Deliver single sign-on to ${custA} by January 30`,
    ownerId: 'exec-cto',
    from: 'before',
    due: due(30),
    to: custA,
    moves: [
      { kind: 'delivery', ref: K.project },
      { kind: 'cash', amount: STORY.rippleA, ref: K.rippleA },
      { kind: 'customer', ref: K.rippleA },
    ],
    states: [
      { from: 'before', status: 'open' },
      { from: 'wed', status: 'at-risk', why: 'The delivery moved out two weeks' },
    ],
  },
  {
    id: 'p-sso-b',
    text: `Start ${custB}'s pilot on February 2`,
    ownerId: 'exec-cpo',
    from: 'before',
    due: due(33),
    to: custB,
    moves: [
      { kind: 'delivery', ref: K.project },
      { kind: 'cash', amount: STORY.rippleB, ref: K.rippleB },
      { kind: 'customer', ref: K.rippleB },
    ],
    states: [
      { from: 'before', status: 'open' },
      { from: 'wed', status: 'at-risk', why: 'The pilot needs single sign-on, which moved out two weeks' },
    ],
  },
  {
    id: 'p-ad-cut',
    text: 'Cut paid marketing spend this month',
    ownerId: 'exec-cmo',
    from: 'mon',
    madeIn: 'm-staff',
    due: due(16),
    moves: [
      { kind: 'cash', amount: STORY.adCut },
      { kind: 'cost', amount: STORY.adCut, ref: 'marketing' },
    ],
    states: [
      { from: 'mon', status: 'open' },
      { from: 'fri', status: 'kept', why: 'Two channels paused on Thursday' },
    ],
  },
  {
    id: 'p-ai-cap',
    text: 'Cap the evaluation job’s spend by Friday',
    ownerId: 'exec-cto',
    from: 'tue',
    due: due(16),
    moves: [
      { kind: 'cash', amount: STORY.aiCap },
      { kind: 'cost', amount: STORY.aiCap, ref: K.spikeCategory },
    ],
    states: [
      { from: 'tue', status: 'open' },
      { from: 'fri', status: 'kept', why: 'A daily cap went in on Thursday evening' },
    ],
  },
  {
    id: 'p-forecast',
    text: 'Send the board the January forecast by Wednesday',
    ownerId: 'exec-cfo',
    from: 'mon',
    due: due(14),
    to: 'The board',
    moves: [{ kind: 'process' }],
    states: [
      { from: 'mon', status: 'open' },
      { from: 'thu', status: 'late', why: 'Held back to include the hiring decision' },
      { from: 'fri', status: 'kept', why: 'Sent on Thursday night with the new runway' },
    ],
  },
  {
    id: 'p-quote',
    text: `Send ${quoteCustomer.name} the renewal quote by Wednesday`,
    ownerId: quoteCustomer.ownerId,
    from: 'mon',
    madeIn: 'm-pipeline',
    due: due(14),
    to: quoteCustomer.name,
    moves: [
      { kind: 'revenue', amount: quoteCustomer.arr, ref: quoteCustomer.id },
      { kind: 'customer', ref: quoteCustomer.id },
    ],
    states: [
      { from: 'mon', status: 'open' },
      { from: 'wed', status: 'kept', why: 'Sent on Tuesday' },
    ],
  },
  {
    id: 'p-roles',
    text: 'Open the four engineering roles by Friday',
    ownerId: 'exec-people',
    from: 'wed',
    madeIn: 'm-headcount',
    due: due(16),
    to: execNameOf('exec-cto'),
    moves: [{ kind: 'hiring', amount: STORY.hiringRoles }],
    states: [
      { from: 'wed', status: 'open' },
      { from: 'fri', status: 'kept', why: 'All four were posted on Thursday' },
    ],
  },
  {
    id: 'p-comp',
    text: 'Decide the pay bands for the new engineering roles by Thursday',
    ownerId: 'exec-ceo',
    from: 'wed',
    madeIn: 'm-headcount',
    due: due(15),
    to: execNameOf('exec-people'),
    moves: [{ kind: 'hiring' }],
    states: [
      { from: 'wed', status: 'open' },
      { from: 'fri', status: 'kept', why: 'Agreed in the Thursday 1:1' },
    ],
  },
  {
    id: 'p-feedback',
    text: 'Give feedback on the pricing proposal by Tuesday',
    ownerId: 'exec-ceo',
    from: 'before',
    due: due(13),
    to: execNameOf('exec-cro'),
    moves: [{ kind: 'process' }],
    states: [
      { from: 'before', status: 'open' },
      { from: 'wed', status: 'late', why: 'Three days of meetings got in the way' },
    ],
  },
  {
    id: 'p-postmortem',
    text: 'Publish the outage postmortem by Thursday',
    ownerId: 'exec-cto',
    from: 'wed',
    madeIn: 'm-incident',
    due: due(15),
    moves: [{ kind: 'process' }],
    states: [
      { from: 'wed', status: 'open' },
      { from: 'fri', status: 'kept', why: 'Published on Thursday afternoon' },
    ],
  },
  {
    id: 'p-pricing-page',
    text: 'Ship the pricing page refresh on Thursday',
    ownerId: 'exec-cmo',
    from: 'before',
    due: due(15),
    moves: [{ kind: 'delivery' }],
    states: [
      { from: 'before', status: 'open' },
      { from: 'fri', status: 'kept', why: 'Live on Thursday' },
    ],
  },
  {
    id: 'p-deck',
    text: 'Sign off the new sales deck by Wednesday',
    ownerId: 'exec-design',
    from: 'mon',
    due: due(14),
    to: execNameOf('exec-cro'),
    moves: [{ kind: 'process' }],
    states: [
      { from: 'mon', status: 'open' },
      { from: 'thu', status: 'late', why: 'Two slides are waiting on the new delivery date' },
      { from: 'fri', status: 'kept', why: 'Signed off on Thursday evening' },
    ],
  },
  {
    id: 'p-readout',
    text: 'Share the onboarding interviews readout by Friday',
    ownerId: 'exec-cpo',
    from: 'mon',
    due: due(16),
    moves: [{ kind: 'process' }],
    states: [{ from: 'mon', status: 'open' }],
  },
];

function execNameOf(id: string): string {
  return EXEC_WORLD.people.find((p) => p.id === id)!.name;
}

// ---------------------------------------------------------------------------------------------- what happened

/** A decision with a cost. */
export interface WeekDecision {
  id: string;
  /** First morning whose board shows it. */
  from: ExecDay;
  /** Meeting it was taken in. */
  meetingId: string;
  text: string;
  /** Person id of who owns it. */
  ownerId: string;
  /** What it does to the monthly net burn. */
  burnDelta: number;
}

export const WEEK_DECISIONS: WeekDecision[] = [
  {
    id: 'd-hiring',
    from: 'wed',
    meetingId: 'm-headcount',
    text: 'Four engineers approved',
    ownerId: 'exec-ceo',
    burnDelta: STORY.hiringBurn,
  },
];

/** An outage or other incident. */
export interface WeekIncident {
  id: string;
  /** First morning whose board shows it. */
  from: ExecDay;
  at: number;
  title: string;
  severity: 1 | 2 | 3;
  /** Minutes it lasted. */
  minutes: number;
  fixed: boolean;
}

export const WEEK_INCIDENTS: WeekIncident[] = [
  {
    id: 'i-api',
    from: 'wed',
    at: at('wed', 2, 10),
    title: 'API errors for customers in two regions',
    severity: 1,
    minutes: STORY.outageMinutes,
    fixed: true,
  },
];

/** The things that happened to the deals, the delivery and the bank, each from the morning it shows. */
export const WEEK_EVENTS = {
  /** The deal goes quiet: no activity since the Friday before. */
  dealStalled: { from: 'tue' as ExecDay, dealId: K.deal },
  /** The deal closes, paid up front. */
  dealClosed: { from: 'thu' as ExecDay, dealId: K.deal, amount: STORY.dealValue, at: at('wed', 17, 10) },
  /** The inference bill for Monday night's evaluation job lands. */
  spendSpike: { from: 'tue' as ExecDay, categoryId: K.spikeCategory, amount: STORY.spikeAmount, dayOfMonth: 12 },
  /** The delivery moves out. */
  deliverySlip: {
    from: 'wed' as ExecDay,
    projectId: K.project,
    days: STORY.slipDays,
    promises: ['p-sso-a', 'p-sso-b'],
  },
  /** The overdue invoice is paid. */
  invoicePaid: { from: 'thu' as ExecDay, invoiceId: 'inv-1', amount: STORY.invoiceAmount },
  /** The evaluation job is capped: the category's daily spend returns to normal and stays there. */
  spendCapped: { from: 'fri' as ExecDay, categoryId: K.spikeCategory },
} as const;

/** An invoice sent to a customer. */
export interface WeekInvoice {
  id: string;
  /** Customer id. */
  customerId: string;
  amount: number;
  /** Due date, epoch ms. */
  dueAt: number;
  /** First morning whose board shows it as paid. */
  paidFrom?: ExecDay;
}

const C = EXEC_WORLD.customers;
export const WEEK_INVOICES: WeekInvoice[] = [
  { id: 'inv-1', customerId: K.debtor, amount: STORY.invoiceAmount, dueAt: jan(-46), paidFrom: 'thu' },
  { id: 'inv-2', customerId: C[3]!.id, amount: 38_000, dueAt: jan(-26) },
  { id: 'inv-3', customerId: C[4]!.id, amount: 27_000, dueAt: jan(-13) },
  { id: 'inv-4', customerId: C[6]!.id, amount: 22_000, dueAt: jan(-2) },
  { id: 'inv-5', customerId: C[3]!.id, amount: 16_000, dueAt: jan(2) },
  { id: 'inv-6', customerId: C[7]!.id, amount: 15_000, dueAt: jan(7) },
  { id: 'inv-7', customerId: C[8]!.id, amount: 12_000, dueAt: jan(14) },
  { id: 'inv-8', customerId: C[9]!.id, amount: 48_000, dueAt: jan(20) },
  { id: 'inv-9', customerId: C[10]!.id, amount: 31_000, dueAt: jan(28) },
];

/** Total overdue the Friday before the week, for the "vs last week" change. */
export const OVERDUE_LAST_WEEK = 171_000;

/** Revenue booked by the end of each day of the week, cumulative for January. Monday to Friday. */
export const BOOKED_BY_DAY: Record<ExecDay, number> = {
  mon: 461_000,
  tue: 481_000,
  wed: 498_000,
  thu: 705_000,
  fri: 727_000,
};
/** Revenue booked by the end of Sunday January 11. */
export const BOOKED_BEFORE_WEEK = 423_000;

export { DAY };
