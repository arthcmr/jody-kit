// Card data for the chief marketing officer's four cards, for any day of the week. Shared figures come from the world
// and the week through the selectors: the paid spend is the "Paid marketing" category the finance chief's cards read,
// the pipeline is the deals the revenue chief's cards read, the promises are the week's. What only marketing needs
// (the customers each channel won, the daily funnel, the campaign plan) is generated here with the kit's seeded
// streams and tied to the week where it can be: the key deal is won through paid search, the paused channels are the
// two that got dear, the single sign-on launch kit slips with the delivery.
import type { execCmo } from 'jody-kit/exec';
import { DAY, HOUR } from '../../clock';
import { streamFor } from '../../helpers';
import {
  dealsOn,
  noonOf,
  projectsOn,
  promisesByOwner,
  promisesMoving,
  promisesOn,
  spendByCategory,
  spendOnDay,
  type PromiseOnDay,
} from '../selectors';
import { WEEK_EVENTS, dayIndex, dayNow, dayOfMonth, seen, type ExecDay } from '../week';
import { EXEC_SEED, EXEC_WORLD, STORY, execOf, whoOf, jan } from '../world';
import type { PersonaData } from './types';

type FunnelData = execCmo.FunnelData;
type CostPerCustomerData = execCmo.CostPerCustomerData;
type CampaignCalendarData = execCmo.CampaignCalendarData;
type PipelineContributionData = execCmo.PipelineContributionData;
type CmoPromise = execCmo.CmoPromise;
type ChannelWindow = execCmo.ChannelWindow;

const stream = (name: string) => streamFor(EXEC_SEED, `cmo:${name}`);
const label = (t: number): string =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(t);
const sum = (xs: readonly number[]): number => xs.reduce((a, v) => a + v, 0);

// ---------------------------------------------------------------------------------------------- paid channels

/** The paid channels and the share of the "Paid marketing" category each takes. The two that get dear are paused on Thursday. */
const PAID = [
  { id: 'paid-search', label: 'Paid search', share: 0.3 },
  { id: 'paid-social', label: 'Paid social', share: 0.2 },
  { id: 'newsletters', label: 'Sponsored newsletters', share: 0.28 },
  { id: 'retargeting', label: 'Display retargeting', share: 0.22 },
] as const;
const PAUSED_IDS: readonly string[] = ['newsletters', 'retargeting'];
/** The marketing review decides on Thursday, so Friday's board is the first that shows them paused. */
const PAUSED_FROM: ExecDay = 'fri';
/** January's cost per customer the plan allows. */
const COST_TARGET = 15_000;
/** Share of the open pipeline the plan wants marketing to source. */
const TARGET_SHARE = 40;
const WINDOW = 28;

const splitCache = new Map<number, Record<string, number>>();
/** What each paid channel spent on a day of January (day 1 is January 1; zero and below reach back into December). */
function paidSplit(k: number): Record<string, number> {
  const hit = splitCache.get(k);
  if (hit) return hit;
  const total = spendOnDay('marketing', k);
  const r = stream(`split:${k}`);
  const w = PAID.map((c) => c.share * (0.9 + r.next() * 0.2));
  const all = sum(w);
  const units = Math.round(total / 10);
  const raw = w.map((x) => (x / all) * units);
  const alloc = raw.map(Math.floor);
  let left = units - sum(alloc);
  [...raw.keys()]
    .sort((a, b) => raw[b]! - Math.floor(raw[b]!) - (raw[a]! - Math.floor(raw[a]!)))
    .forEach((i) => {
      if (left > 0) {
        alloc[i] = alloc[i]! + 1;
        left -= 1;
      }
    });
  const out = Object.fromEntries(PAID.map((c, i) => [c.id, alloc[i]! * 10]));
  splitCache.set(k, out);
  return out;
}
const spendIn = (channel: string, from: number, to: number): number => {
  let t = 0;
  for (let k = from; k <= to; k += 1) t += paidSplit(k)[channel] ?? 0;
  return t;
};

// ---------------------------------------------------------------------------------------------- customers won

