// Read the world and the week as they stood on a morning. Every persona's data file builds its cards from these, so a
// figure two cards share is computed once. Pure: same day in, same answer out.
import type { PromiseStatus, Who } from 'jody-kit/exec';
import { DAY } from '../clock';
import { APPROVALS, designerIdOf, waitingOn, type ApprovalSeed } from './approvals';
import { streamFor } from '../helpers';
import {
  BOOKED_BEFORE_WEEK,
  BOOKED_BY_DAY,
  EXEC_DAYS,
  ONE_ON_ONE_MINUTES,
  ONE_ON_ONE_SLOTS,
  OVERDUE_LAST_WEEK,
  WEEK_DECISIONS,
  WEEK_EVENTS,
  WEEK_INCIDENTS,
  WEEK_INVOICES,
  WEEK_MEETINGS,
  WEEK_MESSAGES,
  WEEK_PROMISES,
  dayIndex,
  dayNow,
  dayOfMonth,
  dayStart,
  seen,
  slotStart,
  slotWeeks,
  type ExecDay,
  type OneOnOneSlot,
  type PromiseMoveKind,
  type WeekDecision,
  type WeekIncident,
  type WeekMeeting,
  type WeekMessage,
  type WeekPromise,
} from './week';
import {
  DEAL_STAGES,
  EXEC_SEED,
  EXEC_WORLD,
  STORY,
  execCustomer,
  jan,
  whoOf,
  type DealStage,
  type ExecDeal,
  type ExecProject,
} from './world';

// ---------------------------------------------------------------------------------------------- promises

/** A promise as it stands on a morning. */
export interface PromiseOnDay {
  id: string;
  text: string;
  owner: Who;
  ownerId: string;
  due: number;
  to?: string;
  status: PromiseStatus;
  /** Why it has that status, when the week says. */
  why?: string;
  /** The morning it reached that status. */
  since: ExecDay | 'before';
  moves: WeekPromise['moves'];
  madeIn?: string;
  /** The morning it first showed. */
  from: ExecDay | 'before';
}

/** Every promise a morning's board knows, with its status that morning. */
export function promisesOn(day: ExecDay): PromiseOnDay[] {
  return WEEK_PROMISES.filter((p) => seen(p.from, day)).map((p) => {
    const state = [...p.states].reverse().find((s) => seen(s.from, day)) ?? p.states[0]!;
    return {
      id: p.id,
      text: p.text,
      owner: whoOf(p.ownerId),
      ownerId: p.ownerId,
      // the last change that set a new date holds
      due: [...p.states].reverse().find((s) => s.due !== undefined && seen(s.from, day))?.due ?? p.due,
      to: p.to,
      status: state.status,
      why: state.why,
      since: state.from,
      moves: p.moves,
      madeIn: p.madeIn,
      from: p.from,
    };
  });
}

/** The promises a person made. */
export const promisesByOwner = (day: ExecDay, ownerId: string): PromiseOnDay[] =>
  promisesOn(day).filter((p) => p.ownerId === ownerId);

/** The promises made to someone (a customer's name, a person's name), as `to` names them. */
export const promisesTo = (day: ExecDay, to: string): PromiseOnDay[] => promisesOn(day).filter((p) => p.to === to);

/** The promises made to customers: those that move a customer (`moves` holds a `customer` with its id). */
export function customerPromises(day: ExecDay, customerId?: string): Array<PromiseOnDay & { customerId: string }> {
  return promisesOn(day).flatMap((p) => {
    const m = p.moves.find((x) => x.kind === 'customer' && x.ref && (!customerId || x.ref === customerId));
    return m ? [{ ...p, customerId: m.ref! }] : [];
  });
}

/** The promises due on a day of the week. */
export const promisesDueOn = (day: ExecDay, due: ExecDay): PromiseOnDay[] =>
  promisesOn(day).filter((p) => p.due >= dayStart(due) && p.due < dayStart(due) + DAY);

