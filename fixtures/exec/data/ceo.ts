// Card data for the chief executive's five cards, for any day of the week. Every figure comes from the world and the week
// through the selectors, so the deal value, the runway and the promises on this board are the ones on every other board.
// What only the chief executive needs (the 1:1 schedule, the promises made outside the week's meetings, the extra
// calendar) is generated here from the seeded streams. The company panel and the briefing's areas read the other
// executives' headline numbers from the shared world, not from their card files.
import type { PersonaId, PromiseStatus, Rich, Tone, Who, execCeo } from 'jody-kit/exec';
import { say } from 'jody-kit/exec';
import { DAY, HOUR, MINUTE, shortDate } from '../../clock';
import { pickMany, streamFor } from '../../helpers';
import { FIRST_NAMES, LAST_NAMES } from '../../people';
import {
  decisionsOn,
  incidentsOn,
  keyDeal,
  projectsOn,
  promisesByOwner,
  promisesOn,
  revenueOn,
  runwayOn,
  spendByCategory,
  type PromiseOnDay,
} from '../selectors';
import { EXEC_DAYS, WEEK_EVENTS, WEEK_MEETINGS, dayIndex, dayNow, dayStart, seen, type ExecDay } from '../week';
import { EXEC_SEED, EXEC_WORLD, STORY, execCustomer, execPerson, jan, reportsOf, whoOf } from '../world';
import type { PersonaData } from './types';

type BriefingData = execCeo.BriefingData;
type PromiseTrackerData = execCeo.PromiseTrackerData;
type OweData = execCeo.OweData;
type ReportsPulseData = execCeo.ReportsPulseData;
type CompanyPanelData = execCeo.CompanyPanelData;

const CEO = 'exec-ceo';
const TZ_NOON = 12 * HOUR;
const monday = dayStart('mon');
/** A moment on a day of the week. */
const at = (day: ExecDay, hour: number, minute = 0): number => dayStart(day) + hour * HOUR + minute * MINUTE;
/** A moment on a day of January (1 to 31, or 0 and below for December). */
const onJan = (d: number, hour: number, minute = 0): number => jan(d) + hour * HOUR + minute * MINUTE;
/** 5 pm on a day of January, as the week's promises are due. */
const dueOn = (d: number): number => jan(d) + 17 * HOUR;
const first = (name: string): string => name.split(/\s+/)[0] ?? name;
const prevDay = (day: ExecDay): ExecDay | null => EXEC_DAYS[dayIndex(day) - 1] ?? null;
const sameDay = (day: ExecDay, t: number): boolean => t >= dayStart(day) && t < dayStart(day) + DAY;

// ---------------------------------------------------------------------------------------------- invented outsiders

const outside = streamFor(EXEC_SEED, 'ceo:outsiders');
const outNames = pickMany(outside, FIRST_NAMES, 2).map(
  (f, i) => `${f} ${pickMany(outside, LAST_NAMES, 2)[i] as string}`,
);
/** The chair of the board, who is not an employee. */
const CHAIR: Who = { id: 'ext-board-chair', name: outNames[0] as string, role: 'Board chair' };
/** An investor, who is not an employee. */
const INVESTOR: Who = { id: 'ext-investor', name: outNames[1] as string, role: 'Investor' };

const AREAS: ReadonlyArray<{ persona: PersonaId; area: string }> = [
  { persona: 'cfo', area: 'Finance' },
  { persona: 'cro', area: 'Sales' },
  { persona: 'cto', area: 'Engineering' },
  { persona: 'cpo', area: 'Product' },
  { persona: 'cmo', area: 'Marketing' },
  { persona: 'design', area: 'Design' },
  { persona: 'people', area: 'People' },
];
const AREA_OF = Object.fromEntries(AREAS.map((a) => [a.persona, a.area])) as Record<string, string>;
/** The area a person works in: an executive's own, or their manager's. */
const areaOfPerson = (id: string): string => {
  const p = execPerson(id);
  const persona = p.persona ?? (p.managerId ? execPerson(p.managerId).persona : undefined);
  return (persona && AREA_OF[persona]) || 'Leadership';
};

// ---------------------------------------------------------------------------------------------- the 1:1 schedule

interface Slot {
  /** The report's person id. */
  id: string;
  /** 0 Monday to 4 Friday. */
  weekday: number;
  hour: number;
  minute: number;
  /** Every one or two weeks. */
  every: 1 | 2;
  /** Which weeks (counted from the week of this board, 0) it falls in when every two weeks. */
  phase: number;
  /** Weeks (relative to this one) when it was cancelled. */
  skip: number[];
}

/** Each direct report's 1:1: a weekly or fortnightly slot, some cancelled. The finance chief's is the week's own meeting. */
const SLOTS: Slot[] = [
  { id: 'exec-cfo', weekday: 3, hour: 15, minute: 0, every: 1, phase: 0, skip: [-2] },
  { id: 'exec-cro', weekday: 1, hour: 11, minute: 30, every: 1, phase: 0, skip: [-2] },
  // the chief technology officer's 1:1 this week gives way to the outage follow-up
  { id: 'exec-cto', weekday: 2, hour: 16, minute: 0, every: 1, phase: 0, skip: [-2, 0] },
  { id: 'exec-cpo', weekday: 4, hour: 10, minute: 30, every: 2, phase: 1, skip: [] },
  { id: 'exec-cmo', weekday: 0, hour: 16, minute: 0, every: 1, phase: 0, skip: [-2] },
  // the head of design has had no 1:1 since before the holidays: the one on January 5 was cancelled
  { id: 'exec-design', weekday: 0, hour: 11, minute: 0, every: 2, phase: 1, skip: [-1] },
  { id: 'exec-people', weekday: 1, hour: 14, minute: 0, every: 1, phase: 0, skip: [-2] },
  { id: 'ceo-report-1', weekday: 0, hour: 8, minute: 30, every: 1, phase: 0, skip: [-2] },
];

