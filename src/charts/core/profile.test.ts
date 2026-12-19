// Ported from jody-app tables/profile.test.js and viz.test.js (node:test to Vitest). Same cases, same expectations.
import { describe, expect, it } from 'vitest';
import {
  byCategory,
  candidates,
  cleanSpec,
  dataKey,
  formatValue,
  grainFor,
  kpiValue,
  overTime,
  pickChart,
  profileColumns,
  readDate,
  readNumber,
  resolveChoice,
  VIZ,
  vizHeight,
  type ChartDataTable,
} from './index';

/** A matrix (header row first) as a table with ids c0, c1... */
const T = (m: string[][], title = 'T'): ChartDataTable => {
  const [head = [], ...body] = m;
  const columns = head.map((name, i) => ({ id: `c${i}`, name }));
  return {
    title,
    columns,
    rows: body.map((r, ri) => ({ id: `r${ri}`, cells: Object.fromEntries(columns.map((c, i) => [c.id, r[i] ?? ''])) })),
  };
};
const role = (p: ReturnType<typeof profileColumns>, name: string) => p.columns.find((c) => c.name === name)!;

describe('readNumber and readDate', () => {
  it('reads numbers in the forms people type them', () => {
    expect(readNumber('$1,234.50')).toBe(1234.5);
    expect(readNumber('R$ 1.234,50')).toBe(1234.5);
    expect(readNumber('12%')).toBe(12);
    expect(readNumber('1.2k')).toBe(1200);
    expect(readNumber('3M')).toBe(3e6);
    expect(readNumber('(500)')).toBe(-500);
    expect(readNumber('−4')).toBe(-4);
    expect(readNumber('12,5')).toBe(12.5);
    expect(readNumber('abc')).toBeNull();
    expect(readNumber('')).toBeNull();
    expect(readNumber('2026-01-03')).toBeNull();
  });

  it('reads dates in the forms people type them', () => {
    expect(readDate('2026-01-31')).toBe(Date.UTC(2026, 0, 31));
    expect(readDate('2026-03')).toBe(Date.UTC(2026, 2, 1));
    expect(readDate('1/31/2026')).toBe(Date.UTC(2026, 0, 31));
    expect(readDate('31/1/2026')).toBe(Date.UTC(2026, 0, 31)); // day over 12 reads day-first
    expect(readDate('Jan 2026')).toBe(Date.UTC(2026, 0, 1));
    expect(readDate('January 5, 2026')).toBe(Date.UTC(2026, 0, 5));
    expect(readDate('5 Feb 2026')).toBe(Date.UTC(2026, 1, 5));
    expect(readDate('Q2 2026')).toBe(Date.UTC(2026, 3, 1));
    expect(readDate('2026-02-30')).toBeNull();
    expect(readDate('hello')).toBeNull();
  });
});

const SALES = [
  ['Month', 'Region', 'Revenue', 'Deals', 'Win rate'],
  ['2026-01', 'North', '$12,000', '8', '30%'],
  ['2026-01', 'South', '$8,000', '5', '25%'],
  ['2026-02', 'North', '$15,500', '9', '35%'],
  ['2026-02', 'South', '$7,200', '4', '20%'],
  ['2026-03', 'North', '$18,000', '11', '40%'],
  ['2026-03', 'South', '$9,900', '6', '28%'],
  ['2026-04', 'West', '$4,000', '2', '50%'],
];

