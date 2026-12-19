import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../internal/storage';
import {
  allowReload,
  appendCrash,
  CRASH_LOG_KEY,
  isStaleBuild,
  makeCrashInfo,
  readCrashLog,
  RELOADED_AT_KEY,
  writeCrash,
} from './safetyCore';

// Port of jody-app newtab/safetyCore.test.js.
describe('isStaleBuild', () => {
  it('knows the errors a tab gets after a rebuild', () => {
    expect(
      isStaleBuild(
        new TypeError('Failed to fetch dynamically imported module: chrome-extension://x/assets/Frame-Cg.js'),
      ),
    ).toBe(true);
    expect(isStaleBuild('Importing a module script failed.')).toBe(true);
    expect(isStaleBuild({ message: 'Unable to preload CSS for /assets/x.css' })).toBe(true);
    expect(isStaleBuild(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false);
    expect(isStaleBuild(null)).toBe(false);
  });
});

describe('allowReload', () => {
  it('allows one reload, then not again within 20 s (no loop on a real missing file)', () => {
    const s = memoryStorage();
    expect(allowReload(s, 100_000)).toBe(true);
    expect(allowReload(s, 100_001)).toBe(false);
    expect(allowReload(s, 119_999)).toBe(false);
    expect(allowReload(s, 120_000)).toBe(true);
    expect(s.get(RELOADED_AT_KEY)).toBe('120000');
  });
  it('says no when storage throws', () => {
    const broken = {
      get: () => {
        throw new Error('denied');
      },
      set: () => {},
      remove: () => {},
    };
    expect(allowReload(broken)).toBe(false);
  });
});

describe('crash log', () => {
  it('keeps the last 20, newest first', () => {
    const s = memoryStorage();
    for (let i = 0; i < 25; i++)
      writeCrash(s, makeCrashInfo('board item (sticky)', new Error(`e${i}`), { id: `itm_${i}` }, i * 1000));
    const log = readCrashLog(s);
    expect(log).toHaveLength(20);
    expect(log[0]!.msg).toBe('e24');
    expect(log[0]!.id).toBe('itm_24');
  });
  it('has the documented shape and cuts long text', () => {
    const e = new Error('x'.repeat(900));
    e.stack = 's'.repeat(3000);
    const info = makeCrashInfo('app', e, { component: 'at A' }, Date.UTC(2026, 0, 2, 3, 4, 5));
    expect(info).toMatchObject({ at: '2026-01-02T03:04:05.000Z', where: 'app', component: 'at A' });
    expect(info.msg).toHaveLength(400);
    expect(info.stack).toHaveLength(1500);
  });
  it('handles non-error values and bad stored data', () => {
    expect(makeCrashInfo('part', 'boom').msg).toBe('boom');
    const s = memoryStorage({ [CRASH_LOG_KEY]: '{not json' });
    expect(readCrashLog(s)).toEqual([]);
    expect(readCrashLog(memoryStorage({ [CRASH_LOG_KEY]: '{"a":1}' }))).toEqual([]);
  });
  it('appendCrash does not mutate', () => {
    const a = makeCrashInfo('a', new Error('1'));
    const list = [a];
    expect(appendCrash(list, makeCrashInfo('b', new Error('2')), 1)).toHaveLength(1);
    expect(list).toHaveLength(1);
  });
});