const SLOT_MINUTES = 30;
const slotStart = (s: Slot, week: number): number =>
  monday + (7 * week + s.weekday) * DAY + s.hour * HOUR + s.minute * MINUTE;
const slotWeeks = (s: Slot): number[] =>
  Array.from({ length: 17 }, (_, i) => i - 10).filter(
    (w) => (((w - s.phase) % s.every) + s.every) % s.every === 0 && !s.skip.includes(w),
  );

/** The last 1:1 that took place and the next one, as of a moment. */
function oneOnOnes(id: string, now: number): { last: number | null; next: number | null } {
  const s = SLOTS.find((x) => x.id === id);
  if (!s) return { last: null, next: null };
  const starts = slotWeeks(s).map((w) => slotStart(s, w));
  const done = starts.filter((t) => t + SLOT_MINUTES * MINUTE <= now);
  const coming = starts.filter((t) => t + SLOT_MINUTES * MINUTE > now);
  return { last: done.length ? Math.max(...done) : null, next: coming.length ? Math.min(...coming) : null };
}

/** The 1:1s that fall on a day of the week and were not cancelled. */
const slotsOnDay = (day: ExecDay): Array<{ slot: Slot; start: number }> =>
  SLOTS.flatMap((slot) => {
    const start = slotStart(slot, 0);
    return slot.skip.includes(0) || (((0 - slot.phase) % slot.every) + slot.every) % slot.every !== 0
      ? []
      : sameDay(day, start)
        ? [{ slot, start }]
        : [];
  });

/** What one topic to raise says: a few words each, in a real 1:1 you would not use more. */
const TOPIC: Record<string, string> = {
  'exec-cfo': 'Board deck outline for the quarter',
  'exec-cro': 'Territory plan for the second half',
  'exec-cto': 'On-call load after the outage',
  'exec-cpo': 'Roadmap trade-offs for next quarter',
  'exec-cmo': 'Timing of the brand refresh',
  'exec-design': 'Hiring a second brand designer',
  'exec-people': 'Leveling framework for engineers',
  'ceo-report-1': 'Planning the leadership offsite',
};

// ---------------------------------------------------------------------------------------------- headline numbers and areas

const SHORT: Record<string, string> = {
  'p-deal': `${EXEC_WORLD.deals.find((d) => d.id === EXEC_WORLD.keys.deal)!.name} deal`,
  'p-invoice': 'Overdue invoice',
  'p-sso-a': `Single sign-on for ${execCustomer(EXEC_WORLD.keys.rippleA).name}`,
  'p-sso-b': `${execCustomer(EXEC_WORLD.keys.rippleB).name} pilot start`,
  'p-ad-cut': 'Paid marketing cut',
  'p-ai-cap': 'Evaluation job cap',
  'p-forecast': 'Board forecast',
  'p-quote': 'Renewal quote',
  'p-roles': 'Four engineering roles',
  'p-comp': 'Pay bands for the new roles',
  'p-feedback': 'Pricing proposal feedback',
  'p-postmortem': 'Outage postmortem',
  'p-pricing-page': 'Pricing page refresh',
  'p-deck': 'Sales deck sign-off',
  'p-readout': 'Interview readout',
};
/** What a kept promise is called once done. */
const DONE_WORD: Record<string, string> = {
  'p-deal': 'signed',
  'p-invoice': 'paid',
  'p-ad-cut': 'done',
  'p-ai-cap': 'in place',
  'p-forecast': 'sent',
  'p-quote': 'sent',
  'p-roles': 'posted',
  'p-comp': 'agreed',
  'p-postmortem': 'published',
  'p-pricing-page': 'live',
  'p-deck': 'done',
};
/** When each kept promise was delivered: the week says "on Thursday evening", this gives the moment. */
const DONE_AT: Record<string, number> = {
  'p-deal': WEEK_EVENTS.dealClosed.at,
  'p-ad-cut': at('thu', 16, 45),
  'p-ai-cap': at('thu', 18, 5),
  'p-forecast': at('thu', 22, 30),
  'p-roles': at('thu', 14, 0),
  'p-comp': at('thu', 15, 25),
  'p-postmortem': at('thu', 15, 20),
  'p-pricing-page': at('thu', 11, 40),
  'p-deck': at('thu', 19, 0),
  'p-invoice': at('wed', 15, 10),
  'p-quote': at('tue', 14, 0),
};

const stakeOf = (p: PromiseOnDay): number | null => {
  const m = p.moves.find((x) => x.kind === 'revenue' && x.amount) ?? p.moves.find((x) => x.kind === 'cash' && x.amount);
  return m?.amount ?? null;
};
const riskCount = (id: string, day: ExecDay): number =>
  promisesByOwner(day, id).filter((p) => p.status === 'late' || p.status === 'at-risk').length;
const openCount = (id: string, day: ExecDay): number =>
  promisesByOwner(day, id).filter((p) => p.status !== 'kept').length;
const lastMonthRunway = STORY.lastMonth.cash / STORY.lastMonth.burn;

/** How far over its usual level the most overspent category is this month, with its name. */
function overspend(day: ExecDay): { label: string; ratio: number } {
  let worst = { label: '', ratio: 0 };
  for (const c of spendByCategory(day)) {
    const spent = c.daily.reduce((a, v) => a + v, 0);
    const usual = c.usualPerDay * c.daily.length;
    if (usual > 0 && spent / usual > worst.ratio) worst = { label: c.label, ratio: spent / usual };
  }
  return worst;
}

