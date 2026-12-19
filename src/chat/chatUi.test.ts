import { describe, expect, it } from 'vitest';
import { CHAT_W, FRESH_AFTER, GAP, HIST_W, RAIL_W, chatInset, shouldStartNewChat } from './chatUi';
import { msg, T0, thread } from './testData';

describe('widths', () => {
  it('match jody-app', () => {
    expect([HIST_W, CHAT_W, RAIL_W, GAP, FRESH_AFTER]).toEqual([268, 440, 52, 12, 120000]);
  });
  it('chatInset adds the gap to the open columns, the rail when folded, zero when closed', () => {
    expect(chatInset({ open: false, history: true, chat: true })).toBe(0);
    expect(chatInset({ open: true, history: true, chat: true })).toBe(12 + 268 + 440);
    expect(chatInset({ open: true, history: false, chat: true })).toBe(12 + 440);
    expect(chatInset({ open: true, history: false, chat: false })).toBe(12 + 52);
  });
});

describe('shouldStartNewChat', () => {
  const t = thread('t', 'x', T0 - 10 * 60_000, [msg('m', 'you', 'hi', { at: T0 - 3 * 60_000 })]);
  it('is false without a thread', () => {
    expect(shouldStartNewChat(null, T0)).toBe(false);
  });
  it('uses the last message time', () => {
    expect(shouldStartNewChat(t, T0)).toBe(true);
    expect(shouldStartNewChat(t, T0 - 60_000)).toBe(false);
  });
  it('is quiet exactly at 2 minutes and new just after', () => {
    const fresh = thread('t', 'x', T0 - FRESH_AFTER);
    expect(shouldStartNewChat(fresh, T0)).toBe(false);
    expect(shouldStartNewChat(fresh, T0 + 1)).toBe(true);
  });
  it('counts the time the panel was closed as activity', () => {
    expect(shouldStartNewChat(t, T0, T0 - 30_000)).toBe(false);
  });
});
