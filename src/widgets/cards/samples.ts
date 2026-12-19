// Seeded sample data for each card widget, so a board or gallery can seed one. src/ may not import fixtures/ (BUILD_GUIDE
// rule 6), so this has its own tiny seeded generator and invented names; same seed, same data.
import { STICKY_COLORS } from '../../tokens/colors';
import type { BriefItem } from './BriefCard';
import type { ConnectorRow } from './connectorPresets';
import type {
  BriefData,
  ConnData,
  ImageData,
  LinkData,
  NoteData,
  PageThumbData,
  ResultItemData,
  VoiceData,
} from './widgets';

/** mulberry32: a small deterministic generator. */
function rng(seed: number | string) {
  let h = 1779033703;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 3432918353);
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T>(l: readonly T[]) => l[Math.floor(next() * l.length)]!,
  };
}

const NAMES = ['Maya', 'Tomas', 'Priya', 'Jonas', 'Lena', 'Omar'];
const TEAMS = ['Finance', 'Design', 'Platform', 'Growth'];
const TITLES = [
  'Budget sign-off',
  'Investor update draft',
  'Thursday 1:1 clash',
  'Vendor contract review',
  'Launch checklist',
  'Hiring plan approval',
];
const ISSUES = [
  'Fix flaky upload test',
  'Retry failed webhooks',
  'Tidy onboarding copy',
  'Cache the pricing page',
  'Rename the export flag',
];
/** The moment card samples are anchored to (row times read relative to it). */
export const CARD_SAMPLE_NOW = Date.UTC(2026, 0, 15, 17, 41, 0);

export function briefSample(seed: number | string = 1): BriefData {
  const r = rng(`brief:${seed}`);
  const kinds = ['email', 'email', 'calendar'] as const;
  const actions: Record<string, string> = { email: 'Approve', calendar: 'Fix' };
  const items: BriefItem[] = TITLES.slice(0, 3).map((title, i) => {
    const kind = kinds[i]!;
    return {
      id: `b${i + 1}`,
      title,
      meta: kind === 'email' ? `From ${r.pick(NAMES)} · ${r.pick(TEAMS)}` : 'Two meetings at 3pm',
      kind,
      action: actions[kind],
    };
  });
  return {
    timeLabel: 'Today · 9:41',
    filters: [
      { key: 'all', label: 'All' },
      { key: 'email', label: 'Email' },
      { key: 'calendar', label: 'Calendar' },
    ],
    items,
  };
}

export function connSample(
  seed: number | string = 1,
  source: NonNullable<ConnData['source']> = 'linear',
  now: number = CARD_SAMPLE_NOW,
): ConnData {
  const r = rng(`conn:${seed}`);
  const rows: ConnectorRow[] = ISSUES.slice(0, 4).map((title, i) => ({
    id: `c${i + 1}`,
    title,
    key: `PLT-${r.int(100, 900)}`,
    state: r.pick(['Todo', 'In progress', 'In review']),
    at: now - r.int(10, 3000) * 60000,
    url: `https://tracker.example.org/issue/${i + 1}`,
  }));
  return {
    source,
    view: 'issues',
    status: 'connected',
    account: `${r.pick(NAMES)} at Orchard`,
    rows,
    total: rows.length,
  };
}

export function slackSample(seed: number | string = 1, now: number = CARD_SAMPLE_NOW): ConnData {
  const r = rng(`slack:${seed}`);
  const texts = [
    'Can you look at the launch copy today?',
    'Lunch order is in, add yours',
    'Did the invoice go out?',
    'Thanks, that fixed it',
  ];
  const rows: ConnectorRow[] = texts.map((text, i) => ({
    id: `s${i + 1}`,
    title: text,
    text,
    who: r.pick(NAMES),
    where: i === 2 ? 'DM' : r.pick(['#launch', '#finance-ops', '#general']),
    at: now - (i + 1) * 17 * 60000,
    important: i < 2,
    score: 90 - i * 10,
    unread: i % 2 === 0,
    reasons: i < 2 ? ['Asks you'] : undefined,
  }));
  return { status: 'connected', account: 'Orchard', rows, view: 'important' };
}

export function noteSample(seed: number | string = 1): NoteData {
  const r = rng(`note:${seed}`);
  return {
    title: 'Note',
    text: `Ask ${r.pick(NAMES)} about the ${r.pick(TEAMS).toLowerCase()} budget before Friday.\nBring the Q1 numbers.`,
  };
}

export function resultSample(seed: number | string = 1): ResultItemData {
  const r = rng(`result:${seed}`);
  return {
    kind: 'options',
    state: 'ready',
    data: {
      text: `Reply to ${r.pick(NAMES)}`,
      options: ['Yes, Thursday works', 'Can we do Friday?', 'Let me check and confirm', 'Not this week'],
    },
  };
}

export function linkSample(seed: number | string = 1): LinkData {
  const r = rng(`link:${seed}`);
  return {
    url: `https://example.org/${r.pick(['guide', 'report', 'notes'])}`,
    title: 'Quarterly planning notes',
    preview: {
      title: 'Quarterly planning notes',
      description: 'What the team agreed for the next three months.',
      site: 'example.org',
    },
  };
}

export function imageSample(): ImageData {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><rect width="320" height="240" fill="${STICKY_COLORS.sky.bg}"/><circle cx="110" cy="100" r="34" fill="${STICKY_COLORS.butter.edge}"/><path d="M0 240V170l90-50 80 60 70-40 80 50v50z" fill="${STICKY_COLORS.sky.edge}"/></svg>`;
  return { src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`, label: 'Whiteboard sketch' };
}

export function voiceSample(seed: number | string = 1): VoiceData {
  const r = rng(`voice:${seed}`);
  return {
    dur: `0:${String(r.int(12, 58)).padStart(2, '0')}`,
    text: 'Remind me to send the revised budget to finance after lunch.',
    seed: r.int(3, 40),
  };
}

export function pagethumbSample(seed: number | string = 1): PageThumbData {
  const r = rng(`page:${seed}`);
  const items = Array.from({ length: 6 }, (_, i) => ({
    id: `p${i}`,
    type: i % 3 === 0 ? 'frame' : 'sticky',
    x: (i % 3) * 220,
    y: Math.floor(i / 3) * 180,
    w: 180,
    h: 140,
    text: r.pick(TITLES),
    fill: STICKY_COLORS.butter.bg,
    edge: STICKY_COLORS.butter.edge,
  }));
  return { title: 'Company page', badge: 'Global page', items, status: 'ready' };
}