describe('profileColumns', () => {
  it('a sales sheet: time, category, money, count and percent', () => {
    const p = profileColumns(T(SALES, 'Sales'));
    expect(role(p, 'Month').role).toBe('time');
    expect(role(p, 'Region').role).toBe('category');
    expect([role(p, 'Revenue').role, role(p, 'Revenue').unit, role(p, 'Revenue').currency]).toEqual([
      'measure',
      'money',
      '$',
    ]);
    expect(role(p, 'Deals').unit).toBe('count');
    expect(role(p, 'Win rate').unit).toBe('percent');
    expect(role(p, 'Revenue').sum).toBe(74600);
  });

  it('a project tracker: status share, rows by owner, no adding up of ids', () => {
    const p = profileColumns(
      T([
        ['ID', 'Task', 'Owner', 'Status', 'Due'],
        ['1', 'Landing page', 'Mara', 'Done', '2026-12-01'],
        ['2', 'Pricing', 'Idris', 'In progress', '2026-12-05'],
        ['3', 'Deck', 'Mara', 'Done', '2026-12-08'],
        ['4', 'Slack app', 'Idris', 'Blocked', '2026-12-10'],
        ['5', 'Onboarding', 'Mara', 'In progress', '2026-12-12'],
      ]),
    );
    expect(role(p, 'ID').role).toBe('text');
    expect(role(p, 'Task').role).toBe('text');
    expect(role(p, 'Status').status).toBe(true);
    const c = candidates(p);
    const share = c.kpis.find((k) => k.kind === 'share')!;
    expect(share.text).toBe('40% (2 of 5)');
    expect(c.charts.some((x) => x.label === 'Rows by Status')).toBe(true);
    expect(c.kpis.some((k) => k.measure === role(p, 'ID').id)).toBe(false);
  });

  it('a currency in the column name makes it money', () => {
    const p = profileColumns(
      T([
        ['Order', 'Total Charged (USD)', 'Units'],
        ['A1', '151.2', '2'],
        ['A2', '96.12', '1'],
        ['A3', '302.4', '4'],
      ]),
    );
    const c = role(p, 'Total Charged (USD)');
    expect([c.unit, c.currency]).toEqual(['money', '$']);
    expect(role(p, 'Units').unit).toBe('count');
  });

  it('works out simple formulas in cells', () => {
    const table: ChartDataTable = {
      columns: [
        { id: 'a', name: 'Units' },
        { id: 'b', name: 'Unit price' },
        { id: 'c', name: 'Total' },
      ],
      rows: [
        { cells: { a: 2, b: '10.5', c: '=A1*B1' } },
        { cells: { a: 3, b: '4', c: '=A2*B2' } },
        { cells: { a: 1, b: '1', c: '=A3/0' } },
      ],
    };
    const p = profileColumns(table);
    expect(p.vals.map((r) => r[2])).toEqual([21, 12, '']);
  });
});

describe('overTime and byCategory', () => {
  it('buckets by period and averages percents; folds Other past the top', () => {
    const p = profileColumns(T(SALES));
    const rev = role(p, 'Revenue').id;
    const s = overTime(p, role(p, 'Month').id, rev);
    expect(s.grain).toBe('month');
    expect(s.points.map((x) => x.v)).toEqual([20000, 22700, 27900, 4000]);
    const wr = overTime(p, role(p, 'Month').id, role(p, 'Win rate').id);
    expect(wr.agg).toBe('avg'); // percent is averaged, never added
    expect(wr.points[0]!.v).toBe(27.5);
    const b = byCategory(p, role(p, 'Region').id, rev);
    expect(b.bars.map((x) => x.label)).toEqual(['North', 'South', 'West']);
    const many = T([['Name', 'Spend'], ...Array.from({ length: 12 }, (_, i) => [`P${i}`, String(100 - i)])]);
    const pm = profileColumns(many);
    const bm = byCategory(pm, role(pm, 'Name').id, role(pm, 'Spend').id, 8);
    expect(bm.bars).toHaveLength(8);
    expect(bm.bars.at(-1)!.label).toMatch(/^Other \(5\)$/);
  });

  it('a time column named Week is read by week', () => {
    const p = profileColumns(
      T([
        ['Week', 'Signups'],
        ...Array.from({ length: 10 }, (_, i) => [`2026-10-${String(5 + i * 2).padStart(2, '0')}`, String(20 + i)]),
      ]),
    );
    expect(overTime(p, role(p, 'Week').id, role(p, 'Signups').id).grain).toBe('week');
  });

  it('an unfinished last week is "so far", and key numbers compare the last full week', () => {
    // orders every day from Mon Aug 17 to Mon Nov 23, 2026: by week, the week of Nov 23 has one day in it
    const rows = [['Created At', 'Total Charged (USD)']];
    for (let d = Date.UTC(2026, 7, 17); d <= Date.UTC(2026, 10, 23); d += 86400000)
      rows.push([new Date(d + 3600e3 * 15).toISOString(), '100']);
    const p = profileColumns(T(rows));
    const tc = role(p, 'Created At');
    const mc = role(p, 'Total Charged (USD)');
    const s = overTime(p, tc.id, mc.id, 'week');
    expect(s.points.at(-1)!.partial).toBe(true);
    expect(s.points.at(-1)!.v).toBe(100);
    expect(s.points.at(-2)!.partial).toBeFalsy();
    const k = kpiValue(p, { kind: 'latest', measure: mc.id, time: tc.id, grain: 'week' });
    expect([k.value, k.prev, k.full]).toEqual([700, 700, true]); // full week vs full week: no fake drop
    expect(candidates(p).kpis.find((x) => x.kind === 'latest')!.label).toMatch(/, last full week$/);
    // monthly figures (all on the 1st) are never "unfinished"
    const pm = profileColumns(
      T([
        ['Month', 'Revenue'],
        ['2026-01', '10'],
        ['2026-02', '12'],
        ['2026-03', '9'],
      ]),
    );
    expect(overTime(pm, role(pm, 'Month').id, role(pm, 'Revenue').id).points.at(-1)!.partial).toBeFalsy();
  });
});

