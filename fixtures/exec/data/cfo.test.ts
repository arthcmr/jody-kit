// The chief financial officer's cards against the fixture week. This file is the pattern for every persona: copy it,
// change PERSONA, and replace the attention arcs and the shared-figure checks with your own (docs/exec-cards.md).
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExecCard, execCardsOf, execCfo, isEmptyView, type ExecView } from 'jody-kit/exec';
import { FIXED_TIME_ZONE } from '../../clock';
import { attentionArc, auditPersona, variantsOf } from '../audit';
import { execSources } from '../connectors';
import { burnOn, cashOn, invoicesOn, keyDeal, promisesMoving, revenueOn, runwayChanges, runwayOn } from '../selectors';
import { EXEC_DAYS, dayNow } from '../week';
import { STORY } from '../world';
import { EXEC_SCENARIOS, execAsOf, execData, execEdges, execOwner, execState } from './index';

const PERSONA = 'cfo' as const;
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
      'Runway',
      'Unusual spend',
      'Revenue vs. forecast',
      'Receivables',
      'Promise impact',
    ]);
  });

  it('every card returns eight valid views of the kinds it declares, on every day and in every edge case', () => {
    expect(auditPersona(PERSONA)).toEqual([]);
  });

  it('every treatment pair differs in kind: 40 variants in all', () => {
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
  it('runway is calm until the hiring decision lands on Wednesday', () => {
    expect(attentionArc('cfo.runway')).toEqual({ mon: 'calm', tue: 'calm', wed: 'watch', thu: 'watch', fri: 'watch' });
  });
  it('unusual spend acts on Tuesday, when the inference bill lands, and watches while the spike weighs on the month', () => {
    expect(attentionArc('cfo.spend')).toEqual({ mon: 'calm', tue: 'act', wed: 'watch', thu: 'watch', fri: 'watch' });
  });
  it('revenue slides behind plan while the deal is stalled, and is calm once it closes', () => {
    expect(attentionArc('cfo.revenue')).toEqual({ mon: 'calm', tue: 'watch', wed: 'act', thu: 'calm', fri: 'calm' });
  });
  it('receivables turn urgent when the oldest invoice reaches 60 days, and calm once it is paid', () => {
    expect(attentionArc('cfo.receivables')).toEqual({
      mon: 'watch',
      tue: 'watch',
      wed: 'act',
      thu: 'calm',
      fri: 'calm',
    });
  });
  it('promise impact is calm on Monday, urgent while the big deal is at risk, and watchful after', () => {
    expect(attentionArc('cfo.impact')).toEqual({ mon: 'calm', tue: 'act', wed: 'act', thu: 'watch', fri: 'watch' });
  });
});

describe(`${PERSONA}: figures shared with other cards come from the same selectors`, () => {
  const runway = (day: (typeof EXEC_DAYS)[number]) => execData('cfo.runway', day) as execCfo.RunwayData;
  const revenue = (day: (typeof EXEC_DAYS)[number]) => execData('cfo.revenue', day) as execCfo.RevenueData;
  const receivables = (day: (typeof EXEC_DAYS)[number]) => execData('cfo.receivables', day) as execCfo.ReceivablesData;
  const impact = (day: (typeof EXEC_DAYS)[number]) => execData('cfo.impact', day) as execCfo.PromiseImpactData;

  it('cash, burn and runway are the week’s', () => {
    for (const day of EXEC_DAYS) {
      const d = runway(day);
      expect(d.cash, day).toBe(cashOn(day));
      expect(d.burn, day).toBe(burnOn(day));
      expect(execCfo.runwayMonths(d.cash, d.burn), day).toBeCloseTo(runwayOn(day), 10);
      expect(d.changes, day).toEqual(runwayChanges(day));
      expect(d.history[d.history.length - 1]).toMatchObject({ cash: d.cash, burn: d.burn });
    }
  });

  it('the hiring decision is the biggest cause of the drop, at the amount the meeting approved', () => {
    const d = runway('wed');
    const hiring = d.changes.find((c) => c.id === 'd-hiring')!;
    expect(hiring.burnDelta).toBe(STORY.hiringBurn);
    const effects = d.changes
      .map((c) => ({ id: c.id, e: execCfo.runwayEffect(d, c) }))
      .sort((a, b) => Math.abs(b.e) - Math.abs(a.e));
    expect(effects[0]!.id).toBe('d-hiring');
    expect(effects[0]!.e).toBeLessThan(-2);
  });

  it('the stalled deal is one value everywhere: the pipeline, the promise, the revenue it would add', () => {
    for (const day of ['mon', 'tue', 'wed'] as const) {
      const promise = impact(day).promises.find((p) => p.id === 'p-deal')!;
      expect(promise.amount, day).toBe(keyDeal(day).value);
      expect(promise.amount, day).toBe(STORY.dealValue);
      expect(revenue(day).committed, day).toEqual([{ id: 'p-deal', label: promise.text, amount: STORY.dealValue }]);
    }
    // once it closes it is booked, not promised: counted once
    expect(revenue('thu').committed).toEqual([]);
    expect(impact('thu').promises.find((p) => p.id === 'p-deal')!.status).toBe('kept');
    expect(
      execCfo.revenueToDate(revenue('thu')).booked! - execCfo.revenueToDate(revenue('wed')).booked!,
    ).toBeGreaterThanOrEqual(STORY.dealValue);
  });

  it('revenue to date is the week’s, and the lines add up to it', () => {
    for (const day of EXEC_DAYS) {
      const d = revenue(day);
      const s = execCfo.revenueToDate(d);
      expect(s.booked, day).toBe(revenueOn(day).booked);
      expect(s.planToDate, day).toBe(revenueOn(day).planToDate);
      expect(s.monthPlan, day).toBe(STORY.monthPlan);
      expect(
        d.lines.reduce((a, l) => a + l.actual, 0),
        day,
      ).toBe(s.booked);
    }
  });

  it('open invoices are the week’s, and the collected one is the promise that was kept', () => {
    for (const day of EXEC_DAYS)
      expect(
        receivables(day).invoices.map((v) => v.id),
        day,
      ).toEqual(invoicesOn(day).map((v) => v.id));
    const paid = receivables('wed').invoices.find((v) => v.id === 'inv-1')!;
    expect(paid.amount).toBe(impact('wed').promises.find((p) => p.id === 'p-invoice')!.amount);
    expect(execCfo.receivables(receivables('wed')).oldest).toBe(60);
    expect(execCfo.receivables(receivables('wed')).total - execCfo.receivables(receivables('thu')).total).toBe(
      STORY.invoiceAmount - 12_000,
    );
  });

  it('every cash promise on the card is a promise of the week, with the week’s status and amount', () => {
    for (const day of EXEC_DAYS) {
      const want = promisesMoving(day, 'cash').map((p) => [p.id, p.status, p.amount]);
      expect(
        impact(day).promises.map((p) => [p.id, p.status, p.amount]),
        day,
      ).toEqual(want);
    }
    const wed = impact('wed')
      .promises.filter((p) => p.status === 'at-risk')
      .map((p) => p.amount);
    expect(wed).toEqual([STORY.dealValue, STORY.rippleA, STORY.rippleB]);
    expect(impact('wed').monthPlan).toBe(STORY.monthPlan);
  });
});
