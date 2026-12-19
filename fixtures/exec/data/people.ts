// Card data for the head of people's four cards, for any day of the week. What the week already knows (the hiring
// decision, the promises about roles, the Thursday 1:1, the people and their managers) comes from the world and the
// week through the selectors, so it agrees with every other board. What only recruiting and HR hold (candidates, open
// roles, joiners, leavers, how long ago pairs met) is generated here with the kit's seeded streams: invented names,
// roles, stages, dates and counts. Nothing about pay, health or why anyone left.
import type { execPeople, Who } from 'jody-kit/exec';
import { HOUR } from '../../clock';
import { pickMany, streamFor } from '../../helpers';
import { FIRST_NAMES, LAST_NAMES } from '../../people';
import { decisionsOn, promisesMoving, promisesOn } from '../selectors';
import { WEEK_MEETINGS, dayNow, dayStart, type ExecDay } from '../week';
import { EXEC_SEED, EXEC_WORLD, STORY, jan, whoOf } from '../world';
import type { PersonaData } from './types';

type HiringPlanData = execPeople.HiringPlanData;
type HiringRole = execPeople.HiringRole;
type StuckCandidatesData = execPeople.StuckCandidatesData;
type WaitingCandidate = execPeople.WaitingCandidate;
type OneOnOneData = execPeople.OneOnOneData;
type OneOnOnePair = execPeople.OneOnOnePair;
type TeamMovementData = execPeople.TeamMovementData;
type TeamMover = execPeople.TeamMover;
type PeoplePromise = execPeople.PeoplePromise;

const DAY = 86_400_000;
/** A moment on a day of January (day 0 is December 31), in the company's zone. */
const on = (monthDay: number, hour: number, minute = 0): number => jan(monthDay) + hour * HOUR + minute * 60_000;
const LONG = 'Alexandria Montgomery-Featherstonehaugh of the Greater Metropolitan Regional Operations Directorate';

// ---------------------------------------------------------------------------------------------- the invented cast

/**
 * Names for candidates, joiners and leavers: drawn from the kit's banks in a seeded order, skipping anyone who shares
 * a full name with someone in the company's world, so no two people on any board look alike.
 */
const CAST: string[] = (() => {
  const r = streamFor(EXEC_SEED, 'people:cast');
  const firsts = pickMany(r, FIRST_NAMES, 60);
  const lasts = pickMany(r, LAST_NAMES, 60);
  const taken = new Set(EXEC_WORLD.people.map((p) => p.name));
  const out: string[] = [];
  firsts.forEach((f, i) => {
    const name = `${f} ${lasts[i]}`;
    if (!taken.has(name) && !out.includes(name)) out.push(name);
  });
  return out;
})();

const stranger = (i: number, role: string, id: string): Who => ({ id, name: CAST[i]!, role });
const recruiterOf = (i: number): Who => whoOf(i % 2 ? 'people-report-2' : 'people-report-1');

// ---------------------------------------------------------------------------------------------- hiring plan

const HEADCOUNT_REVIEW = WEEK_MEETINGS.find((m) => m.id === 'm-headcount')!;
/** The four engineering roles the Tuesday headcount review approved: as many as the decision says. */
const APPROVED_TITLES = [
  'Backend engineer',
  'Backend engineer',
  'Machine learning engineer',
  'Platform engineer',
].slice(0, STORY.hiringRoles);

/** Roles open on the Monday: title, team, days posted by Monday, target days. Seeded jitter keeps the days from looking round. */
const OPEN_ROLES: ReadonlyArray<[string, string, number, number]> = [
  ['Account executive, EMEA', 'Sales', 71, 60],
  ['Staff product designer', 'Design', 57, 75],
  ['Solutions engineer', 'Sales', 56, 60],
  ['Site reliability engineer', 'Engineering', 44, 60],
  ['Senior backend engineer', 'Engineering', 38, 60],
  ['Product manager, platform', 'Product', 29, 60],
  ['Demand generation manager', 'Marketing', 22, 45],
  ['Financial analyst', 'Finance', 17, 45],
  ['People operations specialist', 'People', 12, 45],
];