/** The headline number of an area on a morning, with its health. The thresholds are the executive's own card rules. */
function headline(
  persona: PersonaId,
  day: ExecDay,
): {
  id: string;
  label: string;
  value: number;
  unit: execCeo.PanelNumber['unit'];
  goodWhen: 'up' | 'down';
  target: number | null;
  targetLabel?: string;
  health: Tone;
} {
  const id = `n-${persona}`;
  const mine = (pid: string) => promisesOn(day).find((p) => p.id === pid);
  switch (persona) {
    case 'cfo': {
      const m = runwayOn(day);
      const fell = lastMonthRunway - m;
      const health: Tone = m < 12 || fell >= 3 ? 'crit' : m < STORY.floorMonths || fell >= 1.5 ? 'warn' : 'neutral';
      return {
        id,
        label: 'Months of cash',
        value: m,
        unit: 'months',
        goodWhen: 'up',
        target: STORY.floorMonths,
        targetLabel: 'Board floor',
        health,
      };
    }
    case 'cro': {
      const r = revenueOn(day);
      const pct = (r.booked / r.planToDate) * 100;
      const health: Tone = pct <= 90 ? 'crit' : pct <= 95 ? 'warn' : 'neutral';
      return {
        id,
        label: 'Booked vs plan to date',
        value: pct,
        unit: 'percent',
        goodWhen: 'up',
        target: 100,
        targetLabel: 'Plan',
        health,
      };
    }
    case 'cto': {
      const slip = projectsOn(day).find((p) => p.id === EXEC_WORLD.keys.project)!.slipDays;
      return {
        id,
        label: 'Delivery slip',
        value: slip,
        unit: 'days',
        goodWhen: 'down',
        target: 0,
        targetLabel: 'On date',
        health: slip > 0 ? 'warn' : 'neutral',
      };
    }
    case 'cpo': {
      const list = promisesOn(day).filter(
        (p) => p.moves.some((m) => m.kind === 'customer') && (p.status === 'at-risk' || p.status === 'late'),
      );
      const health: Tone = list.some((p) => p.status === 'late') ? 'crit' : list.length ? 'warn' : 'neutral';
      return {
        id,
        label: 'Customer promises at risk',
        value: list.length,
        unit: 'count',
        goodWhen: 'down',
        target: 0,
        targetLabel: 'None',
        health,
      };
    }
    case 'cmo': {
      const cut = mine('p-ad-cut');
      return {
        id,
        label: 'Paid spend cut',
        value: cut?.status === 'kept' ? STORY.adCut : 0,
        unit: 'money',
        goodWhen: 'up',
        target: STORY.adCut,
        targetLabel: 'Promised cut',
        health: cut?.status === 'late' ? 'crit' : 'neutral',
      };
    }
    case 'design': {
      const late = promisesByOwner(day, 'exec-design').filter((p) => p.status === 'late').length;
      return {
        id,
        label: 'Sign-offs late',
        value: late,
        unit: 'count',
        goodWhen: 'down',
        target: 0,
        targetLabel: 'None',
        health: late ? 'warn' : 'neutral',
      };
    }
    default: {
      const roles = decisionsOn(day).length > 0 && mine('p-roles')?.status !== 'kept' ? STORY.hiringRoles : 0;
      return {
        id,
        label: 'Approved roles not yet open',
        value: roles,
        unit: 'count',
        goodWhen: 'down',
        target: 0,
        targetLabel: 'None',
        health: 'neutral',
      };
    }
  }
}

/** One sentence on an area on a morning, and the area's health (which counts more than the headline number alone). */
function areaState(persona: PersonaId, day: ExecDay): { health: Tone; line: Rich } {
  const own = headline(persona, day);
  const p = (id: string) => promisesOn(day).find((x) => x.id === id);
  switch (persona) {
    case 'cfo': {
      const m = runwayOn(day);
      const spend = overspend(day);
      const late = promisesByOwner(day, 'exec-cfo').find((x) => x.status === 'late');
      const down = own.health !== 'neutral';
      const health: Tone = own.health === 'crit' ? 'crit' : down || late || spend.ratio >= 1.25 ? 'warn' : 'neutral';
      const hired = decisionsOn(day).length > 0;
      const line: Rich = down
        ? hired
          ? say`Runway is ${{ value: m, unit: 'months' }} after the four hires were approved.`
          : say`Runway is ${{ value: m, unit: 'months' }}, under the board’s ${{ value: STORY.floorMonths, unit: 'months' }}.`
        : late
          ? say`The board forecast is late. ${late.why ?? 'It has not been sent.'}.`
          : spend.ratio >= 1.25
            ? say`${spend.label} spend is ${{ value: spend.ratio, unit: 'ratio' }} its usual level this month.`
            : say`Runway is ${{ value: m, unit: 'months' }}, above the board’s ${{ value: STORY.floorMonths, unit: 'months' }}.`;
      return { health, line };
    }
    case 'cro': {
      const r = revenueOn(day);
      const pct = (r.booked / r.planToDate) * 100;
      const deal = keyDeal(day);
      const line: Rich =
        deal.stage === 'won'
          ? say`${deal.name} signed for ${{ value: deal.value, unit: 'money' }}. Booked is ${{ value: pct, unit: 'percent' }} of plan to date.`
          : own.health === 'crit'
            ? say`Booked is ${{ value: pct, unit: 'percent' }} of plan to date and ${deal.name} is unsigned.`
            : deal.stalled
              ? say`${deal.name} has gone quiet for ${{ value: deal.idleDays, unit: 'days' }}. It is worth ${{ value: deal.value, unit: 'money' }}.`
              : say`${deal.name} is with their legal team. Booked is ${{ value: pct, unit: 'percent' }} of plan to date.`;
      return {
        health: own.health === 'crit' ? 'crit' : own.health === 'warn' || deal.stalled ? 'warn' : 'neutral',
        line,
      };
    }
    case 'cto': {
      const project = projectsOn(day).find((x) => x.id === EXEC_WORLD.keys.project)!;
      const incident = incidentsOn(day).find((i) => i.from === day);
      const open = incidentsOn(day).some((i) => !i.fixed);
      const line: Rich = incident
        ? say`An outage lasted ${{ value: incident.minutes, unit: 'minutes' }} overnight. ${project.name} moved out ${{ value: project.slipDays, unit: 'days' }}.`
        : project.slipDays > 0
          ? say`${project.name} is ${{ value: project.slipDays, unit: 'days' }} behind its date.`
          : say`${project.name} is ${{ value: project.progress * 100, unit: 'percent' }} done, due ${{ value: project.end, unit: 'date' }}.`;
      return { health: open ? 'crit' : project.slipDays > 0 || incident ? 'warn' : 'neutral', line };
    }
    case 'cpo': {
      const project = projectsOn(day).find((x) => x.id === EXEC_WORLD.keys.project)!;
      const readout = p('p-readout');
      const line: Rich =
        own.value > 0
          ? say`${{ value: own.value, unit: 'count' }} customer promises ride on ${project.name}.`
          : readout
            ? say`The interview readout is due ${{ value: readout.due, unit: 'date' }}.`
            : 'Nothing is off.';
      return { health: own.health, line };
    }
    case 'cmo': {
      const cut = p('p-ad-cut');
      const page = p('p-pricing-page');
      const line: Rich =
        cut?.status === 'kept'
          ? say`The ${{ value: STORY.adCut, unit: 'money' }} cut to paid spend is done.`
          : page && page.status !== 'kept' && sameDay(day, page.due)
            ? 'The pricing page refresh ships today.'
            : say`A ${{ value: STORY.adCut, unit: 'money' }} cut to paid spend is due ${{ value: cut?.due ?? null, unit: 'date' }}.`;
      return { health: own.health, line };
    }
    case 'design': {
      const deck = p('p-deck');
      const line: Rich =
        deck?.status === 'late'
          ? say`The sales deck sign-off is late. ${deck.why ?? ''}.`
          : deck?.status === 'kept'
            ? 'The sales deck is signed off.'
            : say`The sales deck sign-off is due ${{ value: deck?.due ?? null, unit: 'date' }}.`;
      return { health: own.health, line };
    }
    default: {
      const roles = p('p-roles');
      const line: Rich = !roles
        ? 'No hiring decision is waiting.'
        : roles.status === 'kept'
          ? 'All four engineering roles are posted.'
          : say`Four engineering roles are to open by ${{ value: roles.due, unit: 'date' }}.`;
      return { health: own.health, line };
    }
  }
}

