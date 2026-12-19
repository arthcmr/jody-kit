import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scanText } from '../scripts/check-fixtures.mjs';
import {
  CAST, COMPANIES, FIRST_NAMES, FIXED_NOW, LAST_NAMES, asStates, createSeed, fixedNow, fx, isoDate, timeLabel,
} from './index';
import { createSeed as createSeedDirect } from './seed';

// One sample call per generator: [name, args].
const SAMPLES: [keyof ReturnType<typeof createSeed>, unknown[]][] = [
  ['person', []], ['people', [3]], ['briefItems', [3]], ['inbox', [3]], ['meetings', [4]], ['timeline', [5]],
  ['checklist', [4]], ['listItems', [3]], ['notes', [2]], ['links', [3]], ['kpis', [4]], ['progressItems', [3]],
  ['tableData', [5, 6]], ['series', [2, 10]], ['donutSlices', [4]], ['files', [4]], ['slackMessages', [4]],
  ['connectorItems', ['linear', 3]], ['connectorItems', ['github', 3]], ['connectorItems', ['notion', 3]],
  ['connectorItems', ['gdocs', 3]], ['connectorItems', ['gsheets', 3]], ['connectorItems', ['teams', 3]],
  ['chatThreads', [3]], ['chatMessages', [4]], ['commands', [8]], ['stickyTexts', [4]], ['kanbanCards', [5]],
  ['calendarEvents', [12]], ['planSteps', [5]], ['changelog', [3]], ['updates', [3]], ['orgMembers', [5]],
  ['onboardingRoles', [6]], ['companyNames', [4]],
];

function call(bundle: ReturnType<typeof createSeed>, name: string, args: unknown[]): unknown {
  return (bundle[name as keyof typeof bundle] as (...a: unknown[]) => unknown)(...args);
}

describe('clock', () => {
  it('is Thursday January 15 2026, 09:41 Pacific', () => {
    expect(FIXED_NOW).toBe(1768498860000);
    expect(fixedNow().getTime()).toBe(FIXED_NOW);
    expect(timeLabel(FIXED_NOW)).toBe('9:41 AM');
    expect(isoDate(FIXED_NOW)).toBe('2026-01-15');
    expect(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long' }).format(FIXED_NOW)).toBe('Thursday');
  });
});

describe('determinism', () => {
  for (const [name, args] of SAMPLES) {
    it(`${name}(${args.join(', ')}) is stable`, () => {
      const a = call(createSeed('jody-kit'), name, args);
      const b = call(createSeed('jody-kit'), name, args);
      expect(a).toEqual(b);
      expect(call(fx, name, args)).toEqual(a);
      expect(a).toMatchSnapshot();
    });
  }

  it('different seeds differ, numeric and string seeds both work', () => {
    expect(createSeed(1).inbox(6)).not.toEqual(createSeed(2).inbox(6));
    expect(createSeed(7).kpis(4)).toEqual(createSeed(7).kpis(4));
    expect(createSeed('a').files(5)).not.toEqual(createSeed('b').files(5));
  });

  it('sub-streams are independent of call order', () => {
    const a = createSeed(5);
    const before = a.inbox(5);
    a.kpis(4);
    a.links(3);
    expect(a.inbox(5)).toEqual(before);
    expect(createSeedDirect(5).inbox(5)).toEqual(before);
  });

  it('meetings fall on the fixed day', () => {
    for (const m of fx.meetings(12)) {
      expect(isoDate(m.start)).toBe('2026-01-15');
      expect(m.end).toBeGreaterThan(m.start);
    }
    for (const e of fx.calendarEvents(20)) expect(e.date.startsWith('2026-01-')).toBe(true);
    for (const t of fx.inbox(8)) expect(t.at).toBeLessThanOrEqual(FIXED_NOW);
  });
});

describe('shapes', () => {
  it('table has typed columns and one formula column', () => {
    const t = fx.tableData(6, 6);
    expect(t.columns.map((c) => c.kind)).toEqual(['text', 'number', 'currency', 'currency', 'date', 'percent']);
    expect(t.rows).toHaveLength(6);
    expect(t.rows.every((r) => String(r.cells.total).startsWith('='))).toBe(true);
    expect(t.rows.flatMap((r) => Object.entries(r.cells)).filter(([k, v]) => k !== 'total' && v.startsWith('='))).toEqual([]);
  });

  it('brief rows carry kind and action from the allowed sets', () => {
    for (const b of fx.briefItems(10)) {
      expect(['email', 'calendar', 'doc']).toContain(b.kind);
      expect(['Approve', 'Open', 'Fix', 'Reply', 'Review']).toContain(b.action);
      expect(b.meta).toMatch(/^From \w+ · /);
    }
  });

  it('pools are large enough and cast is consistent', () => {
    expect(FIRST_NAMES.length).toBeGreaterThanOrEqual(60);
    expect(LAST_NAMES.length).toBeGreaterThanOrEqual(60);
    expect(COMPANIES.length).toBeGreaterThanOrEqual(15);
    expect(new Set(CAST.map((p) => p.id)).size).toBe(CAST.length);
  });

  it('asStates gives the four states', () => {
    const s = asStates(() => fx.inbox(3));
    expect(s.loading).toEqual({ loading: true });
    expect(s.empty.data).toEqual([]);
    expect(s.error.message).toBeTruthy();
    expect(s.ready.data).toHaveLength(3);
    expect(asStates(() => fx.tableData(2, 3), { title: 'x', columns: [], rows: [] }).empty.data.rows).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------

const LONG_DASH = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);
const BAD_COPY = new RegExp(`[!${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

describe('forbidden content', () => {
  const big: unknown[] = [];
  for (const seed of ['jody-kit', 1, 99, 'scenario']) {
    const b = createSeed(seed);
    for (const [name, args] of SAMPLES) {
      big.push(call(b, name, args));
      big.push(call(b, name, args.map((a) => (typeof a === 'number' ? a * 4 : a))));
    }
  }
  const strings = collectStrings(big);

  it('generated output has no forbidden patterns', () => {
    expect(strings.length).toBeGreaterThan(1000);
    expect(scanText(strings.join('\n'))).toEqual([]);
  });

  it('emails use example.com and URLs use example.org / example.net / example.com', () => {
    const emails = strings.flatMap((s) => s.match(/[\w.+-]+@[\w.-]+\.[a-z]+/gi) ?? []);
    expect(emails.length).toBeGreaterThan(20);
    expect(emails.every((e) => e.endsWith('@example.com'))).toBe(true);
    const hosts = strings.flatMap((s) => [...s.matchAll(/https?:\/\/([^/\s"']+)/g)].map((m) => m[1] as string));
    expect(hosts.length).toBeGreaterThan(20);
    expect(hosts.filter((h) => !/(^|\.)example\.(org|net|com)$/.test(h))).toEqual([]);
  });

  it('copy has no exclamation marks and no long dashes', () => {
    expect(strings.filter((s) => BAD_COPY.test(s))).toEqual([]);
  });

  it('fixture source files have no forbidden patterns or long dashes', () => {
    const dir = __dirname;
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .map((f) => join(dir, f))
      .filter((f) => /\.(ts|md)$/.test(f) && statSync(f).isFile() && !f.endsWith('.snap'));
    expect(files.length).toBeGreaterThan(8);
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      expect({ f, hits: scanText(text) }).toEqual({ f, hits: [] });
      expect({ f, dash: LONG_DASH.test(text) }).toEqual({ f, dash: false });
    }
  });
});
