import { describe, expect, it } from 'vitest';
import { buildJsonTree, pathsToDepth, summarize, toJsonText } from './jsonTree';

describe('buildJsonTree', () => {
  it('builds leaves with kinds and display text', () => {
    const t = buildJsonTree({ a: 1, b: 'x', c: true, d: null, e: undefined, f: 10n, g: () => 1 });
    const by = Object.fromEntries(t.children.map((c) => [c.key, c]));
    expect(by.a).toMatchObject({ kind: 'number', text: '1', path: 'a' });
    expect(by.b).toMatchObject({ kind: 'string', text: '"x"' });
    expect(by.c).toMatchObject({ kind: 'boolean', text: 'true' });
    expect(by.d).toMatchObject({ kind: 'null' });
    expect(by.e).toMatchObject({ kind: 'undefined' });
    expect(by.f).toMatchObject({ kind: 'bigint', text: '10n' });
    expect(by.g?.kind).toBe('function');
  });

  it('nests arrays and objects with paths and sizes', () => {
    const t = buildJsonTree({ items: [{ id: 1 }, { id: 2 }] });
    expect(t.kind).toBe('object');
    const items = t.children[0]!;
    expect(items).toMatchObject({ kind: 'array', size: 2, path: 'items' });
    expect(items.children[1]!.children[0]!.path).toBe('items.1.id');
    expect(summarize(items)).toBe('[2]');
    expect(summarize(t)).toBe('{1}');
  });

  it('marks cycles instead of recursing forever', () => {
    const a: Record<string, unknown> = { name: 'a' };
    a.self = a;
    const t = buildJsonTree(a);
    expect(t.children.find((c) => c.key === 'self')?.kind).toBe('circular');
  });

  it('caps children, long strings and depth', () => {
    const t = buildJsonTree(
      { list: Array.from({ length: 250 }, (_, i) => i), long: 'x'.repeat(500) },
      { limit: 100, maxString: 10 },
    );
    const list = t.children.find((c) => c.key === 'list')!;
    expect(list.children).toHaveLength(100);
    expect(list.hidden).toBe(150);
    expect(t.children.find((c) => c.key === 'long')!.text).toContain('(500 characters)');
    const deep = buildJsonTree({ a: { b: { c: {} } } }, { maxDepth: 1 });
    expect(deep.children[0]!.children).toHaveLength(0);
  });

  it('handles Map, Set, Date and throwing getters', () => {
    const o = {
      m: new Map([['k', 1]]),
      s: new Set([5]),
      d: new Date('2025-01-02T03:04:05.000Z'),
      get boom(): number {
        throw new Error('nope');
      },
    };
    const t = buildJsonTree(o);
    const by = Object.fromEntries(t.children.map((c) => [c.key, c]));
    expect(by.m!.children[0]).toMatchObject({ key: 'k', text: '1' });
    expect(by.s!.kind).toBe('array');
    expect(by.d!.text).toBe('2025-01-02T03:04:05.000Z');
    expect(by.boom!.text).toContain('error: nope');
  });

  it('lists container paths to a depth', () => {
    const t = buildJsonTree({ a: { b: { c: 1 } }, d: [1] });
    expect(pathsToDepth(t, 1)).toEqual(['']);
    expect(pathsToDepth(t, 2).sort()).toEqual(['', 'a', 'd'].sort());
  });
});

describe('toJsonText', () => {
  it('stringifies values JSON cannot', () => {
    const a: Record<string, unknown> = { n: 1n, fn: function hello() {}, m: new Map([['x', 1]]), s: new Set([1, 2]) };
    a.self = a;
    const parsed = JSON.parse(toJsonText(a));
    expect(parsed).toEqual({ n: '1n', fn: 'ƒ hello()', m: { x: 1 }, s: [1, 2], self: '[Circular]' });
  });
});