/** The promises that move a kind of thing (cash, revenue, a delivery), with the amount each moves. */
export function promisesMoving(
  day: ExecDay,
  kind: PromiseMoveKind,
): Array<PromiseOnDay & { amount: number; ref?: string }> {
  return promisesOn(day).flatMap((p) => {
    const m = p.moves.find((x) => x.kind === kind);
    return m ? [{ ...p, amount: m.amount ?? 0, ref: m.ref }] : [];
  });
}

/** Kept, open, at-risk and late counts of a list of promises. */
export function promiseCounts(list: readonly PromiseOnDay[]): Record<PromiseStatus, number> {
  const out: Record<PromiseStatus, number> = { open: 0, kept: 0, 'at-risk': 0, late: 0 };
  for (const p of list) out[p.status] += 1;
  return out;
}

// ---------------------------------------------------------------------------------------------- meetings, messages

/** The meetings of a day. */
export const meetingsOn = (day: ExecDay): WeekMeeting[] => WEEK_MEETINGS.filter((m) => m.day === day);
/** The meetings a person is in, on a day or all week. */
export const meetingsFor = (personId: string, day?: ExecDay): WeekMeeting[] =>
  WEEK_MEETINGS.filter((m) => m.attendees.includes(personId) && (!day || m.day === day));
/** The messages a morning's board knows, newest first. */
export const messagesOn = (day: ExecDay): WeekMessage[] =>
  WEEK_MESSAGES.filter((m) => seen(m.from, day)).sort((a, b) => b.at - a.at);
/** The decisions taken by a morning. */
export const decisionsOn = (day: ExecDay): WeekDecision[] => WEEK_DECISIONS.filter((d) => seen(d.from, day));
/** The incidents a morning's board knows. */
export const incidentsOn = (day: ExecDay): WeekIncident[] => WEEK_INCIDENTS.filter((i) => seen(i.from, day));

// ---------------------------------------------------------------------------------------------- approvals

/** A piece of work waiting for sign-off on a morning, with who sent it and how many whole days it has waited. */
export interface ApprovalOnDay extends ApprovalSeed {
  /** Person id of the designer who sent it. */
  designerId: string;
  /** Whole days since it was sent, as the head of design's approval card counts them. */
  waitedDays: number;
}

/** The work waiting for sign-off on a morning, oldest first; only what `approverId` has to sign off when given. */
export function approvalsWaitingOn(day: ExecDay, approverId?: string): ApprovalOnDay[] {
  const now = dayNow(day);
  return APPROVALS.filter((s) => waitingOn(s, day) && (!approverId || s.approver === approverId))
    .map((s) => ({
      ...s,
      designerId: designerIdOf(s),
      waitedDays: Math.max(0, Math.floor((now - s.submittedAt) / DAY)),
    }))
    .sort((a, b) => a.submittedAt - b.submittedAt);
}

// ---------------------------------------------------------------------------------------------- 1:1s

/** A person's standing 1:1 with their manager, or undefined (the chief executive has none). */
export const oneOnOneSlotOf = (reportId: string): OneOnOneSlot | undefined =>
  ONE_ON_ONE_SLOTS.find((s) => s.reportId === reportId);

/** Every 1:1 a person has with their manager that takes place (not cancelled), oldest first, epoch ms of the start. */
export function oneOnOneTimes(reportId: string): number[] {
  const s = oneOnOneSlotOf(reportId);
  return s ? slotWeeks(s).map((w) => slotStart(s, w)) : [];
}

/** The start of the last 1:1 a person had with their manager by a morning (it has ended), or null. */
export function lastOneOnOne(reportId: string, day: ExecDay): number | null {
  const now = dayNow(day);
  const done = oneOnOneTimes(reportId).filter((t) => t + ONE_ON_ONE_MINUTES * 60_000 <= now);
  return done.length ? done[done.length - 1]! : null;
}

/** The start of the next 1:1 a person has with their manager after a morning (or the one going on), or null. */
export function nextOneOnOne(reportId: string, day: ExecDay): number | null {
  const now = dayNow(day);
  return oneOnOneTimes(reportId).find((t) => t + ONE_ON_ONE_MINUTES * 60_000 > now) ?? null;
}

