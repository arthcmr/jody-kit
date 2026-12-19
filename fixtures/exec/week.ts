// One week at the company, Monday January 12 to Friday January 16 2026: meetings and what they decided, messages,
// promises made, kept and slipped, one incident, one deal that stalls and then closes, one spend spike, one delivery
// that slips and ripples into two customer promises, and one hiring decision that moves the runway.
//
// This is the single source of truth. Cards never hold their own copy of a figure: each persona's data file derives
// its card data from the world and this week through the selectors (selectors.ts), so shared figures agree.
//
// A board shows the company as it stood at 9:41 that morning. Every fact has a `from` day: the first morning whose
// board shows it. Something that happened on Tuesday afternoon is `from: 'wed'`.
import type { PromiseStatus } from 'jody-kit/exec';
import { DAY, HOUR, MINUTE, januaryDay } from '../clock';
import { streamFor } from '../helpers';
import { EXEC_SEED, EXEC_WORLD, STORY, execCustomer, jan } from './world';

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

// ---------------------------------------------------------------------------------------------- the 1:1 schedule

/**
 * A standing 1:1 between a manager and a report: a weekly or fortnightly slot, some weeks cancelled. Weeks are counted
 * from the week of the boards (0 is January 12 to 16, -1 the week before). Every card that shows a 1:1 (the chief
 * executive's direct reports, the head of people's 1:1 rhythm, the briefing's meetings) reads these, so a date is the
 * same on every board.
 */
export interface OneOnOneSlot {
  /** Person id of the report. */
  reportId: string;
  /** Person id of the manager. */
  managerId: string;
  /** 0 Monday to 4 Friday. */
  weekday: number;
  hour: number;
  minute: number;
  /** Every one or two weeks. */
  every: 1 | 2;
  /** With `every: 2`, the weeks it falls in are those where `(week - phase)` is even. */
  phase: number;
  /** Weeks it was cancelled (or, from this week on, will not happen). */
  skip: number[];
}

/** How long a 1:1 lasts. */
export const ONE_ON_ONE_MINUTES = 30;
/** First and last week the schedule is laid out for (ten weeks back, six ahead). */
const SLOT_WEEKS = Array.from({ length: 17 }, (_, i) => i - 10);

/** The chief executive's 1:1s with their direct reports. */
const CEO_SLOTS: OneOnOneSlot[] = (
  [
    { reportId: 'exec-cfo', weekday: 3, hour: 15, minute: 0, every: 1, phase: 0, skip: [-2] },
    { reportId: 'exec-cro', weekday: 1, hour: 11, minute: 30, every: 1, phase: 0, skip: [-2] },
    // the chief technology officer's 1:1 this week gives way to the outage follow-up
    { reportId: 'exec-cto', weekday: 2, hour: 16, minute: 0, every: 1, phase: 0, skip: [-2, 0] },
    { reportId: 'exec-cpo', weekday: 4, hour: 10, minute: 30, every: 2, phase: 1, skip: [] },
    { reportId: 'exec-cmo', weekday: 0, hour: 16, minute: 0, every: 1, phase: 0, skip: [-2] },
    // the head of design has had no 1:1 since before the holidays: the one on January 5 was cancelled
    { reportId: 'exec-design', weekday: 0, hour: 11, minute: 0, every: 2, phase: 1, skip: [-1] },
    // Thursday afternoon: where the level bands for the new roles are agreed (`p-comp`)
    { reportId: 'exec-people', weekday: 3, hour: 14, minute: 0, every: 1, phase: 0, skip: [-2] },
    { reportId: 'ceo-report-1', weekday: 0, hour: 8, minute: 30, every: 1, phase: 0, skip: [-2] },
  ] as Array<Omit<OneOnOneSlot, 'managerId'>>
).map((s) => ({ ...s, managerId: 'exec-ceo' }));

/** Pairs the week singles out: 1:1s that lapsed, so the head of people's rhythm card has something to say. */
const LAPSED: Record<string, Omit<OneOnOneSlot, 'reportId' | 'managerId'>> = {
  // past three weeks before the week opens, and not booked again this week
  'cto-report-2': { weekday: 2, hour: 10, minute: 0, every: 1, phase: 0, skip: [-1, -2, -3, 0] },
  'cmo-report-3': { weekday: 1, hour: 15, minute: 0, every: 1, phase: 0, skip: [-1, -2, -3, 0] },
  // fortnightly; the one on January 5 was cancelled, so it crosses three weeks during the week
  'cro-report-4': { weekday: 0, hour: 10, minute: 0, every: 2, phase: 1, skip: [-1] },
};

