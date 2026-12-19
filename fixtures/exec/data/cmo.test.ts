// The chief marketing officer's cards against the fixture week: every variant is valid and renders, the attention rules
// flip on the days the week says, and the figures shared with other personas' cards agree with the shared selectors.
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExecCard, execCardsOf, execCmo, isEmptyView, type ExecView } from 'jody-kit/exec';
import { FIXED_TIME_ZONE } from '../../clock';
import { attentionArc, auditPersona, variantsOf } from '../audit';
import { execSources } from '../connectors';
import { dealsOn, keyDeal, projectsOn, promisesOn, spendByCategory, spendOnDay } from '../selectors';
import { EXEC_DAYS, dayNow } from '../week';
import { EXEC_WORLD, STORY, execOf } from '../world';
import { cmoFacts } from './cmo';
import { EXEC_SCENARIOS, execAsOf, execData, execEdges, execOwner, execState } from './index';

const PERSONA = 'cmo' as const;
const cards = execCardsOf(PERSONA);

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  errors.mockRestore();
});

describe(`${PERSONA}: cards and data`, () => {
  it('has its cards, in the order of the brief', () => {
    expect(cards.map((s) => s.title)).toEqual([
      'Weekly funnel',
      'Cost per customer',
      'Campaign calendar',
      'Pipeline contribution',
    ]);
  });

  it('every card returns eight valid views of the kinds it declares, on every day and in every edge case', () => {
    expect(auditPersona(PERSONA)).toEqual([]);
  });

  it('every treatment pair differs in kind: 32 variants in all', () => {
    const all = cards.flatMap(variantsOf);
    expect(all).toHaveLength(cards.length * 8);
    for (const spec of cards) for (const t of spec.takes) expect(t.kinds.a, `${spec.id} ${t.id}`).not.toBe(t.kinds.b);
  });

  it('on a normal day no variant is empty: every one has something to draw', () => {
    for (const day of EXEC_DAYS)
      for (const v of cards.flatMap(variantsOf)) {
        const view = v.spec.takes[v.take]![v.display](execData(v.spec.id, day)) as ExecView;
        expect(isEmptyView(view), `${v.spec.id} ${v.caption} on ${day}`).toBe(false);
      }
  });
});