/** How often a person's 1:1 is meant to happen, in days (7 or 14), or null without one. */
export const oneOnOneCadence = (reportId: string): number | null => {
  const s = oneOnOneSlotOf(reportId);
  return s ? s.every * 7 : null;
};

/** A 1:1 of the week (Monday to Friday), with whether it has taken place by a morning. */
export interface WeekOneOnOne {
  reportId: string;
  managerId: string;
  day: ExecDay;
  start: number;
  end: number;
  /** It has ended by the morning asked about. */
  held: boolean;
}

/** The 1:1s that take place this week, in time order; `held` as of a morning (default Friday's). */
export function weekOneOnOnes(day: ExecDay = 'fri'): WeekOneOnOne[] {
  const now = dayNow(day);
  return ONE_ON_ONE_SLOTS.filter((s) => slotWeeks(s).includes(0))
    .map((s) => {
      const start = slotStart(s, 0);
      const end = start + ONE_ON_ONE_MINUTES * 60_000;
      return {
        reportId: s.reportId,
        managerId: s.managerId,
        day: EXEC_DAYS[s.weekday]!,
        start,
        end,
        held: end <= now,
      };
    })
    .sort((a, b) => a.start - b.start);
}

// ---------------------------------------------------------------------------------------------- deals, deliveries

/** A deal as it stands on a morning. */
export interface DealOnDay extends ExecDeal {
  /** Days since anyone touched it. */
  idleDays: number;
  /** The key deal while it is quiet. */
  stalled: boolean;
  owner: Who;
}

/** Every deal on a morning. The key deal goes quiet on Tuesday and is won from Thursday. */
export function dealsOn(day: ExecDay): DealOnDay[] {
  const now = dayNow(day);
  return EXEC_WORLD.deals.map((d) => {
    const key = d.id === WEEK_EVENTS.dealClosed.dealId;
    const won = key && seen(WEEK_EVENTS.dealClosed.from, day);
    const lastActivityAt = won ? WEEK_EVENTS.dealClosed.at : d.lastActivityAt;
    const stage: DealStage = won ? 'won' : d.stage;
    return {
      ...d,
      stage,
      lastActivityAt,
      idleDays: Math.max(0, Math.floor((now - lastActivityAt) / DAY)),
      stalled: key && !won && seen(WEEK_EVENTS.dealStalled.from, day),
      owner: whoOf(d.ownerId),
    };
  });
}

/** Deals grouped by stage, in pipeline order. */
export function dealsByStage(day: ExecDay): Array<{ stage: DealStage; deals: DealOnDay[]; value: number }> {
  const all = dealsOn(day);
  return DEAL_STAGES.map((stage) => {
    const deals = all.filter((d) => d.stage === stage);
    return { stage, deals, value: deals.reduce((a, d) => a + d.value, 0) };
  });
}

/** The key deal on a morning. */
export const keyDeal = (day: ExecDay): DealOnDay => dealsOn(day).find((d) => d.id === EXEC_WORLD.keys.deal)!;

/** A delivery as it stands on a morning. */
export interface ProjectOnDay extends ExecProject {
  /** Days it has moved out from its committed end. */
  slipDays: number;
  /** The end it was committed to at the start of the week. */
  committedEnd: number;
  owner: Who;
}

/** Every delivery on a morning. The key delivery moves out from Wednesday. */
export function projectsOn(day: ExecDay): ProjectOnDay[] {
  return EXEC_WORLD.projects.map((p) => {
    const slipped = p.id === WEEK_EVENTS.deliverySlip.projectId && seen(WEEK_EVENTS.deliverySlip.from, day);
    const slipDays = slipped ? WEEK_EVENTS.deliverySlip.days : 0;
    return { ...p, committedEnd: p.end, end: p.end + slipDays * DAY, slipDays, owner: whoOf(p.ownerId) };
  });
}

// ---------------------------------------------------------------------------------------------- spend

/** Noon Pacific on a day of January: the same calendar date in UTC (a chart axis) and in the company's own zone. */
export const noonOf = (monthDay: number): number => jan(monthDay) + 12 * 3_600_000;

