import { describe, expect, it } from 'vitest';
import { groupThreads } from './grouped';
import { sampleThreads, T0, thread, msg } from './testData';

describe('groupThreads', () => {
  const startOfToday = T0 - 9 * 3_600_000; // 08:41 into the day
  it('groups by day, newest first', () => {
    const g = groupThreads([...sampleThreads()].reverse(), '', T0, { startOfToday: T0 - 9 * 3_600_000 });
    expect(g.map((x) => x.label)).toEqual(['Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older']);
    expect(g.map((x) => x.items[0]!.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('merges threads of the same group and keeps order', () => {
    const g = groupThreads([thread('x', 'one', T0 - 1000), thread('y', 'two', T0 - 500)], '', T0, { startOfToday });
    expect(g).toHaveLength(1);
    expect(g[0]!.items.map((t) => t.id)).toEqual(['y', 'x']);
  });
  it('filters by title and message text, case-insensitively', () => {
    const list = [thread('x', 'Budget', T0, [msg('m', 'you', 'about TAXES')]), thread('y', 'Other', T0)];
    expect(groupThreads(list, 'budget', T0, { startOfToday })[0]!.items.map((t) => t.id)).toEqual(['x']);
    expect(groupThreads(list, 'taxes', T0, { startOfToday })[0]!.items.map((t) => t.id)).toEqual(['x']);
    expect(groupThreads(list, 'zzz', T0, { startOfToday })).toEqual([]);
  });
  it('accepts a record like the app store and does not mutate input', () => {
    const list = sampleThreads();
    const copy = list.map((t) => t.id);
    groupThreads(Object.fromEntries(list.map((t) => [t.id, t])), '', T0);
    groupThreads(list, '', T0);
    expect(list.map((t) => t.id)).toEqual(copy);
  });
  it('translates headings', () => {
    const g = groupThreads([thread('x', 'one', T0)], '', T0, { startOfToday, labels: { today: 'Hoje' } });
    expect(g[0]!.label).toBe('Hoje');
  });
  it('defaults the start of today to local midnight of now', () => {
    const g = groupThreads([thread('x', 'one', new Date(T0).setHours(0, 0, 1, 0))], '', T0);
    expect(g[0]!.label).toBe('Today');
  });
});
