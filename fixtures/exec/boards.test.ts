import { describe, expect, it } from 'vitest';
import {
  EXEC_CARDS,
  PERSONA_IDS,
  defineExecCard,
  execCardsOf,
  execViewSize,
  type AnyExecCardSpec,
  type ExecItemData,
  type ExecView,
  type PersonaId,
} from 'jody-kit/exec';
import type { Item } from 'jody-kit/board';
import {
  EXEC_BOARD_GAP,
  canShowExecCard,
  execBoard,
  execBoardCards,
  execBriefingBoard,
  execVariantSize,
} from './boards';
import { execData } from './data';
import { EXEC_DAYS } from './week';

type ExecIt = Item<ExecItemData>;
const execItems = (items: readonly Item[]): ExecIt[] => items.filter((i): i is ExecIt => i.type === 'exec');
const cardItems = (items: readonly Item[]) => execItems(items).filter((i) => !i.data.source);
const overlap = (a: Item, b: Item) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Pairs of items (not sections) whose rectangles overlap. */
function overlaps(items: readonly Item[]): string[] {
  const solid = items.filter((i) => i.type !== 'area');
  const out: string[] = [];
  for (let i = 0; i < solid.length; i++)
    for (let j = i + 1; j < solid.length; j++)
      if (overlap(solid[i]!, solid[j]!)) out.push(`${solid[i]!.id} x ${solid[j]!.id}`);
  const areas = items.filter((i) => i.type === 'area');
  for (let i = 0; i < areas.length; i++)
    for (let j = i + 1; j < areas.length; j++)
      if (overlap(areas[i]!, areas[j]!)) out.push(`${areas[i]!.id} x ${areas[j]!.id}`);
  return out;
}

const inside = (it: Item, box: { x: number; y: number; w: number; h: number }) =>
  it.x >= box.x && it.y >= box.y && it.x + it.w <= box.x + box.w && it.y + it.h <= box.y + box.h;

// A small registry of our own, so the layout is tested with full personas whatever the persona workers have landed.
const cfo = execCardsOf('cfo');
const fake = (persona: PersonaId, n: number, restricted = false): AnyExecCardSpec[] =>
  cfo.slice(0, n).map((s) =>
    defineExecCard({
      ...s,
      id: s.id.replace('cfo.', `${persona}.`),
      persona,
      ...(restricted ? { privacy: 'restricted' as const } : {}),
    }),
  );
const peopleCards = fake('people', 4, true);
const SPECS: AnyExecCardSpec[] = [...EXEC_CARDS, ...fake('cro', 4), ...peopleCards];

