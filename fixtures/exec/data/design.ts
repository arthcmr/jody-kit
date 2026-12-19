// Card data for the head of design and brand's four cards, for any day of the week. Shared facts (the promises, their
// owners, dates and statuses, the incident, the people and teams) come from the world and the week through the
// selectors. The design team's own domain (requests, sign-offs, what shipped, complaints) has no selector, so it is
// generated here, seeded, and tied to the week: the pricing page ships on Thursday because its promise is kept on
// Friday's board, the sales deck is late because two slides wait on the new delivery date, and so on.
import type { PersonaId, Who, execDesign } from 'jody-kit/exec';
import { DAY, HOUR, MINUTE } from '../../clock';
import { streamFor } from '../../helpers';
import { noonOf, promisesOn } from '../selectors';
import { WEEK_EVENTS, WEEK_INCIDENTS, dayIndex, dayNow, dayStart, seen, type ExecDay } from '../week';
import { EXEC_SEED, EXEC_WORLD, execPerson, jan, whoOf } from '../world';
import type { PersonaData } from './types';

type DesignQueueData = execDesign.DesignQueueData;
type DesignRequest = execDesign.DesignRequest;
type ApprovalData = execDesign.ApprovalData;
type ApprovalItem = execDesign.ApprovalItem;
type GalleryData = execDesign.GalleryData;
type ShippedItem = execDesign.ShippedItem;
type FrictionData = execDesign.FrictionData;
type Complaint = execDesign.Complaint;
type PromiseRef = execDesign.PromiseRef;

// ---------------------------------------------------------------------------------------------- shared helpers

/** The four designers, in the world's order: two product designers, a brand designer, the design operations lead. */
const DESIGNERS: Who[] = [1, 2, 3, 4].map((n) => whoOf(`design-report-${n}`));
/** Design days each has in the next seven days, after meetings, reviews and their own projects. */
const CAPACITY = [3.5, 3.5, 3, 2];

/** A moment relative to Monday January 12 (Pacific): `off` days after it, then the hour and minute. */
const at = (off: number, hour: number, minute = 0): number =>
  dayStart('mon') + off * DAY + hour * HOUR + minute * MINUTE;
/** A day of January at an hour (Pacific). */
const jt = (day: number, hour: number, minute = 0): number => jan(day) + hour * HOUR + minute * MINUTE;
const due17 = (day: number): number => jt(day, 17);

/** A week's promise as the design cards show it, from the promise tracker as it stood that morning. */
function promiseRef(day: ExecDay, id: string): PromiseRef | undefined {
  const p = promisesOn(day).find((x) => x.id === id);
  return p ? { id: p.id, text: p.text, owner: p.owner, due: p.due, status: p.status, to: p.to } : undefined;
}

