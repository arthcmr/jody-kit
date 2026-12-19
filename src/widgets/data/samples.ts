// Seeded sample data per widget kind, so a board can be seeded without the app. Invented names, example.org links.
// Self-contained on purpose: src/ may not import fixtures/ (BUILD_GUIDE rule 6), so this mirrors the fixtures' style
// with its own small generator. Same seed, same output.
import type { DataWidgetData } from './boardDefs';
import type { RendererName } from './recipe';

/** A small seeded generator (mulberry32 over a string hash). */
export function rngFor(seed: number | string) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]!;
  const many = <T>(xs: readonly T[], n: number): T[] => {
    const pool = [...xs];
    const out: T[] = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(next() * pool.length), 1)[0]!);
    return out;
  };
  return { next, int, pick, many };
}

const NAMES = [
  'Ana Ruiz',
  'Bo Lindgren',
  'Cy Okafor',
  'Dara Novak',
  'Eli Brandt',
  'Fay Moreau',
  'Gus Tanaka',
  'Hana Sole',
];
const SUBJECTS = [
  'Q1 pricing plan',
  'Contract for review',
  'Offsite dates',
  'Design feedback',
  'Invoice 2041',
  'Hiring loop notes',
  'Launch checklist',
];
const SNIPPETS = [
  'Can you take a look before Friday?',
  'Two small changes on page 3.',
  'Does Tuesday still work?',
  'Attached the latest numbers.',
  'Quick question on scope.',
];
const MEETINGS = ['Pricing review', 'Design sync', 'Weekly 1:1', 'Customer call', 'Roadmap check-in', 'Hiring debrief'];
const TASKS = [
  'Send the invoice',
  'Book flights',
  'Reply to the agency',
  'Draft the proposal',
  'Review the contract',
  'Update the roadmap',
];
const DOCS = ['Pricing sheet', 'Board deck', 'Launch brief', 'Hiring plan', 'Q1 budget', 'Research notes'];
const GOALS = ['Close 3 clients', 'Ship onboarding', 'Hire a designer', 'Write 4 posts'];
const LINKS = ['Roadmap', 'Style guide', 'Team wiki', 'Release notes', 'Support inbox'];
const KINDS = ['doc', 'sheet', 'slides', 'pdf'] as const;

