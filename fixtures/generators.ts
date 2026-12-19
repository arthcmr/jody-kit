import type { Rng } from './rng';
import {
  DAY, FIXED_DAY_START, FIXED_NOW, HOUR, MINUTE, isoDate, januaryDay, shortDate, timeLabel,
} from './clock';
import { initialsOf, pickMany, slugify, walk } from './helpers';
import { AVATAR_TONES, CAST, ROLES, castMember, type AvatarTone, type PersonFixture } from './people';
import { COMPANIES } from './companies';
import * as T from './text';

// Every generator takes a seeded Rng first, then its own arguments. `createSeed` binds each to its own sub-stream.

// ---------------------------------------------------------------------------------------------------------------
// Brief, inbox, meetings, timeline

export type BriefKind = 'email' | 'calendar' | 'doc';
export type BriefAction = 'Approve' | 'Open' | 'Fix' | 'Reply' | 'Review';

/** One row of the "things that need you" brief card. */
export interface BriefItemFixture {
  id: string;
  title: string;
  /** Sender name. */
  from: string;
  /** Sender team or company, shown as "From Maya · Finance". */
  source: string;
  /** Ready-made sub line: "From Maya · Finance". */
  meta: string;
  kind: BriefKind;
  action: BriefAction;
  url: string;
}

const KIND_ACTIONS: Record<BriefKind, readonly BriefAction[]> = {
  email: ['Reply', 'Approve', 'Review'],
  calendar: ['Open', 'Review'],
  doc: ['Review', 'Fix', 'Open', 'Approve'],
};

export function briefItems(rng: Rng, n = 3): BriefItemFixture[] {
  const titles = pickMany(rng, T.SHORT_TITLES, n);
  return titles.map((title, i) => {
    const who = castMember(rng);
    const kind = rng.pick<BriefKind>(['email', 'calendar', 'doc']);
    return {
      id: `brief-${i + 1}`,
      title,
      from: who.firstName,
      source: who.team,
      meta: `From ${who.firstName} · ${who.team}`,
      kind,
      action: rng.pick(KIND_ACTIONS[kind]),
      url: `https://mail.example.org/${kind}/${slugify(title)}`,
    };
  });
}

/** An email thread in the inbox widget. */
export interface InboxThreadFixture {
  id: string;
  subject: string;
  from: string;
  fromEmail: string;
  initials: string;
  snippet: string;
  /** Epoch ms, before FIXED_NOW. */
  at: number;
  unread: boolean;
  url: string;
}

export function inbox(rng: Rng, n = 6): InboxThreadFixture[] {
  const subjects = pickMany(rng, T.EMAIL_SUBJECTS, n);
  let at = FIXED_NOW - rng.int(3, 20) * MINUTE;
  return subjects.map((subject, i) => {
    const who = castMember(rng);
    const row: InboxThreadFixture = {
      id: `thread-${i + 1}`,
      subject,
      from: who.name,
      fromEmail: who.email,
      initials: who.initials,
      snippet: rng.pick(T.EMAIL_SNIPPETS),
      at,
      unread: rng.next() < 0.45,
      url: `https://mail.example.org/thread/${i + 1}`,
    };
    at -= rng.int(25, 240) * MINUTE;
    return row;
  });
}

export type MeetingKind = 'meeting' | 'call' | 'focus';

/** A meeting or event today. Times are epoch ms; `label` is the start time in Pacific Time. */
export interface MeetingFixture {
  id: string;
  title: string;
  start: number;
  end: number;
  label: string;
  kind: MeetingKind;
  join: string | null;
  attendees: string[];
  docs: string[];
}

// Start minute from midnight PT and length, for the day's slots.
const SLOTS: readonly (readonly [number, number])[] = [
  [510, 30], [585, 30], [660, 45], [750, 30], [840, 60], [930, 30], [1020, 30],
  [1080, 45], [1140, 30], [480, 30], [1200, 30], [1260, 30],
];