/** How many areas were off on a morning (warn or crit). */
const offCount = (day: ExecDay): number => AREAS.filter((a) => areaState(a.persona, day).health !== 'neutral').length;
const offYesterday = (day: ExecDay): number | null => {
  const p = prevDay(day);
  return p ? offCount(p) : null;
};

// ---------------------------------------------------------------------------------------------- the briefing

const PREP: Record<string, string> = {
  'm-staff': 'Last week’s open promises',
  'm-pipeline': 'Deal status and forecast',
  'm-headcount': 'Runway at four hires',
  'm-incident': 'The outage timeline',
  'm-marketing': 'Paid spend and the cut',
  'm-one-on-one': 'Late forecast, pay bands',
  'm-close': 'The slipped delivery',
  'm-board-prep': 'Forecast and new runway',
};

interface Extra {
  id: string;
  day: ExecDay;
  start: [number, number];
  end: [number, number];
  title: string;
  attendees: Who[];
  prep?: string;
}
/** Calendar entries the week's meetings do not hold: calls with people outside, interviews, an all-hands. */
const EXTRA: Extra[] = [
  { id: 'x-investor', day: 'mon', start: [11, 30], end: [12, 0], title: 'Investor catch-up', attendees: [INVESTOR] },
  {
    id: 'x-chair',
    day: 'tue',
    start: [12, 0],
    end: [13, 0],
    title: 'Lunch with the board chair',
    attendees: [CHAIR],
    prep: 'Runway and hiring plan',
  },
  {
    id: 'x-board-deck',
    day: 'wed',
    start: [11, 0],
    end: [12, 0],
    title: 'Board deck working session',
    attendees: [whoOf('exec-cfo')],
    prep: 'Forecast and new runway',
  },
  {
    id: 'x-candidate',
    day: 'wed',
    start: [14, 0],
    end: [14, 45],
    title: 'Candidate interview',
    attendees: [whoOf('exec-people')],
    prep: 'Read the scorecard',
  },
  {
    id: 'x-all-hands',
    day: 'thu',
    start: [13, 30],
    end: [14, 15],
    title: 'Company all-hands',
    attendees: reportsOf('ceo')
      .filter((p) => p.persona)
      .map((p) => whoOf(p.id)),
  },
  {
    id: 'x-investor-update',
    day: 'fri',
    start: [15, 30],
    end: [16, 0],
    title: 'Investor update call',
    attendees: [INVESTOR],
    prep: 'The board forecast',
  },
];

function meetingsToday(day: ExecDay): BriefingData['meetings'] {
  const week = WEEK_MEETINGS.filter((m) => m.day === day && m.attendees.includes(CEO)).map((m) => ({
    id: m.id,
    title: m.title,
    start: m.start,
    end: m.end,
    attendees: m.attendees.filter((a) => a !== CEO).map(whoOf),
    prep: PREP[m.id],
  }));
  const ones = slotsOnDay(day)
    .filter(({ slot }) => slot.id !== 'exec-cfo') // the finance chief's is the week's own meeting
    .map(({ slot, start }) => {
      const risky = riskCount(slot.id, day) > 0;
      return {
        id: `oo-${slot.id}`,
        title: `1:1 with ${execPerson(slot.id).name}`,
        start,
        end: start + SLOT_MINUTES * MINUTE,
        attendees: [whoOf(slot.id)],
        prep: risky ? 'A promise is at risk' : undefined,
      };
    });
  const extras = EXTRA.filter((x) => x.day === day).map((x) => ({
    id: x.id,
    title: x.title,
    start: at(day, ...x.start),
    end: at(day, ...x.end),
    attendees: x.attendees,
    prep: x.prep,
  }));
  return [...week, ...ones, ...extras].sort((a, b) => a.start - b.start);
}

