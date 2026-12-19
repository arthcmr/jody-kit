// The invented company and its week: deterministic, invented, and consistent with itself.
import { describe, expect, it } from 'vitest';
import { EXEC_CARDS, EXEC_VIEW_KINDS, PERSONA_IDS, SOURCE_CATEGORIES, checkView } from 'jody-kit/exec';
import { scanText } from '../../scripts/check-fixtures.mjs';
import { FIXED_NOW } from '../clock';
import { COMPANIES } from '../companies';
import { EXEC_CONNECTORS, cardsUnlockedBy, connectorsFor, execSources } from './connectors';
import { EXEC_DATA, EXEC_SCENARIOS, execAsOf, execData, execEdges, execHost, execOwner, execState } from './data';
import {
  burnOn,
  cashOn,
  dealsByStage,
  dealsOn,
  decisionsOn,
  incidentsOn,
  invoicesOn,
  keyDeal,
  meetingsFor,
  meetingsOn,
  messagesOn,
  promiseCounts,
  promisesByOwner,
  promisesDueOn,
  promisesMoving,
  promisesOn,
  projectsOn,
  revenueBooked,
  revenueOn,
  revenuePlan,
  runwayChanges,
  runwayOn,
  spendByCategory,
  spendDays,
} from './selectors';
import { sampleView } from './views';
import { EXEC_DAYS, WEEK_EVENTS, WEEK_MEETINGS, WEEK_PROMISES, dayNow, dayStart, seen } from './week';
import { EXEC_WORLD, STORY, execOf, execPerson, reportsOf, whoOf } from './world';

const strings = (v: unknown, out: string[] = []): string[] => {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
};

describe('the company', () => {
  it('is an invented company from the kit’s bank, about 140 people, Series B', () => {
    expect(COMPANIES.map((c) => c.name)).toContain(EXEC_WORLD.company.name);
    expect(EXEC_WORLD.company.employees).toBeGreaterThan(120);
    expect(EXEC_WORLD.company.employees).toBeLessThan(160);
    expect(EXEC_WORLD.company.stage).toBe('Series B');
  });
  it('has eight executives with distinct invented names, each with direct reports', () => {
    const execs = PERSONA_IDS.map(execOf);
    expect(execs.map((p) => p.role)).toEqual([
      'CEO',
      'CFO',
      'CRO',
      'CTO',
      'CPO',
      'CMO',
      'Head of design',
      'Head of people',
    ]);
    expect(new Set(EXEC_WORLD.people.map((p) => p.name)).size).toBe(EXEC_WORLD.people.length);
    expect(new Set(EXEC_WORLD.people.map((p) => p.id)).size).toBe(EXEC_WORLD.people.length);
    expect(
      reportsOf('ceo')
        .map((p) => p.persona)
        .filter(Boolean),
    ).toHaveLength(7);
    for (const p of PERSONA_IDS.slice(1)) expect(reportsOf(p).length, p).toBe(4);
    for (const p of EXEC_WORLD.people) expect(p.email.endsWith('@example.com'), p.email).toBe(true);
    expect(whoOf('exec-cfo')).toEqual({ id: 'exec-cfo', name: execOf('cfo').name, role: 'CFO' });
    expect(() => execPerson('nobody')).toThrow(/no person nobody/);
  });
  it('sells to customers and prospects that are not itself, and every owner is on the payroll', () => {
    const ids = new Set(EXEC_WORLD.people.map((p) => p.id));
    const names = [...EXEC_WORLD.customers.map((c) => c.name), ...EXEC_WORLD.deals.map((d) => d.name)];
    expect(names).not.toContain(EXEC_WORLD.company.name);
    expect(EXEC_WORLD.customers.length).toBeGreaterThanOrEqual(10);
    expect(EXEC_WORLD.deals.length).toBeGreaterThanOrEqual(8);
    for (const c of EXEC_WORLD.customers) expect(ids.has(c.ownerId), c.name).toBe(true);
    for (const d of EXEC_WORLD.deals) expect(ids.has(d.ownerId), d.name).toBe(true);
    for (const p of EXEC_WORLD.projects) expect(ids.has(p.ownerId), p.name).toBe(true);
  });
  it('is deterministic and holds nothing that looks real', () => {
    expect(JSON.stringify(EXEC_WORLD)).toBe(JSON.stringify(EXEC_WORLD));
    const all = strings([
      EXEC_WORLD,
      WEEK_MEETINGS,
      WEEK_PROMISES,
      EXEC_DAYS.map((d) => [messagesOn(d), promisesOn(d)]),
    ]);
    expect(all.length).toBeGreaterThan(300);
    expect(scanText(all.join('\n'))).toEqual([]);
    expect(all.filter((s) => /[!\u2013\u2014]/.test(s))).toEqual([]);
  });
});

