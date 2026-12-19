// The chief revenue officer's cards against the fixture week: titles, the eight variants on every day and edge, every
// state, the attention arcs, and the figures shared with other cards (the key deal's value, the promise about it).
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExecCard, execCardsOf, execCro, isEmptyView, type ExecView } from 'jody-kit/exec';
import { FIXED_TIME_ZONE } from '../../clock';
import { attentionArc, auditPersona, variantsOf } from '../audit';
import { execSources } from '../connectors';
import { dealsOn, keyDeal, promisesOn } from '../selectors';
import { EXEC_DAYS, WEEK_EVENTS, dayNow, type ExecDay } from '../week';
import { EXEC_WORLD, STORY } from '../world';
import { EXEC_SCENARIOS, execAsOf, execData, execEdges, execOwner, execState } from './index';

const PERSONA = 'cro' as const;
const cards = execCardsOf(PERSONA);

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  errors.mockRestore();
});

const target = (day: ExecDay) => execData('cro.target', day) as execCro.QuarterTargetData;
const deals = (day: ExecDay) => execData('cro.deals', day) as execCro.DecidingDealsData;
const stalled = (day: ExecDay) => execData('cro.stalled', day) as execCro.StalledDealsData;
const risk = (day: ExecDay) => execData('cro.risk', day) as execCro.AtRiskData;