describe('execBoard', () => {
  it('puts every registered card of the person on the board eight times, one per take and treatment, captioned', () => {
    for (const persona of PERSONA_IDS) {
      const board = execBoard(persona, 'thu');
      const cards = execBoardCards(persona);
      const items = cardItems(board.items);
      for (const spec of cards) {
        const mine = items.filter((i) => i.data.card === spec.id);
        const want = spec.takes.length === 1 ? 1 : 8;
        expect(mine, `${persona} ${spec.id}`).toHaveLength(want);
        const keys = mine.map((i) => `${i.data.take}${i.data.display}`).sort();
        if (want === 8) expect(keys).toEqual(['0a', '0b', '1a', '1b', '2a', '2b', '3a', '3b']);
        for (const it of mine) {
          expect(it.data.label).toContain(spec.title);
          expect(it.data.label).toContain(`take ${it.data.take + 1}, treatment ${it.data.display.toUpperCase()}`);
          if (want === 8) expect(it.data.caption).toBe(`Take ${it.data.take + 1} · ${it.data.display.toUpperCase()}`);
        }
      }
      expect(new Set(items.map((i) => i.data.card)).size).toBe(cards.length);
    }
  });

  it('lays each card out as 4 columns of takes by 2 rows of treatments, A above B', () => {
    const board = execBoard('cfo', 'thu');
    for (const spec of execCardsOf('cfo')) {
      const mine = cardItems(board.items).filter((i) => i.data.card === spec.id);
      const at = (t: number, d: 'a' | 'b') => mine.find((i) => i.data.take === t && i.data.display === d)!;
      for (let t = 0; t < 4; t++) {
        expect(at(t, 'a').x).toBe(at(t, 'b').x);
        expect(at(t, 'b').y).toBeGreaterThanOrEqual(at(t, 'a').y + at(t, 'a').h + EXEC_BOARD_GAP);
        if (t)
          expect(at(t, 'a').x).toBeGreaterThanOrEqual(
            Math.max(at(t - 1, 'a').x + at(t - 1, 'a').w, at(t - 1, 'b').x + at(t - 1, 'b').w) + EXEC_BOARD_GAP,
          );
      }
    }
  });

  it('sizes every card with execViewSize for the view it draws that day', () => {
    for (const day of EXEC_DAYS) {
      const board = execBoard('cfo', day);
      for (const it of cardItems(board.items)) {
        const spec = EXEC_CARDS.find((s) => s.id === it.data.card)!;
        const view = spec.takes[it.data.take]![it.data.display](execData(spec.id, day)) as ExecView;
        expect({ w: it.w, h: it.h }, `${day} ${it.id}`).toEqual(execViewSize(view));
      }
    }
  });

  it('overlaps nothing: no two cards, texts or sections share a point, and every card sits inside its section', () => {
    for (const persona of PERSONA_IDS)
      for (const day of ['mon', 'thu'] as const) {
        const board = execBoard(persona, day, { specs: SPECS });
        expect(overlaps(board.items), `${persona} ${day}`).toEqual([]);
        for (const r of board.regions) {
          const area = board.items.find((i) => i.id === r.id)!;
          expect(area.type).toBe('area');
        }
        for (const it of board.items.filter((i) => i.type !== 'area'))
          expect(
            board.regions.some((r) => inside(it, r.box)),
            `${it.id} in a section`,
          ).toBe(true);
      }
  });

  it('opens with a "Connected sources" row: one mock source card per connector, with what it feeds', () => {
    const board = execBoard('cfo', 'thu');
    expect(board.regions[0]!.title).toBe('Connected sources');
    const sources = execItems(board.items).filter((i) => i.data.source);
    expect(sources.length).toBeGreaterThan(2);
    for (const s of sources) {
      expect(s.data.source!.status).toBe('Mock');
      expect(s.data.source!.logo).toBeUndefined();
      expect(s.data.source!.monogram).toMatch(/^[A-Z][a-z]$/);
      expect(s.data.source!.feeds.length).toBeGreaterThan(0);
      for (const f of s.data.source!.feeds) expect(execCardsOf('cfo').map((c) => c.title)).toContain(f);
      expect(inside(s, board.regions[0]!.box)).toBe(true);
    }
    // the bank feeds the runway card
    expect(sources.find((s) => s.data.source!.name === 'Mercury')?.data.source!.feeds).toContain('Runway');
  });

  it('names one section per card with its title, and puts its question under the title', () => {
    const board = execBoard('cfo', 'thu');
    expect(board.regions.map((r) => r.title).slice(1)).toEqual(execCardsOf('cfo').map((s) => s.title));
    for (const s of execCardsOf('cfo')) {
      const q = board.items.find((i) => i.id === `q-${s.id}`)!;
      expect((q.data as { text: string }).text).toBe(s.question);
    }
  });

  it('works with any number of cards: a board for a person with none holds a note', () => {
    const board = execBoard('cmo', 'thu', { specs: execCardsOf('cfo') });
    expect(cardItems(board.items)).toHaveLength(0);
    expect(board.items.some((i) => i.type === 'text' && /No cards/.test((i.data as { text: string }).text))).toBe(true);
    expect(cardItems(execBoard('cro', 'thu', { specs: fake('cro', 4) }).items)).toHaveLength(32);
  });

  it('carries "Promise with impact" on the chief executive board only, once', () => {
    const ceo = cardItems(execBoard('ceo', 'thu').items).filter((i) => i.data.card === 'cross.promise-impact');
    expect(ceo).toHaveLength(1);
    expect(ceo[0]!.data.caption).toBeUndefined();
    for (const p of PERSONA_IDS.filter((x) => x !== 'ceo'))
      expect(
        cardItems(execBoard(p).items).some((i) => i.data.card === 'cross.promise-impact'),
        p,
      ).toBe(false);
  });

  it('shows restricted cards (people data) only on the head of people board and the chief executive board', () => {
    const ids = peopleCards.map((s) => s.id);
    for (const p of PERSONA_IDS) {
      const board = execBoard(p, 'thu', { specs: SPECS, extraCards: ids });
      const shown = cardItems(board.items).filter((i) => ids.includes(i.data.card));
      if (p === 'people' || p === 'ceo') expect(shown, p).toHaveLength(ids.length * 8);
      else expect(shown, p).toEqual([]);
    }
    for (const s of peopleCards) {
      expect(canShowExecCard(s, 'people')).toBe(true);
      expect(canShowExecCard(s, 'ceo')).toBe(true);
      expect(canShowExecCard(s, 'cfo')).toBe(false);
    }
    // an unrestricted card can go anywhere
    expect(canShowExecCard(cfo[0]!, 'design')).toBe(true);
  });

  it('is deterministic, with unique ids, and can carry the data for a board shown without a host', () => {
    expect(JSON.stringify(execBoard('cfo', 'wed'))).toBe(JSON.stringify(execBoard('cfo', 'wed')));
    const ids = execBoard('cfo', 'wed', { specs: SPECS }).items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    const embedded = cardItems(execBoard('cfo', 'wed', { embed: true }).items);
    for (const it of embedded) expect(it.data.data).toEqual(execData(it.data.card, 'wed'));
  });

  it('sizes the edge scenario from the heaviest edge case', () => {
    const it = cardItems(execBoard('cfo', 'thu', { scenario: 'edge' }).items).find((i) => i.id === 'cfo.impact@1a')!;
    const normal = cardItems(execBoard('cfo', 'thu').items).find((i) => i.id === 'cfo.impact@1a')!;
    expect(it.h).toBeGreaterThanOrEqual(normal.h);
  });
});