/** The three things to move first each morning: the week's promises, picked for what each day turns on. */
const PRIORITY_IDS: Record<ExecDay, string[]> = {
  mon: ['p-deal', 'p-invoice', 'p-feedback'],
  tue: ['p-deal', 'p-ai-cap', 'p-feedback'],
  wed: ['p-sso-a', 'p-deal', 'p-feedback'],
  thu: ['p-forecast', 'p-comp', 'p-sso-a'],
  fri: ['p-feedback', 'p-sso-a', 'p-readout'],
};
const WHY_TODAY: Record<string, string> = {
  'p-deal': 'The week’s first priority from the staff meeting',
  'p-invoice': 'Cash the plan counts on this month',
  'p-ai-cap': 'One evaluation job drove a very large bill',
  'p-comp': 'The new roles cannot open without it',
  'p-readout': 'Due today',
  'p-forecast': 'The board gets it tomorrow',
};

function priorities(day: ExecDay): BriefingData['priorities'] {
  const all = promisesOn(day);
  return PRIORITY_IDS[day].map((id) => {
    const p = all.find((x) => x.id === id);
    if (!p) throw new Error(`ceo fixtures: ${id} is not a promise on ${day}`);
    return {
      id: p.id,
      text: p.text,
      owner: p.owner,
      due: p.due,
      status: p.status,
      why: p.why ?? WHY_TODAY[p.id],
      stake: stakeOf(p),
      to: p.to,
    };
  });
}

/** What changed since the day before: promises that moved or began, and what happened to the company. */
function changes(day: ExecDay): BriefingData['changes'] {
  const out: BriefingData['changes'] = [];
  for (const p of promisesOn(day)) {
    if (p.since !== day) continue;
    const noun = SHORT[p.id] ?? p.text;
    const isNew = p.from === day;
    const direction = isNew ? 'same' : p.status === 'kept' ? 'better' : 'worse';
    out.push({
      id: `chg-${p.id}-${p.status}`,
      text: isNew
        ? `${noun} promised`
        : p.status === 'kept'
          ? `${noun} ${DONE_WORD[p.id] ?? 'delivered'}`
          : `${noun} ${p.status === 'late' ? 'is late' : 'is at risk'}`,
      why: isNew ? undefined : p.why,
      area: areaOfPerson(p.ownerId),
      direction,
      who: p.owner,
    });
  }
  const spike = WEEK_EVENTS.spendSpike;
  if (spike.from === day)
    out.push({
      id: 'chg-spike',
      text: 'One day’s inference bill ran far over normal',
      why: 'An overnight evaluation job',
      area: 'Finance',
      direction: 'worse',
      who: whoOf('exec-cfo'),
    });
  const slip = WEEK_EVENTS.deliverySlip;
  if (slip.from === day)
    out.push({
      id: 'chg-slip',
      text: `${EXEC_WORLD.projects.find((p) => p.id === slip.projectId)!.name} moved out`,
      why: 'Two customers were promised the old date',
      area: 'Engineering',
      direction: 'worse',
      who: whoOf('exec-cto'),
    });
  for (const i of incidentsOn(day))
    if (i.from === day)
      out.push({
        id: `chg-${i.id}`,
        text: 'API outage overnight, now fixed',
        why: 'Postmortem to follow',
        area: 'Engineering',
        direction: 'worse',
        who: whoOf('cto-report-4'),
      });
  for (const dec of decisionsOn(day))
    if (dec.from === day)
      out.push({
        id: `chg-${dec.id}`,
        text: dec.text,
        why: 'Decided in the headcount review',
        area: 'Finance',
        direction: 'same',
        who: whoOf(dec.ownerId),
      });
  const rank = { worse: 0, better: 1, same: 2 } as const;
  return out.sort((a, b) => rank[a.direction] - rank[b.direction]).slice(0, 8);
}

function briefing(day: ExecDay): BriefingData {
  return {
    today: dayNow(day),
    workday: { start: at(day, 8), end: at(day, 18) },
    currency: STORY.currency,
    monthPlan: STORY.monthPlan,
    meetings: meetingsToday(day),
    priorities: priorities(day),
    areas: AREAS.map(({ persona, area }) => {
      const s = areaState(persona, day);
      const id = `exec-${persona}`;
      return {
        id: `area-${persona}`,
        area,
        owner: whoOf(id),
        health: s.health,
        line: s.line,
        open: openCount(id, day),
        risk: riskCount(id, day),
      };
    }),
    changes: changes(day),
    offYesterday: offYesterday(day),
  };
}

// ---------------------------------------------------------------------------------------------- promise tracker

const EXEC_IDS = new Set(
  reportsOf('ceo')
    .filter((p) => p.persona)
    .map((p) => p.id),
);

function tracker(day: ExecDay): PromiseTrackerData {
  const h = streamFor(EXEC_SEED, 'ceo:delivery-history');
  const history = Array.from({ length: 6 }, (_, i) => {
    const t = monday + (i - 6) * 7 * DAY + TZ_NOON;
    const made = h.int(8, 13);
    return { label: shortDate(t), t, made, kept: made - h.int(1, 3) };
  });
  return {
    today: dayNow(day),
    weekStart: monday,
    currency: STORY.currency,
    reports: reportsOf('ceo')
      .filter((p) => p.persona)
      .map((p) => whoOf(p.id)),
    history,
    bar: 80,
    promises: promisesOn(day)
      .filter((p) => EXEC_IDS.has(p.ownerId))
      .map((p) => ({
        id: p.id,
        text: p.text,
        owner: p.owner,
        due: p.due,
        status: p.status,
        doneAt: p.status === 'kept' ? (DONE_AT[p.id] ?? null) : undefined,
        to: p.to,
        stake: stakeOf(p),
      })),
  };
}

// ---------------------------------------------------------------------------------------------- what I owe

interface OwnPromise {
  id: string;
  text: string;
  waiting: Who;
  askedAt: number;
  due: number | null;
  via: execCeo.OweItem['via'];
  where?: string;
  states: Array<{ from: ExecDay | 'before'; status: PromiseStatus }>;
  doneAt?: number;
}