describe(`${PERSONA}: cards and data`, () => {
  it('has its cards, in the order of the brief', () => {
    expect(cards.map((s) => s.title)).toEqual([
      'Quarter target',
      'Deals that decide',
      'Stalled deals',
      'At-risk customers',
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

  it('the cards use a wide range of kinds', () => {
    const kinds = new Set(cards.flatMap(variantsOf).map((v) => v.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(11);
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
  it('the quarter slips behind target while the key deal is stalled, and is calm once it closes', () => {
    expect(attentionArc('cro.target')).toEqual({ mon: 'calm', tue: 'watch', wed: 'watch', thu: 'calm', fri: 'calm' });
  });
  it('the deals that decide turn urgent when the biggest one stalls days before its close date, then watchful', () => {
    expect(attentionArc('cro.deals')).toEqual({ mon: 'calm', tue: 'act', wed: 'act', thu: 'watch', fri: 'watch' });
  });
  it('stalled deals watch the deal quiet for 25 days, are urgent while the key deal is quiet, and watch once it signs', () => {
    expect(attentionArc('cro.stalled')).toEqual({ mon: 'watch', tue: 'act', wed: 'act', thu: 'watch', fri: 'watch' });
  });
  it('at-risk customers: calm, then a complaint, then the slipped delivery makes a renewal urgent', () => {
    expect(attentionArc('cro.risk')).toEqual({ mon: 'calm', tue: 'watch', wed: 'act', thu: 'act', fri: 'watch' });
  });
});

describe(`${PERSONA}: figures shared with other cards come from the same selectors`, () => {
  it('the key deal has one value everywhere: the world, the promise it rides on, the pipeline, the closed list', () => {
    for (const day of EXEC_DAYS) {
      const live = keyDeal(day);
      expect(live.value, day).toBe(STORY.dealValue);
      for (const list of [deals(day).deals, stalled(day).deals, target(day).deals]) {
        const d = list.find((x) => x.id === live.id)!;
        expect(d.value, day).toBe(STORY.dealValue);
        expect(d.owner.id, day).toBe(live.ownerId);
        expect(d.promise, day).toMatchObject({
          id: 'p-deal',
          status: promisesOn(day).find((p) => p.id === 'p-deal')!.status,
          due: promisesOn(day).find((p) => p.id === 'p-deal')!.due,
        });
      }
    }
    const closed = target('thu').closed.find((c) => c.name === keyDeal('thu').name)!;
    expect(closed.value).toBe(STORY.dealValue);
    expect(closed.closedAt).toBe(WEEK_EVENTS.dealClosed.at);
  });

  it('every deal of the board is a deal of the world, with the week’s stage', () => {
    for (const day of EXEC_DAYS) {
      const want = dealsOn(day).map((d) => [d.id, d.value, d.stage === 'won' ? 'won' : 'open']);
      expect(
        target(day).deals.map((d) => [d.id, d.value, d.status]),
        day,
      ).toEqual(want);
    }
    expect(EXEC_WORLD.deals.length).toBe(9);
  });

  it('the key deal is stalled on Tuesday and Wednesday only, and shows on the stalled card only then', () => {
    for (const day of EXEC_DAYS) {
      const on = execCro.stalledDeals(stalled(day)).some((x) => x.id === keyDeal(day).id);
      expect(on, day).toBe(day === 'tue' || day === 'wed');
    }
  });

  it('the key deal is on the deals that decide all week: open until Wednesday, signed from Thursday', () => {
    for (const day of EXEC_DAYS) {
      const row = execCro.decidingDeals(deals(day)).find((x) => x.id === keyDeal(day).id)!;
      expect(row, day).toBeDefined();
      expect(row.status, day).toBe(day === 'thu' || day === 'fri' ? 'won' : 'open');
    }
  });

  it('the quarter: closed grows by the key deal on Thursday and a small one on Friday', () => {
    const closed = (day: ExecDay) => execCro.quarterFigures(target(day)).closed;
    expect(closed('mon')).toBe(640_000);
    expect(closed('wed')).toBe(640_000);
    expect(closed('thu') - closed('wed')).toBe(STORY.dealValue);
    expect(closed('fri') - closed('thu')).toBe(24_000);
  });

  it('closed counted once: the signed deal leaves the weighted pipeline the day it enters closed', () => {
    const w = (day: ExecDay) => execCro.quarterFigures(target(day)).weighted;
    // Wednesday: the stalled deal still counts, at half its odds
    expect(w('tue') - w('wed')).toBe(0);
    expect(w('wed') - w('thu')).toBe(Math.round(STORY.dealValue * 0.8 * 0.5));
  });

  it('the last point of the trend is today’s figure, and earlier days keep their figures from one board to the next', () => {
    for (const day of EXEC_DAYS) {
      const f = execCro.quarterFigures(target(day));
      const last = target(day).trend.at(-1)!;
      expect([last.closed, last.weighted], day).toEqual([f.closed, f.weighted]);
    }
    expect(target('mon').trend.slice(0, -1)).toEqual(target('tue').trend.slice(0, -2));
  });

  it('deals with a promise carry the promise’s owner and due day, and the key deal’s is the CRO’s own', () => {
    const p = deals('tue').deals.find((x) => x.id === keyDeal('tue').id)!.promise!;
    expect(p.owner.id).toBe('exec-cro');
    expect(p.due).toBe(promisesOn('tue').find((x) => x.id === 'p-deal')!.due);
  });

  it('the customers are the world’s, and the delivery that slipped puts their promises at risk from Wednesday', () => {
    expect(risk('mon').customers.map((c) => [c.id, c.arr, c.renewAt])).toEqual(
      EXEC_WORLD.customers.map((c) => [c.id, c.arr, c.renewAt]),
    );
    const moonrake = (day: ExecDay) => risk(day).customers.find((c) => c.id === EXEC_WORLD.keys.rippleA)!;
    expect(moonrake('tue').promises.find((p) => p.id === 'p-sso-a')!.status).toBe('open');
    expect(moonrake('wed').promises.find((p) => p.id === 'p-sso-a')!.status).toBe('at-risk');
    expect(moonrake('wed').promises.find((p) => p.id === 'p-sso-a')!.owner.id).toBe('exec-cto');
    // its renewal is the amount the promise rides on in the finance card
    expect(moonrake('wed').arr).toBe(STORY.rippleA);
    const other = risk('wed').customers.find((c) => c.id === EXEC_WORLD.keys.rippleB)!;
    expect(other.arr).toBe(STORY.rippleB);
    expect(other.promises.find((p) => p.id === 'p-sso-b')!.status).toBe('at-risk');
  });

  it('a customer is flagged for the reason a reader can see', () => {
    const flaggedOn = (day: ExecDay) =>
      execCro.flagged(risk(day)).map(({ c, r }) => [c.name.split(' ')[0], r.signals.join('+')]);
    expect(flaggedOn('mon')).toEqual([]);
    expect(flaggedOn('tue')).toEqual([['Orchard', 'case']]);
    expect(flaggedOn('wed')).toEqual([
      ['Moonrake', 'case+promise'],
      ['Orchard', 'case'],
      ['Tessera', 'promise'],
    ]);
    // Halcyon's use falls a little more each day and crosses the 20% line on Thursday
    expect(flaggedOn('thu').some(([n, s]) => n === 'Halcyon' && s === 'usage')).toBe(true);
    expect(flaggedOn('wed').some(([n]) => n === 'Halcyon')).toBe(false);
    // the credit case closes on Friday: Moonrake has one signal left
    expect(flaggedOn('fri').find(([n]) => n === 'Moonrake')).toEqual(['Moonrake', 'promise']);
  });

  it('usage helpers: the fall against the first weeks, and the run of weeks down', () => {
    expect(execCro.usageFall([100, 100, 100, 80])).toBeCloseTo(20, 10);
    expect(execCro.usageFall([100, 100])).toBeNull();
    expect(execCro.weeksDown([5, 4, 3, 4, 3, 2])).toBe(2);
    expect(execCro.weeksDown([])).toBe(0);
  });
});