describe('the week', () => {
  it('runs Monday to Friday of the kit’s fixed week, and Thursday morning is FIXED_NOW', () => {
    expect(EXEC_DAYS).toEqual(['mon', 'tue', 'wed', 'thu', 'fri']);
    expect(dayNow('thu')).toBe(FIXED_NOW);
    expect(new Date(dayStart('mon')).toISOString()).toBe('2026-01-12T08:00:00.000Z');
    expect(seen('before', 'mon') && seen('wed', 'wed') && !seen('thu', 'wed')).toBe(true);
  });
  it('has meetings every day, with attendees who exist and decisions', () => {
    const ids = new Set(EXEC_WORLD.people.map((p) => p.id));
    for (const d of EXEC_DAYS) expect(meetingsOn(d).length, d).toBeGreaterThanOrEqual(2);
    for (const m of WEEK_MEETINGS) {
      expect(m.end, m.id).toBeGreaterThan(m.start);
      for (const a of m.attendees) expect(ids.has(a), `${m.id} ${a}`).toBe(true);
    }
    expect(WEEK_MEETINGS.flatMap((m) => m.decisions).length).toBeGreaterThan(8);
    expect(meetingsFor('exec-cfo').length).toBeGreaterThanOrEqual(4);
    expect(meetingsFor('exec-cfo', 'tue').map((m) => m.id)).toEqual(['m-headcount']);
  });
  it('messages appear the morning after they are sent, newest first', () => {
    expect(messagesOn('mon')).toHaveLength(1);
    expect(messagesOn('fri').length).toBeGreaterThan(messagesOn('wed').length);
    const fri = messagesOn('fri').map((m) => m.at);
    expect(fri).toEqual([...fri].sort((a, b) => b - a));
  });
  it('promises have an owner who exists, a due date and something at stake', () => {
    const ids = new Set(EXEC_WORLD.people.map((p) => p.id));
    expect(WEEK_PROMISES.length).toBeGreaterThanOrEqual(12);
    for (const p of WEEK_PROMISES) {
      expect(ids.has(p.ownerId), p.id).toBe(true);
      expect(p.due, p.id).toBeGreaterThan(dayStart('mon'));
      expect(p.moves.length, p.id).toBeGreaterThan(0);
      expect(p.states[0]!.from, p.id).toBe(p.from);
    }
    expect(new Set(WEEK_PROMISES.map((p) => p.id)).size).toBe(WEEK_PROMISES.length);
  });
  it('promises are made, kept and slipped over the week', () => {
    expect(promisesOn('mon').length).toBeLessThan(promisesOn('wed').length);
    expect(promiseCounts(promisesOn('mon'))).toMatchObject({ kept: 0, late: 0, 'at-risk': 0 });
    expect(promiseCounts(promisesOn('wed'))['at-risk']).toBe(3);
    expect(promiseCounts(promisesOn('thu')).late).toBe(3);
    expect(promiseCounts(promisesOn('fri')).kept).toBeGreaterThanOrEqual(8);
    expect(promisesByOwner('thu', 'exec-ceo').map((p) => p.status)).toEqual(['open', 'late']);
    expect(promisesDueOn('mon', 'fri').map((p) => p.id)).toEqual(['p-deal', 'p-ad-cut', 'p-readout']);
  });
  it('one deal stalls on Tuesday and closes by Thursday; the others do not move', () => {
    expect(keyDeal('mon')).toMatchObject({ stage: 'verbal', stalled: false, value: STORY.dealValue });
    expect(keyDeal('tue').stalled).toBe(true);
    expect(keyDeal('wed')).toMatchObject({ stalled: true, idleDays: 4 });
    expect(keyDeal('thu')).toMatchObject({ stage: 'won', stalled: false, idleDays: 0 });
    expect(dealsOn('fri').filter((d) => d.stage === 'won')).toHaveLength(1);
    expect(dealsByStage('mon').find((s) => s.stage === 'won')!.deals).toHaveLength(0);
    expect(dealsByStage('thu').find((s) => s.stage === 'won')!.value).toBe(STORY.dealValue);
    expect(promisesOn('tue').find((p) => p.id === 'p-deal')!.status).toBe('at-risk');
    expect(promisesOn('thu').find((p) => p.id === 'p-deal')!.status).toBe('kept');
  });
  it('one delivery slips on Wednesday and ripples into two customer promises', () => {
    const slip = WEEK_EVENTS.deliverySlip;
    expect(projectsOn('tue').find((p) => p.id === slip.projectId)!.slipDays).toBe(0);
    const wed = projectsOn('wed').find((p) => p.id === slip.projectId)!;
    expect(wed.slipDays).toBe(STORY.slipDays);
    expect(wed.end - wed.committedEnd).toBe(STORY.slipDays * 86_400_000);
    expect(projectsOn('wed').filter((p) => p.slipDays > 0)).toHaveLength(1);
    const rippled = promisesMoving('wed', 'delivery').filter((p) => p.ref === slip.projectId);
    expect(rippled.map((p) => p.id)).toEqual([...slip.promises]);
    expect(rippled.map((p) => p.status)).toEqual(['at-risk', 'at-risk']);
    expect(
      promisesMoving('tue', 'delivery')
        .filter((p) => p.ref === slip.projectId)
        .map((p) => p.status),
    ).toEqual(['open', 'open']);
    expect(new Set(rippled.map((p) => p.to)).size).toBe(2);
  });
  it('one spend spike lands on Tuesday, in one category, on one day', () => {
    const before = spendByCategory('mon').find((c) => c.id === 'ai')!;
    const after = spendByCategory('tue').find((c) => c.id === 'ai')!;
    expect(spendDays('tue')).toHaveLength(12);
    expect(Math.max(...before.daily)).toBeLessThan(before.usualPerDay * 1.13);
    expect(after.daily[11]).toBe(STORY.spikeAmount);
    expect(after.topVendor.spent).toBeGreaterThan(STORY.spikeAmount);
    for (const c of spendByCategory('fri').filter((x) => x.id !== 'ai'))
      expect(Math.max(...c.daily), c.id).toBeLessThan(c.usualPerDay * 1.13);
  });
  it('one hiring decision moves the runway on Wednesday', () => {
    expect(decisionsOn('tue')).toHaveLength(0);
    expect(decisionsOn('wed').map((d) => d.burnDelta)).toEqual([STORY.hiringBurn]);
    expect(burnOn('tue')).toBe(STORY.burnMonday);
    expect(burnOn('wed')).toBe(STORY.burnMonday + STORY.hiringBurn);
    expect(runwayOn('tue')).toBeGreaterThan(18);
    expect(runwayOn('wed')).toBeLessThan(16.5);
    expect(runwayOn('tue') - runwayOn('wed')).toBeGreaterThan(2);
    expect(runwayChanges('wed').map((c) => c.id)).toContain('d-hiring');
  });
  it('cash follows the week: the spike takes it down, the collected invoice brings it back', () => {
    expect(cashOn('mon')).toBe(STORY.cashMonday);
    expect(cashOn('mon') - cashOn('tue')).toBeGreaterThan(STORY.spikeAmount * 0.9);
    expect(cashOn('thu') - cashOn('wed')).toBeGreaterThan(STORY.invoiceAmount * 0.6);
    expect(burnOn('thu')).toBe(STORY.burnMonday + STORY.hiringBurn - Math.round(STORY.dealValue / 12));
  });
  it('one incident, on Wednesday', () => {
    expect(incidentsOn('tue')).toHaveLength(0);
    expect(incidentsOn('wed')).toMatchObject([{ minutes: STORY.outageMinutes, severity: 1, fixed: true }]);
  });
  it('revenue is behind plan until the deal lands, and the booked line never goes down', () => {
    expect(revenuePlan()).toHaveLength(31);
    expect(revenuePlan()[30]).toBe(STORY.monthPlan);
    const gaps = EXEC_DAYS.map((d) => Math.round((revenueOn(d).gap / revenueOn(d).planToDate) * 100));
    expect(gaps).toEqual([-4, -7, -11, 18, 14]);
    expect(revenueOn('thu').booked - revenueOn('wed').booked).toBeGreaterThan(STORY.dealValue);
    const fri = revenueBooked('fri').filter((v): v is number => v !== null);
    expect(fri).toHaveLength(16);
    expect(fri).toEqual([...fri].sort((a, b) => a - b));
    expect(revenueBooked('mon').filter((v) => v !== null)).toHaveLength(12);
  });
  it('the overdue invoice is collected on Thursday', () => {
    expect(invoicesOn('wed').map((v) => v.id)).toContain('inv-1');
    expect(invoicesOn('thu').map((v) => v.id)).not.toContain('inv-1');
    expect(invoicesOn('wed').find((v) => v.id === 'inv-1')!.amount).toBe(STORY.invoiceAmount);
    expect(promisesOn('thu').find((p) => p.id === 'p-invoice')!.status).toBe('kept');
  });
});