/** What the chief executive promised outside the week's meetings: a board chair's question, a lease nobody has decided. */
const OWN: OwnPromise[] = [
  {
    id: 'o-board',
    text: 'Tell the board chair how the hiring decision changes the plan',
    waiting: CHAIR,
    askedAt: onJan(9, 16, 20),
    due: dueOn(16),
    via: 'email',
    where: 'Email from the board chair',
    states: [{ from: 'before', status: 'open' }],
  },
  {
    id: 'o-lease',
    text: 'Decide on the Europe office lease',
    waiting: whoOf('exec-cfo'),
    askedAt: onJan(-2, 12),
    due: null,
    via: 'meeting',
    where: 'Executive staff meeting',
    states: [{ from: 'before', status: 'open' }],
  },
  {
    id: 'o-offsite',
    text: 'Approve the design offsite budget',
    waiting: whoOf('exec-design'),
    askedAt: onJan(7, 11, 15),
    due: dueOn(16),
    via: 'chat',
    where: 'The design channel',
    states: [
      { from: 'before', status: 'open' },
      { from: 'thu', status: 'kept' },
    ],
    doneAt: at('wed', 18, 0),
  },
  {
    id: 'o-intro',
    text: `Introduce the CRO to the sponsor at ${execCustomer(EXEC_WORLD.customers[4]!.id).name}`,
    waiting: whoOf('exec-cro'),
    askedAt: onJan(9, 11, 40),
    due: dueOn(14),
    via: 'one-to-one',
    where: 'Last 1:1 with the CRO',
    states: [
      { from: 'before', status: 'open' },
      { from: 'tue', status: 'kept' },
    ],
    doneAt: at('mon', 18, 40),
  },
  {
    id: 'o-cmo-plan',
    text: 'Review the launch plan with the CMO',
    waiting: whoOf('exec-cmo'),
    askedAt: onJan(6, 14),
    due: dueOn(15),
    via: 'meeting',
    where: 'Marketing sync',
    states: [
      { from: 'before', status: 'open' },
      { from: 'fri', status: 'kept' },
    ],
    doneAt: at('thu', 11, 50),
  },
];

/** Where the week's two promises of the chief executive's were made. */
const SHARED_OWN: Record<string, { askedAt: number; via: execCeo.OweItem['via']; where: string }> = {
  'p-feedback': { askedAt: onJan(8, 15), via: 'email', where: 'The pricing proposal thread' },
  'p-comp': {
    askedAt: WEEK_MEETINGS.find((m) => m.id === 'm-headcount')!.start,
    via: 'meeting',
    where: 'Headcount review',
  },
};

const personByName = (name: string): Who => {
  const p = EXEC_WORLD.people.find((x) => x.name === name);
  return p ? whoOf(p.id) : { id: `ext-${name}`, name };
};

function oweItems(day: ExecDay): OweData['items'] {
  const shared = promisesByOwner(day, CEO).map((p) => {
    const origin = SHARED_OWN[p.id] ?? { askedAt: dayStart('mon'), via: 'chat' as const, where: undefined };
    return {
      id: p.id,
      text: p.text,
      waiting: personByName(p.to ?? ''),
      askedAt: origin.askedAt,
      due: p.due,
      status: p.status,
      via: origin.via,
      where: origin.where,
      doneAt: p.status === 'kept' ? (DONE_AT[p.id] ?? null) : undefined,
    };
  });
  const own = OWN.map((o) => {
    const state = [...o.states].reverse().find((s) => seen(s.from, day)) ?? o.states[0]!;
    return {
      id: o.id,
      text: o.text,
      waiting: o.waiting,
      askedAt: o.askedAt,
      due: o.due,
      status: state.status,
      via: o.via,
      where: o.where,
      doneAt: state.status === 'kept' ? o.doneAt : undefined,
    };
  });
  return [...shared, ...own];
}

function owe(day: ExecDay): OweData {
  return { today: dayNow(day), currency: STORY.currency, owner: whoOf(CEO), items: oweItems(day) };
}

// ---------------------------------------------------------------------------------------------- direct reports pulse

function reportsPulse(day: ExecDay): ReportsPulseData {
  const now = dayNow(day);
  const owed = oweItems(day).filter((i) => i.status !== 'kept');
  const build = (d: ExecDay) =>
    reportsOf('ceo').map((r) => {
      const promises = promisesByOwner(d, r.id).map((p) => ({ id: p.id, text: p.text, due: p.due, status: p.status }));
      const { last, next } = oneOnOnes(r.id, dayNow(d));
      const slot = SLOTS.find((s) => s.id === r.id);
      const topics: execCeo.AgendaTopic[] = [
        ...promises
          .filter((p) => p.status === 'late' || p.status === 'at-risk')
          .map((p) => ({ id: `a-${p.id}`, text: p.text, source: 'promise' as const, status: p.status })),
        ...owed
          .filter((i) => i.waiting.id === r.id)
          .map((i) => ({ id: `a-${i.id}`, text: `I owe: ${i.text}`, source: 'owed' as const, status: i.status })),
        ...promises
          .filter((p) => p.status === 'open')
          .map((p) => ({ id: `a-${p.id}`, text: p.text, source: 'promise' as const, status: p.status })),
        { id: `a-topic-${r.id}`, text: TOPIC[r.id] ?? 'Anything on your mind', source: 'topic' as const },
      ];
      return {
        who: whoOf(r.id),
        promises,
        lastOneOnOne: last,
        nextOneOnOne: next,
        cadenceDays: (slot?.every ?? 1) * 7,
        agenda: topics.slice(0, 4),
      };
    });
  const before = prevDay(day);
  return {
    today: now,
    dayEnd: dayStart(day) + DAY,
    reports: build(day),
    openYesterday: before
      ? build(before).reduce((a, r) => a + r.promises.filter((p) => p.status !== 'kept').length, 0)
      : null,
  };
}

// ---------------------------------------------------------------------------------------------- company panel