describe('execBriefingBoard', () => {
  const ceoCards = fake('ceo', 4).map((s, i) =>
    defineExecCard({
      ...s,
      id: ['ceo.briefing', 'ceo.promises', 'ceo.owe', 'ceo.company'][i]!,
      title: ['Morning briefing', 'Promise tracker', 'What I owe', 'Company panel'][i]!,
    }),
  );
  const WITH = [...EXEC_CARDS.filter((s) => s.persona !== 'ceo' || s.scope === 'cross'), ...ceoCards];
  const WITHOUT = EXEC_CARDS.filter((s) => s.persona !== 'ceo' || s.scope === 'cross');

  it('with the chief executive cards: the briefing large on the left, the rest beside it, each in its default variant', () => {
    for (const day of EXEC_DAYS) {
      const board = execBriefingBoard(day, { specs: WITH });
      const items = cardItems(board.items);
      expect(items.map((i) => i.data.card).sort()).toEqual(
        ['ceo.briefing', 'ceo.company', 'ceo.owe', 'ceo.promises', 'cross.promise-impact'].sort(),
      );
      for (const it of items) expect([it.data.take, it.data.display]).toEqual([0, 'a']);
      const lead = items.find((i) => i.data.card === 'ceo.briefing')!;
      expect([lead.x, lead.y]).toEqual([0, Math.min(...items.map((i) => i.y))]);
      // every other card is beside the lead or under it, never above or to its left
      for (const it of items)
        if (it !== lead) expect(it.x >= lead.x + lead.w || it.y >= lead.y + lead.h, it.id).toBe(true);
      expect(lead.w).toBeGreaterThanOrEqual(Math.max(...items.map((i) => i.w)));
      expect(overlaps(board.items)).toEqual([]);
    }
  });

  it('without them (not registered yet): skips what is missing and still gives a working board', () => {
    const board = execBriefingBoard('thu', { specs: WITHOUT });
    expect(cardItems(board.items).map((i) => i.data.card)).toEqual(['cross.promise-impact']);
    expect(overlaps(board.items)).toEqual([]);
    // and against the live registry, whatever the persona workers have landed, nothing breaks
    const live = execBriefingBoard('thu');
    expect(cardItems(live.items).length).toBeGreaterThanOrEqual(1);
    expect(overlaps(live.items)).toEqual([]);
  });

  it('sizes each card for its view', () => {
    const board = execBriefingBoard('wed', { specs: WITH });
    const it = cardItems(board.items).find((i) => i.data.card === 'cross.promise-impact')!;
    const spec = EXEC_CARDS.find((s) => s.id === 'cross.promise-impact')!;
    expect([
      execVariantSize(spec, 0, 'a', execData(spec.id, 'wed')).h,
      execVariantSize(spec, 0, 'a', execData(spec.id, 'wed'), it.w).h,
    ]).toContain(it.h);
  });
});
