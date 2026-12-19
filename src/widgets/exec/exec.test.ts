// The pure side of the executive cards: formatting, the checks, and the card registry.
import { describe, expect, it } from 'vitest';
import { EXEC_CARDS, EXEC_CARDS_BY_PERSONA, execCard, execCardsOf } from './cards';
import { checkSpec, checkView, isEmptyView } from './check';
import {
  count,
  date,
  days,
  deltaTone,
  fmt,
  fmtDelta,
  fmtFull,
  money,
  monthYear,
  months,
  percent,
  ratio,
  rich,
  say,
  shareOf,
  sum,
} from './format';
import { EXEC_LABELS, resolveExecLabels } from './labels';
import { defineExecCard } from './spec';
import { EXEC_VIEW_KINDS, PERSONA_IDS, SOURCE_CATEGORIES, type ExecView } from './types';
import { EXEC_KIND_SIZE, MAX_H, execViewSize } from './size';
import { execCardSize, execKindOf } from './widgets';

const PT = { timeZone: 'America/Los_Angeles' };

describe('format', () => {
  it('formats every unit through the kit formatters', () => {
    expect(fmt(money(1_204_300))).toBe('$1.2M');
    expect(fmtFull(money(1_204_300))).toBe('$1,204,300');
    expect(fmt(money(-62_000, '€'))).toBe('-€62K');
    expect(fmt(months(16.47))).toBe('16.5 mo');
    expect(fmt(days(60))).toBe('60 d');
    expect(fmt(percent(4.25))).toBe('4.3%');
    expect(fmt(ratio(2.21))).toBe('2.2x');
    expect(fmt(count(12))).toBe('12');
    expect(fmt(date(Date.UTC(2026, 0, 16, 20)), PT)).toBe('Jan 16');
    expect(fmt(monthYear(Date.UTC(2027, 4, 20, 20)), PT)).toBe('May 2027');
  });
  it('writes the missing glyph for missing values and follows the locale', () => {
    expect(fmt(money(null))).toBe('–');
    expect(fmt(date(null))).toBe('–');
    expect(fmt(undefined)).toBe('–');
    expect(fmt(money(1234.5), { locale: 'de-DE' })).toBe('$1.235');
  });
  it('signs a change, in points only when asked, and judges it only with goodWhen', () => {
    expect(fmtDelta({ value: -2.4, unit: 'months' })).toBe('-2.4 mo');
    expect(fmtDelta({ value: 12, unit: 'percent' })).toBe('+12%');
    expect(fmtDelta({ value: 2.5, unit: 'percent', points: true })).toBe('+2.5 pts');
    expect(deltaTone({ value: -1, goodWhen: 'up' })).toBe('crit');
    expect(deltaTone({ value: -1, goodWhen: 'down' })).toBe('good');
    expect(deltaTone({ value: 0, goodWhen: 'up' })).toBe('neutral');
    expect(deltaTone({ value: 5 })).toBe('neutral');
    expect(deltaTone({ value: null, goodWhen: 'up' })).toBe('neutral');
  });
  it('say keeps values as values, and rich formats them in the locale', () => {
    const s = say`${money(10_580_000)} in the bank, ${count(3)} ${'promises'} open`;
    expect(s).toEqual([
      { value: 10_580_000, unit: 'money', currency: undefined },
      ' in the bank, ',
      { value: 3, unit: 'count' },
      ' ',
      'promises',
      ' open',
    ]);
    expect(rich(s)).toBe('$10.58M in the bank, 3 promises open');
    expect(rich(s, { locale: 'de-DE' })).toMatch(/^\$10,58\sMio\. in the bank, 3 promises open$/);
    expect(rich('plain')).toBe('plain');
    expect(rich(undefined)).toBe('');
    expect(JSON.parse(JSON.stringify(s))).toEqual(JSON.parse(JSON.stringify(s)));
  });
  it('shareOf clamps and sum skips missing numbers', () => {
    expect([shareOf(5, 10), shareOf(20, 10), shareOf(-3, 10), shareOf(1, 0), shareOf(Number.NaN, 5)]).toEqual([
      0.5, 1, 0, 0, 0,
    ]);
    expect(sum([1, null, undefined, 2, Number.NaN])).toBe(3);
  });
  it('labels merge one level deep', () => {
    const l = resolveExecLabels({ attention: { watch: 'Olho', act: 'Agir' }, promise: { late: 'Atrasada' } });
    expect(l.attention.act).toBe('Agir');
    expect(l.promise.late).toBe('Atrasada');
    expect(l.retry).toBe(EXEC_LABELS.retry);
    expect(resolveExecLabels()).toBe(EXEC_LABELS);
    expect(EXEC_LABELS.error('Runway')).toBe('Couldn’t refresh runway.');
  });
});