describe('candidates and rule-based picking', () => {
  it('candidates carry their computed values; rules pick a line and ranked bars', () => {
    const p = profileColumns(T(SALES, 'Sales'));
    const c = candidates(p);
    const latest = c.kpis.find((k) => k.kind === 'latest' && k.label.startsWith('Revenue'))!;
    expect(latest.text).toMatch(/^\$4,000 \(previous month: \$27.9K\)$/);
    const spec = pickChart(p, c);
    expect(spec.by).toBe('rules');
    expect(spec.kpis).toHaveLength(3);
    const charts = spec.charts.map((id) => c.charts.find((x) => x.id === id)!);
    expect(charts.map((x) => x.type)).toEqual(['line', 'bar']);
    expect(charts[0]!.label).toBe('Revenue by month');
    expect(charts[1]!.label).toBe('Revenue by Region');
  });

  it('pickChart computes candidates when none are given', () => {
    const p = profileColumns(T(SALES, 'Sales'));
    expect(pickChart(p)).toEqual(pickChart(p, candidates(p)));
  });

  it('model choices are kept only when they exist', () => {
    const c = candidates(profileColumns(T(SALES)));
    const s = cleanSpec(
      { kpis: ['k1', 'k1', 'nope', 'k2', 'k3', 'k4', 'k5'], charts: ['c9', 'c1', 'zzz', 'c2', 'c3'] },
      c,
    );
    expect(s.kpis).toEqual(['k1', 'k2', 'k3', 'k4']);
    expect(s.charts.length <= 2 && s.charts.every((id) => c.charts.some((x) => x.id === id))).toBe(true);
  });

  it('resolveChoice drops ids that no longer exist and falls back to the rules', () => {
    const p = profileColumns(T(SALES));
    const r = resolveChoice(p, { kpis: ['gone'], charts: ['gone'] });
    expect(r.spec.by).toBe('rules');
    expect(r.kpis.length).toBeGreaterThan(0);
    expect(r.charts.map((c) => c.type)).toEqual(['line', 'bar']);
    const kept = resolveChoice(p, { kpis: ['k1'], charts: ['c1'], by: 'model' });
    expect(kept.spec.by).toBe('model');
    expect(kept.kpis.map((k) => k.id)).toEqual(['k1']);
  });
});

describe('formats, grains, fingerprint', () => {
  it('formats values as the app does', () => {
    expect(formatValue(1234567, 'money', '€')).toBe('€1.23M');
    expect(formatValue(-2500, 'money')).toBe('-$2,500');
    expect(formatValue(12.345, 'percent')).toBe('12%');
    expect(formatValue(4.25, 'percent')).toBe('4.3%');
    expect(formatValue(null)).toBe('–');
    expect(formatValue(12500, 'count', null, { compact: false })).toBe('12,500');
    expect(formatValue(1500, 'count', null, { compact: 'axis' })).toBe('1.5K');
  });

  it('formats with the locale it is given', () => {
    expect(formatValue(1234, 'count', null, { locale: 'de-DE' })).toBe('1.234');
    expect(formatValue(4.25, 'percent', null, { locale: 'de-DE' })).toBe('4,3%');
  });

  it('picks grains by span', () => {
    expect(grainFor(0, 30 * 86400000)).toBe('day');
    expect(grainFor(0, 120 * 86400000)).toBe('week');
    expect(grainFor(0, 700 * 86400000)).toBe('month');
  });

  it('a fingerprint changes with the data; rows count', () => {
    const t = T(SALES);
    const k = dataKey(t);
    t.rows[0]!.cells[t.columns[2]!.id] = '$1';
    expect(dataKey(t)).not.toBe(k);
    expect(kpiValue(profileColumns(t), { kind: 'rows' }).value).toBe(7);
  });
});

describe('card height (viz.js)', () => {
  it('is as tall as what it shows', () => {
    expect(vizHeight({ kpis: ['a'], charts: ['x', 'y'], insight: 'Hi' })).toBe(
      VIZ.head + VIZ.insight + VIZ.kpis + 2 * VIZ.chart + VIZ.foot + VIZ.pad,
    );
    expect(vizHeight({ kpis: [], charts: ['x'] })).toBe(VIZ.head + VIZ.chart + VIZ.foot + VIZ.pad);
  });
});
