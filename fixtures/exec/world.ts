// The invented company behind the executive cards: who works there, who it sells to, what it is building, what it
// spends on and what is in the bank. Names come from the kit's seeded name and company banks; nothing is real. The few
// numbers the week's story turns on are named constants (STORY), so every card that shows one reads the same value.
import type { PersonaId, Who } from 'jody-kit/exec';
import { COMPANIES, type CompanyFixture } from '../companies';
import { DAY, januaryDay } from '../clock';
import { pickMany, slugify, streamFor } from '../helpers';
import { FIRST_NAMES, LAST_NAMES } from '../people';

/** Seed of the executive world. Change it and every name changes; the story's numbers do not. */
export const EXEC_SEED = 'exec-world';

const rng = (name: string) => streamFor(EXEC_SEED, name);
/** Midnight Pacific of a day counted from January 1 2026 (0 and below reach back into 2025). */
export const jan = (day: number): number => januaryDay(1) + (day - 1) * DAY;

// ---------------------------------------------------------------------------------------------- people

/** A person at the company. */
export interface ExecPerson extends Who {
  /** Set on the eight executives. */
  persona?: PersonaId;
  /** Long job title ("Chief financial officer"). `role` is the short one ("CFO"). */
  title: string;
  /** Id of the person they report to. */
  managerId?: string;
  /** Team name. */
  team: string;
  /** Always at example.com. */
  email: string;
}

const EXEC_ROLES: ReadonlyArray<[PersonaId, string, string, string]> = [
  ['ceo', 'CEO', 'Chief executive', 'Leadership'],
  ['cfo', 'CFO', 'Chief financial officer', 'Finance'],
  ['cro', 'CRO', 'Chief revenue officer', 'Sales'],
  ['cto', 'CTO', 'Chief technology officer', 'Engineering'],
  ['cpo', 'CPO', 'Chief product officer', 'Product'],
  ['cmo', 'CMO', 'Chief marketing officer', 'Marketing'],
  ['design', 'Head of design', 'Head of design and brand', 'Design'],
  ['people', 'Head of people', 'Head of people', 'People'],
];

const REPORT_TITLES: Record<PersonaId, readonly string[]> = {
  ceo: ['Chief of staff'],
  cfo: ['Controller', 'Planning and analysis lead', 'Revenue operations lead', 'Accounts receivable lead'],
  cro: ['Account executive', 'Account executive', 'Account executive', 'Customer success lead'],
  cto: ['Engineering manager', 'Engineering manager', 'Staff engineer', 'Reliability lead'],
  cpo: ['Product manager', 'Product manager', 'User researcher', 'Product analyst'],
  cmo: ['Demand generation lead', 'Content lead', 'Product marketing lead', 'Events lead'],
  design: ['Product designer', 'Product designer', 'Brand designer', 'Design operations lead'],
  people: ['Recruiter', 'Recruiter', 'People partner', 'People operations lead'],
};