/** The days of January up to a morning, oldest first: the 1st to the day before, whose bills are in. */
export function spendDays(day: ExecDay): number[] {
  return Array.from({ length: dayOfMonth(day) - 1 }, (_, i) => noonOf(i + 1));
}

/** What a category spent on a day of January (1 to 31). Seeded noise around its usual level, plus the spike. */
export function spendOnDay(categoryId: string, monthDay: number): number {
  const c = EXEC_WORLD.spendCategories.find((x) => x.id === categoryId);
  if (!c) return 0;
  const r = streamFor(EXEC_SEED, `spend:${categoryId}:${monthDay}`);
  // within 12% of normal either way, so a quiet category never leaves its band
  const base = Math.round((c.usualPerDay * (0.88 + r.next() * 0.24)) / 10) * 10;
  const spike = WEEK_EVENTS.spendSpike;
  if (categoryId === spike.categoryId && monthDay === spike.dayOfMonth) return spike.amount;
  return base;
}

/** The spend categories that are infrastructure: what the engineering chief's infra cost card reads. */
export const INFRA_SPEND_CATEGORIES: readonly string[] = ['cloud', 'ai'];

/**
 * Each category's spend by day, month to date, with its usual level and its top vendor. Pass `ids` for a cut of the
 * same figures (the engineering chief's infra card reads `INFRA_SPEND_CATEGORIES`), in that order.
 */
export function spendByCategory(
  day: ExecDay,
  ids?: readonly string[],
): Array<{
  id: string;
  label: string;
  daily: number[];
  usualPerDay: number;
  topVendor: { name: string; spent: number; usual: number };
}> {
  const days = spendDays(day);
  const cats = ids
    ? ids.flatMap((id) => EXEC_WORLD.spendCategories.filter((c) => c.id === id))
    : EXEC_WORLD.spendCategories;
  return cats.map((c) => {
    const daily = days.map((_, i) => spendOnDay(c.id, i + 1));
    const spent = daily.reduce((a, v) => a + v, 0);
    const spiked = c.id === WEEK_EVENTS.spendSpike.categoryId && seen(WEEK_EVENTS.spendSpike.from, day);
    // the spike is one vendor's bill: it all lands on the category's top vendor
    const vendorSpent = spiked
      ? Math.round((spent - WEEK_EVENTS.spendSpike.amount) * c.vendorShare) + WEEK_EVENTS.spendSpike.amount
      : Math.round(spent * c.vendorShare);
    return {
      id: c.id,
      label: c.label,
      daily,
      usualPerDay: c.usualPerDay,
      topVendor: { name: c.vendor, spent: vendorSpent, usual: Math.round(c.usualPerDay * days.length * c.vendorShare) },
    };
  });
}

// ---------------------------------------------------------------------------------------------- cash, burn, runway

/** Normal net outflow a day, from Monday's burn. */
const DAILY_OUT = Math.round(STORY.burnMonday / 30);

/** What changed cash or burn by a morning, in the order it happened. Each is a cause the runway card can name. */
export function runwayChanges(
  day: ExecDay,
): Array<{ id: string; label: string; burnDelta?: number; cashDelta?: number }> {
  const out: Array<{ id: string; label: string; burnDelta?: number; cashDelta?: number }> = [
    { id: 'baseline', label: 'A month of operating burn', cashDelta: STORY.cashMonday - STORY.lastMonth.cash },
    {
      id: 'efficiency',
      label: 'Lower cloud commitment since December',
      burnDelta: STORY.burnMonday - STORY.lastMonth.burn,
    },
  ];
  const spike = WEEK_EVENTS.spendSpike;
  const usual = EXEC_WORLD.spendCategories.find((c) => c.id === spike.categoryId)!.usualPerDay;
  if (seen(spike.from, day))
    out.push({ id: 'spike', label: 'Inference bill for one evaluation job', cashDelta: -(spike.amount - usual) });
  for (const d of decisionsOn(day)) out.push({ id: d.id, label: d.text, burnDelta: d.burnDelta });
  if (seen(WEEK_EVENTS.invoicePaid.from, day))
    out.push({
      id: 'invoice',
      label: `${execCustomer(EXEC_WORLD.keys.debtor).name} paid an overdue invoice`,
      cashDelta: WEEK_EVENTS.invoicePaid.amount,
    });
  if (seen(WEEK_EVENTS.dealClosed.from, day))
    out.push({ id: 'deal', label: `${keyDeal(day).name} signed`, burnDelta: -Math.round(STORY.dealValue / 12) });
  return out;
}

