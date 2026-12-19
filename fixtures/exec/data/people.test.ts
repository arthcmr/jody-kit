// The head of people's cards against the fixture week. Copied from cfo.test.ts (docs/exec-cards.md): the generic
// audit and render loops, then this persona's attention arcs, its privacy, and the figures it shares with the week.
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXEC_CARDS, ExecCard, execCardsOf, execCeo, execPeople, isEmptyView, type ExecView } from 'jody-kit/exec';
import { FIXED_TIME_ZONE } from '../../clock';
import { attentionArc, auditPersona, variantsOf } from '../audit';
import { execSources } from '../connectors';
import {
  decisionsOn,
  lastOneOnOne,
  meetingsFor,
  nextOneOnOne,
  promisesMoving,
  promisesOn,
  weekOneOnOnes,
} from '../selectors';
import { EXEC_DAYS, WEEK_MEETINGS, dayNow, type ExecDay } from '../week';
import { EXEC_WORLD, STORY } from '../world';
import { EXEC_SCENARIOS, execAsOf, execData, execEdges, execOwner, execState } from './index';

const PERSONA = 'people' as const;
const cards = execCardsOf(PERSONA);

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  errors.mockRestore();
});

const hiring = (day: ExecDay) => execData('people.hiring', day) as execPeople.HiringPlanData;
const stuck = (day: ExecDay) => execData('people.stuck', day) as execPeople.StuckCandidatesData;
const oneonone = (day: ExecDay) => execData('people.oneonone', day) as execPeople.OneOnOneData;
const movement = (day: ExecDay) => execData('people.movement', day) as execPeople.TeamMovementData;

