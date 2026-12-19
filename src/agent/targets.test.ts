import { describe, expect, it } from 'vitest';
import { shouldPlay, targetPoint, type AgentRecord } from './targets';

describe('shouldPlay', () => {
  const now = Date.now();
  const rec = (over: Partial<AgentRecord>) => ({
    kind: 'put',
    isNew: true,
    record: { id: 'a', type: 'sticky', x: 0, y: 0, w: 112, h: 112, by: 'jody', born: now, ...over },
  });
  it('only fresh items the agent wrote make the cursor move', () => {
    expect(shouldPlay(rec({}), now)).toBe(true);
    expect(shouldPlay(rec({ by: 'user' }), now)).toBe(false);
    expect(shouldPlay(rec({ born: now - 60_000 }), now)).toBe(false);
    expect(shouldPlay(rec({ born: undefined, anim: now - 500 }), now)).toBe(true);
    expect(shouldPlay({ kind: 'del' }, now)).toBe(false);
    expect(shouldPlay({ kind: 'ignored' }, now)).toBe(false);
    expect(shouldPlay(null, now)).toBe(false);
  });
  it('rejects timestamps from the future and honors a custom agent id', () => {
    expect(shouldPlay(rec({ born: now + 10_000 }), now)).toBe(false);
    expect(shouldPlay(rec({ by: 'helper' }), now, 'helper')).toBe(true);
  });
  it('defaults now to the clock', () => {
    expect(shouldPlay(rec({ born: Date.now() }))).toBe(true);
  });
});

describe('targetPoint', () => {
  const items = { p: { id: 'p', type: 'sticky', x: 100, y: 200, w: 112, h: 112 } };
  it('visits a sticker on its parent, a widget near its title, anything else at its center', () => {
    expect(targetPoint({ type: 'sticker', parent: 'p', dx: 96, dy: -13 }, items)).toEqual({ x: 211, y: 202 });
    expect(targetPoint({ type: 'sticker', parent: 'gone', dx: 0, dy: 0 }, items)).toBeNull();
    expect(targetPoint({ type: 'widget', x: 0, y: 0, w: 300, h: 200 }, items)).toEqual({ x: 150, y: 24 });
    expect(targetPoint({ type: 'sticky', x: 10, y: 20, w: 100, h: 60 }, items)).toEqual({ x: 60, y: 50 });
    expect(targetPoint(null, items)).toBeNull();
  });
});