function buildPeople(): ExecPerson[] {
  const r = rng('people');
  const firsts = pickMany(r, FIRST_NAMES, 40);
  const lasts = pickMany(r, LAST_NAMES, 40);
  const make = (i: number, id: string, role: string, title: string, team: string): ExecPerson => {
    const name = `${firsts[i]} ${lasts[i]}`;
    return { id, name, role, title, team, email: `${slugify(name).replace(/-/g, '.')}@example.com` };
  };
  const out: ExecPerson[] = [];
  EXEC_ROLES.forEach(([persona, role, title, team], i) => {
    out.push({
      ...make(i, `exec-${persona}`, role, title, team),
      persona,
      managerId: persona === 'ceo' ? undefined : 'exec-ceo',
    });
  });
  let n = EXEC_ROLES.length;
  for (const [persona, , , team] of EXEC_ROLES) {
    REPORT_TITLES[persona].forEach((title, k) => {
      out.push({ ...make(n, `${persona}-report-${k + 1}`, title, title, team), managerId: `exec-${persona}` });
      n += 1;
    });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- customers, deals

/** A customer. */
export interface ExecCustomer {
  id: string;
  name: string;
  /** Yearly recurring revenue. */
  arr: number;
  /** Renewal date, epoch ms. */
  renewAt: number;
  /** Id of the account owner. */
  ownerId: string;
}

/** A stage of the pipeline, in order. */
export type DealStage = 'discovery' | 'proposal' | 'negotiation' | 'verbal' | 'won' | 'lost';
/** The stages, in order. */
export const DEAL_STAGES: readonly DealStage[] = ['discovery', 'proposal', 'negotiation', 'verbal', 'won', 'lost'];

/** A deal as it stands at the start of the week. The week moves some of them (week.ts). */
export interface ExecDeal {
  id: string;
  /** Who it is with. */
  name: string;
  /** First-year value. */
  value: number;
  stage: DealStage;
  /** Id of the owner. */
  ownerId: string;
  /** Expected close, epoch ms. */
  closeAt: number;
  /** Last activity, epoch ms. */
  lastActivityAt: number;
  /** `new` logo or `expansion` of a customer. */
  kind: 'new' | 'expansion';
  /** Where it came from: a marketing channel (`paid-search`, `content`, `webinars`, `events`) or another source
   * (`outbound`, `partners`, `customer-success`, `referrals`). The marketing chief's funnel and pipeline count the
   * marketing-sourced ones. */
  source: string;
  /** When it became an opportunity, epoch ms. */
  createdAt: number;
  /** What happens next, in a few words. */
  next?: string;
}

/** A delivery the engineering team has committed to. */
export interface ExecProject {
  id: string;
  name: string;
  /** Id of the owner. */
  ownerId: string;
  /** Start, epoch ms. */
  start: number;
  /** Committed end at the start of the week, epoch ms. */
  end: number;
  /** Share done, 0 to 1. */
  progress: number;
}

/** A spend category of the company's card and bill payments (payroll is not in it). */
export interface ExecSpendCategory {
  id: string;
  label: string;
  /** Normal spend a day. */
  usualPerDay: number;
  /** The vendor that takes most of it. */
  vendor: string;
  /** Share of the category that goes to that vendor. */
  vendorShare: number;
}

// ---------------------------------------------------------------------------------------------- the story's numbers

/**
 * The figures the week turns on. Every card that shows one of these reads it from here (through the selectors), which
 * is what makes the same deal value appear on the revenue chief's board, the finance chief's and the chief executive's.
 */
export const STORY = {
  /** Currency prefix of every amount. */
  currency: '$',
  /** The deal that stalls on Tuesday and closes on Wednesday evening: first-year value, paid up front. */
  dealValue: 186_000,
  /** The overdue invoice collected on Wednesday afternoon. */
  invoiceAmount: 64_000,
  /** What four approved engineers add to the monthly burn. */
  hiringBurn: 80_000,
  /** Roles approved in the headcount review. */
  hiringRoles: 4,
  /** The one-day inference bill behind the spend spike. */
  spikeAmount: 52_000,
  /** Days the slipped delivery moves. */
  slipDays: 14,
  /** Renewals that ride on the slipped delivery. */
  rippleA: 58_000,
  rippleB: 44_000,
  /** What the marketing chief promised to cut from paid spend this month. */
  adCut: 30_000,
  /** Monthly saving from capping the evaluation job. */
  aiCap: 20_000,
  /** Minutes of the Wednesday outage. */
  outageMinutes: 47,
  /** Cash in the bank on Monday morning. */
  cashMonday: 10_620_000,
  /** Net burn a month on Monday morning. */
  burnMonday: 578_000,
  /** Cash and burn a month ago. */
  lastMonth: { cash: 11_150_000, burn: 590_000 },
  /** Months of cash the board wants in hand. */
  floorMonths: 18,
  /** January's revenue plan. */
  monthPlan: 1_240_000,
  /** Days in January. */
  monthDays: 31,
} as const;

// ---------------------------------------------------------------------------------------------- the world

/** The whole company. */
export interface ExecWorld {
  company: CompanyFixture & { employees: number; stage: string };
  people: ExecPerson[];
  customers: ExecCustomer[];
  deals: ExecDeal[];
  projects: ExecProject[];
  spendCategories: ExecSpendCategory[];
  /** Names of the gross spend categories of the burn history. */
  burnCategories: string[];
  /** Ids of the things the week's story is about. */
  keys: { deal: string; debtor: string; project: string; rippleA: string; rippleB: string; spikeCategory: string };
}

const PROJECT_NAMES = [
  'Single sign-on',
  'Audit log export',
  'Usage-based billing',
  'Mobile offline mode',
  'Search rewrite',
  'Data residency for Europe',
];

const SPEND: ReadonlyArray<[string, string, number, string, number]> = [
  ['cloud', 'Cloud', 4600, 'Stratus Compute', 0.82],
  ['ai', 'AI inference', 3100, 'Corvid Inference', 0.9],
  ['software', 'Software', 2400, 'Tallybook', 0.31],
  ['contractors', 'Contractors', 3000, 'Fieldwork Studio', 0.44],
  ['marketing', 'Paid marketing', 3800, 'Brightwave Ads', 0.58],
  ['travel', 'Travel', 1100, 'Wayfare Travel', 0.66],
  ['office', 'Office', 600, 'Deskline Supply', 0.5],
];

function buildWorld(): ExecWorld {
  const people = buildPeople();
  const r = rng('company');
  const pool = pickMany(r, COMPANIES, COMPANIES.length);
  // a software company, so its customers, deals and deliveries read true
  const picked = pool.find((c) => c.industry === 'Software') ?? (pool[0] as CompanyFixture);
  const company = { ...picked, employees: 142, stage: 'Series B', size: '51-200' };
  const others = pool.filter((c) => c.id !== picked.id);
  const sellers = people.filter((p) => p.managerId === 'exec-cro').map((p) => p.id);
  const cr = rng('customers');
  const customers: ExecCustomer[] = others.slice(0, 12).map((c, i) => ({
    id: c.id,
    name: c.name,
    arr: [STORY.rippleA, STORY.rippleB][i] ?? cr.int(8, 52) * 5000,
    renewAt: jan(20 + i * 23 + cr.int(0, 9)),
    ownerId: sellers[i % sellers.length] as string,
  }));
  const prospects = others.slice(12);
  const dr = rng('deals');
  const stages: DealStage[] = [
    'verbal',
    'negotiation',
    'proposal',
    'negotiation',
    'discovery',
    'proposal',
    'discovery',
  ];
  // where each deal came from and when it was opened: the key deal from paid search in the autumn, one from the
  // pricing webinar of January 6, the newest from a partner
  const sources = ['paid-search', 'content', 'webinars', 'outbound', 'outbound', 'events', 'partners'];
  const opened = [-70, -48, 7, -35, 2, -20, 9];
  const deals: ExecDeal[] = prospects.slice(0, 7).map((c, i) => ({
    id: `deal-${slugify(c.name)}`,
    source: sources[i]!,
    createdAt: jan(opened[i]!) + 11 * 3_600_000,
    name: c.name,
    value: i === 0 ? STORY.dealValue : dr.int(6, 30) * 6000,
    stage: stages[i] as DealStage,
    ownerId: sellers[i % 3] as string,
    closeAt: i === 0 ? jan(16) : jan(19 + i * 6 + dr.int(0, 4)),
    lastActivityAt: i === 0 ? jan(9) + 15 * 3_600_000 : jan(11 - dr.int(0, 9) - (i === 3 ? 16 : 0)),
    kind: 'new',
    next: [
      'Legal review of the order form',
      'Security questionnaire',
      'Pricing call',
      'Champion to confirm budget',
      'Second demo',
      'Send proposal',
      'Discovery call',
    ][i],
  }));
  // two expansions of existing customers
  for (const [k, c] of [customers[4], customers[7]].entries()) {
    if (!c) continue;
    deals.push({
      id: `deal-${slugify(c.name)}-expansion`,
      source: k === 0 ? 'customer-success' : 'referrals',
      createdAt: jan(k === 0 ? -15 : -30) + 11 * 3_600_000,
      name: `${c.name} expansion`,
      value: dr.int(4, 12) * 6000,
      stage: k === 0 ? 'proposal' : 'negotiation',
      ownerId: c.ownerId,
      closeAt: jan(27 + k * 9),
      lastActivityAt: jan(8 - k * 2),
      kind: 'expansion',
      next: k === 0 ? 'Send the seat quote' : 'Agree the start date',
    });
  }
  const builders = people.filter((p) => p.managerId === 'exec-cto').map((p) => p.id);
  const pr = rng('projects');
  const projects: ExecProject[] = PROJECT_NAMES.map((name, i) => ({
    id: `project-${slugify(name)}`,
    name,
    ownerId: builders[i % builders.length] as string,
    start: jan(-40 + i * 9),
    end: i === 0 ? jan(30) : jan(24 + i * 11 + pr.int(0, 6)),
    progress: i === 0 ? 0.62 : Math.round((0.25 + pr.next() * 0.6) * 100) / 100,
  }));
  return {
    company,
    people,
    customers,
    deals,
    projects,
    spendCategories: SPEND.map(([id, label, usualPerDay, vendor, vendorShare]) => ({
      id,
      label,
      usualPerDay,
      vendor,
      vendorShare,
    })),
    burnCategories: ['Payroll', 'Cloud and AI', 'Software and tools', 'Marketing', 'Other'],
    keys: {
      deal: deals[0]!.id,
      debtor: customers[2]!.id,
      project: projects[0]!.id,
      rippleA: customers[0]!.id,
      rippleB: customers[1]!.id,
      spikeCategory: 'ai',
    },
  };
}

/** The company. Built once; pure and deterministic. */
export const EXEC_WORLD: ExecWorld = buildWorld();

/** A person by id. Throws on an unknown id, so a typo in a fixture fails loudly. */
export function execPerson(id: string): ExecPerson {
  const p = EXEC_WORLD.people.find((x) => x.id === id);
  if (!p) throw new Error(`exec fixtures: no person ${id}`);
  return p;
}

/** The executive of a persona. */
export const execOf = (persona: PersonaId): ExecPerson => execPerson(`exec-${persona}`);

/** The direct reports of a persona's executive. The chief executive's are the other seven, then their own staff. */
export function reportsOf(persona: PersonaId): ExecPerson[] {
  return EXEC_WORLD.people.filter((p) => p.managerId === `exec-${persona}`);
}

/** A person as a card needs them: id, name, short role. */
export function whoOf(id: string): Who {
  const p = execPerson(id);
  return { id: p.id, name: p.name, role: p.role };
}

/** A customer by id. */
export function execCustomer(id: string): ExecCustomer {
  const c = EXEC_WORLD.customers.find((x) => x.id === id);
  if (!c) throw new Error(`exec fixtures: no customer ${id}`);
  return c;
}