describe(`${PERSONA}: every variant renders in every state`, () => {
  const draw = (
    cardId: string,
    take: 0 | 1 | 2 | 3,
    display: 'a' | 'b',
    state: { state?: 'ready' | 'loading' | 'empty' | 'error'; data?: unknown },
  ) => {
    const spec = cards.find((s) => s.id === cardId)!;
    return render(
      createElement(ExecCard, {
        spec,
        take,
        display,
        data: state.data,
        state: state.state,
        owner: execOwner(cardId),
        sources: execSources(cardId),
        asOf: execAsOf(cardId),
        now: dayNow('thu'),
        timeZone: FIXED_TIME_ZONE,
        onRetry: () => {},
      }),
    );
  };

  for (const spec of cards) {
    it(`${spec.id}: normal, empty, loading and error`, () => {
      for (const v of variantsOf(spec))
        for (const scenario of EXEC_SCENARIOS.filter((s) => s !== 'edge')) {
          const { container, unmount } = draw(spec.id, v.take, v.display, execState(spec.id, scenario));
          const body = container.querySelector('[data-jk-part="body"]')!;
          const where = `${v.caption} ${scenario}`;
          expect(body.getAttribute('data-state'), where).toBe(scenario === 'normal' ? 'ready' : scenario);
          if (scenario === 'normal')
            expect(container.querySelector('[data-jk="exec-view"]')!.getAttribute('data-kind'), where).toBe(v.kind);
          if (scenario === 'loading')
            expect(container.querySelector('[data-jk="exec-skeleton"]')!.getAttribute('data-kind'), where).toBe(v.kind);
          if (scenario === 'empty') expect(body.textContent, where).toBe(spec.emptyText);
          if (scenario === 'error') expect(body.querySelector('button')!.textContent, where).toBe('Try again');
          unmount();
        }
      expect(errors).not.toHaveBeenCalled();
    });

    it(`${spec.id}: edge data (long names, zeros and negatives, one row, fifty rows)`, () => {
      const edges = execEdges(spec.id);
      expect(Object.keys(edges).length).toBeGreaterThanOrEqual(3);
      for (const [name, data] of Object.entries(edges))
        for (const v of variantsOf(spec)) {
          const { container, unmount } = draw(spec.id, v.take, v.display, { state: 'ready', data });
          const state = container.querySelector('[data-jk-part="body"]')!.getAttribute('data-state');
          // hard data either draws, or leaves the card honestly empty: it never errors
          expect(['ready', 'empty'], `${v.caption} "${name}"`).toContain(state);
          // nothing prints NaN, undefined or Infinity
          expect(container.textContent, `${v.caption} "${name}"`).not.toMatch(/NaN|undefined|Infinity|\[object/);
          unmount();
        }
      expect(errors).not.toHaveBeenCalled();
    });
  }
});

describe(`${PERSONA}: attention follows the week`, () => {
  it('the funnel is calm until the webinar week drops out of last week’s comparison on Thursday', () => {
    expect(attentionArc('cmo.funnel')).toEqual({ mon: 'calm', tue: 'calm', wed: 'calm', thu: 'watch', fri: 'watch' });
  });
  it('cost per customer is in alert from Tuesday, when a win leaves the window, and calm once the two dear channels are paused', () => {
    expect(attentionArc('cmo.cac')).toEqual({ mon: 'calm', tue: 'watch', wed: 'watch', thu: 'watch', fri: 'calm' });
  });
  it('the calendar watches when the launch kit slips on Wednesday, acts on Thursday when the sales deck is late', () => {
    expect(attentionArc('cmo.calendar')).toEqual({ mon: 'calm', tue: 'calm', wed: 'watch', thu: 'act', fri: 'watch' });
  });
  it('pipeline contribution drops under target on Thursday, when the biggest sourced deal closes and leaves the open pipeline', () => {
    expect(attentionArc('cmo.pipeline')).toEqual({ mon: 'calm', tue: 'calm', wed: 'calm', thu: 'watch', fri: 'watch' });
  });
});

type Day = (typeof EXEC_DAYS)[number];
const funnel = (day: Day) => execData('cmo.funnel', day) as execCmo.FunnelData;
const cac = (day: Day) => execData('cmo.cac', day) as execCmo.CostPerCustomerData;
const calendar = (day: Day) => execData('cmo.calendar', day) as execCmo.CampaignCalendarData;
const pipeline = (day: Day) => execData('cmo.pipeline', day) as execCmo.PipelineContributionData;

describe(`${PERSONA}: figures shared with other cards come from the same selectors`, () => {
  it('paid spend is the "Paid marketing" category the finance chief reads, to the dollar', () => {
    for (const day of EXEC_DAYS) {
      const marketing = spendByCategory(day).find((c) => c.id === 'marketing')!;
      const paid = cac(day).month.spent.reduce((a, s) => a + s.spent, 0);
      expect(paid, day).toBe(marketing.daily.reduce((a, v) => a + v, 0));
      expect(paid, day).toBe(cmoFacts.paidSpendToDate(day));
      // and in the finance card's own data
      const spend = execData('cfo.spend', day) as { categories: Array<{ id: string; daily: number[] }> };
      expect(
        spend.categories.find((c) => c.id === 'marketing')!.daily.reduce((a, v) => a + v, 0),
        day,
      ).toBe(paid);
    }
  });

  it('the spend in each 28-day window is that category’s spend on those days', () => {
    for (const day of EXEC_DAYS) {
      const d = cac(day);
      const end = 12 + EXEC_DAYS.indexOf(day) - 1;
      let want = 0;
      for (let k = end - 27; k <= end; k += 1) want += spendOnDay('marketing', k);
      expect(
        execCmo.latestWindow(d).reduce((a, b) => a + b.spend, 0),
        day,
      ).toBe(want);
    }
  });

  it('the month’s cap is the usual spend less the cut the marketing chief promised', () => {
    const marketing = EXEC_WORLD.spendCategories.find((c) => c.id === 'marketing')!;
    const d = cac('mon');
    expect(d.month.usual).toBe(marketing.usualPerDay * STORY.monthDays);
    expect(d.month.cap).toBe(d.month.usual - STORY.adCut);
    const cut = d.promises.find((p) => p.id === 'p-ad-cut')!;
    expect(cut.stake).toBe(STORY.adCut);
    expect(cut.owner.id).toBe(execOf('cmo').id);
  });

  it('the two dear channels are paused from Friday, and the forecast then lands near the cap', () => {
    for (const day of ['mon', 'tue', 'wed', 'thu'] as const)
      expect(
        cac(day).channels.filter((c) => c.paused),
        day,
      ).toEqual([]);
    expect(
      cac('fri')
        .channels.filter((c) => c.paused)
        .map((c) => c.id),
    ).toEqual(cmoFacts.pausedChannels);
    const fri = cac('fri');
    expect(Math.abs(execCmo.monthForecast(fri) - fri.month.cap) / fri.month.cap).toBeLessThan(0.05);
    expect(execCmo.monthForecast(cac('mon'))).toBeGreaterThan(cac('mon').month.cap * 1.25);
    expect(cac('fri').promises.find((p) => p.id === 'p-ad-cut')!.status).toBe('kept');
  });

  it('a channel is in alert only while it is running, and the alert begins on the day a win leaves the window', () => {
    const alerts = (day: Day) =>
      execCmo
        .channelCosts(cac(day))
        .filter((c) => c.alert)
        .map((c) => c.id);
    expect(alerts('mon')).toEqual([]);
    expect(alerts('tue')).toEqual(['newsletters']);
    expect(alerts('wed').sort()).toEqual(['newsletters', 'retargeting']);
    expect(alerts('fri')).toEqual([]);
  });

  it('the pipeline is the open deals of the world, at their values', () => {
    for (const day of EXEC_DAYS) {
      const open = dealsOn(day).filter((x) => x.stage !== 'won' && x.stage !== 'lost');
      const d = pipeline(day);
      expect(
        d.deals.map((x) => [x.id, x.value]),
        day,
      ).toEqual(open.map((x) => [x.id, x.value]));
      expect(execCmo.pipelineShare(d).total, day).toBe(open.reduce((a, x) => a + x.value, 0));
    }
  });

  it('the key deal is one value everywhere: sourced pipeline until it is won, then the month’s win', () => {
    for (const day of ['mon', 'tue', 'wed'] as const) {
      const d = pipeline(day);
      const key = d.deals.find((x) => x.id === EXEC_WORLD.keys.deal)!;
      expect(key.value, day).toBe(STORY.dealValue);
      expect(key.value, day).toBe(keyDeal(day).value);
      expect(key.source, day).toBe('paid-search');
      expect(d.promises.find((p) => p.id === 'p-deal')!.stake, day).toBe(STORY.dealValue);
    }
    expect(pipeline('wed').deals.find((x) => x.id === EXEC_WORLD.keys.deal)!.stalled).toBe(true);
    const thu = pipeline('thu');
    expect(thu.deals.find((x) => x.id === EXEC_WORLD.keys.deal)).toBeUndefined();
    expect(thu.won).toEqual([
      expect.objectContaining({ id: EXEC_WORLD.keys.deal, value: STORY.dealValue, source: 'paid-search' }),
    ]);
    // marketing sourced it: it is also the paid-search customer that lowers that channel’s cost on Thursday
    const search = (day: Day) => execCmo.channelCosts(cac(day)).find((c) => c.id === 'paid-search')!;
    expect(search('thu').customers - search('wed').customers).toBe(1);
    expect(search('thu').cost!).toBeLessThan(search('wed').cost!);
    expect(cmoFacts.winsOn('thu').find((w) => w.id === EXEC_WORLD.keys.deal)!.value).toBe(STORY.dealValue);
    expect(cmoFacts.winsOn('wed').find((w) => w.id === EXEC_WORLD.keys.deal)).toBeUndefined();
  });

  it('the share falls under target on Thursday by exactly what the closed deal took out', () => {
    const wed = execCmo.pipelineShare(pipeline('wed'));
    const thu = execCmo.pipelineShare(pipeline('thu'));
    expect(wed.total - thu.total).toBe(STORY.dealValue);
    expect(wed.sourced - thu.sourced).toBe(STORY.dealValue);
    expect(wed.share!).toBeGreaterThan(cmoFacts.targetShare);
    expect(thu.share!).toBeLessThan(cmoFacts.targetShare - 5);
  });

  it('funnel customers are the customers won in the week, and agree with cost per customer', () => {
    for (const day of EXEC_DAYS) {
      const m = 12 + EXEC_DAYS.indexOf(day);
      const won = cmoFacts.winsOn(day).filter((w) => w.k >= m - 7 && w.k <= m - 1).length;
      expect(funnel(day).stages.find((s) => s.id === 'customers')!.count, day).toBe(won);
      const paid = cmoFacts
        .winsOn(day)
        .filter((w) => w.k >= m - 28 && w.k <= m - 1 && cmoFacts.paidChannels.some((c) => c.id === w.channel));
      expect(
        execCmo.latestWindow(cac(day)).reduce((a, b) => a + b.customers, 0),
        day,
      ).toBe(paid.length);
    }
  });

  it('the funnel’s opportunities and customers hold the world’s marketing-sourced deals: a cut of dealsOn', () => {
    for (const day of EXEC_DAYS) {
      const m = 12 + EXEC_DAYS.indexOf(day);
      const deals = dealsOn(day);
      const marketing = new Set(['paid-search', 'content', 'webinars', 'events']);
      const opened = cmoFacts.dealOpportunities(day, m - 7, m - 1);
      for (const x of opened) {
        expect(
          deals.find((y) => y.id === x.id),
          day,
        ).toEqual(x);
        expect(marketing.has(x.source), x.id).toBe(true);
      }
      const won = cmoFacts.dealWins(day);
      expect(
        won.map((w) => w.id),
        day,
      ).toEqual(deals.filter((x) => x.stage === 'won' && marketing.has(x.source)).map((x) => x.id));
      for (const w of won) expect(w.value).toBe(deals.find((x) => x.id === w.id)!.value);
    }
    // the deal opened after the pricing webinar of January 6 is an opportunity in Monday's week
    expect(cmoFacts.dealOpportunities('mon', 5, 11).map((x) => x.source)).toEqual(['webinars']);
    // the key deal, won on Wednesday evening, is a customer of Thursday's week and not of Wednesday's
    expect(cmoFacts.dealWins('thu').map((w) => [w.id, w.k, w.channel])).toEqual([
      [EXEC_WORLD.keys.deal, 14, 'paid-search'],
    ]);
    expect(cmoFacts.dealWins('wed')).toEqual([]);
  });

  it('the funnel’s latest week is its stage counts, and its rates are the counts divided', () => {
    for (const day of EXEC_DAYS) {
      const d = funnel(day);
      expect(d.weeks[d.weeks.length - 1]!.counts, day).toEqual(d.stages.map((s) => s.count));
      const step = execCmo.funnelSteps(d)[0]!;
      expect(step.rate).toBeCloseTo((d.stages[1]!.count / d.stages[0]!.count) * 100, 10);
    }
  });

  it('calendar statuses follow the week’s promises and the slipped delivery', () => {
    const status = (day: Day, id: string) => calendar(day).items.find((i) => i.id === id)!.status;
    expect(status('thu', 'c-pricing')).toBe('ready');
    expect(status('fri', 'c-pricing')).toBe('live');
    expect(status('tue', 'c-sso')).toBe('ready');
    expect(status('wed', 'c-sso')).toBe('risk');
    expect(projectsOn('wed').find((p) => p.id === EXEC_WORLD.keys.project)!.slipDays).toBe(STORY.slipDays);
    expect(status('wed', 'c-deck')).toBe('ready');
    expect(status('thu', 'c-deck')).toBe('late');
    expect(status('fri', 'c-deck')).toBe('ready');
    expect(status('thu', 'c-newsletter')).toBe('ready');
    expect(status('fri', 'c-newsletter')).toBe('risk');
  });

  it('every promise on a marketing card is a promise of the week, with the week’s owner, due day and status', () => {
    for (const day of EXEC_DAYS) {
      const week = promisesOn(day);
      const all = [...funnel(day).promises, ...cac(day).promises, ...calendar(day).promises, ...pipeline(day).promises];
      expect(all.length, day).toBeGreaterThan(0);
      for (const p of all) {
        const w = week.find((x) => x.id === p.id)!;
        expect(w, `${day} ${p.id}`).toBeDefined();
        expect([p.owner.id, p.due, p.status], `${day} ${p.id}`).toEqual([w.ownerId, w.due, w.status]);
      }
    }
  });
});

describe(`${PERSONA}: the week is visible in the data`, () => {
  it('something changes on every card from Monday to Friday', () => {
    for (const id of ['cmo.funnel', 'cmo.cac', 'cmo.calendar', 'cmo.pipeline'])
      expect(new Set(EXEC_DAYS.map((day) => JSON.stringify(execData(id, day)))).size, id).toBe(5);
  });

  it('every marketing-sourced customer name is invented and does not clash with the world’s', () => {
    const world = new Set([EXEC_WORLD.company.name, ...EXEC_WORLD.customers.map((c) => c.name)]);
    const names = cmoFacts.wins.filter((w) => w.id !== EXEC_WORLD.keys.deal).map((w) => w.customer);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(world.has(n), n).toBe(false);
  });
});
