import { describe, expect, it } from 'vitest';
import {
  activeCount,
  activeFilters,
  applyFilters,
  applySort,
  clearFilters,
  cycleSort,
  emptyFilterState,
  facetCounts,
  presetRange,
  removeFilter,
  setDate,
  setFacet,
  setQuery,
  setRange,
  setSort,
  toggleFacet,
  type FilterSchema,
  type FilterState,
} from './model';

interface Row {
  id: string;
  title: string;
  status: string;
  tags: string[];
  budget: number | null;
  due: string | null;
}
const rows: Row[] = [
  { id: 'a', title: 'Redesign pricing page', status: 'open', tags: ['web', 'design'], budget: 500, due: '2026-03-10' },
  {
    id: 'b',
    title: 'Audit onboarding emails',
    status: 'open',
    tags: ['email'],
    budget: 1200,
    due: '2026-03-14T09:00:00Z',
  },
  { id: 'c', title: 'Plan the spring launch', status: 'done', tags: ['web'], budget: 300, due: '2026-03-01' },
  { id: 'd', title: 'Archive old assets', status: 'blocked', tags: [], budget: null, due: null },
  { id: 'e', title: 'Pricing experiment 10', status: 'open', tags: ['design'], budget: 800, due: '2026-03-12' },
  { id: 'f', title: 'Pricing experiment 2', status: 'done', tags: ['web', 'email'], budget: 100, due: '2026-02-20' },
];
const schema: FilterSchema<Row> = {
  search: ['title', (r) => r.tags.join(' ')],
  facets: [
    {
      id: 'status',
      label: 'Status',
      options: [
        { value: 'open', label: 'Open' },
        { value: 'done', label: 'Done' },
        { value: 'blocked', label: 'Blocked' },
      ],
    },
    {
      id: 'tags',
      label: 'Tags',
      options: [
        { value: 'web', label: 'Web' },
        { value: 'design', label: 'Design' },
        { value: 'email', label: 'Email' },
      ],
    },
  ],
  ranges: [{ id: 'budget', label: 'Budget', min: 0, max: 2000, format: (n) => `$${n}` }],
  dates: [{ id: 'due', label: 'Due' }],
  sorts: [
    { id: 'title', label: 'Title' },
    { id: 'budget', label: 'Budget', defaultDir: 'desc' },
  ],
};
const ids = (r: Row[]) => r.map((x) => x.id).join('');
const base = emptyFilterState();

describe('applyFilters', () => {
  it('returns every item in source order for an empty state, as a new array', () => {
    const out = applyFilters(rows, base, schema);
    expect(ids(out)).toBe('abcdef');
    expect(out).not.toBe(rows);
  });
  it('matches every word of the query across fields, case-insensitively', () => {
    expect(ids(applyFilters(rows, setQuery(base, 'PRICING design'), schema))).toBe('ae');
    expect(ids(applyFilters(rows, setQuery(base, '  email  '), schema))).toBe('bf');
    expect(ids(applyFilters(rows, setQuery(base, 'nothing here'), schema))).toBe('');
  });
  it('ORs values inside a facet and ANDs facets', () => {
    expect(ids(applyFilters(rows, setFacet(base, 'status', ['open', 'blocked']), schema))).toBe('abde');
    const s = setFacet(setFacet(base, 'status', ['open']), 'tags', ['design']);
    expect(ids(applyFilters(rows, s, schema))).toBe('ae');
  });
  it('treats an empty selection as no restriction', () => {
    expect(ids(applyFilters(rows, { ...base, facets: { status: [] } }, schema))).toBe('abcdef');
  });
  it('filters ranges inclusively and drops items without a value', () => {
    expect(ids(applyFilters(rows, setRange(base, schema, 'budget', [300, 800]), schema))).toBe('ace');
    expect(ids(applyFilters(rows, setRange(base, schema, 'budget', [0, 2000]), schema))).toBe('abcdef');
  });
  it('filters dates by the first ten characters, open ended on either side', () => {
    const d = (start: string | null, end: string | null) => setDate(base, 'due', { preset: 'custom', start, end });
    expect(ids(applyFilters(rows, d('2026-03-10', '2026-03-14'), schema))).toBe('abe');
    expect(ids(applyFilters(rows, d('2026-03-12', null), schema))).toBe('be');
    expect(ids(applyFilters(rows, d(null, '2026-03-01'), schema))).toBe('cf');
  });
  it('combines everything and does not mutate its input', () => {
    const frozen = Object.freeze(rows.map((r) => Object.freeze({ ...r })));
    const s = setSort(
      setRange(setFacet(setQuery(base, 'pricing'), 'status', ['open']), schema, 'budget', [600, 2000]),
      { key: 'budget', dir: 'asc' },
    );
    expect(ids(applyFilters(frozen, s, schema))).toBe('e');
  });
});