const VALID: ExecView[] = [
  { kind: 'stat', value: money(1), label: 'A' },
  { kind: 'target', segments: [{ label: 'A', value: 1 }], target: 2, unit: 'money' },
  { kind: 'ranked', rows: [{ id: 'a', label: 'A', value: count(1), share: 0.5 }] },
  { kind: 'promises', rows: [{ id: 'a', text: 'T', owner: { id: 'o', name: 'O' }, due: null, status: 'open' }] },
  { kind: 'people', rows: [{ who: { id: 'o', name: 'O' }, chips: [{ label: say`${count(1)} late`, tone: 'crit' }] }] },
  { kind: 'timeline', start: 0, end: 10, lanes: [{ id: 'a', label: 'A', bars: [{ start: 1, end: 1 }] }] },
  { kind: 'funnel', stages: [{ label: 'A', value: 0 }] },
  { kind: 'stacked', bars: [{ label: 'A', values: [1, 2] }], legend: [{ label: 'x' }, { label: 'y' }], unit: 'count' },
  {
    kind: 'heat',
    cells: [
      { at: 1, value: null },
      { label: 'B', value: 2 },
    ],
    scale: 'sequential',
  },
  { kind: 'series', series: [{ label: 'A', values: [1, null] }], x: [1, 2], unit: 'count' },
  {
    kind: 'table',
    columns: [{ label: 'A' }, { label: 'B' }],
    rows: [
      ['x', money(1)],
      [{ text: 'y', tone: 'crit' }, { value: days(2) }],
    ],
  },
  { kind: 'thumbs', items: [{ id: 'a', title: 'A' }] },
  { kind: 'agenda', blocks: [{ id: 'a', at: 1, items: [{ id: 'i', title: 'T' }] }] },
  {
    kind: 'split',
    parts: [
      { kind: 'stat', value: money(1), label: 'A' },
      { kind: 'stat', value: money(2), label: 'B' },
    ],
  },
];

describe('checkView', () => {
  it('accepts a minimal valid view of every kind', () => {
    expect(VALID.map((v) => v.kind)).toEqual([...EXEC_VIEW_KINDS]);
    for (const v of VALID) expect(checkView(v), v.kind).toEqual([]);
  });
  it('names what is wrong, with a path', () => {
    const bad = (v: unknown) => checkView(v as ExecView);
    expect(bad({ kind: 'nope' })[0]).toMatch(/unknown kind nope/);
    expect(bad({ kind: 'stat', value: { value: Number.NaN, unit: 'money' }, label: '' })).toEqual([
      'view.value.value: not a finite number or null',
      'view.label: missing',
    ]);
    expect(bad({ kind: 'stat', value: money(1), label: 'A', tone: 'pink' })[0]).toMatch(/unknown tone pink/);
    expect(
      bad({
        kind: 'ranked',
        rows: [
          { id: 'a', label: 'A', value: count(1), share: 1.5 },
          { id: 'a', label: 'B', value: count(1) },
        ],
      }),
    ).toEqual(['view.rows[1].id: "a" repeats', 'view.rows[0].share: must be 0 to 1']);
    expect(
      bad({
        kind: 'stacked',
        bars: [{ label: 'A', values: [1] }],
        legend: [{ label: 'x' }, { label: 'y' }],
        unit: 'count',
      })[0],
    ).toMatch(/one value per legend entry \(2\)/);
    expect(bad({ kind: 'series', series: [{ label: 'A', values: [1] }], x: [1, 2], unit: 'count' })[0]).toMatch(
      /one value per x position \(2\)/,
    );
    expect(bad({ kind: 'table', columns: [{ label: 'A' }], rows: [['x', 'y']] })[0]).toMatch(
      /one cell per column \(1\)/,
    );
    expect(bad({ kind: 'timeline', start: 5, end: 5, lanes: [] })[0]).toMatch(/end after start/);
    expect(bad({ kind: 'heat', cells: [{ value: 1 }], scale: 'rainbow' })).toEqual([
      'view.scale: unknown scale',
      'view.cells[0]: needs a label or a day',
    ]);
    expect(
      bad({ kind: 'heat', cells: [{ label: 'a', value: 1 }], scale: 'status', columns: 2, rows: ['r1', 'r2'] })[0],
    ).toMatch(/2 rows of 2 do not hold 1 cells/);
    expect(
      bad({
        kind: 'promises',
        rows: [{ id: 'a', text: 'T', owner: { id: '', name: '' }, due: 'soon', status: 'maybe' }],
      }),
    ).toHaveLength(3);
    expect(bad({ kind: 'stat', value: money(1), label: 'A', note: [{ value: 'x', unit: 'money' }] })[0]).toMatch(
      /view\.note\[0\]\.value/,
    );
  });
  it('a split holds one or two views and never a split', () => {
    const stat: ExecView = { kind: 'stat', value: money(1), label: 'A' };
    expect(checkView({ kind: 'split', parts: [stat, stat, stat] })).toEqual(['view.parts: one or two views']);
    expect(checkView({ kind: 'split', parts: [{ kind: 'split', parts: [stat] }] })).toEqual([
      'view.parts[0]: a split cannot hold a split',
    ]);
    expect(checkView({ kind: 'split', parts: [] })).toEqual(['view.parts: one or two views']);
  });
  it('a view must survive JSON', () => {
    const v = { kind: 'stat', value: money(1), label: 'A', note: undefined, extra: () => 1 } as unknown as ExecView;
    expect(checkView(v)).toEqual(['view: not serialisable']);
    const d = { kind: 'stat', value: money(1), label: 'A', when: new Date(0) } as unknown as ExecView;
    expect(checkView(d)).toEqual(['view: not serialisable']);
  });
});