describe('mock connectors', () => {
  it('cover every source the brief names, with a monogram and an empty logo slot', () => {
    const names = EXEC_CONNECTORS.map((c) => c.name);
    for (const n of [
      'Mercury',
      'Ramp',
      'Brex',
      'Stripe',
      'QuickBooks',
      'HubSpot',
      'Salesforce',
      'Linear',
      'Jira',
      'PagerDuty',
      'Sentry',
      'GitHub',
      'AWS',
      'Amplitude',
      'Mixpanel',
      'PostHog',
      'Intercom',
      'Zendesk',
      'Google Analytics',
      'Notion',
      'Figma',
      'Ashby',
      'Greenhouse',
      'Rippling',
      'Deel',
      'Slack',
      'Calendar',
      'Meeting notes',
      'Promise tracker',
    ])
      expect(names, n).toContain(n);
    expect(new Set(EXEC_CONNECTORS.map((c) => c.id)).size).toBe(EXEC_CONNECTORS.length);
    for (const c of EXEC_CONNECTORS) {
      expect(c.logo, c.id).toBeUndefined();
      expect(c.monogram, c.id).toMatch(/^[A-Z][a-z]$/);
      expect(SOURCE_CATEGORIES, c.id).toContain(c.category);
    }
    expect(new Set(EXEC_CONNECTORS.map((c) => c.monogram)).size).toBe(EXEC_CONNECTORS.length);
  });
  it('every source category has a connected connector, listed first', () => {
    for (const cat of SOURCE_CATEGORIES) expect(connectorsFor(cat)[0]?.status, cat).toBe('connected');
  });
  it('say which cards they unlock, and every card gets one source per category it reads', () => {
    expect(cardsUnlockedBy('mercury')).toEqual(expect.arrayContaining(['cfo.runway', 'cross.promise-impact']));
    expect(cardsUnlockedBy('stripe')).toEqual(expect.arrayContaining(['cfo.revenue', 'cfo.receivables', 'cfo.impact']));
    expect(cardsUnlockedBy('nope')).toEqual([]);
    for (const spec of EXEC_CARDS) {
      const sources = execSources(spec.id);
      expect(
        sources.map((s) => s.category),
        spec.id,
      ).toEqual(spec.sources);
      for (const s of sources) expect(s.logo, s.id).toBeUndefined();
    }
    expect(execSources('nope')).toEqual([]);
  });
});