/** A new customer marketing brought in. */
interface Win {
  id: string;
  customer: string;
  /** Day of January it was won (zero and below: December and before). */
  k: number;
  channel: string;
  value: number;
}

/**
 * The customers of the last three months, by the day they were won and the channel that sourced them. The two months
 * before the week are laid out by hand so the story reads: the two dear channels each lose a win out of the 28-day
 * window on a given day (Tuesday, Wednesday), and the key deal is won through paid search on Wednesday.
 */
const HAND: ReadonlyArray<[number, string]> = [
  // the 28 days before Monday's board
  [-16, 'newsletters'],
  [-15, 'retargeting'],
  [-12, 'events'],
  [-10, 'paid-search'],
  [-7, 'webinars'],
  [-6, 'paid-social'],
  [-3, 'events'],
  [-2, 'paid-search'],
  [0, 'content'],
  [3, 'newsletters'],
  [5, 'paid-social'],
  [6, 'retargeting'],
  [8, 'paid-search'],
  [10, 'webinars'],
  // the 28 days before that
  [-44, 'content'],
  [-41, 'events'],
  [-40, 'paid-search'],
  [-38, 'paid-social'],
  [-36, 'retargeting'],
  [-35, 'newsletters'],
  [-33, 'events'],
  [-31, 'webinars'],
  [-30, 'paid-search'],
  [-28, 'paid-social'],
  [-26, 'retargeting'],
  [-24, 'newsletters'],
  [-21, 'paid-search'],
  [-19, 'content'],
];

const NAME_A = [
  'Larkspur',
  'Ironbark',
  'Northgate',
  'Saffron',
  'Halden',
  'Verity',
  'Cobalt',
  'Juniper',
  'Ridgeway',
  'Linden',
  'Tamarack',
  'Willowmere',
  'Glenrock',
  'Ashford',
  'Redfern',
  'Sundial',
  'Marlow',
  'Quarry Bend',
  'Stonecrop',
  'Evenfall',
  'Kingfisher',
  'Bramble',
];
const NAME_B = [
  'Dental',
  'Freight',
  'Foods',
  'Analytics',
  'Works',
  'Health',
  'Capital',
  'Studio',
  'Systems',
  'Partners',
  'Mutual',
  'Supply',
  'Learning',
  'Energy',
];

function buildWins(): Win[] {
  const r = stream('wins');
  const names = new Set<string>();
  const used = new Set([
    EXEC_WORLD.company.name,
    ...EXEC_WORLD.customers.map((c) => c.name),
    ...EXEC_WORLD.deals.map((x) => x.name),
  ]);
  const name = (): string => {
    for (;;) {
      const n = `${r.pick(NAME_A)} ${r.pick(NAME_B)}`;
      if (!names.has(n) && !used.has(n)) {
        names.add(n);
        return n;
      }
    }
  };
  const value = (): number => r.int(5, 22) * 5000;
  const out: Win[] = HAND.map(([k, channel], i) => ({
    id: `win-${i + 1}`,
    customer: name(),
    k,
    channel,
    value: value(),
  }));
  // the quarter before: about three a week, spread over the channels
  const weights: Array<[string, number]> = [
    ['paid-search', 0.25],
    ['paid-social', 0.15],
    ['newsletters', 0.13],
    ['retargeting', 0.1],
    ['events', 0.14],
    ['webinars', 0.11],
    ['content', 0.12],
  ];
  for (let k = -80; k <= -45; k += 1) {
    if (r.next() > 0.36) continue;
    let x = r.next();
    const channel = weights.find(([, w]) => (x -= w) <= 0)?.[0] ?? 'content';
    out.push({ id: `win-q-${k}`, customer: name(), k, channel, value: value() });
  }
  return out.sort((a, b) => a.k - b.k || a.id.localeCompare(b.id));
}

/** The day of January a time falls on (zero and below: December and before). */
const kOf = (t: number): number => Math.floor((t - jan(0)) / DAY);
/** True for a source marketing counts as its own. */
const isMarketing = (source: string): boolean => SOURCES.some((x) => x.id === source && x.marketing);

