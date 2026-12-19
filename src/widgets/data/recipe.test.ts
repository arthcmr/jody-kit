import { describe, expect, it } from 'vitest';
import { RECIPE_TAGS, RENDERER_NAMES, validateRecipe } from './recipe';

const good = {
  key: 'inbox_today',
  name: 'Inbox',
  renderer: 'inbox',
  sources: [{ tool: 'gmail.list_recent', args: { limit: 6 } }],
  refresh: { on_open_after_min: 15 },
  empty: { disconnected: 'Connect Gmail.', empty: 'Inbox zero.' },
  default_size: { w: 360, h: 320 },
};

const paths = (v: unknown) => {
  const r = validateRecipe(v);
  return r.ok ? [] : r.errors.map((e) => e.path);
};

describe('validateRecipe', () => {
  it('accepts a valid recipe and returns it typed', () => {
    const r = validateRecipe(good);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.recipe.renderer).toBe('inbox');
  });

  it('accepts every renderer and the optional fields', () => {
    for (const renderer of RENDERER_NAMES)
      expect(
        validateRecipe({
          ...good,
          renderer,
          description: 'x',
          ai: { tier: 'workhorse', instructions: 'Tag each thread.', contract_key: 'tags' },
          needs: ['gmail', 'page'],
          refresh: { cron: '0 9 * * *', on_events: ['mail'] },
        }).ok,
      ).toBe(true);
  });

  it("accepts the fields Jody's mind reads, and checks them", () => {
    const more = {
      ...good,
      use_when: 'when mail is piling up',
      shows: 'Unread mail that needs you',
      tags: ['daily', 'mail'],
      singleton: false,
      accepts: { type: 'object', properties: { note: { type: 'string' } } },
      params: { type: 'object' },
    };
    expect(validateRecipe(more).ok).toBe(true);
    expect(paths({ ...good, use_when: 'x'.repeat(161) })).toEqual(['/use_when']);
    expect(paths({ ...good, shows: 'x'.repeat(101) })).toEqual(['/shows']);
    expect(paths({ ...good, tags: ['daily', 'weather'] })).toEqual(['/tags/1']);
    expect(paths({ ...good, tags: 'daily' })).toEqual(['/tags']);
    expect(paths({ ...good, tags: Array.from({ length: 9 }, () => 'daily') })).toEqual(['/tags']);
    expect(paths({ ...good, singleton: 'yes' })).toEqual(['/singleton']);
    expect(paths({ ...good, accepts: [], params: 'x' })).toEqual(['/accepts', '/params']);
    expect(RECIPE_TAGS).toHaveLength(20);
  });

  it('rejects non-objects', () => {
    expect(paths(null)).toEqual(['']);
    expect(paths([])).toEqual(['']);
  });

  it('reports every missing required field', () => {
    expect(paths({})).toEqual(['/key', '/name', '/renderer', '/sources', '/refresh', '/empty', '/default_size']);
  });

  it('checks the key pattern, lengths and enums', () => {
    expect(paths({ ...good, key: 'Bad Key' })).toEqual(['/key']);
    expect(paths({ ...good, name: 'x'.repeat(61) })).toEqual(['/name']);
    expect(paths({ ...good, description: 'x'.repeat(241) })).toEqual(['/description']);
    expect(paths({ ...good, renderer: 'chart' })).toEqual(['/renderer']);
    expect(paths({ ...good, needs: ['slack'] })).toEqual(['/needs/0']);
    expect(paths({ ...good, ai: { tier: 'boss', instructions: 'x'.repeat(2001) } })).toEqual([
      '/ai/tier',
      '/ai/instructions',
    ]);
  });

  it('checks sources', () => {
    expect(paths({ ...good, sources: Array.from({ length: 7 }, () => ({ tool: 't' })) })).toEqual(['/sources']);
    expect(
      paths({ ...good, sources: [{ args: {} }, { tool: 1 }, { tool: 't', args: [] }, { tool: 't', x: 1 }] }),
    ).toEqual(['/sources/0/tool', '/sources/1/tool', '/sources/2/args', '/sources/3/x']);
  });

  it('checks refresh, empty and size', () => {
    expect(paths({ ...good, refresh: { on_open_after_min: 0 } })).toEqual(['/refresh/on_open_after_min']);
    expect(paths({ ...good, refresh: { every: 5 } })).toEqual(['/refresh/every']);
    expect(paths({ ...good, empty: { empty: 'x' } })).toEqual(['/empty/disconnected']);
    expect(paths({ ...good, default_size: { w: '1', h: 2 } })).toEqual(['/default_size/w']);
    expect(validateRecipe({ ...good, default_size: { w: 1, h: 2, min: 1 } }).ok).toBe(true);
  });

  it('forbids extra top-level fields', () => {
    expect(paths({ ...good, color: 'red' })).toEqual(['/color']);
  });
});