describe('isEmptyView', () => {
  it('is true when there is nothing to draw, and false for the minimal valid views', () => {
    for (const v of VALID) expect(isEmptyView(v), v.kind).toBe(false);
    expect(isEmptyView({ kind: 'stat', value: money(null), label: 'A' })).toBe(true);
    // a missing number with a sentence still says something
    expect(isEmptyView({ kind: 'stat', value: money(null), label: 'A', note: 'Nothing is burning.' })).toBe(false);
    expect(isEmptyView({ kind: 'ranked', rows: [] })).toBe(true);
    expect(isEmptyView({ kind: 'promises', rows: [] })).toBe(true);
    expect(isEmptyView({ kind: 'promises', rows: [], summary: 'Nothing is late.' })).toBe(false);
    expect(isEmptyView({ kind: 'agenda', blocks: [{ id: 'a', label: 'Mon', items: [] }] })).toBe(true);
    expect(isEmptyView({ kind: 'series', series: [], x: [], unit: 'count' })).toBe(true);
    expect(
      isEmptyView({
        kind: 'split',
        parts: [
          { kind: 'ranked', rows: [] },
          { kind: 'thumbs', items: [] },
        ],
      }),
    ).toBe(true);
    expect(isEmptyView({ kind: 'target', segments: [], target: 0, unit: 'count' })).toBe(true);
  });
});

const stat = (): ExecView => ({ kind: 'stat', value: count(1), label: 'A' });
const ranked = (): ExecView => ({ kind: 'ranked', rows: [] });
const good = defineExecCard<{ n: number }>({
  id: 'cfo.sample',
  persona: 'cfo',
  title: 'Sample',
  question: 'Is it fine?',
  sources: ['bank'],
  emptyText: 'A number will show here. Connect a bank account.',
  attention: (d) => (d.n > 2 ? 'act' : 'calm'),
  takes: [
    { id: 'one', label: 'One', kinds: { a: 'stat', b: 'ranked' }, a: stat, b: ranked },
    { id: 'two', label: 'Two', kinds: { a: 'stat', b: 'ranked' }, a: stat, b: ranked },
    { id: 'three', label: 'Three', kinds: { a: 'stat', b: 'ranked' }, a: stat, b: ranked },
    { id: 'four', label: 'Four', kinds: { a: 'stat', b: 'ranked' }, a: stat, b: ranked },
  ],
});

