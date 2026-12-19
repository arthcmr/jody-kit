// The chief product officer's cards against the fixture week: every variant is valid and renders in every state, each
// card asks for attention on the days the week says, and the figures it shares with other boards are the week's.
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExecCard, execCardsOf, execCpo, isEmptyView, type ExecView } from 'jody-kit/exec';
import { FIXED_TIME_ZONE } from '../../clock';
import { attentionArc, auditPersona, variantsOf } from '../audit';
import { execSources } from '../connectors';
import { projectsOn, promisesByOwner, promisesDueOn, promisesMoving, promisesOn } from '../selectors';
import { EXEC_DAYS, dayNow } from '../week';
import { EXEC_WORLD, STORY } from '../world';
import { EXEC_SCENARIOS, execAsOf, execData, execEdges, execOwner, execState } from './index';

const PERSONA = 'cpo' as const;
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
      'Usage health',
      'Launch results',
      'Voice of the customer',
      'Roadmap promises',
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
  it('usage is calm until enterprise actives dip after Wednesday’s outage, and calm again by Friday', () => {
    expect(attentionArc('cpo.usage')).toEqual({ mon: 'calm', tue: 'calm', wed: 'watch', thu: 'watch', fri: 'calm' });
  });
  it('launch results turn to watch when Guided setup ends its 30 days under target, on Wednesday', () => {
    expect(attentionArc('cpo.launches')).toEqual({
      mon: 'calm',
      tue: 'calm',
      wed: 'watch',
      thu: 'watch',
      fri: 'watch',
    });
  });
  it('the voice of the customer flips as single sign-on mentions climb: watch on Wednesday, act on Thursday', () => {
    expect(attentionArc('cpo.voice')).toEqual({ mon: 'calm', tue: 'calm', wed: 'watch', thu: 'act', fri: 'act' });
  });
  it('roadmap promises are calm until the delivery slips on Wednesday, then act while two customers are promised the old date', () => {
    expect(attentionArc('cpo.promises')).toEqual({ mon: 'calm', tue: 'calm', wed: 'act', thu: 'act', fri: 'act' });
  });
});