/**
 * The world's deals that marketing sourced and that were won by a morning, as wins: a cut of `dealsOn`, so the key deal
 * the sales chief closes on Wednesday evening is the same customer, at the same value, in the funnel and in cost per
 * customer.
 */
function dealWins(day: ExecDay): Win[] {
  return dealsOn(day)
    .filter((x) => x.stage === 'won' && isMarketing(x.source))
    .map((x) => ({
      id: x.id,
      customer: x.name,
      k: kOf(x.id === WEEK_EVENTS.dealClosed.dealId ? WEEK_EVENTS.dealClosed.at : x.lastActivityAt),
      channel: x.source,
      value: x.value,
    }));
}

/** The world's deals that marketing sourced and that became opportunities between two days of January (inclusive). */
function dealOpportunities(day: ExecDay, from: number, to: number) {
  return dealsOn(day).filter((x) => isMarketing(x.source) && kOf(x.createdAt) >= from && kOf(x.createdAt) <= to);
}

/** The smaller customers marketing won by itself (self-serve and inside sales): not deals of the sales pipeline. */
const WINS: Win[] = buildWins();
/** Every marketing win a morning's board knows: the smaller ones and the pipeline deals marketing sourced. */
const winsOn = (day: ExecDay): Win[] =>
  [...WINS, ...dealWins(day)].sort((a, b) => a.k - b.k || a.id.localeCompare(b.id));
const winsIn = (day: ExecDay, from: number, to: number, channel?: string): Win[] =>
  winsOn(day).filter((w) => w.k >= from && w.k <= to && (!channel || w.channel === channel));

/** Customers won through marketing in the last `n` days up to a morning (the marketing-sourced customers). */
export const customersIn = (day: ExecDay, n: number, back = 0): number => {
  const m = dayOfMonth(day) - back;
  return winsIn(day, m - n, m - 1).length;
};

// ---------------------------------------------------------------------------------------------- promises

/** What a promise is worth, when the week does not say. */
const STAKES: Record<string, Pick<CmoPromise, 'stake' | 'stakeUnit' | 'stakeLabel'>> = {
  'p-pricing-page': { stake: 14, stakeUnit: 'count', stakeLabel: 'more leads a week' },
  'p-ad-cut': { stake: STORY.adCut, stakeUnit: 'money', stakeLabel: 'less paid spend' },
  'p-deal': { stake: STORY.dealValue, stakeUnit: 'money', stakeLabel: 'first-year value' },
};

function asPromise(p: PromiseOnDay, amount?: number): CmoPromise {
  const stake = STAKES[p.id];
  return {
    id: p.id,
    text: p.text,
    owner: p.owner,
    due: p.due,
    status: p.status,
    to: p.to,
    ...(stake ?? {}),
    ...(p.id === 'p-deal' && amount !== undefined ? { stake: amount } : {}),
  };
}

const dedupe = (list: CmoPromise[]): CmoPromise[] => [...new Map(list.map((p) => [p.id, p])).values()];
/** The revenue-moving promises about the key deal. */
const keyDealPromises = (day: ExecDay): CmoPromise[] =>
  promisesMoving(day, 'revenue')
    .filter((p) => p.ref === EXEC_WORLD.keys.deal)
    .map((p) => asPromise(p, p.amount));

// ---------------------------------------------------------------------------------------------- weekly funnel

/** Names of the stages, top first. */
const STAGES = [
  ['visitors', 'Visitors'],
  ['leads', 'Leads'],
  ['opportunities', 'Opportunities'],
  ['customers', 'Customers'],
] as const;

/** Webinars and what they add: [day, extra leads]. A pricing webinar on Tuesday January 6 and a product one in December. */
const WEBINAR_LEADS: ReadonlyArray<[number, number]> = [
  [-23, 14],
  [-22, 30],
  [-21, 12],
  [5, 18],
  [6, 40],
  [7, 16],
];

