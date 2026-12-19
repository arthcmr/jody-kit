// The chief executive's cards against the fixture week: titles, the eight variants on every day and edge, every state,
// the attention arcs, a briefing that is different every morning, and the figures shared with other cards (the key
// deal's value, the runway, the promises and their owners).
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExecCard, execCardsOf, execCeo, execDesign, execHeadlineOf, isEmptyView, type ExecView } from 'jody-kit/exec';
import { FIXED_TIME_ZONE } from '../../clock';
import { attentionArc, auditPersona, variantsOf } from '../audit';
import { execSources } from '../connectors';
import { keyDeal, promisesByOwner, promisesOn, runwayOn } from '../selectors';
import { EXEC_DAYS, WEEK_MEETINGS, dayNow, dayStart, type ExecDay } from '../week';
import { STORY, reportsOf } from '../world';

// Rendering every variant in every state is slow on a busy machine.
vi.setConfig({ testTimeout: 60_000 });
import { ceoFacts } from './ceo';
import { EXEC_SCENARIOS, execAsOf, execData, execEdges, execOwner, execState } from './index';

const PERSONA = 'ceo' as const;
const cards = execCardsOf(PERSONA);

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  errors.mockRestore();
});

const briefing = (day: ExecDay) => execData('ceo.briefing', day) as execCeo.BriefingData;
const tracker = (day: ExecDay) => execData('ceo.promises', day) as execCeo.PromiseTrackerData;
const owed = (day: ExecDay) => execData('ceo.owe', day) as execCeo.OweData;
const pulse = (day: ExecDay) => execData('ceo.reports', day) as execCeo.ReportsPulseData;
const panel = (day: ExecDay) => execData('ceo.company', day) as execCeo.CompanyPanelData;
const viewOf = (cardId: string, take: number, display: 'a' | 'b', day: ExecDay): ExecView => {
  const spec = cards.find((s) => s.id === cardId)!;
  return spec.takes[take]![display](execData(cardId, day)) as ExecView;
};