describe('sorting', () => {
  it('sorts text with natural numbers', () => {
    const out = applySort(rows, { key: 'title', dir: 'asc' }, schema).map((r) => r.title);
    expect(out.indexOf('Pricing experiment 2')).toBeLessThan(out.indexOf('Pricing experiment 10'));
    expect(out[0]).toBe('Archive old assets');
  });
  it('is stable for equal values', () => {
    const same = [
      { id: 'x', title: 'k' },
      { id: 'y', title: 'k' },
      { id: 'z', title: 'k' },
    ];
    expect(
      applySort(same, { key: 'title', dir: 'desc' }, { sorts: [{ id: 'title', label: 'T' }] })
        .map((r) => r.id)
        .join(''),
    ).toBe('xyz');
  });
  it('keeps missing values last in both directions', () => {
    expect(ids(applySort(rows, { key: 'budget', dir: 'asc' }, schema))).toBe('fcaebd');
    expect(ids(applySort(rows, { key: 'budget', dir: 'desc' }, schema))).toBe('beacfd');
  });
  it('ignores an unknown key', () => {
    expect(ids(applySort(rows, { key: 'nope', dir: 'asc' }, schema))).toBe('abcdef');
  });
  it('cycleSort starts at the default direction, then flips', () => {
    const s1 = cycleSort(base, schema, 'budget');
    expect(s1.sort).toEqual({ key: 'budget', dir: 'desc' });
    expect(cycleSort(s1, schema, 'budget').sort).toEqual({ key: 'budget', dir: 'asc' });
    expect(cycleSort(s1, schema, 'title').sort).toEqual({ key: 'title', dir: 'asc' });
  });
});

describe('facetCounts', () => {
  it('counts against the other filters but not the facet itself', () => {
    const s = setFacet(setFacet(base, 'status', ['open']), 'tags', ['web']);
    expect(facetCounts(rows, s, schema, 'status')).toEqual({ open: 1, done: 2, blocked: 0 });
    expect(facetCounts(rows, s, schema, 'tags')).toEqual({ web: 1, design: 2, email: 1 });
  });
  it('returns an empty object for an unknown facet', () => {
    expect(facetCounts(rows, base, schema, 'x')).toEqual({});
  });
});

describe('transitions', () => {
  it('toggleFacet adds and removes; single select replaces', () => {
    const one: FilterSchema<Row> = { facets: [{ id: 'status', label: 'S', multiple: false, options: [] }] };
    let s = toggleFacet(base, schema, 'status', 'open');
    s = toggleFacet(s, schema, 'status', 'done');
    expect(s.facets.status).toEqual(['open', 'done']);
    s = toggleFacet(s, schema, 'status', 'open');
    expect(s.facets.status).toEqual(['done']);
    s = toggleFacet(s, schema, 'status', 'done');
    expect(s.facets).toEqual({});
    s = toggleFacet(toggleFacet(base, one, 'status', 'open'), one, 'status', 'done');
    expect(s.facets.status).toEqual(['done']);
  });
  it('setRange normalizes order and drops a full-span value', () => {
    expect(setRange(base, schema, 'budget', [900, 100]).ranges.budget).toEqual([100, 900]);
    expect(setRange(setRange(base, schema, 'budget', [100, 900]), schema, 'budget', [0, 2000]).ranges).toEqual({});
  });
  it('setDate keeps an empty custom preset so the picker can stay open, drops other empties', () => {
    expect(setDate(base, 'due', { preset: 'custom', start: null, end: null }).dates.due).toBeDefined();
    expect(setDate(base, 'due', { preset: '7d', start: null, end: null }).dates).toEqual({});
  });
  it('never mutates the previous state', () => {
    const before = JSON.stringify(base);
    setFacet(base, 'status', ['open']);
    toggleFacet(base, schema, 'tags', 'web');
    setRange(base, schema, 'budget', [1, 2]);
    expect(JSON.stringify(base)).toBe(before);
  });
  it('clearFilters keeps the sort', () => {
    const s: FilterState = {
      ...setQuery(setFacet(base, 'status', ['open']), 'x'),
      sort: { key: 'title', dir: 'desc' },
    };
    expect(clearFilters(s)).toEqual({ ...base, sort: { key: 'title', dir: 'desc' } });
  });
});

describe('presetRange', () => {
  it('builds inclusive ranges ending today', () => {
    expect(presetRange('today', '2026-03-10')).toEqual({ preset: 'today', start: '2026-03-10', end: '2026-03-10' });
    expect(presetRange('7d', '2026-03-10')).toEqual({ preset: '7d', start: '2026-03-04', end: '2026-03-10' });
    expect(presetRange('30d', '2026-03-10')).toEqual({ preset: '30d', start: '2026-02-09', end: '2026-03-10' });
    expect(presetRange('custom', '2026-03-10')).toEqual({ preset: 'custom', start: null, end: null });
  });
});

describe('active filters', () => {
  it('lists and counts each active filter, and removes one at a time', () => {
    let s = setQuery(base, 'pricing');
    s = setFacet(s, 'status', ['open', 'done']);
    s = setRange(s, schema, 'budget', [100, 900]);
    s = setDate(s, 'due', { preset: '7d', start: '2026-03-04', end: '2026-03-10' });
    const list = activeFilters(s, schema);
    expect(list.map((f) => f.label)).toEqual(['"pricing"', 'Open', 'Done', 'Budget $100 to $900', 'Due Last 7 days']);
    expect(activeCount(s, schema)).toBe(5);
    expect(removeFilter(s, schema, list[1]!).facets.status).toEqual(['done']);
    expect(removeFilter(s, schema, list[3]!).ranges).toEqual({});
    expect(removeFilter(s, schema, list[4]!).dates).toEqual({});
    expect(removeFilter(s, schema, list[0]!).query).toBe('');
  });
  it('does not count the sort', () => {
    expect(activeCount(setSort(base, { key: 'title', dir: 'asc' }), schema)).toBe(0);
  });
});