/** Everyone else's 1:1 with their manager: seeded, so it is the same every run. */
function otherSlots(): OneOnOneSlot[] {
  const r = streamFor(EXEC_SEED, 'one-on-ones');
  return EXEC_WORLD.people
    .filter((p) => p.managerId && p.managerId !== 'exec-ceo')
    .map((p) => {
      // drawn for every pair in a fixed order, so a pair the week singles out does not shift the others
      const drawn = {
        weekday: r.int(0, 4),
        hour: r.pick([9, 10, 11, 13, 14, 15, 16]),
        minute: r.pick([0, 0, 30]),
        every: r.pick([1, 1, 2]) as 1 | 2,
        phase: r.int(0, 1),
        // now and then a week is cancelled
        skip: r.next() < 0.5 ? [-r.int(1, 7)] : [],
      };
      return { reportId: p.id, managerId: p.managerId!, ...(LAPSED[p.id] ?? drawn) };
    });
}

/** Every standing 1:1 in the company. */
export const ONE_ON_ONE_SLOTS: OneOnOneSlot[] = [...CEO_SLOTS, ...otherSlots()];

/** The start of a slot in a week, epoch ms. */
export const slotStart = (s: OneOnOneSlot, week: number): number =>
  januaryDay(12) + (7 * week + s.weekday) * DAY + s.hour * HOUR + s.minute * MINUTE;

/** The weeks a slot takes place in (not cancelled), within the laid-out range. */
export const slotWeeks = (s: OneOnOneSlot): number[] =>
  SLOT_WEEKS.filter((w) => (((w - s.phase) % s.every) + s.every) % s.every === 0 && !s.skip.includes(w));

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
  /** Set on a 1:1: who manages whom. */
  oneOnOne?: { managerId: string; reportId: string };
}

const ALL = EXEC_WORLD.people.filter((p) => p.persona).map((p) => p.id);

/** What the week's 1:1s with the chief executive decided, by report. */
const ONE_ON_ONE_DECISIONS: Record<string, string[]> = {
  'exec-cfo': ['The board gets the January forecast on Friday, with the new runway'],
  'exec-people': ['Level bands for the four new engineering roles are agreed'],
};
const WEEK_DAY_OF: ExecDay[] = ['mon', 'tue', 'wed', 'thu', 'fri'];

/** The chief executive's 1:1s that take place this week, as meetings. The finance chief's keeps its old id. */
const CEO_WEEK_ONE_ON_ONES: WeekMeeting[] = CEO_SLOTS.filter((s) => slotWeeks(s).includes(0)).map((s) => {
  const person = EXEC_WORLD.people.find((p) => p.id === s.reportId)!;
  return {
    id: s.reportId === 'exec-cfo' ? 'm-one-on-one' : `m-1on1-${s.reportId}`,
    day: WEEK_DAY_OF[s.weekday]!,
    start: slotStart(s, 0),
    end: slotStart(s, 0) + ONE_ON_ONE_MINUTES * MINUTE,
    title: `1:1 with ${person.name}`,
    attendees: ['exec-ceo', s.reportId],
    decisions: ONE_ON_ONE_DECISIONS[s.reportId] ?? [],
    oneOnOne: { managerId: 'exec-ceo', reportId: s.reportId },
  };
});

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
  ...CEO_WEEK_ONE_ON_ONES,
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
    id: 'msg-told',
    from: 'fri',
    at: at('thu', 14, 20),
    by: 'cro-report-4',
    channel: 'deals',
    text: `${custA} and ${custB} have the new single sign-on date. Both accepted it.`,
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
  /** Status changes, in order: the status on a day is the last one whose `from` has come. A change can set a new
   * `due` (a promise made again for a later date, once the person waiting has been told). */
  states: Array<{ from: ExecDay | 'before'; status: PromiseStatus; why?: string; due?: number }>;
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
      // told on Thursday: the promise is made again for the new date, and stays at risk until it is delivered
      {
        from: 'fri',
        status: 'at-risk',
        why: `${custA} was told on Thursday and accepted the new date`,
        due: due(30 + STORY.slipDays),
      },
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
      {
        from: 'fri',
        status: 'at-risk',
        why: `${custB} was told on Thursday; the pilot starts two weeks later`,
        due: due(33 + STORY.slipDays),
      },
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
    text: 'Agree the level bands for the new engineering roles by Thursday',
    ownerId: 'exec-ceo',
    from: 'wed',
    madeIn: 'm-headcount',
    due: due(15),
    to: execNameOf('exec-people'),
    moves: [{ kind: 'hiring' }],
    states: [
      { from: 'wed', status: 'open' },
      { from: 'fri', status: 'kept', why: 'Agreed in the Thursday 1:1 with the head of people' },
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
  /** The two customers waiting on the delivery are told the new date (Thursday afternoon), as the escalation decided. */
  customersTold: {
    from: 'fri' as ExecDay,
    at: at('thu', 14, 20),
    customers: [K.rippleA, K.rippleB],
    promises: ['p-sso-a', 'p-sso-b'],
  },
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