describe(`${PERSONA}: cards and data`, () => {
  it('has its cards, in the order of the brief', () => {
    expect(cards.map((s) => s.title)).toEqual([
      'Morning briefing',
      'Promise tracker',
      'What I owe',
      'Direct reports pulse',
      'Company panel',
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

  it('the cards use a wide range of kinds', () => {
    const kinds = new Set(cards.flatMap(variantsOf).map((v) => v.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(12);
  });

  it('on a normal day no variant is empty: every one has something to draw', () => {
    for (const day of EXEC_DAYS)
      for (const v of cards.flatMap(variantsOf)) {
        const view = v.spec.takes[v.take]![v.display](execData(v.spec.id, day)) as ExecView;
        expect(isEmptyView(view), `${v.spec.id} ${v.caption} on ${day}`).toBe(false);
      }
  });

  it('numbers and promises travel together: each card has a take that shows promises', () => {
    for (const spec of cards)
      expect(
        spec.takes.some((t) => t.kinds.a === 'promises' || t.kinds.b === 'promises'),
        spec.id,
      ).toBe(true);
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
  it('the briefing is calm on Monday, watchful when the deal stalls, urgent from Wednesday when most areas are off', () => {
    // Friday stays urgent: five areas are still off and the brand refresh has waited six days for my own sign-off
    expect(attentionArc('ceo.briefing')).toEqual({ mon: 'calm', tue: 'watch', wed: 'act', thu: 'act', fri: 'act' });
  });
  it('the promise tracker turns urgent on Thursday, when the forecast and the sales deck go late', () => {
    expect(attentionArc('ceo.promises')).toEqual({ mon: 'calm', tue: 'watch', wed: 'watch', thu: 'act', fri: 'watch' });
  });
  it('what I owe: watchful when the Europe lease reaches 14 days, urgent from the day my own feedback goes late', () => {
    expect(attentionArc('ceo.owe')).toEqual({ mon: 'calm', tue: 'watch', wed: 'act', thu: 'act', fri: 'act' });
  });
  it('the pulse: watchful when the design head has gone 21 days without a 1:1, urgent when a late promise joins it', () => {
    expect(attentionArc('ceo.reports')).toEqual({ mon: 'calm', tue: 'watch', wed: 'watch', thu: 'act', fri: 'watch' });
  });
  it('the company panel: numbers slip from Tuesday, but never two off track at once, so it watches and never shouts', () => {
    expect(attentionArc('ceo.company')).toEqual({
      mon: 'calm',
      tue: 'watch',
      wed: 'watch',
      thu: 'watch',
      fri: 'watch',
    });
  });
});

describe(`${PERSONA}: the briefing is different every morning`, () => {
  it('every one of its eight variants changes from one day to the next', () => {
    const spec = cards[0]!;
    for (const v of variantsOf(spec))
      for (let i = 1; i < EXEC_DAYS.length; i += 1) {
        const a = JSON.stringify(viewOf(spec.id, v.take, v.display, EXEC_DAYS[i - 1]!));
        const b = JSON.stringify(viewOf(spec.id, v.take, v.display, EXEC_DAYS[i]!));
        expect(a, `${v.caption}: ${EXEC_DAYS[i - 1]} and ${EXEC_DAYS[i]}`).not.toBe(b);
      }
  });

  it('the three priorities change every day and are promises of the week with the week’s status', () => {
    const lists = EXEC_DAYS.map((d) =>
      briefing(d)
        .priorities.map((p) => p.id)
        .join(),
    );
    expect(new Set(lists).size).toBe(5);
    for (const day of EXEC_DAYS) {
      expect(briefing(day).priorities).toHaveLength(3);
      for (const p of briefing(day).priorities) {
        const w = promisesOn(day).find((x) => x.id === p.id)!;
        expect([p.owner.id, p.due, p.status], `${p.id} on ${day}`).toEqual([w.owner.id, w.due, w.status]);
      }
    }
  });

  it('today’s meetings are the week’s: Monday’s staff meeting, Wednesday’s outage review, Thursday’s 1:1 with finance', () => {
    expect(briefing('mon').meetings.map((m) => m.id)).toContain('m-staff');
    expect(briefing('wed').meetings.map((m) => m.id)).toContain('m-incident');
    const one = briefing('thu').meetings.find((m) => m.id === 'm-one-on-one')!;
    expect(one.start).toBe(WEEK_MEETINGS.find((m) => m.id === 'm-one-on-one')!.start);
    for (const day of EXEC_DAYS)
      for (const m of briefing(day).meetings) {
        expect(m.start, `${m.id} on ${day}`).toBeGreaterThanOrEqual(dayStart(day));
        expect(m.end, `${m.id} on ${day}`).toBeGreaterThan(m.start);
      }
  });

  it('each area is off on the day the week says: sales when the deal stalls, product when two customers are at risk', () => {
    const health = (day: ExecDay, id: string) => briefing(day).areas.find((a) => a.id === id)!.health;
    expect(health('mon', 'area-cro')).toBe('neutral');
    expect(health('tue', 'area-cro')).toBe('warn');
    expect(health('wed', 'area-cro')).toBe('warn');
    expect(health('thu', 'area-cro')).toBe('neutral');
    // the brand refresh waits on the chief executive: design is off track from Thursday
    expect(health('thu', 'area-design')).toBe('crit');
    expect(health('tue', 'area-cpo')).toBe('neutral');
    expect(health('wed', 'area-cpo')).toBe('warn');
    expect(health('tue', 'area-cfo')).toBe('warn');
    expect(briefing('mon').areas.every((a) => a.health === 'neutral')).toBe(true);
    expect(EXEC_DAYS.map((d) => briefing(d).offYesterday)).toEqual([null, 0, 3, 5, 6]);
  });
});

describe(`${PERSONA}: figures shared with other cards come from the same selectors`, () => {
  it('the key deal is one value everywhere: the briefing, the tracker and the company panel', () => {
    for (const day of ['mon', 'tue', 'wed'] as const) {
      expect(keyDeal(day).value).toBe(STORY.dealValue);
      expect(tracker(day).promises.find((p) => p.id === 'p-deal')!.stake, day).toBe(STORY.dealValue);
      expect(panel(day).promises.find((p) => p.id === 'p-deal')!.stake, day).toEqual({
        value: STORY.dealValue,
        unit: 'money',
      });
    }
    expect(briefing('mon').priorities.find((p) => p.id === 'p-deal')!.stake).toBe(STORY.dealValue);
    expect(tracker('thu').promises.find((p) => p.id === 'p-deal')!.status).toBe('kept');
  });

  it('the company panel shows each executive’s own headline, read through the registry from their own card (JK-76)', () => {
    for (const day of EXEC_DAYS)
      for (const p of ['cfo', 'cro', 'cto', 'cpo', 'cmo', 'design', 'people'] as const) {
        const h = execHeadlineOf(p)!;
        const own = h.read(execData(h.cardId, day));
        const n = panel(day).numbers.find((x) => x.id === `n-${p}`)!;
        expect(h.cardId.startsWith(`${p}.`), h.cardId).toBe(true);
        expect([n.label, n.unit, n.goodWhen], `${day} ${p}`).toEqual([h.label, h.unit, h.goodWhen]);
        expect(n.value, `${day} ${p}`).toBe(own.value ?? 0);
        expect(n.health, `${day} ${p}`).toBe(own.tone === 'good' ? 'neutral' : own.tone);
        expect(n.target ?? null, `${day} ${p}`).toBe(own.target ?? null);
      }
    // and the numbers are the week's: the runway is the finance chief's, the slip makes one delivery late
    for (const day of EXEC_DAYS) {
      const n = (id: string) => panel(day).numbers.find((x) => x.id === id)!;
      expect(n('n-cfo').value, day).toBeCloseTo(runwayOn(day), 10);
      expect(n('n-cto').value, day).toBe(day === 'mon' || day === 'tue' ? 0 : 1);
      expect(n('n-cpo').value, day).toBe(day === 'wed' || day === 'thu' || day === 'fri' ? 2 : 0);
      expect(panel(day).numbers.map((x) => x.who.id)).toEqual(
        ['cfo', 'cro', 'cto', 'cpo', 'cmo', 'design', 'people'].map((p) => `exec-${p}`),
      );
    }
    expect(panel('mon').numbers.every((n) => n.previous === null)).toBe(true);
    expect(panel('fri').numbers.find((n) => n.id === 'n-cfo')!.previous).toBeCloseTo(runwayOn('thu'), 10);
  });

  it('what I owe holds the brand refresh the head of design is waiting on: the same item, at the same age', () => {
    for (const day of EXEC_DAYS) {
      const mine = owed(day).items.find((i) => i.id === 'ap-wordmark')!;
      const theirs = (execData('design.approval', day) as execDesign.ApprovalData).items.find(
        (i) => i.id === 'ap-wordmark',
      )!;
      expect(theirs.approver.id, day).toBe('exec-ceo');
      expect(mine.askedAt, day).toBe(theirs.submittedAt);
      expect(execCeo.waitDays(mine, dayNow(day)), day).toBe(execDesign.waitedDays(dayNow(day), theirs.submittedAt));
    }
    expect(
      execCeo.waitDays(
        owed('thu').items.find((i) => i.id === 'ap-wordmark')!,
        dayNow('thu'),
      ),
    ).toBe(5);
    expect(owed('thu').items.find((i) => i.id === 'ap-wordmark')!.status).toBe('late');
  });

  it('the tracker holds the direct reports’ promises with the week’s owners, due days and statuses', () => {
    const ids = new Set(reportsOf('ceo').map((p) => p.id));
    for (const day of EXEC_DAYS) {
      const want = promisesOn(day)
        .filter((p) => ids.has(p.ownerId))
        .map((p) => [p.id, p.ownerId, p.due, p.status]);
      expect(
        tracker(day).promises.map((p) => [p.id, p.owner.id, p.due, p.status]),
        day,
      ).toEqual(want);
    }
    // kept promises say when they arrived: the forecast and the sales deck came after their dates
    const fri = tracker('fri');
    expect(fri.promises.filter((p) => p.status === 'kept').every((p) => p.doneAt != null)).toBe(true);
    expect(execCeo.keptOnTime(fri.promises.find((p) => p.id === 'p-forecast')!)).toBe(false);
    expect(execCeo.keptOnTime(fri.promises.find((p) => p.id === 'p-deal')!)).toBe(true);
  });

  it('the delivery rate counts only promises that came due: none until Thursday, a third on Thursday, three in four on Friday', () => {
    const rate = (day: ExecDay) => execCeo.tally(tracker(day).promises).rate;
    expect([rate('mon'), rate('tue'), rate('wed')]).toEqual([null, null, null]);
    expect(rate('thu')).toBeCloseTo(100 / 3, 5);
    expect(rate('fri')).toBeCloseTo(75, 5);
  });

  it('the promises I owe that the week knows about have the week’s status and due day', () => {
    for (const day of EXEC_DAYS) {
      const want = promisesByOwner(day, 'exec-ceo').map((p) => [p.id, p.due, p.status]);
      const got = owed(day)
        .items.filter((i) => i.id.startsWith('p-'))
        .map((i) => [i.id, i.due, i.status]);
      expect(got, day).toEqual(want);
    }
    expect(owed('wed').items.find((i) => i.id === 'p-feedback')!.status).toBe('late');
    expect(owed('wed').owner.id).toBe('exec-ceo');
  });

  it('what I owe shrinks as promises are kept, and the late feedback stays', () => {
    const open = (day: ExecDay) => execCeo.openItems(owed(day)).length;
    expect(EXEC_DAYS.map(open)).toEqual([7, 6, 7, 6, 4]);
    expect(execCeo.openItems(owed('fri')).map((i) => i.id)).toEqual([
      'p-feedback',
      'o-board',
      'o-lease',
      'ap-wordmark',
    ]);
    expect(
      execCeo.waitDays(
        owed('mon').items.find((i) => i.id === 'o-lease')!,
        dayNow('mon'),
      ),
    ).toBe(13);
    expect(
      execCeo.waitDays(
        owed('tue').items.find((i) => i.id === 'o-lease')!,
        dayNow('tue'),
      ),
    ).toBe(14);
  });

  it('the pulse lists the chief executive’s direct reports, with the 1:1 the week holds', () => {
    for (const day of EXEC_DAYS)
      expect(
        pulse(day).reports.map((r) => r.who.id),
        day,
      ).toEqual(reportsOf('ceo').map((p) => p.id));
    // the finance chief's 1:1 is the week's meeting, on Thursday at 3 pm
    const slot = WEEK_MEETINGS.find((m) => m.id === 'm-one-on-one')!.start;
    expect(pulse('thu').reports.find((r) => r.who.id === 'exec-cfo')!.nextOneOnOne).toBe(slot);
    expect(pulse('fri').reports.find((r) => r.who.id === 'exec-cfo')!.lastOneOnOne).toBe(slot);
    expect(ceoFacts.oneOnOnes('exec-cfo', 'thu').last).toBe(slot - 7 * 86_400_000);
  });

  it('the design head has not had a 1:1 for 20 days on Monday and 21 on Tuesday: the cancelled one is why', () => {
    const design = (day: ExecDay) => pulse(day).reports.find((r) => r.who.id === 'exec-design')!;
    expect(execCeo.sinceLast(design('mon'), dayNow('mon'))).toBe(20);
    expect(execCeo.isStale(design('mon'), dayNow('mon'))).toBe(false);
    expect(execCeo.sinceLast(design('tue'), dayNow('tue'))).toBe(21);
    expect(execCeo.isStale(design('tue'), dayNow('tue'))).toBe(true);
    expect(design('fri').nextOneOnOne).toBe(dayStart('mon') + 7 * 86_400_000 + 11 * 3_600_000);
  });

  it('each report’s promises are the week’s, and the agenda starts with what is late or at risk', () => {
    for (const day of EXEC_DAYS)
      for (const r of pulse(day).reports)
        expect(
          r.promises.map((p) => [p.id, p.status]),
          `${r.who.id} on ${day}`,
        ).toEqual(promisesByOwner(day, r.who.id).map((p) => [p.id, p.status]));
    const cfo = pulse('thu').reports.find((r) => r.who.id === 'exec-cfo')!;
    expect(cfo.agenda[0]).toMatchObject({ source: 'promise', status: 'late' });
  });
});
