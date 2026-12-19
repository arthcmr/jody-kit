// The chief technology officer's cards against the fixture week (docs/exec-cards.md, copied from cfo.test.ts).
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExecCard, execCardsOf, execCto, isEmptyView, type ExecView } from 'jody-kit/exec';
import { FIXED_TIME_ZONE } from '../../clock';
import { attentionArc, auditPersona, variantsOf } from '../audit';
import { execSources } from '../connectors';
import { incidentsOn, projectsOn, promisesMoving, promisesOn, spendByCategory } from '../selectors';
import { EXEC_DAYS, dayNow, type ExecDay } from '../week';
import { EXEC_WORLD, STORY } from '../world';
import { EXEC_SCENARIOS, execAsOf, execData, execEdges, execOwner, execState } from './index';

const PERSONA = 'cto' as const;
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
    expect(cards.map((s) => s.title)).toEqual(['Quarter deliveries', 'Incidents', 'Bottlenecks', 'Infra cost']);
  });

  it('every card returns eight valid views of the kinds it declares, on every day and in every edge case', () => {
    expect(auditPersona(PERSONA)).toEqual([]);
  });

  it('every treatment pair differs in kind: 32 variants in all', () => {
    const all = cards.flatMap(variantsOf);
    expect(all).toHaveLength(cards.length * 8);
    for (const spec of cards) for (const t of spec.takes) expect(t.kinds.a, `${spec.id} ${t.id}`).not.toBe(t.kinds.b);
  });

  it('the four cards between them use a wide range of kinds', () => {
    const kinds = new Set(cards.flatMap(variantsOf).map((v) => v.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(10);
  });

  it('on a normal day no variant is empty: every one has something to draw', () => {
    for (const day of EXEC_DAYS)
      for (const v of cards.flatMap(variantsOf)) {
        const view = v.spec.takes[v.take]![v.display](execData(v.spec.id, day)) as ExecView;
        expect(isEmptyView(view), `${v.spec.id} ${v.caption} on ${day}`).toBe(false);
      }
  });

  it('every card shows the open promises that could move its number in at least one take', () => {
    for (const spec of cards) {
      const kinds = spec.takes.flatMap((t) => [t.kinds.a, t.kinds.b]);
      expect(kinds, spec.id).toContain('promises');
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
  it('deliveries are calm until the identity work moves out on Wednesday, with two customers waiting', () => {
    expect(attentionArc('cto.deliveries')).toEqual({ mon: 'calm', tue: 'calm', wed: 'act', thu: 'act', fri: 'act' });
  });
  it('incidents are calm, act the morning after the outage, and watch while the error budget is spent', () => {
    expect(attentionArc('cto.incidents')).toEqual({ mon: 'calm', tue: 'calm', wed: 'act', thu: 'watch', fri: 'watch' });
  });
  it('bottlenecks pile up on Wednesday and clear by Friday', () => {
    expect(attentionArc('cto.bottlenecks')).toEqual({
      mon: 'calm',
      tue: 'calm',
      wed: 'watch',
      thu: 'watch',
      fri: 'calm',
    });
  });
  it('infra cost flips on Tuesday, when the inference bill lands, and eases once the cap is in on Friday', () => {
    expect(attentionArc('cto.infra')).toEqual({ mon: 'calm', tue: 'act', wed: 'act', thu: 'act', fri: 'watch' });
  });
});

describe(`${PERSONA}: figures shared with other cards come from the same selectors`, () => {
  const deliveries = (day: ExecDay) => execData('cto.deliveries', day) as execCto.DeliveriesData;
  const incidents = (day: ExecDay) => execData('cto.incidents', day) as execCto.IncidentsData;
  const bottlenecks = (day: ExecDay) => execData('cto.bottlenecks', day) as execCto.BottlenecksData;
  const infra = (day: ExecDay) => execData('cto.infra', day) as execCto.InfraCostData;
  const key = EXEC_WORLD.keys.project;

  it('the projects are the week’s, and the key one slips by the week’s days from Wednesday', () => {
    for (const day of EXEC_DAYS) {
      const d = deliveries(day);
      expect(
        d.projects.map((p) => [p.id, p.end, p.committedEnd, p.progress]),
        day,
      ).toEqual(projectsOn(day).map((p) => [p.id, p.end, p.committedEnd, p.progress]));
      const sso = execCto.deliveryRows(d).find((r) => r.id === key)!;
      expect(sso.slip, day).toBe(day === 'mon' || day === 'tue' ? 0 : STORY.slipDays);
      expect(sso.status, day).toBe(day === 'mon' || day === 'tue' ? 'on' : 'late');
    }
  });

  it('the other projects are never late, and one is at risk all week', () => {
    for (const day of EXEC_DAYS) {
      const c = execCto.deliveryCounts(execCto.deliveryRows(deliveries(day)));
      expect(c.risk, day).toBe(1);
      expect(c.late, day).toBe(day === 'mon' || day === 'tue' ? 0 : 1);
    }
    expect(deliveries('mon').weekStart).toEqual({ on: 5, risk: 1, late: 0 });
  });

  it('the two customer promises are the week’s: same owner, due day, status and the customers’ yearly value', () => {
    for (const day of EXEC_DAYS) {
      const week = promisesOn(day).filter((p) => ['p-sso-a', 'p-sso-b'].includes(p.id));
      expect(
        deliveries(day).promises.map((p) => [p.id, p.owner.id, p.due, p.status]),
        day,
      ).toEqual(week.map((p) => [p.id, p.ownerId, p.due, p.status]));
    }
    const wed = deliveries('wed').promises;
    expect(wed.map((p) => p.amount)).toEqual([STORY.rippleA, STORY.rippleB]);
    expect(wed.every((p) => p.status === 'at-risk')).toBe(true);
    // the new end is after both dates the customers were given
    const end = deliveries('wed').projects.find((p) => p.id === key)!.end;
    expect(wed.every((p) => end > (p.due as number))).toBe(true);
  });

  it('the outage is the week’s: 47 minutes, from Wednesday, and the review is owed until the promise is kept', () => {
    for (const day of EXEC_DAYS) {
      const d = incidents(day);
      const week = d.incidents.filter((i) => i.at >= d.weekStart);
      expect(
        week.map((i) => i.id),
        day,
      ).toEqual(incidentsOn(day).map((i) => i.id));
    }
    expect(incidents('tue').incidents.filter((i) => i.at >= incidents('tue').weekStart)).toEqual([]);
    const wed = incidents('wed');
    expect(wed.incidents.find((i) => i.id === 'i-api')).toMatchObject({
      minutes: STORY.outageMinutes,
      severity: 1,
      fixed: true,
    });
    expect(execCto.weekMinutes(wed)).toBe(STORY.outageMinutes);
    expect(wed.incidents.find((i) => i.id === 'i-api')!.postmortem).toBe('owed');
    expect(incidents('thu').incidents.find((i) => i.id === 'i-api')!.postmortem).toBe('owed');
    expect(incidents('fri').incidents.find((i) => i.id === 'i-api')!.postmortem).toBe('published');
    expect(incidents('fri').promises.map((p) => [p.id, p.status])).toEqual([['p-postmortem', 'kept']]);
  });

  it('the days add up: each day’s minutes are its incidents’, and the budget is spent on Wednesday', () => {
    for (const day of EXEC_DAYS) {
      const d = incidents(day);
      expect(execCto.downtimeMinutes(d), day).toBe(d.incidents.reduce((a, i) => a + i.minutes, 0));
    }
    expect(execCto.downtimeMinutes(incidents('tue'))).toBeLessThanOrEqual(incidents('tue').budgetMinutes);
    expect(execCto.downtimeMinutes(incidents('wed'))).toBeGreaterThan(incidents('wed').budgetMinutes);
  });

  it('what is stuck follows the story: reviews wait over two days, tasks are blocked', () => {
    const counts = (day: ExecDay) => {
      const c = execCto.bottleneckCounts(bottlenecks(day));
      return [c.reviews, c.blocked];
    };
    expect(EXEC_DAYS.map(counts)).toEqual([
      [3, 2],
      [4, 1],
      [6, 2],
      [6, 3],
      [4, 2],
    ]);
    // the single sign-on change is the oldest review waiting until Thursday evening
    expect(execCto.stuckReviews(bottlenecks('thu'))[0]).toMatchObject({
      title: 'Identity provider adapter for single sign-on',
    });
    expect(execCto.stuckReviews(bottlenecks('fri')).map((r) => r.title)).not.toContain(
      'Identity provider adapter for single sign-on',
    );
  });

  it('the promises held up by stuck work are the week’s single sign-on promises, with the week’s status', () => {
    for (const day of EXEC_DAYS) {
      const d = bottlenecks(day);
      const week = promisesMoving(day, 'delivery').filter((p) => ['p-sso-a', 'p-sso-b'].includes(p.id));
      expect(
        d.promises.map((p) => [p.id, p.status, p.project]),
        day,
      ).toEqual(week.map((p) => [p.id, p.status, EXEC_WORLD.projects[0]!.name]));
    }
  });

  it('the engineers are invented people who are not at the company already', () => {
    const names = new Set(EXEC_WORLD.people.map((p) => p.name));
    const d = bottlenecks('thu');
    for (const r of d.reviews) expect(names.has(r.author.name), r.author.name).toBe(false);
  });

  it('infra cost reads the finance chief’s spend categories: the same ids, days and dollars, on every day', () => {
    for (const day of EXEC_DAYS) {
      const d = infra(day);
      const all = spendByCategory(day);
      expect(
        d.categories.map((c) => c.id),
        day,
      ).toEqual(['cloud', 'ai']);
      for (const c of d.categories) expect(c, `${day} ${c.id}`).toEqual(all.find((x) => x.id === c.id));
      const cfo = execData('cfo.spend', day) as { days: number[]; categories: Array<{ id: string; daily: number[] }> };
      expect(d.days, day).toEqual(cfo.days);
      for (const c of d.categories)
        expect(c.daily, `${day} ${c.id}`).toEqual(cfo.categories.find((x) => x.id === c.id)!.daily);
    }
  });

  it('the spike is the week’s inference bill, and the cap is the engineering chief’s promise', () => {
    expect(execCto.infraRows(infra('mon'))[0]!.times).toBeLessThan(1.1);
    const tue = execCto.infraRows(infra('tue')).find((r) => r.id === 'ai')!;
    expect(tue.times).toBeGreaterThan(2);
    expect(tue.over).toBeGreaterThan(STORY.spikeAmount - 10_000);
    expect(infra('mon').promises).toEqual([]);
    expect(infra('tue').promises.map((p) => [p.id, p.status, p.saving, p.owner.id])).toEqual([
      ['p-ai-cap', 'open', STORY.aiCap, 'exec-cto'],
    ]);
    expect(infra('thu').capped).toEqual([]);
    expect(infra('fri').capped).toEqual(['ai']);
    expect(infra('fri').promises[0]!.status).toBe('kept');
  });
});