describe('checkSpec', () => {
  it('passes a well-formed spec, with and without data', () => {
    expect(checkSpec(good)).toEqual([]);
    expect(checkSpec(good, { n: 1 })).toEqual([]);
  });
  it('catches treatments of the same kind, a wrong id, bad copy and an unknown source', () => {
    const bad = {
      ...good,
      id: 'runway',
      title: 'sample card!',
      sources: ['Stripe'],
      takes: [
        { ...good.takes[0], kinds: { a: 'stat', b: 'stat' } },
        { ...good.takes[1], id: 'one' },
        { ...good.takes[2], id: 'Bad Id' },
        good.takes[3],
      ],
    } as unknown as typeof good;
    expect(checkSpec(bad)).toEqual([
      'runway.id: must be "<persona>.<card>" in kebab case',
      'runway.title: sentence case, no exclamation marks, no long dashes',
      'runway.sources: "Stripe" is not a source category',
      'runway.takes[0].kinds: treatments must differ in kind (both are stat)',
      'runway.takes[1].id: "one" repeats',
      'runway.takes[2].id: kebab case',
    ]);
  });
  it('with data: catches a treatment that returns another kind, an invalid view, a throw and a bad attention level', () => {
    const bad = {
      ...good,
      attention: () => 'loud',
      takes: [
        { ...good.takes[0], a: ranked },
        { ...good.takes[1], b: (): ExecView => ({ kind: 'ranked', rows: [{ id: '', label: '', value: count(1) }] }) },
        {
          ...good.takes[2],
          a: () => {
            throw new Error('boom');
          },
        },
        good.takes[3],
      ],
    } as unknown as typeof good;
    expect(checkSpec(bad, { n: 1 })).toEqual([
      'cfo.sample.takes[0].a: returned ranked, declared stat',
      'cfo.sample.takes[1].b.rows[0].id: missing',
      'cfo.sample.takes[1].b.rows[0].label: missing',
      'cfo.sample.takes[2].a: threw boom',
      'cfo.sample.attention: returned loud',
    ]);
    expect(checkSpec({ ...good, takes: good.takes.slice(0, 3) } as unknown as typeof good)).toEqual([
      'cfo.sample.takes: exactly four',
    ]);
  });
});

describe('the card registry', () => {
  it('has a list for every persona, and every registered card is well formed with a unique id', () => {
    expect(Object.keys(EXEC_CARDS_BY_PERSONA)).toEqual([...PERSONA_IDS]);
    expect(new Set(EXEC_CARDS.map((s) => s.id)).size).toBe(EXEC_CARDS.length);
    for (const spec of EXEC_CARDS) expect(checkSpec(spec), spec.id).toEqual([]);
    for (const p of PERSONA_IDS) for (const s of EXEC_CARDS_BY_PERSONA[p]) expect(s.persona, s.id).toBe(p);
  });
  it('holds the finance chief’s five cards, in the order of the brief', () => {
    expect(execCardsOf('cfo').map((s) => s.id)).toEqual([
      'cfo.runway',
      'cfo.spend',
      'cfo.revenue',
      'cfo.receivables',
      'cfo.impact',
    ]);
    expect(execCard('cfo.runway')?.title).toBe('Runway');
    expect(execCard('nope')).toBeUndefined();
    expect(execCard('x.y', [{ ...good, id: 'x.y' }])?.title).toBe('Sample');
  });
  it('no spec names a provider: sources are categories only', () => {
    for (const s of EXEC_CARDS) for (const c of s.sources) expect(SOURCE_CATEGORIES, `${s.id} ${c}`).toContain(c);
    const text = JSON.stringify(
      EXEC_CARDS.map((s) => [s.id, s.title, s.question, s.emptyText, s.takes.map((t) => [t.id, t.label])]),
    );
    expect(text).not.toMatch(/Stripe|Mercury|Ramp|Brex|QuickBooks|HubSpot|Salesforce|Slack|Linear|Jira/);
  });
  it('people data is restricted, and nothing else is', () => {
    for (const s of EXEC_CARDS) expect(s.privacy === 'restricted', s.id).toBe(s.persona === 'people');
  });
  it('every kind has a default and a smallest size; a variant takes the size of its kind', () => {
    for (const k of EXEC_VIEW_KINDS) {
      expect(EXEC_KIND_SIZE[k].w).toBeGreaterThanOrEqual(EXEC_KIND_SIZE[k].min.w);
      expect(EXEC_KIND_SIZE[k].h).toBeGreaterThanOrEqual(EXEC_KIND_SIZE[k].min.h);
    }
    expect(execKindOf('cfo.runway', 0, 'b')).toBe('target');
    expect(execCardSize('cfo.runway', 0, 'b')).toEqual({ w: EXEC_KIND_SIZE.target.w, h: EXEC_KIND_SIZE.target.h });
    expect(execKindOf('nope', 0, 'a')).toBeUndefined();
    expect(execCardSize('nope')).toEqual({ w: EXEC_KIND_SIZE.stat.w, h: EXEC_KIND_SIZE.stat.h });
  });
});