const PANEL_MOVES: Record<string, { number: PersonaId; unit: 'money' | 'count'; value: () => number }> = {
  'p-deal': { number: 'cro', unit: 'money', value: () => STORY.dealValue },
  'p-sso-a': { number: 'cto', unit: 'money', value: () => STORY.rippleA },
  'p-sso-b': { number: 'cpo', unit: 'money', value: () => STORY.rippleB },
  'p-ad-cut': { number: 'cmo', unit: 'money', value: () => STORY.adCut },
  'p-ai-cap': { number: 'cfo', unit: 'money', value: () => STORY.aiCap },
  'p-roles': { number: 'people', unit: 'count', value: () => STORY.hiringRoles },
};

function panelNumber(persona: PersonaId, day: ExecDay): CompanyPanelData['numbers'][number] {
  const h = headline(persona, day);
  const before = prevDay(day);
  const id = `exec-${persona}`;
  return {
    id: h.id,
    who: whoOf(id),
    area: AREA_OF[persona] as string,
    label: h.label,
    value: h.value,
    unit: h.unit,
    currency: h.unit === 'money' ? STORY.currency : undefined,
    previous: before ? headline(persona, before).value : null,
    goodWhen: h.goodWhen,
    target: h.target,
    targetLabel: h.targetLabel,
    health: h.health,
    line: areaState(persona, day).line,
    week: EXEC_DAYS.map((d) =>
      dayIndex(d) <= dayIndex(day) ? { health: headline(persona, d).health, risk: riskCount(id, d) } : null,
    ),
  };
}

function company(day: ExecDay): CompanyPanelData {
  const before = prevDay(day);
  return {
    today: dayNow(day),
    currency: STORY.currency,
    days: EXEC_DAYS.map((d) => ({ label: d.charAt(0).toUpperCase() + d.slice(1), t: dayStart(d) + TZ_NOON })),
    numbers: AREAS.map((a) => panelNumber(a.persona, day)),
    offYesterday: before ? AREAS.filter((a) => headline(a.persona, before).health !== 'neutral').length : null,
    promises: promisesOn(day).flatMap((p) => {
      const m = PANEL_MOVES[p.id];
      return m
        ? [
            {
              id: p.id,
              text: p.text,
              owner: p.owner,
              due: p.due,
              status: p.status,
              stake: { value: m.value(), unit: m.unit },
              moves: `n-${m.number}`,
              to: p.to,
            },
          ]
        : [];
    }),
  };
}

// ---------------------------------------------------------------------------------------------- edge cases

const LONG =
  'A very long name that goes on well past the width of any card, to prove that text wraps or truncates with a tooltip and never spills out of its row';
const longWho = (i: number, role = 'Head of a department with a very long title'): Who => ({
  id: `edge-who-${i}`,
  name: `${first(whoOf('exec-cfo').name)} ${i + 1} of the Department of Extraordinarily Long Titles and Names`,
  role,
});
const statuses: PromiseStatus[] = ['late', 'at-risk', 'open', 'kept'];
const tones: Tone[] = ['crit', 'warn', 'neutral'];

function briefingEdges() {
  const base = briefing('thu');
  return {
    'fifty rows, long names, negatives': {
      ...base,
      meetings: Array.from({ length: 50 }, (_, i) => ({
        id: `m${i}`,
        title: `${i + 1}. ${LONG}`,
        start: base.workday.start + ((i * 11) % 540) * MINUTE,
        end: base.workday.start + ((i * 11) % 540) * MINUTE + 30 * MINUTE,
        attendees: Array.from({ length: i % 5 }, (_, k) => longWho(k)),
        prep: i % 2 ? LONG : undefined,
      })),
      priorities: Array.from({ length: 50 }, (_, i) => ({
        id: `p${i}`,
        text: `${i + 1}. ${LONG}`,
        owner: longWho(i),
        due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
        status: statuses[i % 4] as PromiseStatus,
        why: i % 2 ? LONG : undefined,
        stake: i === 3 ? -5000 : i * 12_500,
        to: i % 2 ? LONG : undefined,
      })),
      areas: Array.from({ length: 50 }, (_, i) => ({
        id: `a${i}`,
        area: `${i + 1}. ${LONG}`,
        owner: longWho(i),
        health: tones[i % 3] as Tone,
        line: LONG,
        open: i,
        risk: i % 4,
      })),
      changes: Array.from({ length: 50 }, (_, i) => ({
        id: `c${i}`,
        text: `${i + 1}. ${LONG}`,
        why: LONG,
        area: LONG,
        direction: (['worse', 'better', 'same'] as const)[i % 3] as 'worse' | 'better' | 'same',
        who: longWho(i),
      })),
      offYesterday: 40,
    },
    'all zero': {
      ...base,
      monthPlan: 0,
      meetings: [],
      priorities: [],
      areas: base.areas.map((a) => ({ ...a, health: 'neutral' as const, open: 0, risk: 0 })),
      changes: [],
      offYesterday: 0,
    },
    'one row': {
      ...base,
      monthPlan: null,
      meetings: base.meetings.slice(0, 1),
      priorities: base.priorities.slice(0, 1).map((p) => ({ ...p, due: null, stake: null })),
      areas: base.areas.slice(0, 1),
      changes: base.changes.slice(0, 1),
      offYesterday: null,
    },
  } satisfies Record<string, BriefingData>;
}

