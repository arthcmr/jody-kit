import { describe, expect, it, vi } from 'vitest';
import { bubbleStatus, createBubbles } from './bubbleStore';
import { fakeClock } from './testClock';

describe('createBubbles', () => {
  it('says text and removes it after 6500 ms', () => {
    const c = fakeClock();
    const s = createBubbles({ clock: c });
    s.say('Hi there');
    expect(s.getBubbles()).toHaveLength(1);
    c.advance(6499);
    expect(s.getBubbles()).toHaveLength(1);
    c.advance(1);
    expect(s.getBubbles()).toHaveLength(0);
  });

  it('keeps the last two (oldest goes first, its timer is cancelled)', () => {
    const c = fakeClock();
    const s = createBubbles({ clock: c });
    s.say('a');
    s.say('b');
    s.say('c');
    expect(s.getBubbles().map((b) => b.text)).toEqual(['b', 'c']);
    expect(c.pending()).toBe(2);
    expect(createBubbles({ max: 1 }).say('x')).toBeTruthy();
  });

  it('streams: no timer until update gives a duration', () => {
    const c = fakeClock();
    const s = createBubbles({ clock: c });
    const id = s.say('', { streaming: true });
    expect(bubbleStatus(s.getBubbles()[0]!)).toBe('thinking');
    c.advance(60_000);
    expect(s.getBubbles()).toHaveLength(1);
    s.update(id, { text: 'Hel', streaming: true });
    s.update(id, (b) => ({ text: b.text + 'lo' }));
    expect(s.getBubbles()[0]).toMatchObject({ text: 'Hello', streaming: true });
    expect(bubbleStatus(s.getBubbles()[0]!)).toBe('streaming');
    s.update(id, { streaming: false }, { ms: 3000 });
    expect(bubbleStatus(s.getBubbles()[0]!)).toBe('done');
    c.advance(3000);
    expect(s.getBubbles()).toHaveLength(0);
  });

  it('dismiss, clear, subscribe and unknown ids', () => {
    const c = fakeClock();
    const s = createBubbles({ clock: c });
    const l = vi.fn();
    const off = s.subscribe(l);
    const a = s.say('a');
    s.say('b');
    s.dismiss(a);
    expect(s.getBubbles().map((b) => b.text)).toEqual(['b']);
    s.update('nope', { text: 'x' });
    s.clear();
    expect(s.getBubbles()).toEqual([]);
    expect(c.pending()).toBe(0);
    const calls = l.mock.calls.length;
    off();
    s.say('c');
    expect(l).toHaveBeenCalledTimes(calls);
  });

  it('an explicit status wins', () => {
    expect(bubbleStatus({ text: 'oops', streaming: false, status: 'error' })).toBe('error');
  });
});