describe(`${PERSONA}: figures shared with other cards come from the same selectors`, () => {
  type Day = (typeof EXEC_DAYS)[number];
  const roadmap = (day: Day) => execData('cpo.promises', day) as execCpo.RoadmapPromisesData;
  const usage = (day: Day) => execData('cpo.usage', day) as execCpo.UsageHealthData;
  const launches = (day: Day) => execData('cpo.launches', day) as execCpo.LaunchResultsData;
  const voice = (day: Day) => execData('cpo.voice', day) as execCpo.CustomerVoiceData;
  const project = EXEC_WORLD.keys.project;

  it('the delivery slips by the week’s 14 days from Wednesday, and not before', () => {
    for (const day of EXEC_DAYS) {
      const x = roadmap(day).deliveries.find((v) => v.id === project)!;
      const week = projectsOn(day).find((v) => v.id === project)!;
      expect(x.end, day).toBe(week.end);
      expect(x.committedEnd, day).toBe(week.committedEnd);
      expect(execCpo.slipDays(x), day).toBe(day === 'mon' || day === 'tue' ? 0 : STORY.slipDays);
    }
  });

  it('the two customer promises are the week’s, with its owners, dates, statuses and the revenue the CFO sees', () => {
    for (const day of EXEC_DAYS) {
      const want = promisesOn(day).filter((p) => ['p-sso-a', 'p-sso-b'].includes(p.id));
      const got = roadmap(day).promises.filter((p) => p.deliveryId === project);
      expect(
        got.map((p) => [p.id, p.owner.id, p.due, p.status, p.to]),
        day,
      ).toEqual(want.map((p) => [p.id, p.owner.id, p.due, p.status, p.to]));
      const cfo = (execData('cfo.impact', day) as { promises: Array<{ id: string; amount: number }> }).promises;
      for (const p of got) expect(p.stake, `${day} ${p.id}`).toBe(cfo.find((c) => c.id === p.id)!.amount);
    }
    expect(
      roadmap('wed')
        .promises.filter((p) => p.deliveryId === project)
        .map((p) => p.stake),
    ).toEqual([STORY.rippleA, STORY.rippleB]);
    // both customers are promised a date the new end falls after
    const wed = roadmap('wed');
    for (const p of wed.promises.filter((p) => p.deliveryId === project)) {
      expect(p.status).toBe('at-risk');
      expect(execCpo.missBy(p, wed.deliveries)).toBeGreaterThanOrEqual(7);
    }
    expect(
      roadmap('mon')
        .promises.filter((p) => p.deliveryId === project)
        .every((p) => p.status === 'open'),
    ).toBe(true);
  });

  it('the roadmap mixes customers and the board, with at least one promise kept', () => {
    const d = roadmap('thu');
    expect(new Set(d.promises.map((p) => p.audience))).toEqual(new Set(['customer', 'board']));
    expect(d.promises.some((p) => p.status === 'kept')).toBe(true);
  });

  it('the product chief’s own promise (the interviews readout) is the week’s on the usage and launch cards', () => {
    for (const day of EXEC_DAYS) {
      const own = promisesByOwner(day, 'exec-cpo').find((p) => p.id === 'p-readout')!;
      for (const list of [usage(day).promises, launches(day).promises, voice(day).promises]) {
        const p = list.find((x) => x.id === 'p-readout')!;
        expect([p.owner.id, p.due, p.status], day).toEqual([own.owner.id, own.due, own.status]);
      }
    }
    expect(promisesDueOn('mon', 'fri').some((p) => p.id === 'p-readout')).toBe(true);
  });

  it('the outage postmortem joins the usage card from Wednesday, when the incident does', () => {
    expect(usage('tue').promises.map((p) => p.id)).toEqual(['p-readout']);
    expect(usage('wed').promises.map((p) => p.id)).toEqual(['p-readout', 'p-postmortem']);
  });

  it('weekly actives are the sum of the segments, and enterprise carries the dip', () => {
    for (const day of EXEC_DAYS) {
      const d = usage(day);
      expect(execCpo.usageNow(d).now, day).toBe(d.segments.reduce((a, s) => a + s.wau, 0));
    }
    const ent = (day: Day) => usage(day).segments.find((s) => s.id === 'enterprise')!;
    expect(ent('wed').wau).toBeLessThan(ent('wed').prev);
    expect(ent('fri').wau).toBeGreaterThan(ent('fri').prev);
    const dips = (day: Day) => usage(day).segments.map((x) => [x.id, (x.wau - x.prev) / x.prev] as const);
    expect(dips('wed').sort((a, b) => a[1] - b[1])[0]![0]).toBe('enterprise');
  });

  it('retention counts a week only once it has been lived', () => {
    const d = usage('thu');
    const latest = d.retention.cohorts[d.retention.cohorts.length - 1]!;
    expect(latest.retained).toEqual([expect.any(Number), null, null, null]);
    expect(execCpo.retentionAt(d, 4).latest!.label).toBe('Dec 8');
    expect(execCpo.retentionAt(d, 4).value).toBeGreaterThan(d.retentionFloor);
  });

  it('Guided setup crosses its 30 days on Wednesday, and Calendar sync appears the day after it went out', () => {
    const find = (day: Day, name: string) => launches(day).launches.find((l) => l.name === name);
    expect(execCpo.launchPace(find('tue', 'Guided setup')!, dayNow('tue')).past).toBe(false);
    expect(execCpo.launchPace(find('wed', 'Guided setup')!, dayNow('wed')).word).toBe('Below target');
    expect(find('tue', 'Calendar sync')).toBeUndefined();
    expect(find('wed', 'Calendar sync')).toBeDefined();
    // adoption only grows
    for (const l of launches('fri').launches) {
      const v = l.history.map((h) => h.v);
      expect(v, l.name).toEqual([...v].sort((a, b) => a - b));
      expect(v[v.length - 1], l.name).toBe(l.adoption);
    }
  });

  it('mentions of single sign-on climb from the day the customers are told, and nothing else rises', () => {
    const rows = (day: Day) => execCpo.themeRows(voice(day));
    const sso = (day: Day) => rows(day).find((t) => t.id === 'sso')!;
    expect(sso('mon').times).toBeLessThan(1.5);
    expect(sso('wed').times).toBeGreaterThanOrEqual(1.5);
    expect(sso('thu').times).toBeGreaterThanOrEqual(2);
    expect(execCpo.riser(voice('thu'))!.id).toBe('sso');
    for (const day of EXEC_DAYS)
      for (const t of rows(day).filter((t) => t.id !== 'sso')) expect(t.times!, `${day} ${t.id}`).toBeLessThan(1.5);
    for (const day of EXEC_DAYS)
      for (const t of voice(day).themes)
        expect(
          t.bySource.reduce((a, v) => a + v, 0),
          `${day} ${t.id}`,
        ).toBe(t.daily.slice(-7).reduce((a, v) => a + v, 0));
  });

  it('the voice card answers the same two customer promises as the roadmap, with the same revenue', () => {
    for (const day of EXEC_DAYS) {
      const v = voice(day).promises.filter((p) => p.themeId === 'sso');
      expect(
        v.map((p) => [p.id, p.status, p.stake]),
        day,
      ).toEqual(
        roadmap(day)
          .promises.filter((p) => p.deliveryId === project)
          .map((p) => [p.id, p.status, p.stake]),
      );
    }
    expect(promisesMoving('wed', 'delivery').filter((p) => p.ref === project)).toHaveLength(2);
  });
});