function trackerEdges() {
  const base = tracker('thu');
  return {
    'fifty rows, long names, negatives': {
      ...base,
      reports: Array.from({ length: 20 }, (_, i) => longWho(i)),
      bar: 100,
      history: base.history.map((h, i) => ({ ...h, made: i === 2 ? 0 : h.made, kept: i === 3 ? h.made + 2 : h.kept })),
      promises: Array.from({ length: 50 }, (_, i) => ({
        id: `p${i}`,
        text: `${i + 1}. ${LONG}`,
        owner: longWho(i % 20),
        due: i % 7 === 0 ? null : base.weekStart + (i % 6) * DAY + 17 * HOUR,
        status: statuses[i % 4] as PromiseStatus,
        doneAt: i % 4 === 3 ? base.weekStart + (i % 5) * DAY : null,
        to: i % 2 ? LONG : undefined,
        stake: i === 3 ? -5000 : i * 12_500,
      })),
    },
    'all zero': {
      ...base,
      bar: 0,
      history: base.history.map((h) => ({ ...h, made: 0, kept: 0 })),
      promises: base.promises.map((p) => ({ ...p, stake: 0 })),
    },
    'one row': {
      ...base,
      reports: base.reports.slice(0, 1),
      promises: [
        { id: 'only', text: 'One promise', owner: base.reports[0] as Who, due: null, status: 'open' as const },
      ],
    },
  } satisfies Record<string, PromiseTrackerData>;
}

function oweEdges() {
  const base = owe('thu');
  return {
    'fifty rows, long names, negatives': {
      ...base,
      items: Array.from({ length: 50 }, (_, i) => ({
        id: `i${i}`,
        text: `${i + 1}. ${LONG}`,
        waiting: longWho(i % 12),
        askedAt: base.today - (i * 2 + 1) * DAY,
        due: i % 5 === 0 ? null : base.today + (i - 25) * DAY,
        status: statuses[i % 4] as PromiseStatus,
        via: (['meeting', 'chat', 'email', 'one-to-one'] as const)[i % 4] as 'meeting',
        where: i % 2 ? LONG : undefined,
        doneAt: i % 4 === 3 ? base.today - i * HOUR : null,
        stake: i === 3 ? -5000 : i * 1000,
      })),
    },
    'all zero': { ...base, items: [] },
    'one row': {
      ...base,
      items: [
        {
          id: 'only',
          text: 'One promise',
          waiting: whoOf('exec-cfo'),
          askedAt: base.today,
          due: null,
          status: 'open' as const,
          via: 'chat' as const,
        },
      ],
    },
  } satisfies Record<string, OweData>;
}

function reportsEdges() {
  const base = reportsPulse('thu');
  return {
    'fifty rows, long names, negatives': {
      ...base,
      openYesterday: 80,
      reports: Array.from({ length: 50 }, (_, i) => ({
        who: longWho(i),
        promises: Array.from({ length: i % 4 }, (_, k) => ({
          id: `p${i}-${k}`,
          text: `${i + 1}.${k} ${LONG}`,
          due: base.today + (k - 1) * DAY,
          status: statuses[(i + k) % 4] as PromiseStatus,
        })),
        lastOneOnOne: i % 6 === 0 ? null : base.today - i * DAY,
        nextOneOnOne: i % 5 === 0 ? null : base.today + (i % 9) * DAY,
        cadenceDays: i % 3 === 0 ? 0 : 7,
        agenda: Array.from({ length: 6 }, (_, k) => ({ id: `a${i}-${k}`, text: LONG, source: 'topic' as const })),
      })),
    },
    'all zero': {
      ...base,
      openYesterday: 0,
      reports: base.reports.map((r) => ({
        ...r,
        promises: [],
        agenda: [],
        lastOneOnOne: base.today,
        nextOneOnOne: null,
      })),
    },
    'one row': { ...base, openYesterday: null, reports: base.reports.slice(0, 1) },
  } satisfies Record<string, ReportsPulseData>;
}

function companyEdges() {
  const base = company('thu');
  return {
    'fifty rows, long names, negatives': {
      ...base,
      offYesterday: 30,
      numbers: Array.from({ length: 50 }, (_, i) => ({
        id: `n${i}`,
        who: longWho(i),
        area: `${i + 1}. ${LONG}`,
        label: LONG,
        value: i === 4 ? -3 : i * 7,
        unit: 'count' as const,
        previous: i,
        goodWhen: 'down' as const,
        target: i % 2 ? 0 : null,
        health: tones[i % 3] as Tone,
        line: LONG,
        week: EXEC_DAYS.map((_, k) => (k > 3 ? null : { health: tones[(i + k) % 3] as Tone, risk: i % 5 })),
      })),
      promises: Array.from({ length: 50 }, (_, i) => ({
        id: `p${i}`,
        text: `${i + 1}. ${LONG}`,
        owner: longWho(i),
        due: i % 7 === 0 ? null : base.today + (i - 20) * DAY,
        status: statuses[i % 4] as PromiseStatus,
        stake: i % 3 ? { value: i === 5 ? -4000 : i * 900, unit: 'money' as const } : null,
        moves: `n${i % 50}`,
        to: i % 2 ? LONG : undefined,
      })),
    },
    'all zero': {
      ...base,
      offYesterday: 0,
      numbers: base.numbers.map((n) => ({
        ...n,
        value: 0,
        previous: 0,
        health: 'neutral' as const,
        week: n.week.map((w) => (w ? { health: 'neutral' as const, risk: 0 } : null)),
      })),
      promises: [],
    },
    'one row': {
      ...base,
      offYesterday: null,
      numbers: base.numbers.slice(0, 1).map((n) => ({ ...n, previous: null, target: null })),
      promises: base.promises.slice(0, 1).map((p) => ({ ...p, moves: 'n-cfo', stake: null })),
    },
  } satisfies Record<string, CompanyPanelData>;
}

export const ceoData: PersonaData = {
  data: {
    'ceo.briefing': briefing,
    'ceo.promises': tracker,
    'ceo.owe': owe,
    'ceo.reports': reportsPulse,
    'ceo.company': company,
  },
  edges: {
    'ceo.briefing': briefingEdges,
    'ceo.promises': trackerEdges,
    'ceo.owe': oweEdges,
    'ceo.reports': reportsEdges,
    'ceo.company': companyEdges,
  },
};

/** Helpers a test reads, so it can state what the data must agree with. */
export const ceoFacts = { oneOnOnes, slotsOnDay, headline, areaState, offCount, SLOTS };