describe(`${PERSONA}: cards and data`, () => {
  it('has its cards, in the order of the brief', () => {
    expect(cards.map((s) => s.title)).toEqual(['Hiring plan', 'Stuck candidates', '1:1 rhythm', 'Team movement']);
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

  it('every card has at least one take that shows the open promises', () => {
    for (const spec of cards)
      expect(
        spec.takes.some((t) => t.kinds.a === 'promises' || t.kinds.b === 'promises'),
        spec.id,
      ).toBe(true);
  });

  it('the cards use a spread of kinds', () => {
    const kinds = new Set(cards.flatMap((s) => s.takes.flatMap((t) => [t.kinds.a, t.kinds.b])));
    expect(kinds.size).toBeGreaterThanOrEqual(10);
  });
});

describe(`${PERSONA}: people data is restricted`, () => {
  it('every card is restricted, and no other persona’s card is', () => {
    for (const s of cards) expect(s.privacy, s.id).toBe('restricted');
    const restricted = EXEC_CARDS.filter((s) => s.privacy === 'restricted');
    expect(restricted.map((s) => s.persona)).toEqual(restricted.map(() => PERSONA));
    expect(restricted.map((s) => s.id).sort()).toEqual(cards.map((s) => s.id).sort());
  });

  it('shows roles, stages, dates and counts only: no card carries an amount of money', () => {
    const units = (v: unknown, out = new Set<string>()): Set<string> => {
      if (Array.isArray(v)) v.forEach((x) => units(x, out));
      else if (v && typeof v === 'object') {
        const o = v as Record<string, unknown>;
        if (typeof o.unit === 'string') out.add(o.unit);
        Object.values(o).forEach((x) => units(x, out));
      }
      return out;
    };
    for (const day of EXEC_DAYS)
      for (const v of cards.flatMap(variantsOf)) {
        const view = v.spec.takes[v.take]![v.display](execData(v.spec.id, day));
        expect([...units(view)], `${v.spec.id} ${v.caption} ${day}`).not.toContain('money');
      }
  });

  it('nothing in the data speaks of health, reasons for leaving or personal pay', () => {
    const text = JSON.stringify(EXEC_DAYS.flatMap((d) => cards.map((s) => execData(s.id, d)))).toLowerCase();
    for (const word of ['salary', 'sick', 'medical', 'illness', 'visa', 'fired', 'terminated', 'pregnan', 'disab'])
      expect(text, word).not.toContain(word);
  });

  it('every person is invented: no real address, and no candidate shares a name with the company’s people', () => {
    const names = new Set(EXEC_WORLD.people.map((p) => p.name));
    const mine = [
      ...stuck('wed').candidates.map((c) => c.who.name),
      ...movement('fri').joiners.map((j) => j.who.name),
      ...movement('fri').leavers.map((l) => l.who.name),
    ];
    expect(mine.length).toBeGreaterThan(8);
    for (const n of mine) expect(names.has(n), n).toBe(false);
    expect(new Set(mine).size).toBe(mine.length);
    expect(JSON.stringify(EXEC_DAYS.map((d) => stuck(d)))).not.toMatch(/@(?!example\.com)/);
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
  it('the hiring plan is calm until an approved role has waited a day to be posted, and calm again once the promise is kept', () => {
    expect(attentionArc('people.hiring')).toEqual({ mon: 'calm', tue: 'calm', wed: 'calm', thu: 'watch', fri: 'calm' });
  });
  it('stuck candidates: the staff designer finalist passes 5 days on Wednesday and 8 on Friday', () => {
    expect(attentionArc('people.stuck')).toEqual({ mon: 'calm', tue: 'calm', wed: 'watch', thu: 'watch', fri: 'act' });
  });
  it('the 1:1 rhythm asks for attention once the head of design is past 3 weeks without one, from Wednesday', () => {
    expect(attentionArc('people.oneonone')).toEqual({
      mon: 'calm',
      tue: 'calm',
      wed: 'watch',
      thu: 'watch',
      fri: 'watch',
    });
  });
  it('team movement turns on Thursday, when a second person in the month gives notice', () => {
    expect(attentionArc('people.movement')).toEqual({
      mon: 'calm',
      tue: 'calm',
      wed: 'calm',
      thu: 'watch',
      fri: 'watch',
    });
  });
});

describe(`${PERSONA}: the week’s candidate who is waiting`, () => {
  const finalist = (day: ExecDay) => stuck(day).candidates.find((c) => c.id === 'cand-finalist')!;

  it('is on the list every day, and past 5 days from Wednesday', () => {
    const waits = EXEC_DAYS.map((d) => execPeople.waitingDays(finalist(d), stuck(d).today));
    expect(waits).toEqual([4, 5, 6, 7, 8]);
    expect(EXEC_DAYS.map((d) => execPeople.stuckList(stuck(d)).map((c) => c.id))).toEqual([
      [],
      [],
      ['cand-finalist'],
      ['cand-finalist'],
      ['cand-finalist', 'cand-backend'],
    ]);
  });

  it('is owed an answer by the head of design, whose own week promises are the same people as the week’s', () => {
    expect(finalist('wed').owner.id).toBe('exec-design');
    expect(EXEC_WORLD.people.some((p) => p.id === finalist('wed').owner.id)).toBe(true);
  });

  it('a candidate answered on Tuesday is on Monday’s and Tuesday’s boards, and gone from Wednesday’s', () => {
    const ids = (d: ExecDay) => stuck(d).candidates.map((c) => c.id);
    expect(ids('tue')).toContain('cand-ae');
    expect(ids('wed')).not.toContain('cand-ae');
    expect(ids('mon')).not.toContain('cand-se');
    expect(ids('tue')).toContain('cand-se');
  });

  it('the promised reply is late the day after it was due', () => {
    const status = (d: ExecDay) =>
      execPeople.promisedReplies(stuck(d)).find((p) => p.id === 'reply-cand-finalist')!.status;
    expect(EXEC_DAYS.map(status)).toEqual(['open', 'at-risk', 'late', 'late', 'late']);
  });

  it('the trend ends at today’s count', () => {
    for (const d of EXEC_DAYS) {
      const s = stuck(d);
      expect(s.trend[s.trend.length - 1], d).toBe(execPeople.stuckList(s).length);
    }
  });
});

describe(`${PERSONA}: figures shared with other cards come from the same selectors`, () => {
  it('the four engineering roles are the ones the headcount review approved, posted when the promise says', () => {
    const roles = (d: ExecDay) => hiring(d).roles.filter((r) => r.id.startsWith('role-n'));
    expect(roles('mon')).toHaveLength(0);
    expect(roles('tue')).toHaveLength(0);
    expect(decisionsOn('wed').some((d) => d.id === 'd-hiring')).toBe(true);
    for (const d of ['wed', 'thu'] as const) {
      expect(roles(d), d).toHaveLength(STORY.hiringRoles);
      expect(
        roles(d).every((r) => r.stage === 'approved' && r.openedAt === null),
        d,
      ).toBe(true);
    }
    expect(roles('fri')).toHaveLength(STORY.hiringRoles);
    expect(
      roles('fri').every((r) => r.stage === 'open'),
      'fri',
    ).toBe(true);
    // "all four were posted on Thursday": every one carries that day, and has been open under a day by Friday
    for (const r of roles('fri')) expect(new Date(r.openedAt!).toISOString().slice(0, 10)).toBe('2026-01-15');
    for (const r of roles('fri')) expect(execPeople.daysOpen(r, dayNow('fri'))).toBe(0);
  });

  it('the hiring promises are the week’s, with the week’s owner, due day and status', () => {
    for (const day of EXEC_DAYS) {
      const shared = hiring(day).promises.filter((p) => !p.id.startsWith('pp-'));
      const want = promisesMoving(day, 'hiring').map((p) => [p.id, p.owner.id, p.due, p.status]);
      expect(
        shared.map((p) => [p.id, p.owner.id, p.due, p.status]),
        day,
      ).toEqual(want);
    }
    expect(hiring('wed').promises.find((p) => p.id === 'p-roles')!.roles).toBe(STORY.hiringRoles);
    expect(hiring('fri').promises.find((p) => p.id === 'p-roles')!.status).toBe('kept');
  });

  it('roles started and due to start are the joiners the movement card shows', () => {
    for (const day of EXEC_DAYS) {
      const c = execPeople.hiringCounts(hiring(day));
      const m = execPeople.monthSoFar(movement(day));
      expect(c.filled, day).toBe(m.started.length);
      expect(c.offer, day).toBe(m.upcoming.length);
    }
    // someone starts on Monday and is counted that morning
    expect(execPeople.hiringCounts(hiring('mon')).filled).toBe(3);
  });

  it('headcount is the world’s, the months add up, and the current month matches the lists', () => {
    for (const day of EXEC_DAYS) {
      const d = movement(day);
      const m = execPeople.monthSoFar(d);
      expect(d.headcount, day).toBe(EXEC_WORLD.company.employees);
      expect(d.months).toHaveLength(12);
      expect(d.months[11]!.joined, day).toBe(m.started.length);
      expect(d.months[11]!.left, day).toBe(m.left.length);
      for (let i = 1; i < 12; i += 1)
        expect(d.months[i]!.headcount - d.months[i - 1]!.headcount, `${day} ${d.months[i]!.label}`).toBe(
          d.months[i]!.joined - d.months[i]!.left,
        );
      expect(d.months[11]!.headcount).toBe(d.headcount);
    }
  });

  it('the second leaver is on Thursday’s board and not before, with a last day still to come', () => {
    expect(movement('wed').leavers).toHaveLength(1);
    const thu = movement('thu');
    expect(thu.leavers).toHaveLength(2);
    expect(execPeople.monthSoFar(thu).notice).toHaveLength(1);
    expect(execPeople.attritionRate(thu)).toBeLessThan(thu.attritionCeiling);
  });

  it('the 1:1 pairs are the company’s reporting lines, and the leadership team is the chief executive’s reports', () => {
    const lines = EXEC_WORLD.people.filter((p) => p.managerId);
    const d = oneonone('mon');
    expect(d.pairs.map((p) => [p.who.id, p.manager.id])).toEqual(lines.map((p) => [p.id, p.managerId]));
    expect(d.pairs.filter((p) => p.leadership).map((p) => p.manager.id)).toEqual(
      d.pairs.filter((p) => p.manager.id === 'exec-ceo').map(() => 'exec-ceo'),
    );
  });

  it('reads the shared 1:1 schedule: every pair’s last 1:1 is the selector’s, on every day', () => {
    for (const day of EXEC_DAYS)
      for (const p of oneonone(day).pairs) expect(p.lastAt, `${day} ${p.who.id}`).toBe(lastOneOnOne(p.who.id, day));
    // the chief executive's 1:1s of the week are meetings of the week, the finance chief's and the head of people's on Thursday
    const ceoWeek = weekOneOnOnes().filter((o) => o.managerId === 'exec-ceo');
    const meetings = WEEK_MEETINGS.filter((m) => m.oneOnOne).sort((a, b) => a.start - b.start);
    expect(meetings.map((m) => [m.day, m.start, m.oneOnOne!.reportId])).toEqual(
      ceoWeek.map((o) => [o.day, o.start, o.reportId]),
    );
    const thu = meetings.filter((m) => m.day === 'thu').map((m) => m.oneOnOne!.reportId);
    expect(thu).toEqual(['exec-people', 'exec-cfo']);
    // the finance chief's is held, to the minute, from Friday, and the booking promise for it is kept then
    const meeting = WEEK_MEETINGS.find((m) => m.id === 'm-one-on-one')!;
    const pair = (day: ExecDay) => oneonone(day).pairs.find((p) => p.who.id === 'exec-cfo')!;
    expect(pair('thu').lastAt!).toBeLessThan(meeting.start);
    expect(pair('fri').lastAt).toBe(meeting.start);
    expect(pair('fri').held[7]).toBe(1);
    expect(meetingsFor('exec-cfo', 'thu').some((m) => m.id === meeting.id)).toBe(true);
    const booking = (day: ExecDay) => oneonone(day).bookings.find((b) => b.id === 'bk-cfo')!;
    expect(booking('thu').at).toBe(meeting.start);
    expect(booking('thu').status).toBe('at-risk');
    expect(booking('fri').status).toBe('kept');
  });

  it('shows the same 1:1 dates as the chief executive’s direct reports card, for every report on every day', () => {
    for (const day of EXEC_DAYS) {
      const ceo = execData('ceo.reports', day) as execCeo.ReportsPulseData;
      for (const r of ceo.reports) {
        const pair = oneonone(day).pairs.find((p) => p.who.id === r.who.id)!;
        expect(pair.manager.id, r.who.id).toBe('exec-ceo');
        expect(pair.lastAt, `${day} ${r.who.id}`).toBe(r.lastOneOnOne);
        expect(r.nextOneOnOne, `${day} ${r.who.id}`).toBe(nextOneOnOne(r.who.id, day));
      }
    }
  });

  it('the level bands are agreed in the Thursday 1:1 with the head of people, as the promise says', () => {
    const p = promisesOn('fri').find((x) => x.id === 'p-comp')!;
    expect(p.status).toBe('kept');
    expect(p.text).toContain('level bands');
    const m = WEEK_MEETINGS.find((x) => x.oneOnOne?.reportId === 'exec-people' && x.day === 'thu')!;
    expect(m.attendees).toEqual(['exec-ceo', 'exec-people']);
    expect(m.decisions.join(' ')).toContain('Level bands');
  });

  it('the head of design crosses 3 weeks on Wednesday', () => {
    const since = (day: ExecDay) =>
      execPeople.sinceLast(
        oneonone(day).pairs.find((p) => p.who.id === 'exec-design')!,
        dayNow(day),
      );
    expect(EXEC_DAYS.map(since)).toEqual([20, 21, 22, 23, 24]);
    const over = (day: ExecDay) => execPeople.overduePairs(oneonone(day)).map((p) => p.who.id);
    expect(over('mon')).toEqual(expect.arrayContaining(['cmo-report-3', 'cto-report-2']));
    expect(over('mon')).not.toContain('exec-design');
    expect(over('wed')).toContain('exec-design');
  });

  it('the counts of 1:1s held each week add up to each pair’s own', () => {
    const d = oneonone('thu');
    expect(d.weeks).toHaveLength(8);
    for (const p of d.pairs) expect(p.held, p.id).toHaveLength(8);
    // the person who last met their manager 20 days ago has no 1:1 in the 2 most recent weeks
    const cro = d.pairs.find((p) => p.who.id === 'cro-report-4')!;
    expect(cro.held.slice(-2)).toEqual([0, 0]);
  });
});
