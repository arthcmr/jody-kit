import { describe, expect, it, vi } from 'vitest';
import { AUTONOMY_LABEL, AUTONOMY_NEXT, createManualClock, resolveAutonomy } from './autonomy';

describe('autonomy', () => {
  it('names and cycles like the app', () => {
    expect(AUTONOMY_LABEL).toEqual({ auto: 'Just do it', ask: 'Ask first', suggest: 'Suggest only' });
    expect(AUTONOMY_NEXT.ask).toBe('suggest');
    expect(AUTONOMY_NEXT.suggest).toBe('auto');
    expect(AUTONOMY_NEXT.auto).toBe('ask');
  });
  it('resolves: trust wins, then the card, then the default', () => {
    expect(resolveAutonomy(true, 'suggest')).toBe('auto');
    expect(resolveAutonomy(false, 'suggest')).toBe('suggest');
    expect(resolveAutonomy(false, undefined)).toBe('ask');
    expect(resolveAutonomy(false, null, 'auto')).toBe('auto');
  });
});

describe('createManualClock', () => {
  it('moves only on advance and runs intervals in order', () => {
    const c = createManualClock(1000);
    const cb = vi.fn();
    const h = c.setInterval(cb, 200);
    expect(c.now()).toBe(1000);
    c.advance(1000);
    expect(c.now()).toBe(2000);
    expect(cb).toHaveBeenCalledTimes(5);
    c.clearInterval(h);
    c.advance(1000);
    expect(cb).toHaveBeenCalledTimes(5);
  });
});
