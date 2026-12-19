// The head of design and brand's cards against the fixture week. Copied from the finance chief's test (the pattern
// for every persona): the generic checks run on every variant, every day and every edge case; the attention arcs and
// the shared-figure checks are this persona's own.
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExecCard, execCardsOf, execDesign, isEmptyView, type ExecView } from 'jody-kit/exec';
import { FIXED_TIME_ZONE } from '../../clock';
import { attentionArc, auditPersona, variantsOf } from '../audit';
import { execSources } from '../connectors';
import { incidentsOn, promisesOn } from '../selectors';
import { EXEC_DAYS, WEEK_EVENTS, WEEK_INCIDENTS, dayNow, type ExecDay } from '../week';
import { EXEC_WORLD, STORY, execPerson } from '../world';
import { EXEC_SCENARIOS, execAsOf, execData, execEdges, execOwner, execState } from './index';

const PERSONA = 'design' as const;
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
      'Design queue',
      'Awaiting approval',
      'Weekly gallery',
      'Usability friction',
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

  it('the cards use a wide range of kinds, and the gallery draws thumbnails', () => {
    const kinds = new Set(cards.flatMap((s) => s.takes.flatMap((t) => [t.kinds.a, t.kinds.b])));
    expect(kinds.size).toBeGreaterThanOrEqual(11);
    const gallery = cards.find((s) => s.id === 'design.gallery')!;
    expect(gallery.takes.some((t) => t.kinds.a === 'thumbs' || t.kinds.b === 'thumbs')).toBe(true);
  });

  it('on a normal day no variant is empty: every one has something to draw', () => {
    for (const day of EXEC_DAYS)
      for (const v of cards.flatMap(variantsOf)) {
        const view = v.spec.takes[v.take]![v.display](execData(v.spec.id, day)) as ExecView;
        expect(isEmptyView(view), `${v.spec.id} ${v.caption} on ${day}`).toBe(false);
      }
  });

  it('every card has a take that shows the open promises behind its numbers', () => {
    for (const spec of cards)
      expect(
        spec.takes.some((t) => t.kinds.a === 'promises' || t.kinds.b === 'promises'),
        spec.id,
      ).toBe(true);
  });

  it('thumbnails are neutral generated tiles: never a link, never an image file', () => {
    for (const day of EXEC_DAYS) {
      const a = execData('design.approval', day) as execDesign.ApprovalData;
      const g = execData('design.gallery', day) as execDesign.GalleryData;
      for (const src of [...a.items.map((i) => i.thumb), ...g.items.map((i) => i.thumb)])
        expect(src, day).toMatch(/^data:image\/svg\+xml;utf8,/);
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
  it('the queue is calm until Wednesday, when the charts for the board have nobody on them', () => {
    expect(attentionArc('design.queue')).toEqual({ mon: 'calm', tue: 'calm', wed: 'watch', thu: 'act', fri: 'calm' });
  });
  it('approval flips on Tuesday, when the brand refresh has waited 3 days, and urgent on Thursday, at 5', () => {
    expect(attentionArc('design.approval')).toEqual({
      mon: 'calm',
      tue: 'watch',
      wed: 'watch',
      thu: 'act',
      fri: 'act',
    });
  });
  it('the gallery watches when work ships without a design review: one on Wednesday, two from Thursday (act at three)', () => {
    expect(attentionArc('design.gallery')).toEqual({
      mon: 'calm',
      tue: 'calm',
      wed: 'watch',
      thu: 'watch',
      fri: 'watch',
    });
  });
  it('friction flips when the onboarding tooltips ship: complaints rise on Wednesday and spike on Thursday', () => {
    expect(attentionArc('design.friction')).toEqual({ mon: 'calm', tue: 'calm', wed: 'watch', thu: 'act', fri: 'act' });
  });
});

describe(`${PERSONA}: figures shared with other cards come from the same selectors`, () => {
  const queue = (day: ExecDay) => execData('design.queue', day) as execDesign.DesignQueueData;
  const approval = (day: ExecDay) => execData('design.approval', day) as execDesign.ApprovalData;
  const gallery = (day: ExecDay) => execData('design.gallery', day) as execDesign.GalleryData;
  const friction = (day: ExecDay) => execData('design.friction', day) as execDesign.FrictionData;
  const tracker = (day: ExecDay, id: string) => promisesOn(day).find((p) => p.id === id);

  it('every promise on a card is a promise of the week, with the week’s owner, date and status', () => {
    for (const day of EXEC_DAYS) {
      const refs = [
        ...queue(day).requests.flatMap((r) => r.promise ?? []),
        ...approval(day).items.flatMap((i) => i.promise ?? []),
        ...gallery(day).promised,
        ...friction(day).promises,
      ];
      expect(refs.length, day).toBeGreaterThan(0);
      for (const p of refs) {
        const w = tracker(day, p.id)!;
        expect(w, `${p.id} on ${day}`).toBeDefined();
        expect([p.owner.id, p.due, p.status, p.text, p.to], `${p.id} on ${day}`).toEqual([
          w.ownerId,
          w.due,
          w.status,
          w.text,
          w.to,
        ]);
      }
    }
  });

  it('requests come from the other executives, by their ids, and from their teams', () => {
    const asked = new Set<string>();
    for (const day of EXEC_DAYS)
      for (const r of queue(day).requests) {
        asked.add(r.requester.id);
        expect(r.requester.id, r.id).toMatch(/^exec-/);
        expect(r.team, r.id).toBe(execPerson(r.requester.id).team);
      }
    expect([...asked].sort()).toEqual(
      ['exec-cfo', 'exec-ceo', 'exec-cmo', 'exec-cpo', 'exec-cro', 'exec-design', 'exec-people', 'exec-cto'].sort(),
    );
  });

  it('the designers are the head of design’s own reports, and sign-offs wait on executives', () => {
    for (const x of queue('mon').designers) expect(execPerson(x.who.id).managerId).toBe('exec-design');
    for (const day of EXEC_DAYS) for (const i of approval(day).items) expect(i.approver.id, i.id).toMatch(/^exec-/);
  });

  it('the pricing page is in the queue and waiting for sign-off until it ships, then in the gallery', () => {
    const inQueue = (day: ExecDay) => queue(day).requests.some((r) => r.id === 'rq-pricing');
    const waiting = (day: ExecDay) => approval(day).items.some((i) => i.id === 'ap-pricing');
    const shipped = (day: ExecDay) => gallery(day).items.some((i) => i.id === 'sh-pricing');
    expect(EXEC_DAYS.map(inQueue)).toEqual([true, true, true, true, false]);
    expect(EXEC_DAYS.map(waiting)).toEqual([true, true, true, false, false]);
    expect(EXEC_DAYS.map(shipped)).toEqual([false, false, false, false, true]);
    // the same morning the week keeps its promise
    expect(tracker('thu', 'p-pricing-page')!.status).toBe('open');
    expect(tracker('fri', 'p-pricing-page')!.status).toBe('kept');
  });

  it('the sales deck is late on Thursday, because two slides wait on the new delivery date', () => {
    expect(tracker('thu', 'p-deck')).toMatchObject({ status: 'late', ownerId: 'exec-design' });
    const deck = queue('thu').requests.find((r) => r.id === 'rq-deck')!;
    expect(deck.status).toBe('blocked');
    expect(deck.promise!.status).toBe('late');
    expect(execDesign.queueRows(queue('thu')).find((r) => r.id === 'rq-deck')!.overdue).toBe(true);
    expect(execDesign.queueRows(queue('wed')).find((r) => r.id === 'rq-deck')!.overdue).toBe(false);
    // kept on Friday: out of the queue and out of sign-off, into the gallery
    expect(queue('fri').requests.some((r) => r.id === 'rq-deck')).toBe(false);
    expect(approval('fri').items.some((i) => i.id === 'ap-deck')).toBe(false);
    expect(gallery('fri').items.some((i) => i.id === 'sh-deck')).toBe(true);
  });

  it('the single sign-on screens move out by the days the delivery slipped, and the designer moves off them', () => {
    const due = (day: ExecDay) => queue(day).requests.find((r) => r.id === 'rq-sso')!.due!;
    expect(due('tue')).toBe(due('mon'));
    expect(due('wed') - due('tue')).toBe(STORY.slipDays * 86_400_000);
    expect(queue('tue').requests.find((r) => r.id === 'rq-sso')!.assignee).toBeDefined();
    expect(queue('wed').requests.find((r) => r.id === 'rq-sso')!.assignee).toBeUndefined();
    expect(WEEK_EVENTS.deliverySlip.from).toBe('wed');
  });

  it('the board charts have nobody on them on Wednesday, and the careers page ships on Thursday with its roles', () => {
    const charts = (day: ExecDay) => queue(day).requests.find((r) => r.id === 'rq-charts');
    expect(charts('wed')!.assignee).toBeUndefined();
    expect(charts('thu')!.assignee).toBeDefined();
    expect(gallery('fri').items.some((i) => i.id === 'sh-careers')).toBe(tracker('fri', 'p-roles')!.status === 'kept');
    expect(gallery('thu').items.some((i) => i.id === 'sh-careers')).toBe(false);
  });

  it('what a day’s board shows is what had happened by then', () => {
    for (const day of EXEC_DAYS) {
      const g = gallery(day);
      for (const i of g.items) expect(i.finishedAt, `${i.id} on ${day}`).toBeLessThanOrEqual(g.today);
      for (const i of approval(day).items) expect(i.submittedAt, `${i.id} on ${day}`).toBeLessThanOrEqual(g.today);
      for (const c of friction(day).complaints) expect(c.at, `${c.id} on ${day}`).toBeLessThanOrEqual(g.today);
    }
  });

  it('the outage banner shipped without design after the incident, and shows from Thursday', () => {
    const banner = (day: ExecDay) => gallery(day).items.find((i) => i.id === 'sh-banner');
    expect(banner('wed')).toBeUndefined();
    expect(banner('thu')!.reviewed).toBe(false);
    expect(banner('thu')!.finishedAt).toBeGreaterThan(WEEK_INCIDENTS[0]!.at);
    expect(incidentsOn('thu').map((i) => i.id)).toContain('i-api');
    expect(
      execDesign
        .unreviewed(gallery('thu'))
        .map((i) => i.id)
        .sort(),
    ).toEqual(['sh-banner', 'sh-tooltips']);
    expect(execDesign.unreviewed(gallery('wed')).map((i) => i.id)).toEqual(['sh-tooltips']);
  });

  it('the longest sign-off wait is the chief executive’s: 5 days on Thursday', () => {
    const rows = execDesign.approvals(approval('thu'));
    expect(rows[0]).toMatchObject({ id: 'ap-wordmark', waited: 5 });
    expect(rows[0]!.approver.id).toBe('exec-ceo');
    expect(execDesign.approvals(approval('mon'))[0]!.waited).toBe(2);
  });

  it('the invoice complaint is from the customer whose overdue invoice the week collects', () => {
    const debtor = EXEC_WORLD.customers.find((c) => c.id === EXEC_WORLD.keys.debtor)!.name;
    const c = friction('wed').complaints.find((x) => x.id === 'cp-story-pay')!;
    expect(c.customer).toBe(debtor);
    expect(tracker('wed', 'p-invoice')!.to).toBe(debtor);
  });

  it('the customers waiting on single sign-on are the ones the delivery promises name', () => {
    const named = friction('fri')
      .complaints.filter((c) => c.id === 'cp-story-s1' || c.id === 'cp-story-s2')
      .map((c) => c.customer);
    expect(named).toEqual([tracker('fri', 'p-sso-a')!.to, tracker('fri', 'p-sso-b')!.to]);
  });

  it('friction counts are stable for a quiet screen and spike for the one that shipped without review', () => {
    const stat = (day: ExecDay, screen: string) =>
      execDesign.frictionScreens(friction(day)).find((s) => s.screen === screen)!;
    for (const day of EXEC_DAYS) expect(stat(day, 'Search results').tone, day).toBe('neutral');
    expect(stat('mon', 'Onboarding checklist').now).toBe(3);
    expect(stat('thu', 'Onboarding checklist')).toMatchObject({ now: 12, tone: 'crit' });
    expect(stat('wed', 'Onboarding checklist').tone).toBe('warn');
  });
});
