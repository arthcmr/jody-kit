// Work waiting for sign-off: what the head of design sent to someone to approve, and since when. Shared, because the
// person who has to approve sees the same item, at the same age, on their own board: the chief executive's "What I owe"
// reads the brand refresh the head of design's "Awaiting approval" shows (selectors: `approvalsWaitingOn`).
import { DAY, HOUR, MINUTE } from '../clock';
import { dayStart, seen, type ExecDay } from './week';

/** A moment relative to Monday January 12 (Pacific): `off` days after it, then the hour and minute. */
const at = (off: number, hour: number, minute = 0): number =>
  dayStart('mon') + off * DAY + hour * HOUR + minute * MINUTE;

/** A piece of work sent for approval. */
export interface ApprovalSeed {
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

export const APPROVALS: ApprovalSeed[] = [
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

/** True when a piece of work is waiting for sign-off on a morning. */
export const waitingOn = (s: ApprovalSeed, day: ExecDay): boolean =>
  seen(s.from, day) && !(s.until && seen(s.until, day));

/** Person id of the designer who sent a piece of work. */
export const designerIdOf = (s: Pick<ApprovalSeed, 'designer'>): string => `design-report-${s.designer + 1}`;