describe('execData and execState', () => {
  it('every persona has a data file, and no data is filed under a card that is not registered', () => {
    expect(Object.keys(EXEC_DATA)).toEqual([...PERSONA_IDS]);
    const ids = new Set(EXEC_CARDS.map((s) => s.id));
    for (const p of PERSONA_IDS)
      for (const id of [...Object.keys(EXEC_DATA[p].data), ...Object.keys(EXEC_DATA[p].edges)])
        expect(ids.has(id), id).toBe(true);
  });
  it('answer for each scenario, and are the same on every call', () => {
    expect(execState('cfo.runway', 'loading')).toEqual({ state: 'loading' });
    expect(execState('cfo.runway', 'error')).toEqual({ state: 'error' });
    expect(execState('cfo.runway', 'empty')).toEqual({ state: 'empty' });
    expect(execState('cfo.runway', 'normal', 'wed')).toEqual({ state: 'ready', data: execData('cfo.runway', 'wed') });
    expect(execState('cfo.runway', 'edge').data).toEqual(Object.values(execEdges('cfo.runway'))[0]);
    expect(execState('nope')).toEqual({ state: 'empty' });
    expect(execData('nope')).toBeUndefined();
    expect(EXEC_SCENARIOS).toEqual(['normal', 'empty', 'loading', 'error', 'edge']);
    for (const s of EXEC_CARDS)
      expect(JSON.stringify(execData(s.id, 'thu')), s.id).toBe(JSON.stringify(execData(s.id, 'thu')));
  });
  it('name the owner, the read time and a host for a board', () => {
    expect(execOwner('cfo.spend')).toEqual(whoOf('exec-cfo'));
    expect(execOwner('nope')).toBeUndefined();
    const asOf = execAsOf('cfo.spend', 'thu');
    expect(FIXED_NOW - asOf).toBeGreaterThanOrEqual(120_000);
    expect(FIXED_NOW - asOf).toBeLessThan(16 * 60_000);
    const host = execHost('wed');
    expect(host.now!()).toBe(dayNow('wed'));
    expect(host.dataFor!('cfo.runway')).toEqual(execData('cfo.runway', 'wed'));
    expect(host.stateFor!('cfo.runway')).toBe('ready');
    expect(host.sourcesOf!('cfo.runway')!.map((s) => s.name)).toEqual(['Mercury', 'Ramp']);
    expect(execHost('wed', 'error').stateFor!('cfo.runway')).toBe('error');
    expect(execHost('wed', 'loading').asOf!('cfo.runway')).toBeUndefined();
  });
});

describe('sample views', () => {
  it('there is a valid normal and edge view of every kind', () => {
    for (const kind of EXEC_VIEW_KINDS)
      for (const form of ['normal', 'edge'] as const) {
        const v = sampleView(kind, form);
        expect(v.kind, `${kind} ${form}`).toBe(kind);
        expect(checkView(v), `${kind} ${form}`).toEqual([]);
      }
  });
});
