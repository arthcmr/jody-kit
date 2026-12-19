import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { FilterSchema, FilterState } from './model';
import { useFilters } from './useFilters';

interface Row {
  id: number;
  name: string;
  kind: string;
  score: number;
}
const rows: Row[] = [
  { id: 1, name: 'Alpha', kind: 'a', score: 10 },
  { id: 2, name: 'Beta', kind: 'b', score: 50 },
  { id: 3, name: 'Gamma', kind: 'a', score: 90 },
];
const schema: FilterSchema<Row> = {
  search: ['name'],
  facets: [
    {
      id: 'kind',
      label: 'Kind',
      options: [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ],
    },
  ],
  ranges: [{ id: 'score', label: 'Score', min: 0, max: 100 }],
  sorts: [{ id: 'score', label: 'Score', defaultDir: 'desc' }],
};

describe('useFilters uncontrolled', () => {
  it('starts empty, applies changes and reports every one', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useFilters({ schema, onChange }));
    expect(result.current.apply(rows)).toHaveLength(3);
    act(() => result.current.toggleFacet('kind', 'a'));
    expect(result.current.apply(rows).map((r) => r.id)).toEqual([1, 3]);
    expect(result.current.activeCount).toBe(1);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ facets: { kind: ['a'] } }));
  });
  it('composes several calls made in one event', () => {
    const { result } = renderHook(() => useFilters({ schema }));
    act(() => {
      result.current.setQuery('a');
      result.current.toggleFacet('kind', 'a');
      result.current.setRange('score', [20, 100]);
    });
    expect(result.current.state).toMatchObject({ query: 'a', facets: { kind: ['a'] }, ranges: { score: [20, 100] } });
    expect(result.current.apply(rows).map((r) => r.id)).toEqual([3]);
  });
  it('honors defaultValue, sorts, clears but keeps the sort, and removes one chip', () => {
    const { result } = renderHook(() => useFilters({ schema, defaultValue: { facets: { kind: ['a', 'b'] } } }));
    act(() => result.current.toggleSort('score'));
    expect(result.current.apply(rows).map((r) => r.id)).toEqual([3, 2, 1]);
    act(() => result.current.remove(result.current.active[0]!));
    expect(result.current.state.facets.kind).toEqual(['b']);
    act(() => result.current.clear());
    expect(result.current.state.facets).toEqual({});
    expect(result.current.state.sort).toEqual({ key: 'score', dir: 'desc' });
  });
  it('counts facet options against the other filters', () => {
    const { result } = renderHook(() => useFilters({ schema, defaultValue: { ranges: { score: [40, 100] } } }));
    expect(result.current.counts(rows, 'kind')).toEqual({ a: 1, b: 1 });
  });
});

describe('useFilters controlled', () => {
  it('reads value and never keeps its own state', () => {
    const onChange = vi.fn();
    const fixed: FilterState = { query: '', facets: { kind: ['b'] }, ranges: {}, dates: {}, sort: null };
    const { result } = renderHook(() => useFilters({ schema, value: fixed, onChange }));
    expect(result.current.apply(rows).map((r) => r.id)).toEqual([2]);
    act(() => result.current.setQuery('x'));
    expect(onChange).toHaveBeenCalledWith({ ...fixed, query: 'x' });
    expect(result.current.state).toBe(fixed);
  });
  it('works when the parent owns the state', () => {
    const { result } = renderHook(() => {
      const [value, setValue] = useState<FilterState>({ query: '', facets: {}, ranges: {}, dates: {}, sort: null });
      return useFilters({ schema, value, onChange: setValue });
    });
    act(() => result.current.toggleFacet('kind', 'b'));
    expect(result.current.apply(rows).map((r) => r.id)).toEqual([2]);
  });
});