/** A neutral generated placeholder: a tinted tile with abstract blocks and the title. Never an image of a real thing. */
const HUES: Record<string, number> = {
  Product: 215,
  Marketing: 28,
  Sales: 150,
  Engineering: 265,
  Finance: 175,
  People: 330,
  Leadership: 45,
  Design: 100,
};
function tile(title: string, team: string, kind: 'screen' | 'asset' | 'page'): string {
  const h = HUES[team] ?? 200;
  const bg = `hsl(${h} 42% 80%)`;
  const mid = `hsl(${h} 38% 68%)`;
  const ink = `hsl(${h} 34% 26%)`;
  const label = (title.length > 22 ? `${title.slice(0, 21)}…` : title).replace(/[<>&"']/g, '');
  const shapes =
    kind === 'screen'
      ? `<rect x='10' y='10' width='140' height='12' rx='3' fill='${mid}'/><rect x='10' y='30' width='64' height='50' rx='4' fill='${mid}'/><rect x='82' y='30' width='68' height='22' rx='4' fill='${mid}'/><rect x='82' y='58' width='68' height='22' rx='4' fill='${mid}'/>`
      : kind === 'asset'
        ? `<circle cx='46' cy='52' r='26' fill='${mid}'/><rect x='84' y='30' width='66' height='10' rx='3' fill='${mid}'/><rect x='84' y='48' width='50' height='10' rx='3' fill='${mid}'/><rect x='84' y='66' width='58' height='10' rx='3' fill='${mid}'/>`
        : `<rect x='10' y='10' width='140' height='38' rx='4' fill='${mid}'/><rect x='10' y='56' width='42' height='28' rx='4' fill='${mid}'/><rect x='59' y='56' width='42' height='28' rx='4' fill='${mid}'/><rect x='108' y='56' width='42' height='28' rx='4' fill='${mid}'/>`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 120'><rect width='160' height='120' fill='${bg}'/>${shapes}<text x='10' y='108' font-family='sans-serif' font-size='11' font-weight='600' fill='${ink}'>${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const teamOf = (persona: PersonaId): string => execPerson(`exec-${persona}`).team;

// ---------------------------------------------------------------------------------------------- design.queue

type Week5 = [number | null, number | null, number | null, number | null, number | null];

interface RequestSeed {
  id: string;
  title: string;
  /** The executive who asked. */
  by: PersonaId;
  launch: string;
  /** Design days left on each morning, Monday to Friday. `null`: not in the queue yet, or done. */
  left: Week5;
  /** Index of the designer on it each morning. `null`: nobody. */
  assign: Week5;
  /** Due date, from the day's board (the single sign-on screens move out with the delivery). */
  due?: (day: ExecDay) => number;
  /** A promise of the week that rides on it. The request leaves the queue the morning the promise is kept. */
  promise?: string;
  /** Why it is blocked, by morning. */
  blocked?: Partial<Record<ExecDay, string>>;
}

const slipped = (day: ExecDay): boolean => seen(WEEK_EVENTS.deliverySlip.from, day);

const REQUESTS: RequestSeed[] = [
  {
    id: 'rq-pricing',
    title: 'Pricing page refresh, desktop and mobile',
    by: 'cmo',
    launch: 'Pricing page refresh',
    left: [3, 2.5, 2, 1, 0.5],
    assign: [1, 1, 1, 1, 1],
    promise: 'p-pricing-page',
  },
  {
    id: 'rq-deck',
    title: 'New sales deck, 14 slides',
    by: 'cro',
    launch: 'Sales deck',
    left: [2.5, 2, 1.5, 1, 0.5],
    assign: [2, 2, 2, 2, 2],
    promise: 'p-deck',
    blocked: { thu: 'Two slides wait on the new delivery date' },
  },
  {
    id: 'rq-sso',
    title: 'Single sign-on settings, 6 screens',
    by: 'cpo',
    launch: 'Single sign-on',
    left: [3, 2.5, 2.5, 2.5, 2.5],
    // the delivery moves out on Wednesday, so the designer is moved to the careers page and the date moves with it
    assign: [0, 0, null, null, null],
    due: (day) => due17(19) + (slipped(day) ? WEEK_EVENTS.deliverySlip.days * DAY : 0),
    promise: 'p-sso-b',
  },
  {
    id: 'rq-onboarding',
    title: 'Onboarding checklist redesign',
    by: 'cpo',
    launch: 'Onboarding',
    left: [3, 3, 3, 3, 2.5],
    assign: [null, null, null, null, 0],
    due: () => due17(28),
  },
  {
    id: 'rq-landing',
    title: 'Spring campaign landing page',
    by: 'cmo',
    launch: 'Spring campaign',
    left: [4, 4, 4, 4, 3.5],
    assign: [null, null, null, null, 2],
    due: () => due17(30),
  },
  {
    id: 'rq-offsite',
    title: 'Offsite invitation and agenda',
    by: 'ceo',
    launch: 'Leadership offsite',
    left: [0.5, 0.5, null, null, null],
    assign: [3, 3, null, null, null],
    due: () => due17(16),
  },
  {
    id: 'rq-readout',
    title: 'Interview readout slides',
    by: 'cpo',
    launch: 'Onboarding',
    left: [1, 0.5, 0.5, 0.5, 0.5],
    assign: [3, 3, 3, 3, 3],
    promise: 'p-readout',
  },
  {
    id: 'rq-system',
    title: 'Design system: button and spacing audit',
    by: 'design',
    launch: 'Design system',
    left: [3, 2.5, 2.5, 2, 2],
    assign: [3, 3, 3, 3, 3],
    due: () => due17(30),
  },
  {
    id: 'rq-careers',
    title: 'Careers page, four engineering roles',
    by: 'people',
    launch: 'Engineering hiring',
    left: [null, null, 0.5, 0.5, 0.5],
    assign: [null, null, 0, 0, 0],
    promise: 'p-roles',
  },
  {
    id: 'rq-charts',
    title: 'Runway charts for the board forecast',
    by: 'cfo',
    launch: 'January board forecast',
    left: [null, null, 0.5, 0.5, 0.5],
    assign: [null, null, null, 3, 3],
    due: () => due17(15),
    promise: 'p-forecast',
  },
  {
    id: 'rq-timeline',
    title: 'Timeline page for the two customers waiting on sign-on',
    by: 'cro',
    launch: 'Customer escalation',
    left: [null, null, null, 1.5, 1],
    assign: [null, null, null, null, 2],
    due: () => due17(16),
    promise: 'p-sso-a',
  },
  {
    id: 'rq-status',
    title: 'Status page and outage notice',
    by: 'cto',
    launch: 'Outage follow-up',
    left: [null, null, null, 3, 2],
    assign: [null, null, null, null, 1],
    due: () => due17(16),
  },
];

function queue(day: ExecDay): DesignQueueData {
  const i = dayIndex(day);
  const requests = REQUESTS.flatMap((s): DesignRequest[] => {
    const left = s.left[i];
    if (left === null || left === undefined) return [];
    const promise = s.promise ? promiseRef(day, s.promise) : undefined;
    // a kept promise means the work shipped: the request is out of the queue
    if (promise?.status === 'kept') return [];
    const who = s.assign[i];
    const assignee = who === null || who === undefined ? undefined : DESIGNERS[who];
    const note = s.blocked?.[day];
    return [
      {
        id: s.id,
        title: s.title,
        team: teamOf(s.by),
        requester: whoOf(`exec-${s.by}`),
        launch: s.launch,
        due: s.due?.(day) ?? promise?.due ?? null,
        assignee,
        status: note ? 'blocked' : assignee ? 'in-progress' : 'queued',
        note,
        daysLeft: left,
        promise,
      },
    ];
  });
  return { today: dayNow(day), requests, designers: DESIGNERS.map((who, k) => ({ who, capacityDays: CAPACITY[k]! })) };
}

// ---------------------------------------------------------------------------------------------- design.approval

interface ApprovalSeed {
  id: string;
  title: string;
  kind: 'screen' | 'asset';
  project: string;
  /** Index of the designer. */
  designer: number;
  approver: string;
  submittedAt: number;
  /** First morning it is waiting, and the first morning it is gone (approved). */
  from: ExecDay;
  until?: ExecDay;
  /** Team the work is for, for its placeholder tile. */
  team: string;
  promise?: string;
}

const APPROVALS: ApprovalSeed[] = [
  {
    id: 'ap-wordmark',
    title: 'Brand refresh: wordmark and colours',
    kind: 'asset',
    project: 'Brand refresh',
    designer: 2,
    approver: 'exec-ceo',
    submittedAt: at(-3, 14, 30),
    from: 'mon',
    team: 'Leadership',
  },
  {
    id: 'ap-pricing',
    title: 'Pricing page, desktop and mobile',
    kind: 'screen',
    project: 'Pricing page refresh',
    designer: 1,
    approver: 'exec-cmo',
    submittedAt: at(-3, 16, 20),
    from: 'mon',
    until: 'thu',
    team: 'Marketing',
    promise: 'p-pricing-page',
  },
  {
    id: 'ap-webinar',
    title: 'Webinar slide template',
    kind: 'asset',
    project: 'Spring campaign',
    designer: 3,
    approver: 'exec-cmo',
    submittedAt: at(-3, 17, 30),
    from: 'mon',
    until: 'wed',
    team: 'Marketing',
  },
  {
    id: 'ap-hero',
    title: 'Spring campaign hero images',
    kind: 'asset',
    project: 'Spring campaign',
    designer: 1,
    approver: 'exec-cmo',
    submittedAt: at(0, 7, 45),
    from: 'mon',
    until: 'wed',
    team: 'Marketing',
  },
  {
    id: 'ap-sso',
    title: 'Single sign-on settings, 6 screens',
    kind: 'screen',
    project: 'Single sign-on',
    designer: 0,
    approver: 'exec-cpo',
    submittedAt: at(0, 8, 50),
    from: 'mon',
    team: 'Product',
    promise: 'p-sso-b',
  },
  {
    id: 'ap-deck',
    title: 'Sales deck, 12 of 14 slides',
    kind: 'asset',
    project: 'Sales deck',
    designer: 2,
    approver: 'exec-design',
    submittedAt: at(1, 16, 0),
    from: 'wed',
    until: 'fri',
    team: 'Sales',
    promise: 'p-deck',
  },
  {
    id: 'ap-careers',
    title: 'Careers page, four engineering roles',
    kind: 'screen',
    project: 'Engineering hiring',
    designer: 0,
    approver: 'exec-people',
    submittedAt: at(2, 14, 10),
    from: 'thu',
    until: 'fri',
    team: 'People',
    promise: 'p-roles',
  },
  {
    id: 'ap-charts',
    title: 'Runway charts for the board',
    kind: 'asset',
    project: 'January board forecast',
    designer: 3,
    approver: 'exec-cfo',
    submittedAt: at(2, 16, 0),
    from: 'thu',
    until: 'fri',
    team: 'Finance',
    promise: 'p-forecast',
  },
  {
    id: 'ap-timeline',
    title: 'Timeline page for the two customers',
    kind: 'asset',
    project: 'Customer escalation',
    designer: 2,
    approver: 'exec-cro',
    submittedAt: at(3, 17, 45),
    from: 'fri',
    team: 'Sales',
    promise: 'p-sso-a',
  },
];

const waitingOn = (s: ApprovalSeed, day: ExecDay): boolean => seen(s.from, day) && !(s.until && seen(s.until, day));

/** How many were waiting each working day of the week before, and how many were cleared that day. */
const WEEK_BEFORE = { waiting: [4, 5, 4, 5, 4], cleared: [2, 1, 3, 1, 2] };

function approval(day: ExecDay): ApprovalData {
  const today = dayNow(day);
  const items = APPROVALS.filter((s) => waitingOn(s, day)).map((s): ApprovalItem => ({
    id: s.id,
    title: s.title,
    kind: s.kind,
    project: s.project,
    submittedAt: s.submittedAt,
    approver: whoOf(s.approver),
    designer: DESIGNERS[s.designer],
    thumb: tile(s.title, s.team, s.kind),
    promise: s.promise ? promiseRef(day, s.promise) : undefined,
  }));
  const history = WEEK_BEFORE.waiting.map((waiting, k) => ({
    at: noonOf(5 + k),
    waiting,
    cleared: WEEK_BEFORE.cleared[k]!,
  }));
  const days: ExecDay[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
  days.slice(0, dayIndex(day) + 1).forEach((dd, k) => {
    const now = APPROVALS.filter((s) => waitingOn(s, dd));
    const before = k === 0 ? undefined : APPROVALS.filter((s) => waitingOn(s, days[k - 1]!));
    history.push({
      at: noonOf(12 + k),
      waiting: now.length,
      cleared: before ? before.filter((s) => !waitingOn(s, dd)).length : WEEK_BEFORE.cleared[4]!,
    });
  });
  return { today, items, windowDays: 3, history };
}

// ---------------------------------------------------------------------------------------------- design.gallery

interface ShippedSeed {
  id: string;
  title: string;
  kind: 'screen' | 'asset' | 'page';
  project: string;
  by: PersonaId;
  finishedAt: number;
  madeBy: string;
  reviewed: boolean;
  /** The promise whose keeping is the shipping: the piece shows from the morning it is kept. */
  promise?: string;
}

/** The outage banner went out in the morning after the incident, in a hurry and without design. */
const BANNER_AT = WEEK_INCIDENTS[0]!.at + 9 * HOUR + 20 * MINUTE;

const SHIPPED: ShippedSeed[] = [
  {
    id: 'sh-empty',
    title: 'Team settings, empty states',
    kind: 'screen',
    project: 'Team settings',
    by: 'cpo',
    finishedAt: jt(6, 16),
    madeBy: 'design-report-1',
    reviewed: true,
  },
  {
    id: 'sh-onepager',
    title: 'Renewals one-pager',
    kind: 'asset',
    project: 'Renewals',
    by: 'cro',
    finishedAt: jt(7, 15),
    madeBy: 'design-report-3',
    reviewed: true,
  },
  {
    id: 'sh-webinar',
    title: 'Webinar landing page',
    kind: 'page',
    project: 'Spring campaign',
    by: 'cmo',
    finishedAt: jt(8, 17, 30),
    madeBy: 'design-report-2',
    reviewed: true,
  },
  {
    id: 'sh-invoice',
    title: 'Invoice email, new layout',
    kind: 'asset',
    project: 'Billing emails',
    by: 'cfo',
    finishedAt: jt(9, 11),
    madeBy: 'design-report-4',
    reviewed: true,
  },
  {
    id: 'sh-quote',
    title: 'Renewal quote template',
    kind: 'asset',
    project: 'Renewals',
    by: 'cro',
    finishedAt: jt(13, 14),
    madeBy: 'design-report-3',
    reviewed: true,
  },
  {
    id: 'sh-tooltips',
    title: 'Onboarding tooltips',
    kind: 'screen',
    project: 'Onboarding',
    by: 'cpo',
    finishedAt: jt(13, 16, 30),
    madeBy: 'cto-report-1',
    reviewed: false,
  },
  {
    id: 'sh-banner',
    title: 'Outage banner in the app',
    kind: 'screen',
    project: 'Outage follow-up',
    by: 'cto',
    finishedAt: BANNER_AT,
    madeBy: 'cto-report-4',
    reviewed: false,
  },
  {
    id: 'sh-pricing',
    title: 'Pricing page refresh',
    kind: 'page',
    project: 'Pricing page refresh',
    by: 'cmo',
    finishedAt: jt(15, 14),
    madeBy: 'design-report-2',
    reviewed: true,
    promise: 'p-pricing-page',
  },
  {
    id: 'sh-careers',
    title: 'Careers page, four engineering roles',
    kind: 'page',
    project: 'Engineering hiring',
    by: 'people',
    finishedAt: jt(15, 15, 30),
    madeBy: 'design-report-1',
    reviewed: true,
    promise: 'p-roles',
  },
  {
    id: 'sh-deck',
    title: 'New sales deck',
    kind: 'asset',
    project: 'Sales deck',
    by: 'cro',
    finishedAt: jt(15, 18, 40),
    madeBy: 'design-report-3',
    reviewed: true,
    promise: 'p-deck',
  },
  {
    id: 'sh-charts',
    title: 'Runway charts for the board',
    kind: 'asset',
    project: 'January board forecast',
    by: 'cfo',
    finishedAt: jt(15, 21, 15),
    madeBy: 'design-report-4',
    reviewed: true,
    promise: 'p-forecast',
  },
];

const GALLERY_PROMISES = ['p-pricing-page', 'p-deck', 'p-roles', 'p-readout', 'p-sso-b'];

function gallery(day: ExecDay): GalleryData {
  const today = dayNow(day);
  const items = SHIPPED.filter(
    (s) => s.finishedAt <= today && (!s.promise || promiseRef(day, s.promise)?.status === 'kept'),
  ).map((s): ShippedItem => ({
    id: s.id,
    title: s.title,
    kind: s.kind,
    project: s.project,
    team: teamOf(s.by),
    finishedAt: s.finishedAt,
    madeBy: whoOf(s.madeBy),
    reviewed: s.reviewed,
    thumb: tile(s.title, teamOf(s.by), s.kind),
  }));
  return {
    today,
    windowDays: 7,
    items,
    promised: GALLERY_PROMISES.flatMap((id) => promiseRef(day, id) ?? []),
  };
}

// ---------------------------------------------------------------------------------------------- design.friction

interface ScreenSeed {
  label: string;
  /** Complaints in each calendar week from December 1, the last two being the weeks of January 5 and 12. */
  weeks: [number, number, number, number, number, number, number];
  quotes: string[];
}

const SCREENS: ScreenSeed[] = [
  {
    label: 'Onboarding checklist',
    weeks: [3, 4, 3, 3, 3, 3, 3],
    quotes: [
      'Step 3 says done. I never did it.',
      'I closed the tour and lost it.',
      'Skip tour does nothing for me.',
      'The checklist resets when I log in.',
    ],
  },
  {
    label: 'Single sign-on setup',
    weeks: [2, 3, 2, 3, 3, 2, 2],
    quotes: [
      'I cannot find the provider settings.',
      'Which fields does my provider need?',
      'The metadata upload fails silently.',
    ],
  },
  {
    label: 'Billing and invoices',
    weeks: [4, 4, 5, 4, 4, 4, 4],
    quotes: [
      'Download invoice gives a blank page.',
      'The VAT field locks after one save.',
      'I cannot change the billing email.',
    ],
  },
  {
    label: 'Search results',
    weeks: [5, 5, 6, 5, 5, 5, 5],
    quotes: [
      'A file I uploaded does not show up.',
      'Filters reset when I go back.',
      'Results change order every time.',
      'I cannot search inside comments.',
    ],
  },
  {
    label: 'Data export',
    weeks: [3, 3, 2, 3, 3, 3, 3],
    quotes: ['Export timed out on a big project.', 'The CSV has no header row.', 'I cannot pick which columns.'],
  },
  {
    label: 'Team invites',
    weeks: [2, 2, 2, 2, 3, 2, 2],
    quotes: ['The invite went to spam.', 'I cannot resend an invite.', 'Invited people see the wrong workspace.'],
  },
  {
    label: 'Pricing page',
    weeks: [3, 3, 4, 3, 3, 3, 3],
    quotes: [
      'What does the team plan include?',
      'The annual toggle jumps the page.',
      'I cannot compare plans side by side.',
    ],
  },
];

const CHANNELS: Complaint['channel'][] = ['support', 'support', 'support', 'call', 'interview'];
const MONDAY_DEC_1 = jt(-30, 0); // January 1 is day 1, so day -30 is December 1

/**
 * Every complaint of the weeks around the board, seeded. Each screen has the same weekdays every week (so a rolling
 * seven days always holds one of each, and a quiet screen stays at its weekly count), with the week's story added.
 */
function makeComplaints(): Complaint[] {
  const names = EXEC_WORLD.customers.map((c) => c.name);
  const out: Complaint[] = [];
  SCREENS.forEach((s, si) => {
    const r = streamFor(EXEC_SEED, `design:friction:${s.label}`);
    // a fixed order of weekdays: each screen's complaints land on the first few of them every week
    const order = [0, 1, 2, 3, 4]
      .map((k) => ({ k, v: r.next() }))
      .sort((a, b) => a.v - b.v)
      .map((x) => x.k);
    s.weeks.forEach((n, w) => {
      for (let k = 0; k < n; k++) {
        const weekday = order[k % 5]!;
        const when = MONDAY_DEC_1 + (w * 7 + weekday) * DAY + r.int(10, 16) * HOUR + r.int(0, 59) * MINUTE;
        out.push({
          id: `cp-${si}-${w}-${k}`,
          screen: s.label,
          at: when,
          severity: r.next() < 0.28 ? 'blocked' : 'slowed',
          channel: r.pick(CHANNELS),
          customer: r.next() < 0.85 ? r.pick(names) : undefined,
          quote: r.pick(s.quotes),
        });
      }
    });
  });
  const debtor = EXEC_WORLD.customers.find((c) => c.id === EXEC_WORLD.keys.debtor)!.name;
  const custA = EXEC_WORLD.customers.find((c) => c.id === EXEC_WORLD.keys.rippleA)!.name;
  const custB = EXEC_WORLD.customers.find((c) => c.id === EXEC_WORLD.keys.rippleB)!.name;
  const story = (
    id: string,
    screen: string,
    when: number,
    severity: Complaint['severity'],
    quote: string,
    customer?: string,
    channel: Complaint['channel'] = 'support',
  ): Complaint => ({ id: `cp-story-${id}`, screen, at: when, severity, channel, customer, quote });
  const O = 'Onboarding checklist';
  out.push(
    // the unpaid invoice's owner could not find where to pay: the week's overdue invoice, from the customer's side
    story('pay', 'Billing and invoices', at(1, 10, 20), 'blocked', 'I cannot find where to pay this.', debtor),
    // the onboarding tooltips ship on Tuesday afternoon without a design review, and the complaints follow
    story('o1', O, at(1, 18, 20), 'blocked', 'A tooltip covers the button I need.'),
    story('o2', O, at(2, 7, 50), 'slowed', 'The tour pops up on every project.'),
    story('o3', O, at(2, 9, 10), 'blocked', 'A tooltip covers the button I need.'),
    story('o4', O, at(2, 10, 40), 'blocked', 'I closed the tour and could not get it back.'),
    story('o5', O, at(2, 13, 5), 'slowed', 'The tour pops up on every project.', undefined, 'call'),
    story('o6', O, at(2, 14, 30), 'blocked', 'A tooltip covers the button I need.'),
    story('o7', O, at(2, 16, 15), 'slowed', 'Skip tour does nothing for me.'),
    story('o8', O, at(3, 8, 20), 'slowed', 'The tour pops up on every project.'),
    story('o9', O, at(3, 9, 0), 'blocked', 'A tooltip covers the button I need.'),
    story('o10', O, at(3, 11, 15), 'slowed', 'I closed the tour and could not get it back.', undefined, 'interview'),
    story('o11', O, at(3, 15, 40), 'blocked', 'A tooltip covers the button I need.'),
    story('o12', O, at(3, 17, 20), 'slowed', 'Skip tour does nothing for me.'),
    story('o13', O, at(4, 8, 10), 'slowed', 'The tour pops up on every project.'),
    // the two customers waiting on single sign-on try the workaround
    story('s1', 'Single sign-on setup', at(3, 11, 30), 'blocked', 'The workaround link expired twice.', custA),
    story('s2', 'Single sign-on setup', at(4, 8, 40), 'slowed', 'Which fields does my provider need?', custB),
  );
  return out;
}
const COMPLAINTS = makeComplaints();

const FRICTION_PROMISES: Array<[string, string]> = [
  ['p-sso-a', 'Single sign-on setup'],
  ['p-sso-b', 'Single sign-on setup'],
  ['p-readout', 'Onboarding checklist'],
  ['p-pricing-page', 'Pricing page'],
];

function friction(day: ExecDay): FrictionData {
  const today = dayNow(day);
  return {
    today,
    weeks: 6,
    complaints: COMPLAINTS.filter((c) => c.at <= today && today - c.at < 6 * 7 * DAY),
    promises: FRICTION_PROMISES.flatMap(([id, screen]) => {
      const p = promiseRef(day, id);
      return p ? [{ ...p, screen }] : [];
    }),
  };
}

// ---------------------------------------------------------------------------------------------- edge cases

const LONG =
  'A very long name that goes on well past the width of any card, to prove that text wraps or truncates with a tooltip and never spills out of its row';
const head = whoOf('exec-design');
const longWho: Who = {
  ...head,
  id: 'edge-long',
  name: `${head.name} of the Department of Extraordinarily Long Titles and Names`,
};
const TEAMS = ['Product', 'Marketing', 'Sales', 'Engineering', 'Finance', 'People', LONG];
const STATUSES = ['late', 'at-risk', 'open', 'kept'] as const;

const edgePromise = (i: number, today: number): PromiseRef => ({
  id: `edge-p${i}`,
  text: `${i + 1}. ${LONG}`,
  owner: i % 3 ? head : longWho,
  due: i % 7 === 0 ? null : today + (i - 20) * DAY,
  status: STATUSES[i % 4]!,
  to: i % 2 ? LONG : undefined,
});

function queueEdges(): Record<string, DesignQueueData> {
  const base = queue('thu');
  return {
    'fifty rows, long names, negatives': {
      today: base.today,
      designers: DESIGNERS.map((who, k) => ({
        who: k === 0 ? longWho : who,
        capacityDays: k === 3 ? 0 : CAPACITY[k]!,
      })),
      requests: Array.from({ length: 50 }, (_, i): DesignRequest => ({
        id: `edge-r${i}`,
        title: `${i + 1}. ${LONG}`,
        team: TEAMS[i % TEAMS.length]!,
        requester: i % 4 ? head : longWho,
        launch: i % 3 ? undefined : LONG,
        due: i % 6 === 0 ? null : base.today + (i - 20) * DAY,
        assignee: i % 3 === 0 ? undefined : i % 3 === 1 ? DESIGNERS[i % 4] : longWho,
        status: (['queued', 'in-progress', 'blocked'] as const)[i % 3]!,
        daysLeft: i === 3 ? -2 : i % 9 === 0 ? 0 : i * 0.7,
        promise: i % 4 === 0 ? edgePromise(i, base.today) : undefined,
      })),
    },
    'all zero': {
      today: base.today,
      designers: DESIGNERS.map((who) => ({ who, capacityDays: 0 })),
      requests: base.requests.map((r) => ({ ...r, daysLeft: 0 })),
    },
    'one row, no date, nobody on it': {
      today: base.today,
      designers: [{ who: DESIGNERS[0]!, capacityDays: 3 }],
      requests: [
        {
          id: 'only',
          title: 'One request',
          team: 'Product',
          requester: head,
          due: null,
          status: 'queued',
          daysLeft: 1,
        },
      ],
    },
    'no designers': { today: base.today, designers: [], requests: base.requests },
  };
}

function approvalEdges(): Record<string, ApprovalData> {
  const base = approval('thu');
  return {
    'fifty rows, long names, negatives': {
      today: base.today,
      windowDays: 3,
      items: Array.from({ length: 50 }, (_, i): ApprovalItem => ({
        id: `edge-a${i}`,
        title: `${i + 1}. ${LONG}`,
        kind: i % 2 ? 'screen' : 'asset',
        project: i % 3 ? `Project ${i % 5}` : LONG,
        // some are submitted in the future: a negative wait counts as none
        submittedAt: base.today - (i % 9 === 0 ? -2 : i % 9) * DAY,
        approver: i % 5 === 0 ? longWho : whoOf(['exec-ceo', 'exec-cpo', 'exec-cmo', 'exec-cro'][i % 4]!),
        promise: i % 3 === 0 ? edgePromise(i, base.today) : undefined,
      })),
      history: Array.from({ length: 12 }, (_, i) => ({
        at: noonOf(1 + i),
        waiting: (i * 7) % 11,
        cleared: i % 4 === 0 ? 0 : i % 4,
      })),
    },
    'all zero': {
      today: base.today,
      items: base.items.map((it) => ({ ...it, submittedAt: base.today })),
      history: base.history.map((h) => ({ ...h, waiting: 0, cleared: 0 })),
    },
    'one row, no promise': {
      today: base.today,
      items: [
        {
          id: 'only',
          title: 'One screen',
          kind: 'screen',
          project: 'One project',
          submittedAt: base.today - 4 * DAY,
          approver: head,
        },
      ],
      history: [{ at: noonOf(15), waiting: 1, cleared: 0 }],
    },
    'no history': { ...base, history: [] },
  };
}

function galleryEdges(): Record<string, GalleryData> {
  const base = gallery('fri');
  return {
    'fifty rows, long names, negatives': {
      today: base.today,
      promised: Array.from({ length: 12 }, (_, i) => edgePromise(i, base.today)),
      items: Array.from({ length: 50 }, (_, i): ShippedItem => ({
        id: `edge-s${i}`,
        title: `${i + 1}. ${LONG}`,
        kind: (['screen', 'asset', 'page'] as const)[i % 3]!,
        project: LONG,
        team: TEAMS[i % TEAMS.length]!,
        finishedAt: base.today - (i % 8) * DAY - (i % 5) * HOUR,
        madeBy: i % 6 === 0 ? longWho : whoOf(`design-report-${(i % 4) + 1}`),
        reviewed: i % 3 !== 0,
        thumb: i % 4 === 0 ? tile(`${i + 1}. ${LONG}`, 'Product', 'screen') : undefined,
      })),
    },
    'nothing shipped': { today: base.today, items: [], promised: [] },
    'one piece, no promise': {
      today: base.today,
      promised: [],
      items: [
        {
          id: 'only',
          title: 'One piece',
          kind: 'page',
          project: 'One project',
          team: 'Product',
          finishedAt: base.today - HOUR,
          madeBy: head,
          reviewed: false,
        },
      ],
    },
    'all without review': { ...base, items: base.items.map((it) => ({ ...it, reviewed: false })) },
  };
}

function frictionEdges(): Record<string, FrictionData> {
  const base = friction('thu');
  return {
    'fifty rows, long names, negatives': {
      today: base.today,
      weeks: 6,
      promises: Array.from({ length: 12 }, (_, i) => ({
        ...edgePromise(i, base.today),
        screen: `${(i % 50) + 1}. ${LONG}`,
      })),
      complaints: Array.from({ length: 50 }, (_, s) =>
        Array.from({ length: 1 + (s % 7) }, (_, k): Complaint => ({
          id: `edge-c${s}-${k}`,
          screen: `${s + 1}. ${LONG}`,
          at: base.today - (k * 5 + (s % 4)) * DAY - HOUR,
          severity: (s + k) % 3 === 0 ? 'blocked' : 'slowed',
          channel: (['support', 'call', 'interview'] as const)[(s + k) % 3]!,
          customer: s % 2 ? LONG : undefined,
          quote: `${LONG}`,
        })),
      ).flat(),
    },
    'quiet week': { today: base.today, weeks: 6, complaints: [], promises: [] },
    'one complaint': {
      today: base.today,
      promises: [],
      complaints: [
        {
          id: 'only',
          screen: 'One screen',
          at: base.today - DAY,
          severity: 'blocked',
          channel: 'call',
          quote: 'It did not work.',
        },
      ],
    },
    'two weeks only': { ...base, weeks: 2 },
  };
}

export const designData: PersonaData = {
  data: {
    'design.queue': queue,
    'design.approval': approval,
    'design.gallery': gallery,
    'design.friction': friction,
  },
  edges: {
    'design.queue': queueEdges,
    'design.approval': approvalEdges,
    'design.gallery': galleryEdges,
    'design.friction': frictionEdges,
  },
};