/** Roles started this year, in the order they started. */
const STARTED_ROLES: ReadonlyArray<[string, string, number, number, number]> = [
  // title, team, posted (days before Monday), approved (days before Monday), start (day of January)
  ['Product designer', 'Design', 62, 75, 5],
  ['Frontend engineer', 'Engineering', 58, 70, 5],
  ['Account executive', 'Sales', 51, 64, 12],
];

/** Roles with an offer accepted and a start date still to come. */
const OFFER_ROLES: ReadonlyArray<[string, string, number, number, number]> = [
  ['Data analyst', 'Product', 41, 55, 19],
  ['Sales development rep', 'Sales', 33, 46, 19],
];

function hiringRoles(day: ExecDay): HiringRole[] {
  const mon = dayStart('mon');
  const now = dayNow(day);
  const roles: HiringRole[] = [];
  STARTED_ROLES.forEach(([title, team, posted, approved, start], i) => {
    const startAt = jan(start);
    roles.push({
      id: `role-s${i + 1}`,
      title,
      team,
      stage: startAt <= now ? 'filled' : 'offer',
      approvedAt: mon - approved * DAY,
      openedAt: mon - posted * DAY,
      startAt,
      targetDays: 60,
      recruiter: recruiterOf(i),
    });
  });
  OFFER_ROLES.forEach(([title, team, posted, approved, start], i) => {
    roles.push({
      id: `role-o${i + 1}`,
      title,
      team,
      stage: 'offer',
      approvedAt: mon - approved * DAY,
      openedAt: mon - posted * DAY,
      startAt: jan(start),
      targetDays: 60,
      recruiter: recruiterOf(i + 1),
    });
  });
  OPEN_ROLES.forEach(([title, team, openFor, target], i) => {
    roles.push({
      id: `role-p${i + 1}`,
      title,
      team,
      stage: 'open',
      approvedAt: mon - (openFor + 14) * DAY,
      openedAt: mon - openFor * DAY,
      startAt: null,
      targetDays: target,
      recruiter: recruiterOf(i),
    });
  });
  // the decision lands in Tuesday's headcount review and shows on Wednesday's board; the promise says when they were posted
  if (decisionsOn(day).some((d) => d.id === 'd-hiring')) {
    const posted = promisesOn(day).find((p) => p.id === 'p-roles')?.status === 'kept';
    APPROVED_TITLES.forEach((title, i) =>
      roles.push({
        id: `role-n${i + 1}`,
        title,
        team: 'Engineering',
        stage: posted ? 'open' : 'approved',
        approvedAt: HEADCOUNT_REVIEW.end,
        openedAt: posted ? on(15, 14) : null,
        startAt: null,
        targetDays: 60,
        recruiter: recruiterOf(i),
      }),
    );
  }
  return roles;
}

/** Hiring promises the recruiting team made on its own, besides the week's. Each has its status by morning. */
const OWN_HIRING_PROMISES: ReadonlyArray<{
  id: string;
  text: string;
  ownerId: string;
  due: number;
  to?: string;
  roles?: number;
  states: ReadonlyArray<[ExecDay, execPeople.PeoplePromise['status']]>;
}> = [
  {
    id: 'pp-shortlist',
    text: 'Send the account executive shortlist to the revenue chief by Tuesday',
    ownerId: 'people-report-1',
    due: on(13, 17),
    to: whoOf('exec-cro').name,
    states: [
      ['mon', 'open'],
      ['wed', 'kept'],
    ],
  },
  {
    id: 'pp-finalists',
    text: 'Bring two finalists for the solutions engineer role by Friday',
    ownerId: 'people-report-2',
    due: on(16, 17),
    to: whoOf('exec-cro').name,
    roles: 1,
    states: [
      ['mon', 'open'],
      ['fri', 'at-risk'],
    ],
  },
];