const flowCache = new Map<number, { visitors: number; leads: number; opps: number }>();
/** One day of the funnel above the customers: visitors, leads, and the opportunities sales accepted. */
function flow(k: number): { visitors: number; leads: number; opps: number } {
  const hit = flowCache.get(k);
  if (hit) return hit;
  const r = stream(`flow:${k}`);
  const weekday = (((k - 12) % 7) + 7) % 7;
  const weekend = weekday >= 5;
  // the holidays: a quiet fortnight, December 23 to January 1
  const hol = k >= -8 && k <= 1 ? 0.8 : 1;
  const visitors = Math.round(1500 * (weekend ? 0.38 : 1) * hol * (0.93 + r.next() * 0.14));
  const extra = WEBINAR_LEADS.find(([d]) => d === k)?.[1] ?? 0;
  const leads = Math.round(visitors * (weekend ? 0.014 : 0.0195) * (0.92 + r.next() * 0.16)) + extra;
  // sales accepts about one lead in thirteen, a few days after it arrives
  const earlier = k - 5 < -60 ? 0 : (flowCache.get(k - 5) ?? flow(k - 5)).leads;
  const opps = Math.round(earlier * 0.075 * (0.8 + r.next() * 0.4));
  const out = { visitors, leads, opps };
  flowCache.set(k, out);
  return out;
}
const flowIn = (from: number, to: number) => {
  let visitors = 0;
  let leads = 0;
  let opps = 0;
  for (let k = from; k <= to; k += 1) {
    const f = flow(k);
    visitors += f.visitors;
    leads += f.leads;
    opps += f.opps;
  }
  return { visitors, leads, opps };
};
/**
 * Visitors, leads, opportunities and customers between two days of January. The last two stages hold the world's
 * marketing-sourced deals (`dealsOn`) opened or won in those days, on top of the smaller self-serve flow.
 */
const stageCounts = (day: ExecDay, from: number, to: number): number[] => {
  const f = flowIn(from, to);
  return [f.visitors, f.leads, f.opps + dealOpportunities(day, from, to).length, winsIn(day, from, to).length];
};

function funnel(day: ExecDay): FunnelData {
  const m = dayOfMonth(day);
  const now = stageCounts(day, m - 7, m - 1);
  const before = stageCounts(day, m - 14, m - 8);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = m - 1 - 7 * (7 - i);
    return { label: label(noonOf(end)), end: noonOf(end), counts: stageCounts(day, end - 6, end) };
  });
  const first = noonOf(m - 56);
  return {
    today: dayNow(day),
    periodDays: 7,
    currency: STORY.currency,
    stages: STAGES.map(([id, name], i) => ({ id, label: name, count: now[i]!, previous: before[i]! })),
    weeks,
    moments: [
      { id: 'webinar-jan', at: noonOf(6), label: 'Pricing webinar' },
      { id: 'webinar-dec', at: noonOf(-22), label: 'Product webinar' },
    ].filter((x) => x.at >= first && x.at <= dayNow(day)),
    promises: dedupe([...promisesByOwner(day, execOf('cmo').id).map((p) => asPromise(p)), ...keyDealPromises(day)]),
  };
}

// ---------------------------------------------------------------------------------------------- cost per customer

const windowOf = (day: ExecDay, endK: number): ChannelWindow[] =>
  PAID.map((c) => ({
    channel: c.id,
    spend: spendIn(c.id, endK - WINDOW + 1, endK),
    customers: winsIn(day, endK - WINDOW + 1, endK, c.id).length,
  }));

function cac(day: ExecDay): CostPerCustomerData {
  const m = dayOfMonth(day);
  const paused = seen(PAUSED_FROM, day);
  const marketing = EXEC_WORLD.spendCategories.find((c) => c.id === 'marketing')!;
  const usual = marketing.usualPerDay * STORY.monthDays;
  return {
    currency: STORY.currency,
    today: dayNow(day),
    windowDays: WINDOW,
    target: COST_TARGET,
    channels: PAID.map((c) => {
      const last = winsIn(day, -200, m - 1, c.id).pop();
      return {
        id: c.id,
        label: c.label,
        paused: paused && PAUSED_IDS.includes(c.id),
        pausedAt: paused && PAUSED_IDS.includes(c.id) ? jan(15) + 16 * HOUR + 45 * 60_000 : null,
        lastWinAt: last ? noonOf(last.k) : null,
      };
    }),
    windows: Array.from({ length: 8 }, (_, i) => {
      const end = m - 1 - 7 * (7 - i);
      return { label: label(noonOf(end)), end: noonOf(end), by: windowOf(day, end) };
    }),
    previous: windowOf(day, m - 1 - WINDOW),
    month: {
      days: m - 1,
      daysInMonth: STORY.monthDays,
      usual,
      cap: usual - STORY.adCut,
      spent: PAID.map((c) => ({ channel: c.id, spent: spendIn(c.id, 1, m - 1) })),
    },
    promises: dedupe([
      ...promisesMoving(day, 'cost')
        .filter((p) => p.ref === 'marketing')
        .map((p) => asPromise(p)),
      ...keyDealPromises(day),
    ]),
  };
}