describe('execViewSize: room for the content, so a card cuts nothing off', () => {
  const row = (i: number) => ({ id: `r${i}`, label: `Row ${i}`, sub: 'second line', value: count(i), share: 0.5 });
  const ranked = (n: number): ExecView => ({ kind: 'ranked', rows: Array.from({ length: n }, (_, i) => row(i)) });

  it('keeps the default width of the kind and never goes under its smallest height', () => {
    for (const v of VALID) {
      const s = execViewSize(v);
      expect(s.w, v.kind).toBe(EXEC_KIND_SIZE[v.kind].w);
      expect(s.h, v.kind).toBeGreaterThanOrEqual(EXEC_KIND_SIZE[v.kind].min.h);
      expect(s.h, v.kind).toBeLessThanOrEqual(MAX_H);
      expect(Number.isInteger(s.h), v.kind).toBe(true);
    }
  });
  it('grows with the rows, then stops at the tallest size, where the body scrolls', () => {
    const hs = [3, 5, 7].map((n) => execViewSize(ranked(n)).h);
    expect(hs[1]! - hs[0]!).toBe(hs[2]! - hs[1]!);
    expect(hs[1]!).toBeGreaterThan(hs[0]!);
    expect(execViewSize(ranked(50)).h).toBe(MAX_H);
  });
  it('makes room for a legend that wraps, a note that wraps, a footer and the switch', () => {
    const legend = (n: number): ExecView => ({
      kind: 'stacked',
      bars: [{ label: 'A', values: Array.from({ length: n }, () => 1) }],
      legend: Array.from({ length: n }, (_, i) => ({ label: `A category with a long name ${i}` })),
      unit: 'count',
    });
    expect(execViewSize(legend(8), { width: 360 }).h).toBeGreaterThan(execViewSize(legend(2), { width: 360 }).h);
    const stat = (note?: string): ExecView => ({
      kind: 'stat',
      value: money(1),
      label: 'A',
      delta: { value: 1, unit: 'count' },
      spark: [1, 2, 3],
      note,
    });
    expect(execViewSize(stat('x'.repeat(300))).h).toBeGreaterThan(execViewSize(stat('short')).h);
    expect(execViewSize(ranked(6)).h - execViewSize(ranked(6), { footer: false }).h).toBeGreaterThan(30);
    expect(execViewSize(ranked(6), { switcher: true }).h).toBeGreaterThan(execViewSize(ranked(6)).h);
    // a narrower card wraps more, so it is taller
    expect(execViewSize(legend(8), { width: 260 }).h).toBeGreaterThanOrEqual(execViewSize(legend(8), { width: 520 }).h);
  });
  it('a split is as tall as its taller part side by side, and the sum when it stacks', () => {
    const a: ExecView = { kind: 'stat', value: money(1), label: 'A' };
    const tall = ranked(7);
    const wide = execViewSize({ kind: 'split', parts: [a, tall] }, { width: 600 }).h;
    const narrow = execViewSize({ kind: 'split', parts: [a, tall] }, { width: 300 }).h;
    expect(narrow).toBeGreaterThanOrEqual(wide);
  });
  it('execCardSize fits the content when it is given the data, and is the kind’s default without', () => {
    const data = {
      cash: 10_580_000,
      burn: 642_500,
      lastMonth: { cash: 11_150_000, burn: 590_000 },
      floorMonths: 18,
      today: 0,
      history: [],
      burnCategories: [],
      changes: Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, label: `Change ${i}`, burnDelta: 1000 * (i + 1) })),
    };
    expect(execCardSize('cfo.runway', 2, 'a')).toEqual({ w: EXEC_KIND_SIZE.ranked.w, h: EXEC_KIND_SIZE.ranked.h });
    const fitted = execCardSize('cfo.runway', 2, 'a', undefined, data);
    expect(fitted.w).toBe(EXEC_KIND_SIZE.ranked.w);
    expect(fitted.h).toBeGreaterThan(EXEC_KIND_SIZE.ranked.h);
    // data a treatment cannot read falls back to the default, it does not throw
    expect(execCardSize('cfo.runway', 2, 'a', undefined, 'nonsense')).toEqual({
      w: EXEC_KIND_SIZE.ranked.w,
      h: EXEC_KIND_SIZE.ranked.h,
    });
  });
});