/** Cash in the bank on a morning: Monday's balance, less each day's outflow and the spike, plus what was collected. */
export function cashOn(day: ExecDay): number {
  const changes = runwayChanges(day).filter((c) => c.id !== 'baseline');
  return STORY.cashMonday - DAILY_OUT * dayIndex(day) + changes.reduce((a, c) => a + (c.cashDelta ?? 0), 0);
}

/** Net burn a month at a morning's commitments: Monday's burn plus every decision and deal since. */
export function burnOn(day: ExecDay): number {
  const changes = runwayChanges(day).filter((c) => c.id !== 'efficiency');
  return STORY.burnMonday + changes.reduce((a, c) => a + (c.burnDelta ?? 0), 0);
}

/** Months of cash on a morning. */
export const runwayOn = (day: ExecDay): number => cashOn(day) / burnOn(day);

// ---------------------------------------------------------------------------------------------- revenue

/** Every day of January, at noon Pacific. */
export const monthDays = (): number[] => Array.from({ length: STORY.monthDays }, (_, i) => noonOf(i + 1));

/** The plan, cumulative by day: the month's plan spread evenly. */
export const revenuePlan = (): number[] =>
  monthDays().map((_, i) => Math.round((STORY.monthPlan * (i + 1)) / STORY.monthDays));

/** Revenue booked by the end of each day of January, as far as a morning's board knows; `null` after that. */
export function revenueBooked(day: ExecDay): Array<number | null> {
  const r = streamFor(EXEC_SEED, 'revenue');
  const weights = Array.from({ length: 11 }, () => 0.7 + r.next() * 0.6);
  const total = weights.reduce((a, w) => a + w, 0);
  let acc = 0;
  const before = weights.map((w) => {
    acc += (w / total) * BOOKED_BEFORE_WEEK;
    return Math.round(acc);
  });
  before[10] = BOOKED_BEFORE_WEEK;
  const week = EXEC_DAYS.slice(0, dayIndex(day) + 1).map((d) => BOOKED_BY_DAY[d]);
  const known = [...before, ...week];
  return monthDays().map((_, i) => known[i] ?? null);
}

/** Booked revenue and the plan to date on a morning. */
export function revenueOn(day: ExecDay): { booked: number; planToDate: number; monthPlan: number; gap: number } {
  const booked = BOOKED_BY_DAY[day];
  const planToDate = revenuePlan()[dayOfMonth(day) - 1]!;
  return { booked, planToDate, monthPlan: STORY.monthPlan, gap: booked - planToDate };
}

// ---------------------------------------------------------------------------------------------- invoices

/** Open invoices on a morning (the paid ones are gone), with the customer's name and who chases it. */
export function invoicesOn(
  day: ExecDay,
): Array<{ id: string; customer: string; customerId: string; amount: number; dueAt: number; owner: Who }> {
  return WEEK_INVOICES.filter((v) => !v.paidFrom || !seen(v.paidFrom, day)).map((v) => ({
    id: v.id,
    customer: execCustomer(v.customerId).name,
    customerId: v.customerId,
    amount: v.amount,
    dueAt: v.dueAt,
    owner: whoOf('cfo-report-4'),
  }));
}

/** Total overdue the Friday before the week. */
export const overdueLastWeek = (): number => OVERDUE_LAST_WEEK;

/** The starts of the five days of the week, epoch ms. */
export const weekStarts = (): number[] => EXEC_DAYS.map(dayStart);

export { jan };