// ---------------------------------------------------------------------------------------------- campaign calendar

interface PlanItem {
  id: string;
  name: string;
  /** Day of January it goes live. */
  k: number;
  owner: string;
  channel: string;
  /** The week's promise that decides its status, when there is one. */
  promise?: string;
  /** The channel it runs on, when it is one of the paid ones. */
  paid?: string;
  /** True when it depends on the delivery that slips. */
  needsDelivery?: boolean;
}

const PLAN: PlanItem[] = [
  {
    id: 'c-pricing',
    name: 'Pricing page refresh',
    k: 15,
    owner: 'exec-cmo',
    channel: 'Website',
    promise: 'p-pricing-page',
  },
  { id: 'c-cut', name: 'Paid spend cut in place', k: 16, owner: 'cmo-report-1', channel: 'Paid', promise: 'p-ad-cut' },
  {
    id: 'c-deck',
    name: 'New sales deck goes to the field',
    k: 19,
    owner: 'cmo-report-3',
    channel: 'Sales',
    promise: 'p-deck',
  },
  { id: 'c-webinar', name: 'Customer webinar on audit logs', k: 20, owner: 'cmo-report-4', channel: 'Webinar' },
  { id: 'c-update', name: 'January product update email', k: 21, owner: 'cmo-report-3', channel: 'Email' },
  {
    id: 'c-newsletter',
    name: 'Sponsored newsletter issue',
    k: 22,
    owner: 'cmo-report-1',
    channel: 'Paid',
    paid: 'newsletters',
  },
  { id: 'c-story', name: 'Customer story: Larkspur Dental', k: 23, owner: 'cmo-report-2', channel: 'Content' },
  { id: 'c-booth', name: 'Trade show booth opens', k: 26, owner: 'cmo-report-4', channel: 'Event' },
  {
    id: 'c-sso',
    name: 'Single sign-on launch kit to sales',
    k: 27,
    owner: 'cmo-report-3',
    channel: 'Launch',
    needsDelivery: true,
  },
  { id: 'c-dinner', name: 'Customer dinner in Chicago', k: 29, owner: 'cmo-report-4', channel: 'Event' },
  { id: 'c-survey', name: 'Brand survey goes out', k: 30, owner: 'cmo-report-2', channel: 'Survey' },
];

function calendar(day: ExecDay): CampaignCalendarData {
  const slip = projectsOn(day).find((p) => p.id === EXEC_WORLD.keys.project)!.slipDays;
  const promises = promisesOn(day);
  return {
    today: dayNow(day),
    horizonDays: 14,
    items: PLAN.map((x) => {
      const at = noonOf(x.k);
      let status: CampaignCalendarData['items'][number]['status'] = 'ready';
      let note: string | undefined;
      const p = x.promise ? promises.find((q) => q.id === x.promise) : undefined;
      if (p) {
        if (p.status === 'late') [status, note] = ['late', p.why];
        else if (p.status === 'at-risk') [status, note] = ['risk', p.why];
        else if (p.status === 'kept' && at <= dayNow(day)) status = 'live';
      }
      if (x.needsDelivery && slip > 0)
        [status, note] = ['risk', `The delivery moved out ${slip} days, so the kit has no final screens`];
      if (x.paid && seen(PAUSED_FROM, day) && PAUSED_IDS.includes(x.paid))
        [status, note] = ['risk', 'The channel was paused on Thursday: cancel the issue or move it'];
      return {
        id: x.id,
        name: x.name,
        at,
        owner: whoOf(x.owner),
        channel: x.channel,
        status,
        ...(note ? { note } : {}),
      };
    }),
    promises: dedupe([
      ...promisesByOwner(day, execOf('cmo').id).map((q) => asPromise(q)),
      ...promises.filter((q) => q.id === 'p-deck' || q.id === 'p-sso-a').map((q) => asPromise(q)),
    ]),
  };
}