const HOUR = 3600000;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Default clock for samples: Thursday January 15 2026, 09:41 PT (the fixtures' fixed time). */
export const SAMPLE_NOW = Date.UTC(2026, 0, 15, 17, 41, 0);

/** Inbox data with two Gmail accounts, the second signed out: `threads` carry `account`, plus `accounts`. Synthetic. */
export function inboxAccountsSample(seed: number | string = 1, now: number = Date.now()) {
  const r = rngFor(seed);
  const accounts = [
    { email: 'maya@example.com', ok: true },
    { email: 'maya@example.org', ok: false, reason: 'Google signed it out' },
  ];
  let at = now - r.int(3, 15) * 60000;
  const threads = r.many(SUBJECTS, 4).map((subject, i) => {
    at -= r.int(10, 90) * 60000;
    const from = r.pick(NAMES);
    return {
      id: `th${i}`,
      account: 'maya@example.com',
      subject,
      from: `${from} <${slug(from)}@example.com>`,
      snippet: r.pick(SNIPPETS),
      at,
      unread: i % 2 === 0,
      url: `https://mail.example.org/${i}`,
    };
  });
  return { accounts, threads };
}

/** Sample `item.data` for a widget kind. `now` anchors the times (default SAMPLE_NOW). */
export function sampleWidgetData(
  kind: RendererName,
  seed: number | string = 'jody-kit',
  now = SAMPLE_NOW,
): DataWidgetData {
  const r = rngFor(`${kind}:${seed}`);
  const ok = (
    view: Record<string, unknown>,
    ai?: Record<string, unknown>,
  ): Pick<DataWidgetData, 'data' | 'status' | 'dataAt'> => ({
    data: { view, ...(ai ? { ai } : {}) },
    status: 'ok',
    dataAt: now - r.int(1, 20) * 60000,
  });
  const recipe = (name: string) => ({
    name,
    renderer: kind,
    empty: { disconnected: 'Connect a source to see this.', empty: 'Nothing here yet.' },
  });
  switch (kind) {
    case 'timeline': {
      const start = Math.floor(now / HOUR) * HOUR;
      const events = [0, 1.5, 3, 5].map((o, i) => ({
        id: `ev${i}`,
        title: r.pick(MEETINGS),
        start: start + o * HOUR,
        end: start + (o + r.pick([0.5, 1])) * HOUR,
      }));
      return { kind, recipe: recipe('Today'), ...ok({ events }) };
    }
    case 'meetings': {
      const events = r.many(MEETINGS, 4).map((title, i) => ({
        id: `mt${i}`,
        title,
        start: now + (0.3 + i * 1.5) * HOUR,
        end: now + (0.8 + i * 1.5) * HOUR,
        join: i === 0 ? 'https://meet.example.org/abc' : null,
        attendees: r.many(NAMES, 3).map((n) => n.split(' ')[0]),
      }));
      return { kind, recipe: recipe('Meetings'), ...ok({ events }) };
    }
    case 'inbox': {
      let at = now - r.int(3, 15) * 60000;
      const threads = r.many(SUBJECTS, 5).map((subject, i) => {
        at -= r.int(10, 90) * 60000;
        const from = r.pick(NAMES);
        return {
          id: `th${i}`,
          subject,
          from: `${from} <${slug(from)}@example.com>`,
          snippet: r.pick(SNIPPETS),
          at,
          unread: r.next() < 0.5,
          url: `https://mail.example.org/${i}`,
        };
      });
      return { kind, recipe: recipe('Inbox'), ...ok({ threads }) };
    }
    case 'brief':
      return {
        kind,
        recipe: recipe('Brief'),
        ...ok(
          {},
          {
            headline: 'A calm morning, **two replies** due by noon.',
            bullets: r.many(SNIPPETS, 3),
            ask: 'Want me to move the design sync to Friday?',
          },
        ),
      };
    case 'checklist':
      return {
        kind,
        recipe: recipe('This week'),
        ...ok({ items: r.many(TASKS, 5).map((label, i) => ({ id: `ck${i}`, label, done: r.next() < 0.35 })) }),
      };
    case 'list':
      return {
        kind,
        recipe: recipe('Waiting on'),
        ...ok({
          items: r.many(DOCS, 4).map((title, i) => ({
            id: `li${i}`,
            title,
            meta: `Waiting on ${r.pick(NAMES).split(' ')[0]} · ${r.int(1, 6)}d`,
            url: `https://docs.example.org/${slug(title)}`,
          })),
        }),
      };
    case 'note':
      return {
        kind,
        recipe: recipe('Focus'),
        ...ok({ text: 'Focus this week:\n- Ship the **pricing page**\n- Two client calls\n- Keep Friday clear' }),
      };
    case 'links':
      return {
        kind,
        recipe: recipe('Links'),
        ...ok({ links: r.many(LINKS, 4).map((title) => ({ title, url: `https://www.example.org/${slug(title)}` })) }),
      };
    case 'kpi': {
      const spark = Array.from({ length: 12 }, () => r.int(30, 90));
      return {
        kind,
        recipe: recipe('Monthly revenue'),
        ...ok({
          kpi: {
            value: `$${r.int(20, 90)}.${r.int(0, 9)}K`,
            label: 'Monthly revenue',
            delta: `${r.next() < 0.3 ? '-' : '+'}${r.int(1, 9)}.${r.int(0, 9)}%`,
            spark,
          },
        }),
      };
    }
    case 'progress':
      return {
        kind,
        recipe: recipe('Goals'),
        ...ok({
          rows: r.many(GOALS, 4).map((label) => {
            const target = r.int(2, 10) * 10;
            return { label, value: r.int(0, target), target };
          }),
        }),
      };
    case 'table':
      return {
        kind,
        recipe: recipe('Invoices'),
        ...ok({
          table: {
            columns: ['Client', 'Amount', 'Due'],
            rows: r
              .many(NAMES, 5)
              .map((n) => [n.split(' ')[1], `$${r.int(1, 9)},${r.int(100, 999)}`, `Jan ${r.int(16, 31)}`]),
          },
        }),
      };
    case 'files':
      return {
        kind,
        recipe: recipe('Relevant files'),
        view: 'summary',
        ...ok({
          files: r.many(DOCS, 4).map((name, i) => ({
            id: `df${i}`,
            name,
            kind: r.pick(KINDS),
            url: `https://drive.example.org/${slug(name)}`,
            meeting: i === 0,
            modified_at: now - r.int(1, 30) * HOUR,
          })),
        }),
      };
  }
}

/** Default size per kind (renderers' natural height). */
export const SAMPLE_SIZE: Readonly<Record<RendererName, { w: number; h: number }>> = {
  timeline: { w: 340, h: 320 },
  meetings: { w: 360, h: 300 },
  inbox: { w: 380, h: 420 },
  brief: { w: 360, h: 360 },
  checklist: { w: 320, h: 260 },
  list: { w: 340, h: 300 },
  note: { w: 320, h: 220 },
  links: { w: 320, h: 280 },
  kpi: { w: 260, h: 200 },
  progress: { w: 320, h: 260 },
  table: { w: 380, h: 280 },
  files: { w: 380, h: 360 },
};