/** Today's schedule around FIXED_NOW, sorted by start. At most 12 slots exist. */
export function meetings(rng: Rng, n = 4): MeetingFixture[] {
  const slots = SLOTS.slice(0, Math.min(n, SLOTS.length)).slice().sort((a, b) => a[0] - b[0]);
  const titles = pickMany(rng, T.MEETING_TITLES, slots.length);
  return slots.map(([startMin, len], i) => {
    const start = FIXED_DAY_START + startMin * MINUTE;
    const title = titles[i] as string;
    const attendees = pickMany(rng, CAST, rng.int(2, 4)).map((p) => p.name);
    const kind = rng.pick<MeetingKind>(['meeting', 'call', 'focus']);
    return {
      id: `mtg-${i + 1}`,
      title,
      start,
      end: start + len * MINUTE,
      label: timeLabel(start),
      kind,
      join: kind === 'focus' ? null : `https://meet.example.org/${slugify(title)}`,
      attendees,
      docs: rng.next() < 0.5 ? [rng.pick(T.DOC_TITLES)] : [],
    };
  });
}

export type TimelineKind = 'meeting' | 'focus' | 'break' | 'deadline';

/** A block on the timeline widget (8 hour window starting at 08:00 PT). */
export interface TimelineEventFixture {
  id: string;
  title: string;
  start: number;
  end: number;
  kind: TimelineKind;
  label: string;
}

const TL_SLOTS: readonly (readonly [number, number])[] = [
  [8 * 60, 30], [9 * 60 + 30, 45], [11 * 60, 60], [12 * 60 + 30, 30], [13 * 60 + 30, 90], [15 * 60 + 30, 30], [14 * 60 + 15, 15],
];