// ---------------------------------------------------------------------------------------------- pipeline contribution

const SOURCES: PipelineContributionData['sources'] = [
  { id: 'paid-search', label: 'Paid search', marketing: true },
  { id: 'content', label: 'Content', marketing: true },
  { id: 'webinars', label: 'Webinars', marketing: true },
  { id: 'events', label: 'Events', marketing: true },
  { id: 'outbound', label: 'Outbound', marketing: false },
  { id: 'partners', label: 'Partners', marketing: false },
  { id: 'customer-success', label: 'Customer success', marketing: false },
  { id: 'referrals', label: 'Referrals', marketing: false },
];
const STAGE_NAMES: Record<string, string> = {
  discovery: 'Discovery',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  verbal: 'Verbal',
};
const sourceOf = (dealId: string): string => EXEC_WORLD.deals.find((x) => x.id === dealId)?.source ?? 'outbound';

/** The open pipeline at the end of each of the five months before, and the share marketing sourced of it. */
const MONTHS: ReadonlyArray<[string, number, number, number, number]> = [
  ['Aug', 2025, 7, 640_000, 0.37],
  ['Sep', 2025, 8, 722_000, 0.4],
  ['Oct', 2025, 9, 806_000, 0.44],
  ['Nov', 2025, 10, 912_000, 0.43],
  ['Dec', 2025, 11, 948_000, 0.41],
];

function pipeline(day: ExecDay): PipelineContributionData {
  const all = dealsOn(day);
  const open = all.filter((x) => STAGE_NAMES[x.stage]);
  return {
    currency: STORY.currency,
    today: dayNow(day),
    targetShare: TARGET_SHARE,
    sources: SOURCES,
    stages: Object.values(STAGE_NAMES),
    deals: open.map((x) => ({
      id: x.id,
      name: x.name,
      value: x.value,
      stage: STAGE_NAMES[x.stage]!,
      owner: x.owner,
      closeAt: x.closeAt,
      ...(x.stalled ? { stalled: true } : {}),
      source: sourceOf(x.id),
    })),
    won: all
      .filter((x) => x.stage === 'won')
      .map((x) => ({ id: x.id, name: x.name, value: x.value, source: sourceOf(x.id), at: WEEK_EVENTS.dealClosed.at })),
    history: MONTHS.map(([name, y, mo, total, share]) => ({
      label: name,
      at: Date.UTC(y, mo + 1, 0, 20),
      total,
      sourced: Math.round((total * share) / 1000) * 1000,
    })),
    promises: dedupe([
      ...promisesMoving(day, 'revenue')
        .filter((p) => EXEC_WORLD.deals.some((x) => x.id === p.ref) && sourceOf(p.ref!) !== 'outbound')
        .map((p) => asPromise(p, p.amount)),
      ...promisesByOwner(day, execOf('cmo').id)
        .filter((p) => p.id === 'p-pricing-page')
        .map((p) => asPromise(p)),
    ]),
  };
}

// ---------------------------------------------------------------------------------------------- edge cases

const LONG =
  'A very long name that goes on well past the width of any card, to prove that text wraps or truncates with a tooltip and never spills out of its row';