const statusOn = (states: ReadonlyArray<[ExecDay, PeoplePromise['status']]>, day: ExecDay): PeoplePromise['status'] => {
  const order: ExecDay[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
  let out = states[0]![1];
  for (const [from, status] of states) if (order.indexOf(from) <= order.indexOf(day)) out = status;
  return out;
};

function hiringPromises(day: ExecDay): PeoplePromise[] {
  return [
    // the week's own promises that move hiring, as the shared selector reports them
    ...promisesMoving(day, 'hiring').map((p): PeoplePromise => ({
      id: p.id,
      text: p.text,
      owner: p.owner,
      due: p.due,
      status: p.status,
      to: p.to,
      roles: p.amount > 0 ? p.amount : undefined,
    })),
    ...OWN_HIRING_PROMISES.map((p): PeoplePromise => ({
      id: p.id,
      text: p.text,
      owner: whoOf(p.ownerId),
      due: p.due,
      status: statusOn(p.states, day),
      to: p.to,
      roles: p.roles,
    })),
  ];
}

function hiring(day: ExecDay): HiringPlanData {
  return {
    today: dayNow(day),
    planned: 36,
    plannedToDate: 3,
    roles: hiringRoles(day),
    promises: hiringPromises(day),
  };
}

// ---------------------------------------------------------------------------------------------- stuck candidates

const STAGES = ['Recruiter screen', 'Hiring manager screen', 'Technical interview', 'Onsite', 'Final interview'];

interface CandidateSeed {
  id: string;
  castIndex: number;
  role: string;
  stage: string;
  waitingSince: number;
  ownerId: string;
  promisedBy: number | null;
  /** When the company answered, epoch ms: the candidate leaves the list from the next morning. */
  repliedAt?: number;
}

/**
 * Everyone waiting on an answer. The finalist for the staff designer role was last heard from on Wednesday January 7
 * and is owed an answer by the head of design, who has been in a week of meetings: she is the one the week is about.
 */
const CANDIDATES: CandidateSeed[] = [
  {
    id: 'cand-finalist',
    castIndex: 0,
    role: 'Staff product designer',
    stage: 'Final interview',
    waitingSince: on(7, 17),
    ownerId: 'exec-design',
    promisedBy: on(13, 17),
  },
  {
    id: 'cand-backend',
    castIndex: 1,
    role: 'Senior backend engineer',
    stage: 'Technical interview',
    waitingSince: on(9, 16),
    ownerId: 'cto-report-1',
    promisedBy: on(15, 17),
  },
  {
    id: 'cand-ae',
    castIndex: 2,
    role: 'Account executive, EMEA',
    stage: 'Recruiter screen',
    waitingSince: on(12, 8),
    ownerId: 'people-report-1',
    promisedBy: on(14, 17),
    repliedAt: on(13, 16),
  },
  {
    id: 'cand-demand',
    castIndex: 3,
    role: 'Demand generation manager',
    stage: 'Hiring manager screen',
    waitingSince: on(13, 15),
    ownerId: 'exec-cmo',
    promisedBy: on(16, 17),
  },
  {
    id: 'cand-se',
    castIndex: 4,
    role: 'Solutions engineer',
    stage: 'Onsite',
    waitingSince: on(12, 16),
    ownerId: 'exec-cro',
    promisedBy: on(14, 17),
  },
];

const candidateOf = (s: CandidateSeed): WaitingCandidate => ({
  id: s.id,
  who: stranger(s.castIndex, s.role, s.id),
  stage: s.stage,
  waitingSince: s.waitingSince,
  owner: whoOf(s.ownerId),
  promisedBy: s.promisedBy,
});

const LIMIT = 5;
/** Who is waiting at a moment: heard from already, not answered yet. */
const waitingAt = (t: number): CandidateSeed[] =>
  CANDIDATES.filter((s) => s.waitingSince <= t && (s.repliedAt === undefined || s.repliedAt > t));
const stuckAt = (t: number): number =>
  waitingAt(t).filter((s) => Math.floor((t - s.waitingSince) / DAY) > LIMIT).length;

function stuck(day: ExecDay): StuckCandidatesData {
  const now = dayNow(day);
  return {
    today: now,
    limitDays: LIMIT,
    stages: STAGES,
    candidates: waitingAt(now).map(candidateOf),
    trend: Array.from({ length: 7 }, (_, k) => stuckAt(now - (6 - k) * DAY)),
  };
}

// ---------------------------------------------------------------------------------------------- 1:1 rhythm

/** Days since the last 1:1 on the Monday (counted from 10:00 that many days back) for the pairs the week singles out. */
const GAPS: Record<string, number> = {
  // the finance chief and the chief executive: 20 days on Monday, past three weeks on Wednesday, met on Thursday
  'exec-cfo': 21,
  // already past three weeks when the week opens
  'cto-report-2': 23,
  'cmo-report-3': 24,
  // crosses three weeks on Thursday
  'cro-report-4': 20,
};
const OWN_WEEKS = ['Nov 24', 'Dec 1', 'Dec 8', 'Dec 15', 'Dec 22', 'Dec 29', 'Jan 5', 'Jan 12'];

/** One-to-one meetings the shared week schedules: a meeting of exactly two people, one the other's manager. */
const WEEK_ONE_ON_ONES = WEEK_MEETINGS.filter((m) => /1:1/.test(m.title) && m.attendees.length === 2);

function pairs(day: ExecDay): OneOnOnePair[] {
  const now = dayNow(day);
  const r = streamFor(EXEC_SEED, 'people:oneonone');
  const weekStarts = OWN_WEEKS.map((_, i) => jan(12 - 7 * (OWN_WEEKS.length - 1 - i)));
  return EXEC_WORLD.people
    .filter((p) => p.managerId)
    .map((p) => {
      // drawn in a fixed order, whatever the day, so the history is the same every morning
      const gap = GAPS[p.id] ?? r.int(3, 16);
      const period = p.managerId === 'exec-ceo' ? 7 : r.pick([7, 7, 14]);
      const jitter = Array.from({ length: 10 }, () => r.int(-1, 1));
      const seedLast = dayStart('mon') - gap * DAY + 10 * HOUR;
      // a 1:1 the week schedules has happened once its meeting has ended
      const held = WEEK_ONE_ON_ONES.filter(
        (m) => m.attendees.includes(p.id) && m.attendees.includes(p.managerId!) && m.end <= now,
      ).map((m) => m.start);
      const lastAt = Math.max(seedLast, ...held);
      // walk back from the last one in steps of the pair's rhythm, then count them by week
      const times: number[] = [lastAt];
      let t = lastAt;
      for (let i = 0; t > weekStarts[0]!; i += 1) {
        t -= (period + jitter[i % jitter.length]!) * DAY;
        times.push(t);
      }
      const count = weekStarts.map((s, i) => {
        const end = weekStarts[i + 1] ?? now + DAY;
        return times.filter((x) => x >= s && x < end && x <= now).length;
      });
      return {
        id: `pair-${p.id}`,
        who: whoOf(p.id),
        manager: whoOf(p.managerId!),
        team: p.team,
        leadership: p.managerId === 'exec-ceo',
        lastAt,
        held: count,
      };
    });
}

function bookingStatus(due: number, now: number, held: boolean): PeoplePromise['status'] {
  if (held) return 'kept';
  return due < now ? 'late' : due - now < DAY ? 'at-risk' : 'open';
}

function oneonone(day: ExecDay): OneOnOneData {
  const now = dayNow(day);
  const list = pairs(day);
  const meeting = WEEK_ONE_ON_ONES[0]!;
  const [boss, report] = [whoOf(meeting.attendees[0]!), whoOf(meeting.attendees[1]!)];
  const held = meeting.end <= now;
  const bookings: OneOnOneData['bookings'] = [
    {
      id: 'bk-cfo',
      text: `Hold the 1:1 with ${report.name} this week`,
      owner: boss,
      with: report,
      due: on(15, 17),
      status: bookingStatus(on(15, 17), now, held),
      at: meeting.start,
    },
    {
      id: 'bk-cto',
      text: `Book a 1:1 with ${whoOf('cto-report-2').name} by Wednesday`,
      owner: whoOf('exec-cto'),
      with: whoOf('cto-report-2'),
      due: on(14, 17),
      status: bookingStatus(on(14, 17), now, false),
      at: null,
    },
    {
      id: 'bk-cmo',
      text: `Book a 1:1 with ${whoOf('cmo-report-3').name} by Friday`,
      owner: whoOf('exec-cmo'),
      with: whoOf('cmo-report-3'),
      due: on(16, 17),
      status: bookingStatus(on(16, 17), now, false),
      at: null,
    },
  ];
  return {
    today: now,
    limitDays: 21,
    weeks: OWN_WEEKS.map((label, i) => ({ label, t: jan(12 - 7 * (OWN_WEEKS.length - 1 - i)) + 12 * HOUR })),
    pairs: list,
    bookings,
  };
}

// ---------------------------------------------------------------------------------------------- team movement

const MONTH_NAMES = ['Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'];
/** People who started and left in each of the eleven closed months, February to December. */
const JOINED = [3, 2, 4, 3, 2, 4, 3, 2, 5, 3, 2];
const LEFT = [1, 2, 1, 2, 1, 1, 2, 1, 1, 2, 1];

const JOINERS: TeamMover[] = [
  { id: 'join-1', who: stranger(6, 'Product designer', 'join-1'), team: 'Design', at: jan(5) },
  { id: 'join-2', who: stranger(7, 'Frontend engineer', 'join-2'), team: 'Engineering', at: jan(5) },
  { id: 'join-3', who: stranger(8, 'Account executive', 'join-3'), team: 'Sales', at: jan(12) },
  { id: 'join-4', who: stranger(9, 'Data analyst', 'join-4'), team: 'Product', at: jan(19) },
  { id: 'join-5', who: stranger(10, 'Sales development rep', 'join-5'), team: 'Sales', at: jan(19) },
];
const LEAVERS: TeamMover[] = [
  { id: 'leave-1', who: stranger(11, 'Account executive', 'leave-1'), team: 'Sales', at: jan(9), announcedAt: jan(-5) },
  {
    id: 'leave-2',
    who: stranger(12, 'Backend engineer', 'leave-2'),
    team: 'Engineering',
    at: jan(37),
    // told the company on Wednesday afternoon: Thursday's board is the first to show it
    announcedAt: on(14, 15),
  },
];

const MOVE_PROMISES: ReadonlyArray<{
  id: string;
  text: string;
  ownerId: string;
  madeAt: number;
  due: number;
  to?: string;
  states: ReadonlyArray<[ExecDay, PeoplePromise['status']]>;
}> = [
  {
    id: 'pm-accounts',
    text: 'Hand the open accounts of the account executive who left to the sales team',
    ownerId: 'cro-report-3',
    madeAt: on(9, 15),
    due: on(13, 17),
    to: whoOf('exec-cro').name,
    states: [
      ['mon', 'open'],
      ['wed', 'kept'],
    ],
  },
  {
    id: 'pm-dates',
    text: 'Confirm start dates with the two people who accepted offers',
    ownerId: 'people-report-1',
    madeAt: on(9, 16),
    due: on(13, 17),
    states: [
      ['mon', 'open'],
      ['wed', 'kept'],
    ],
  },
  {
    id: 'pm-laptops',
    text: 'Have laptops and accounts ready for the two people starting January 19',
    ownerId: 'people-report-4',
    madeAt: on(9, 16),
    due: on(16, 17),
    states: [
      ['mon', 'open'],
      ['fri', 'kept'],
    ],
  },
  {
    id: 'pm-backfill',
    text: 'Open the backfill role for the engineer who is leaving',
    ownerId: 'exec-people',
    madeAt: on(14, 15),
    due: on(19, 17),
    to: whoOf('exec-cto').name,
    states: [['thu', 'open']],
  },
  {
    id: 'pm-handover',
    text: 'Plan the handover of their work with the engineering manager',
    ownerId: 'people-report-3',
    madeAt: on(14, 15),
    due: on(21, 17),
    to: whoOf('cto-report-1').name,
    states: [['thu', 'open']],
  },
];

function movement(day: ExecDay): TeamMovementData {
  const now = dayNow(day);
  const joiners = JOINERS;
  const leavers = LEAVERS.filter((l) => (l.announcedAt ?? 0) < now);
  const started = joiners.filter((j) => j.at <= now).length;
  const left = leavers.filter((l) => l.at <= now).length;
  // the closed months end at December's headcount, which is today's less January's net change
  const headcount = EXEC_WORLD.company.employees;
  const closed: TeamMovementData['months'] = [];
  let heads = headcount - started + left;
  for (let i = JOINED.length - 1; i >= 0; i -= 1) {
    closed.unshift({
      label: MONTH_NAMES[i]!,
      t: Date.UTC(2025, 1 + i, 15, 12),
      headcount: heads,
      joined: JOINED[i]!,
      left: LEFT[i]!,
    });
    heads = heads - JOINED[i]! + LEFT[i]!;
  }
  const order: ExecDay[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
  return {
    today: now,
    headcount,
    joiners,
    leavers,
    months: [...closed, { label: 'Jan', t: Date.UTC(2026, 0, 15, 12), headcount, joined: started, left }],
    attritionCeiling: 15,
    promises: MOVE_PROMISES.filter((p) => order.indexOf(p.states[0]![0]) <= order.indexOf(day)).map(
      (p): PeoplePromise => ({
        id: p.id,
        text: p.text,
        owner: whoOf(p.ownerId),
        due: p.due,
        madeAt: p.madeAt,
        to: p.to,
        status: statusOn(p.states, day),
      }),
    ),
  };
}

// ---------------------------------------------------------------------------------------------- the file

export const peopleData: PersonaData = {
  data: {
    'people.hiring': hiring,
    'people.stuck': stuck,
    'people.oneonone': oneonone,
    'people.movement': movement,
  },
  edges: {
    'people.hiring': () => {
      const base = hiring('thu');
      const stages = ['approved', 'open', 'offer', 'filled'] as const;
      return {
        'fifty rows, long names, negatives': {
          ...base,
          planned: 40,
          plannedToDate: -3,
          roles: Array.from({ length: 50 }, (_, i): HiringRole => ({
            id: `r${i}`,
            title: `${i + 1}. ${LONG}`,
            team: i % 3 ? `Team ${i % 9}` : LONG,
            stage: stages[i % 4]!,
            approvedAt: base.today - (i - 5) * DAY,
            openedAt: i % 4 === 0 ? null : base.today - (i - 10) * DAY,
            startAt: i % 4 === 3 ? base.today + (i - 25) * DAY : null,
            targetDays: i % 5 === 0 ? -10 : 45,
            recruiter: i % 2 ? undefined : { id: 'rec', name: LONG },
          })),
          promises: Array.from({ length: 50 }, (_, i): PeoplePromise => ({
            id: `p${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? whoOf('people-report-1') : { id: 'long', name: LONG },
            due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
            status: (['late', 'at-risk', 'open', 'kept'] as const)[i % 4]!,
            roles: i === 3 ? -2 : i % 5,
            to: i % 2 ? LONG : undefined,
          })),
        },
        'all zero': { ...base, planned: 0, plannedToDate: 0, roles: [], promises: [] },
        'one row': {
          ...base,
          roles: base.roles.slice(-1),
          promises: base.promises.slice(0, 1),
        },
        'plan met, nothing open': {
          ...base,
          plannedToDate: 2,
          roles: base.roles.filter((r) => r.stage === 'filled'),
          promises: base.promises.map((p) => ({ ...p, status: 'kept' as const })),
        },
      } satisfies Record<string, HiringPlanData>;
    },
    'people.stuck': () => {
      const base = stuck('fri');
      const owner = whoOf('people-report-1');
      return {
        'fifty rows, long names, negatives': {
          ...base,
          stages: [...STAGES, LONG],
          trend: Array.from({ length: 7 }, (_, i) => i * 3 - 4),
          candidates: Array.from({ length: 50 }, (_, i): WaitingCandidate => ({
            id: `c${i}`,
            who: { id: `c${i}`, name: i % 3 ? `Candidate ${i + 1}` : LONG, role: i % 2 ? LONG : 'Product designer' },
            stage: i % 6 === 5 ? 'A stage nobody planned for' : i % 3 ? STAGES[i % STAGES.length]! : LONG,
            waitingSince: base.today - (i - 8) * DAY,
            owner: i % 4 ? owner : { id: 'long', name: LONG },
            promisedBy: i % 5 === 0 ? null : base.today + (i - 25) * DAY,
          })),
        },
        'nobody waiting': { ...base, candidates: [], trend: [0, 0, 0, 0, 0, 0, 0] },
        'one row': { ...base, candidates: base.candidates.slice(0, 1), trend: [1] },
        'all within the limit': {
          ...base,
          candidates: base.candidates.map((c) => ({ ...c, waitingSince: base.today - 2 * DAY })),
        },
      } satisfies Record<string, StuckCandidatesData>;
    },
    'people.oneonone': () => {
      const base = oneonone('fri');
      const weeks = base.weeks;
      return {
        'fifty rows, long names, negatives': {
          ...base,
          limitDays: 21,
          pairs: Array.from({ length: 50 }, (_, i): OneOnOnePair => ({
            id: `pair${i}`,
            who: { id: `w${i}`, name: i % 3 ? `Report ${i + 1}` : LONG, role: LONG },
            manager: { id: `m${i % 7}`, name: i % 2 ? `Manager ${i % 7}` : LONG },
            team: i % 4 ? 'Engineering' : LONG,
            leadership: i % 9 === 0,
            lastAt: i % 11 === 0 ? null : base.today - (i * 2 - 10) * DAY,
            held: weeks.map((_, k) => (i + k) % 3),
          })),
          bookings: Array.from({ length: 50 }, (_, i) => ({
            id: `b${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? whoOf('exec-cto') : { id: 'long', name: LONG },
            with: { id: `w${i}`, name: i % 2 ? 'Report' : LONG },
            due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
            status: (['late', 'at-risk', 'open', 'kept'] as const)[i % 4]!,
            at: i % 3 === 0 ? base.today + (i - 10) * DAY : null,
          })),
        },
        'everyone on rhythm': {
          ...base,
          pairs: base.pairs.map((p) => ({ ...p, lastAt: base.today - 3 * DAY })),
          bookings: [],
        },
        'one row, no record': {
          ...base,
          pairs: [{ ...base.pairs[0]!, lastAt: null, held: weeks.map(() => 0) }],
          bookings: base.bookings.slice(0, 1),
        },
        'all zero': { ...base, pairs: [], weeks: [], bookings: [] },
      } satisfies Record<string, OneOnOneData>;
    },
    'people.movement': () => {
      const base = movement('fri');
      const mover = (i: number, kind: string): TeamMover => ({
        id: `${kind}${i}`,
        who: { id: `${kind}${i}`, name: i % 3 ? `Person ${i + 1}` : LONG, role: i % 2 ? LONG : 'Engineer' },
        team: i % 4 ? 'Engineering' : LONG,
        at: base.today + (i - 25) * DAY * 0.5,
        announcedAt: base.today - (i + 1) * DAY,
      });
      return {
        'fifty rows, long names, negatives': {
          ...base,
          headcount: -5,
          attritionCeiling: -1,
          joiners: Array.from({ length: 50 }, (_, i) => mover(i, 'j')),
          leavers: Array.from({ length: 50 }, (_, i) => mover(i, 'l')),
          months: base.months.map((m, i) => ({
            ...m,
            headcount: i % 4 ? m.headcount : -m.headcount,
            joined: i * 3 - 6,
            left: 14 - i * 2,
          })),
          promises: Array.from({ length: 50 }, (_, i): PeoplePromise => ({
            id: `p${i}`,
            text: `${i + 1}. ${LONG}`,
            owner: i % 3 ? whoOf('people-report-4') : { id: 'long', name: LONG },
            due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
            madeAt: i % 5 === 0 ? undefined : base.today - (i + 3) * DAY,
            status: (['late', 'at-risk', 'open', 'kept'] as const)[i % 4]!,
          })),
        },
        'all zero': {
          ...base,
          headcount: 0,
          joiners: [],
          leavers: [],
          months: base.months.map((m) => ({ ...m, headcount: 0, joined: 0, left: 0 })),
          promises: [],
        },
        'one row': {
          ...base,
          joiners: base.joiners.slice(0, 1),
          leavers: base.leavers.slice(0, 1),
          months: base.months.slice(-1),
          promises: base.promises.slice(0, 1),
        },
        'no leavers': { ...base, leavers: [], months: base.months.map((m) => ({ ...m, left: 0 })) },
      } satisfies Record<string, TeamMovementData>;
    },
  },
};