export function timeline(rng: Rng, n = 5): TimelineEventFixture[] {
  const slots = TL_SLOTS.slice(0, Math.min(n, TL_SLOTS.length)).sort((a, b) => a[0] - b[0]);
  return slots.map(([startMin, len], i) => {
    const kind = rng.pick<TimelineKind>(['meeting', 'focus', 'break', 'deadline']);
    const title =
      kind === 'focus' ? 'Focus block' : kind === 'break' ? 'Lunch' : kind === 'deadline' ? 'Send proposal' : rng.pick(T.MEETING_TITLES);
    const start = FIXED_DAY_START + startMin * MINUTE;
    return { id: `tl-${i + 1}`, title, start, end: start + len * MINUTE, kind, label: timeLabel(start) };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Checklist, list, notes, links

export interface ChecklistItemFixture {
  id: string;
  label: string;
  done: boolean;
}

export function checklist(rng: Rng, n = 5): ChecklistItemFixture[] {
  return pickMany(rng, T.TASK_PHRASES, n).map((label, i) => ({ id: `chk-${i + 1}`, label, done: rng.next() < 0.35 }));
}

export interface ListItemFixture {
  id: string;
  title: string;
  meta: string;
  url: string;
}

export function listItems(rng: Rng, n = 5): ListItemFixture[] {
  return pickMany(rng, T.DOC_TITLES, n).map((title, i) => {
    const who = castMember(rng);
    return {
      id: `li-${i + 1}`,
      title,
      meta: `Waiting on ${who.firstName} · ${rng.int(1, 6)}d`,
      url: `https://docs.example.org/${slugify(title)}`,
    };
  });
}

export interface NoteFixture {
  id: string;
  title: string;
  text: string;
}

export function notes(rng: Rng, n = 3): NoteFixture[] {
  const bodies = pickMany(rng, T.PARAGRAPHS, n);
  const titles = pickMany(rng, T.SHORT_TITLES, n);
  return bodies.map((text, i) => ({ id: `note-${i + 1}`, title: titles[i] as string, text }));
}

export interface LinkFixture {
  url: string;
  title: string;
  desc: string;
  site: string;
  /** Always undefined: fixtures never ship image URLs, so cards use the placeholder. */
  image?: undefined;
  iconTone: AvatarTone;
}

export function links(rng: Rng, n = 4): LinkFixture[] {
  return pickMany(rng, T.LINK_TITLES, n).map(([title, desc, section], i) => {
    const site = rng.pick(T.LINK_SITES);
    return {
      url: `https://${site}/${section}/${slugify(title)}`,
      title,
      desc,
      site,
      iconTone: AVATAR_TONES[i % AVATAR_TONES.length] as AvatarTone,
    };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// KPIs, progress

export type KpiUnit = 'count' | 'money' | 'percent' | 'hours';

export interface KpiFixture {
  id: string;
  label: string;
  value: number;
  /** Display string for `value`, for example "$48.2K". */
  display: string;
  /** Signed change, for example "+4.2%". Negative values start with a hyphen. */
  delta: string;
  unit: KpiUnit;
  spark: number[];
}

const KPI_DEFS: readonly [string, KpiUnit, number, number][] = [
  ['Active clients', 'count', 12, 60],
  ['Monthly revenue', 'money', 20000, 90000],
  ['Response rate', 'percent', 42, 96],
  ['Open proposals', 'count', 2, 14],
  ['Avg. turnaround', 'hours', 4, 36],
  ['Pipeline value', 'money', 80000, 400000],
  ['Weekly signups', 'count', 40, 320],
];

function formatKpi(value: number, unit: KpiUnit): string {
  if (unit === 'money') return value >= 10000 ? `$${(value / 1000).toFixed(1)}K` : `$${value.toLocaleString('en-US')}`;
  if (unit === 'percent') return `${value}%`;
  if (unit === 'hours') return `${value}h`;
  return value.toLocaleString('en-US');
}

export function kpis(rng: Rng, n = 4): KpiFixture[] {
  return pickMany(rng, KPI_DEFS, n).map(([label, unit, lo, hi], i) => {
    const value = rng.int(lo, hi);
    const pct = (rng.int(-60, 120) / 10).toFixed(1);
    return {
      id: `kpi-${i + 1}`,
      label,
      value,
      display: formatKpi(value, unit),
      delta: `${Number(pct) >= 0 ? '+' : ''}${pct}%`,
      unit,
      spark: walk(rng, 12, Math.max(1, value * 0.8)),
    };
  });
}

export interface ProgressFixture {
  id: string;
  label: string;
  /** 0 to 100. */
  pct: number;
  value: number;
  target: number;
}

export function progressItems(rng: Rng, n = 4): ProgressFixture[] {
  return pickMany(rng, T.GOALS, n).map((label, i) => {
    const target = rng.int(2, 10) * 10;
    const value = rng.int(0, target);
    return { id: `prog-${i + 1}`, label, pct: Math.round((value / target) * 100), value, target };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Tables

export type TableColumnKind = 'text' | 'number' | 'currency' | 'date' | 'percent';

export interface TableColumnFixture {
  id: string;
  name: string;
  kind: TableColumnKind;
  /** Pixel width. */
  w: number;
}

export interface TableRowFixture {
  id: string;
  /** Raw cell strings. A string starting with "=" is a formula (1-based row refs, columns lettered by position). */
  cells: Record<string, string>;
}

export interface TableFixture {
  title: string;
  columns: TableColumnFixture[];
  rows: TableRowFixture[];
}

const COLUMN_POOL: readonly TableColumnFixture[] = [
  { id: 'item', name: 'Item', kind: 'text', w: 200 },
  { id: 'units', name: 'Units', kind: 'number', w: 100 },
  { id: 'price', name: 'Unit price', kind: 'currency', w: 120 },
  { id: 'total', name: 'Total', kind: 'currency', w: 120 },
  { id: 'due', name: 'Due', kind: 'date', w: 130 },
  { id: 'margin', name: 'Margin', kind: 'percent', w: 100 },
  { id: 'owner', name: 'Owner', kind: 'text', w: 150 },
  { id: 'status', name: 'Status', kind: 'text', w: 130 },
  { id: 'region', name: 'Region', kind: 'text', w: 130 },
];

const ITEMS = ['Starter kit', 'Annual plan', 'Workshop seat', 'Support pack', 'Design audit', 'Brand sprint', 'Data export', 'Training day', 'Team license', 'Consulting hour'];
const STATUSES = ['Draft', 'Sent', 'Paid', 'Overdue', 'Scheduled'];
const REGIONS = ['North', 'South', 'East', 'West', 'Central'];

const letter = (i: number): string => String.fromCharCode(65 + i);

/** A typed table. With 4 or more columns the "Total" column holds formulas (units times unit price). */
export function tableData(rng: Rng, rows = 6, cols = 5): TableFixture {
  const columns = COLUMN_POOL.slice(0, Math.max(1, Math.min(cols, COLUMN_POOL.length))).map((c) => ({ ...c }));
  const col = (id: string): string => letter(columns.findIndex((c) => c.id === id));
  const items = pickMany(rng, ITEMS, rows);
  const body: TableRowFixture[] = items.map((item, r) => {
    const cells: Record<string, string> = {};
    for (const c of columns) {
      if (c.id === 'item') cells[c.id] = item;
      else if (c.id === 'units') cells[c.id] = String(rng.int(1, 40));
      else if (c.id === 'price') cells[c.id] = (rng.int(20, 900) + rng.int(0, 99) / 100).toFixed(2);
      else if (c.id === 'total') cells[c.id] = `=${col('units')}${r + 1}*${col('price')}${r + 1}`;
      else if (c.id === 'due') cells[c.id] = isoDate(FIXED_NOW + rng.int(-10, 45) * DAY);
      else if (c.id === 'margin') cells[c.id] = `${rng.int(8, 48)}%`;
      else if (c.id === 'owner') cells[c.id] = castMember(rng).name;
      else if (c.id === 'status') cells[c.id] = rng.pick(STATUSES);
      else cells[c.id] = rng.pick(REGIONS);
    }
    return { id: `row-${r + 1}`, cells };
  });
  return { title: 'Orders', columns, rows: body };
}

// ---------------------------------------------------------------------------------------------------------------
// Charts

export interface SeriesFixture {
  id: string;
  label: string;
  /** One value per point. */
  values: number[];
  /** Short x labels, one per point (for example "Jan 9"). */
  labels: string[];
  /** ISO dates, one per point, ending at FIXED_NOW. */
  dates: string[];
}

/** `n` series of `points` daily values each, ending today. Works for line, area and bar charts. */
export function series(rng: Rng, n = 2, points = 14): SeriesFixture[] {
  const names = ['Revenue', 'Signups', 'Active users', 'Tickets', 'Sessions'];
  const stamps = Array.from({ length: points }, (_, i) => FIXED_NOW - (points - 1 - i) * DAY);
  return Array.from({ length: n }, (_, s) => ({
    id: `series-${s + 1}`,
    label: names[s % names.length] as string,
    values: walk(rng, points, rng.int(40, 400), 0.15, 0.015).map((v) => Math.round(v)),
    labels: stamps.map(shortDate),
    dates: stamps.map(isoDate),
  }));
}

export interface SliceFixture {
  id: string;
  label: string;
  value: number;
}

/** Slices for a donut chart. */
export function donutSlices(rng: Rng, n = 5): SliceFixture[] {
  const names = ['Direct', 'Referral', 'Search', 'Email', 'Social', 'Partners', 'Events'];
  return Array.from({ length: n }, (_, i) => ({ id: `slice-${i + 1}`, label: names[i % names.length] as string, value: rng.int(8, 60) }));
}

// ---------------------------------------------------------------------------------------------------------------
// Files, Slack, connectors

export type FileKind = 'doc' | 'sheet' | 'slides' | 'pdf' | 'image' | 'folder' | 'code' | 'zip';

export interface FileFixture {
  id: string;
  name: string;
  kind: FileKind;
  /** Bytes. */
  size: number;
  /** Human size, for example "2.4 MB". */
  sizeLabel: string;
  updated: number;
  url: string;
}

const EXT: Record<FileKind, string> = { doc: '.docx', sheet: '.xlsx', slides: '.pptx', pdf: '.pdf', image: '.png', folder: '', code: '.ts', zip: '.zip' };

function sizeText(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function files(rng: Rng, n = 6): FileFixture[] {
  return pickMany(rng, T.FILE_NAMES, n).map(([base, kindRaw], i) => {
    const kind = kindRaw as FileKind;
    const size = kind === 'folder' ? 0 : rng.int(8, 9000) * 1024;
    return {
      id: `file-${i + 1}`,
      name: `${base}${EXT[kind]}`,
      kind,
      size,
      sizeLabel: kind === 'folder' ? `${rng.int(3, 40)} items` : sizeText(size),
      updated: FIXED_NOW - rng.int(5, 60 * 24 * 12) * MINUTE,
      url: `https://files.example.org/${slugify(base)}`,
    };
  });
}

export interface SlackMessageFixture {
  id: string;
  channel: string;
  author: string;
  initials: string;
  text: string;
  at: number;
  important: boolean;
  unread: boolean;
  replies: number;
}

export function slackMessages(rng: Rng, n = 6): SlackMessageFixture[] {
  let at = FIXED_NOW - rng.int(2, 15) * MINUTE;
  return pickMany(rng, T.SLACK_MESSAGES, n).map((text, i) => {
    const who = castMember(rng);
    const row: SlackMessageFixture = {
      id: `slack-${i + 1}`,
      channel: rng.pick(T.SLACK_CHANNELS),
      author: who.name,
      initials: who.initials,
      text,
      at,
      important: rng.next() < 0.3,
      unread: rng.next() < 0.5,
      replies: rng.next() < 0.4 ? rng.int(1, 9) : 0,
    };
    at -= rng.int(10, 120) * MINUTE;
    return row;
  });
}

export type ConnectorSource = 'linear' | 'github' | 'notion' | 'gdocs' | 'gsheets' | 'teams';
export const CONNECTOR_SOURCES: readonly ConnectorSource[] = ['linear', 'github', 'notion', 'gdocs', 'gsheets', 'teams'];

/** An issue-like row for a connector card. */
export interface ConnectorItemFixture {
  id: string;
  source: ConnectorSource;
  /** Short key such as "PLT-212" or "orchard/web#482". Empty for docs. */
  key: string;
  title: string;
  /** Sub line, for example "In progress · P2". */
  meta: string;
  state: string;
  who: string;
  at: number;
  url: string;
  /** Mentions or review requests that need you. */
  important: boolean;
}

const LINEAR_STATES = ['Todo', 'In progress', 'In review', 'Backlog'];
const GH_STATES = ['Review requested', 'Open', 'Changes requested', 'Approved'];

export function connectorItems(rng: Rng, source: ConnectorSource, n = 5): ConnectorItemFixture[] {
  const pool =
    source === 'github' ? [...T.PR_TITLES, ...T.ISSUE_TITLES]
    : source === 'notion' ? T.NOTION_PAGES
    : source === 'gdocs' ? T.DOC_TITLES
    : source === 'gsheets' ? T.SHEET_TITLES
    : source === 'teams' ? T.SLACK_MESSAGES
    : T.ISSUE_TITLES;
  return pickMany(rng, pool, n).map((title, i) => {
    const who = castMember(rng);
    const at = FIXED_NOW - rng.int(10, 60 * 24 * 6) * MINUTE;
    const num = rng.int(100, 900);
    let key = '';
    let state = '';
    let meta = '';
    let url = '';
    if (source === 'linear') {
      key = `PLT-${num}`;
      state = rng.pick(LINEAR_STATES);
      meta = `${state} · P${rng.int(1, 4)}`;
      url = `https://tracker.example.org/issue/${key}`;
    } else if (source === 'github') {
      key = `orchard/web#${num}`;
      state = rng.pick(GH_STATES);
      meta = `${state} · ${who.firstName}`;
      url = `https://code.example.org/orchard/web/pull/${num}`;
    } else if (source === 'notion') {
      state = 'Page';
      meta = `Edited by ${who.firstName}`;
      url = `https://notes.example.org/${slugify(title)}`;
    } else if (source === 'gdocs' || source === 'gsheets') {
      state = source === 'gdocs' ? 'Doc' : 'Sheet';
      meta = `Edited by ${who.firstName}`;
      url = `https://docs.example.org/${source === 'gdocs' ? 'd' : 's'}/${slugify(title)}`;
    } else {
      state = rng.next() < 0.4 ? 'Mention' : 'Chat';
      meta = `${who.name} · ${state}`;
      url = `https://chat.example.org/thread/${num}`;
    }
    return { id: `${source}-${i + 1}`, source, key, title, meta, state, who: who.name, at, url, important: state === 'Mention' || state === 'Review requested' };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Chat, commands, stickies, kanban

export interface ChatThreadFixture {
  id: string;
  title: string;
  preview: string;
  updated: number;
  pinned: boolean;
}

export function chatThreads(rng: Rng, n = 5): ChatThreadFixture[] {
  let updated = FIXED_NOW - rng.int(5, 90) * MINUTE;
  return pickMany(rng, T.CHAT_THREAD_TITLES, n).map((title, i) => {
    const row: ChatThreadFixture = {
      id: `thread-${i + 1}`,
      title,
      preview: (rng.pick(T.CHAT_EXCHANGES) as readonly [string, string])[1].split('\n')[0] as string,
      updated,
      pinned: i === 0 && rng.next() < 0.5,
    };
    updated -= rng.int(2, 40) * HOUR;
    return row;
  });
}

export interface ChatMessageFixture {
  id: string;
  role: 'user' | 'assistant';
  /** Markdown for assistant turns; plain text for user turns. */
  text: string;
  at: number;
}

/** Alternating user and assistant turns, oldest first, ending a few minutes before FIXED_NOW. */
export function chatMessages(rng: Rng, n = 4): ChatMessageFixture[] {
  const pairs = pickMany(rng, T.CHAT_EXCHANGES, Math.ceil(n / 2));
  const out: ChatMessageFixture[] = [];
  for (let i = 0; i < n; i += 1) {
    const pair = pairs[Math.floor(i / 2)] as readonly [string, string];
    out.push({
      id: `msg-${i + 1}`,
      role: i % 2 === 0 ? 'user' : 'assistant',
      text: i % 2 === 0 ? pair[0] : pair[1],
      at: FIXED_NOW - (n - i) * 2 * MINUTE,
    });
  }
  return out;
}

export interface CommandFixture {
  id: string;
  label: string;
  group: string;
  shortcut: string;
  keywords: string[];
}

export function commands(rng: Rng, n = 12): CommandFixture[] {
  return pickMany(rng, T.COMMAND_LABELS, n).map(([label, group, shortcut], i) => ({
    id: `cmd-${i + 1}`,
    label,
    group,
    shortcut,
    keywords: label.toLowerCase().split(' '),
  }));
}

export function stickyTexts(rng: Rng, n = 6): string[] {
  return pickMany(rng, T.STICKY_TEXTS, n);
}

export function kanbanCards(rng: Rng, n = 8): string[] {
  return pickMany(rng, T.KANBAN_CARDS, n);
}

// ---------------------------------------------------------------------------------------------------------------
// Calendar, plan, changelog, org, onboarding

export type CalendarTone = 'blue' | 'green' | 'amber' | 'rose' | 'violet';

export interface CalendarEventFixture {
  id: string;
  title: string;
  /** ISO date in January 2026. */
  date: string;
  start: number;
  end: number;
  allDay: boolean;
  tone: CalendarTone;
}

/** Events spread across January 2026, sorted by start. */
export function calendarEvents(rng: Rng, n = 20): CalendarEventFixture[] {
  const titles = pickMany(rng, [...T.MEETING_TITLES, ...T.SHORT_TITLES], n);
  const out = titles.map((title, i): CalendarEventFixture => {
    const day = rng.int(1, 31);
    const allDay = rng.next() < 0.15;
    const startMin = allDay ? 0 : rng.int(8, 17) * 60 + rng.pick([0, 30]);
    const start = januaryDay(day) + startMin * MINUTE;
    return {
      id: `cal-${i + 1}`,
      title,
      date: isoDate(start),
      start,
      end: allDay ? start + DAY : start + rng.pick([30, 45, 60]) * MINUTE,
      allDay,
      tone: rng.pick<CalendarTone>(['blue', 'green', 'amber', 'rose', 'violet']),
    };
  });
  return out.sort((a, b) => a.start - b.start).map((e, i) => ({ ...e, id: `cal-${i + 1}` }));
}

export interface PlanStepFixture {
  id: string;
  label: string;
  state: 'done' | 'active' | 'todo';
  detail: string;
}

/** Plan steps in order: the first few done, one active, the rest todo. */
export function planSteps(rng: Rng, n = 5): PlanStepFixture[] {
  const labels = T.PLAN_STEPS.slice(0, Math.min(n, T.PLAN_STEPS.length));
  const active = Math.min(labels.length - 1, rng.int(1, Math.max(1, labels.length - 2)));
  return labels.map((label, i) => ({
    id: `step-${i + 1}`,
    label,
    state: i < active ? 'done' : i === active ? 'active' : 'todo',
    detail: rng.pick(T.SENTENCES),
  }));
}

export interface ChangelogEntryFixture {
  id: string;
  version: string;
  date: string;
  title: string;
  tag: 'new' | 'improved' | 'fixed';
  notes: string[];
}

export function changelog(rng: Rng, n = 4): ChangelogEntryFixture[] {
  return pickMany(rng, T.CHANGELOG, n).map(([title, tag, notes], i) => ({
    id: `rel-${i + 1}`,
    version: `1.${12 - i}.${rng.int(0, 4)}`,
    date: isoDate(FIXED_NOW - (i * 9 + rng.int(1, 6)) * DAY),
    title,
    tag: tag as ChangelogEntryFixture['tag'],
    notes,
  }));
}

export interface UpdateFixture {
  id: string;
  title: string;
  body: string;
  at: number;
  read: boolean;
}

/** Short product updates for a what's new popover. */
export function updates(rng: Rng, n = 3): UpdateFixture[] {
  return pickMany(rng, T.CHANGELOG, n).map(([title, , notes], i) => ({
    id: `upd-${i + 1}`,
    title,
    body: notes.join('. ') + '.',
    at: FIXED_NOW - (i * 3 + 1) * DAY,
    read: i > 0,
  }));
}

export interface OrgMemberFixture extends Pick<PersonFixture, 'id' | 'name' | 'initials' | 'email' | 'avatarTone'> {
  role: 'owner' | 'admin' | 'member';
  title: string;
  status: 'active' | 'invited';
  joined: string;
}

export function orgMembers(rng: Rng, n = 6): OrgMemberFixture[] {
  return pickMany(rng, CAST, n).map((p, i) => ({
    id: p.id,
    name: p.name,
    initials: initialsOf(p.name),
    email: p.email,
    avatarTone: p.avatarTone,
    role: i === 0 ? 'owner' : i < 3 ? 'admin' : 'member',
    title: rng.pick(ROLES),
    status: i === n - 1 && n > 3 ? 'invited' : 'active',
    joined: isoDate(FIXED_NOW - rng.int(20, 600) * DAY),
  }));
}

export interface OnboardingRoleFixture {
  id: string;
  label: string;
  desc: string;
}

export function onboardingRoles(_rng: Rng, n = 6): OnboardingRoleFixture[] {
  return T.ONBOARDING_ROLES.slice(0, n).map(([label, desc]) => ({ id: slugify(label), label, desc }));
}

/** Company names for pickers and client lists. */
export function companyNames(rng: Rng, n = 6): string[] {
  return pickMany(rng, COMPANIES, n).map((c) => c.name);
}