const longWho = (id: string) => ({
  ...whoOf(id),
  id: `edge-${id}`,
  name: `${whoOf(id).name} of the Department of Extraordinarily Long Titles and Names`,
});
const STATUSES = ['late', 'at-risk', 'open', 'kept'] as const;
const manyPromises = (today: number): CmoPromise[] =>
  Array.from({ length: 50 }, (_, i) => ({
    id: `edge-p${i}`,
    text: `${i + 1}. ${LONG}`,
    owner: i % 3 ? whoOf('exec-cmo') : longWho('exec-cmo'),
    due: i % 7 === 0 ? null : today + (i - 20) * DAY,
    status: STATUSES[i % 4]!,
    to: i % 2 ? LONG : undefined,
    ...(i % 5 === 0
      ? { stake: i === 5 ? -9000 : i * 4000, stakeUnit: 'money' as const }
      : { stake: i, stakeUnit: 'count' as const }),
    stakeLabel: 'at stake',
  }));
const onePromise = (): CmoPromise[] => [
  { id: 'edge-only', text: 'One promise', owner: whoOf('exec-cmo'), due: null, status: 'open' },
];

const cmoDataFile: PersonaData = {
  data: {
    'cmo.funnel': funnel,
    'cmo.cac': cac,
    'cmo.calendar': calendar,
    'cmo.pipeline': pipeline,
  },
  edges: {
    'cmo.funnel': () => {
      const base = funnel('thu');
      return {
        'fifty promises, long names, twelve weeks': {
          ...base,
          stages: base.stages.map((s, i) => ({ ...s, label: i === 1 ? LONG : s.label })),
          weeks: Array.from({ length: 12 }, (_, i) => ({
            label: `Wk ${i + 1}`,
            end: base.today - (12 - i) * 7 * DAY,
            counts: base.stages.map((_, k) => Math.max(0, 3000 / (k + 1) ** 2 - i * 40 * (k + 1))),
          })),
          moments: Array.from({ length: 5 }, (_, i) => ({ id: `m${i}`, at: base.today - i * 9 * DAY, label: LONG })),
          promises: manyPromises(base.today),
        },
        'all zero': {
          ...base,
          stages: base.stages.map((s) => ({ ...s, count: 0, previous: 0 })),
          weeks: base.weeks.map((w) => ({ ...w, counts: w.counts.map(() => 0) })),
          promises: [],
        },
        'one stage, no history': {
          ...base,
          stages: [{ id: 'visitors', label: 'Visitors', count: 120, previous: null }],
          weeks: [{ label: 'Jan 11', end: base.today, counts: [120] }],
          moments: [],
          promises: onePromise(),
        },
        'collapse, with a customer count that fell': {
          ...base,
          stages: base.stages.map((s) => ({ ...s, count: Math.round(s.count * 0.4), previous: s.count * 2 })),
        },
      } satisfies Record<string, FunnelData>;
    },
    'cmo.cac': () => {
      const base = cac('thu');
      const many = Array.from({ length: 50 }, (_, i) => ({
        id: `ch${i}`,
        label: `${i + 1}. ${LONG}`,
        paused: i % 9 === 0,
        lastWinAt: i % 4 ? base.today - i * DAY : null,
      }));
      const by = (f: (i: number) => [number, number]): ChannelWindow[] =>
        many.map((c, i) => ({ channel: c.id, spend: f(i)[0], customers: f(i)[1] }));
      return {
        'fifty channels, long names, negatives': {
          ...base,
          channels: many,
          windows: base.windows.map((w, k) => ({
            ...w,
            by: by((i) => [i === 3 ? -4000 : 2000 + i * 900 + k * 100, i % 6 === 0 ? 0 : (i % 5) + 1]),
          })),
          previous: by((i) => [1800 + i * 700, (i % 4) + 1]),
          month: { ...base.month, spent: many.map((c, i) => ({ channel: c.id, spent: i === 2 ? -500 : i * 800 })) },
          promises: manyPromises(base.today),
        },
        'all zero': {
          ...base,
          windows: base.windows.map((w) => ({ ...w, by: w.by.map((b) => ({ ...b, spend: 0, customers: 0 })) })),
          previous: base.previous.map((b) => ({ ...b, spend: 0, customers: 0 })),
          month: { ...base.month, days: 0, cap: 0, usual: 0, spent: base.month.spent.map((s) => ({ ...s, spent: 0 })) },
          promises: [],
        },
        'one channel, no history': {
          ...base,
          channels: [{ id: 'only', label: 'Only channel' }],
          windows: [{ label: 'Jan 11', end: base.today, by: [{ channel: 'only', spend: 9000, customers: 1 }] }],
          previous: [],
          month: { ...base.month, spent: [{ channel: 'only', spent: 9000 }] },
          promises: onePromise(),
        },
        'spend with no customers': {
          ...base,
          windows: base.windows.map((w) => ({ ...w, by: w.by.map((b) => ({ ...b, customers: 0 })) })),
        },
      } satisfies Record<string, CostPerCustomerData>;
    },
    'cmo.calendar': () => {
      const base = calendar('thu');
      const statuses = ['ready', 'risk', 'late', 'live'] as const;
      return {
        'fifty items, long names': {
          ...base,
          items: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-${i}`,
            name: `${i + 1}. ${LONG}`,
            at: noonOf(15 + (i % 14)),
            owner: i % 3 ? whoOf('cmo-report-1') : longWho('cmo-report-2'),
            channel: i % 2 ? 'Email' : LONG.slice(0, 60),
            status: statuses[i % 4]!,
            ...(i % 5 === 0 ? { note: LONG } : {}),
          })),
          promises: manyPromises(base.today),
        },
        'nothing planned': { ...base, items: [], promises: [] },
        'one item': { ...base, items: base.items.slice(0, 1), promises: onePromise() },
        'everything late': { ...base, items: base.items.map((i) => ({ ...i, status: 'late' as const })) },
      } satisfies Record<string, CampaignCalendarData>;
    },
    'cmo.pipeline': () => {
      const base = pipeline('mon');
      return {
        'fifty deals, long names, negatives': {
          ...base,
          deals: Array.from({ length: 50 }, (_, i) => ({
            id: `edge-d${i}`,
            name: `${i + 1}. ${LONG}`,
            value: i === 4 ? -12_000 : 8000 + i * 3500,
            stage: base.stages[i % base.stages.length]!,
            owner: i % 3 ? whoOf('cro-report-1') : longWho('cro-report-2'),
            closeAt: base.today + (i - 10) * DAY,
            ...(i % 6 === 0 ? { stalled: true } : {}),
            source: SOURCES[i % SOURCES.length]!.id,
          })),
          won: [{ id: 'edge-w', name: LONG, value: 1_000_000, source: 'events', at: base.today - DAY }],
          promises: manyPromises(base.today),
        },
        'all zero': { ...base, deals: base.deals.map((x) => ({ ...x, value: 0 })), won: [], promises: [] },
        'one deal': { ...base, deals: base.deals.slice(0, 1), won: [], history: [], promises: onePromise() },
        'no marketing source': { ...base, deals: base.deals.map((x) => ({ ...x, source: 'outbound' })) },
      } satisfies Record<string, PipelineContributionData>;
    },
  },
};

export const cmoData: PersonaData = cmoDataFile;

/** Everything a test needs to check a card against the shared world: the same figures, without redoing the derivation. */
export const cmoFacts = {
  paidChannels: PAID,
  pausedChannels: PAUSED_IDS,
  costTarget: COST_TARGET,
  targetShare: TARGET_SHARE,
  /** The smaller wins marketing made by itself, without the pipeline deals. */
  wins: WINS,
  /** Every marketing win a morning knows: the smaller ones and the marketing-sourced deals won (a cut of `dealsOn`). */
  winsOn,
  /** The marketing-sourced deals of the world opened between two days of January, as a morning knows them. */
  dealOpportunities,
  dealWins,
  /** Where each deal of the world came from, in the world's order. A function, so importing this module computes nothing. */
  dealSources: () => EXEC_WORLD.deals.map((x) => x.source),
  /** Paid spend by channel from January 1 to the day before a morning: the "Paid marketing" category of the spend source. */
  paidSpendToDate: (day: ExecDay): number => sum(PAID.map((c) => spendIn(c.id, 1, dayOfMonth(day) - 1))),
  /** The same figure as the finance chief's spend card reads it. */
  marketingCategoryToDate: (day: ExecDay): number => sum(spendByCategory(day).find((c) => c.id === 'marketing')!.daily),
  dayIndex,
};
