// The chief executive's five cards: the morning briefing, the promise tracker, what the CEO owes, the direct reports
// pulse and the company panel. Per card: a typed, source-agnostic schema, an attention rule with its thresholds, and
// four takes with two treatments each (docs/exec-cards.md). Plain data and pure functions: no JSX, no provider names,
// no clock, no formatted numbers. The company panel reads one headline number per executive: it is filled from the
// other executives' areas, never imported from their card files.
import type { ValueUnit } from '../../../charts';
import { count, date, days, money, percent, say, shareOf, sum } from '../format';
import { defineExecCard } from '../spec';
import type {
  AgendaBlock,
  AnyExecCardSpec,
  Fmt,
  LaneBar,
  PersonPulse,
  PromiseRowData,
  PromiseStatus,
  RankedRowData,
  Rich,
  Tone,
  Who,
} from '../types';

const DAY = 86_400_000;

const by =
  <T>(key: (x: T) => number) =>
  (a: T, b: T) =>
    key(b) - key(a);
const first = (name: string): string => name.split(/\s+/)[0] ?? name;
/** Whole days from `from` to `to`, never below zero. */
const daysBetween = (from: number, to: number): number => Math.max(0, Math.floor((to - from) / DAY));

/** How each status of a promise is judged. */
const STATUS_TONE: Record<PromiseStatus, Tone> = { kept: 'good', open: 'neutral', 'at-risk': 'warn', late: 'crit' };
/** The word for each status. */
const STATUS_WORD: Record<PromiseStatus, string> = { kept: 'Kept', open: 'Open', 'at-risk': 'At risk', late: 'Late' };
const severity = (t: Tone): number => (t === 'crit' ? 2 : t === 'warn' ? 1 : 0);
const worstOf = (tones: Tone[]): Tone => tones.reduce<Tone>((a, t) => (severity(t) > severity(a) ? t : a), 'neutral');
const fmtOf = (value: number | null, unit: ValueUnit, currency?: string | null): Fmt => ({ value, unit, currency });
/** A list of names as a sentence piece: "Sales", "Sales and Product", "Sales, Product and Design". */
const joinNames = (names: string[]): string =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

// =============================================================================================== ceo.briefing

/** A meeting the chief executive is in today. */
export interface BriefingMeeting {
  /** Stable id. */
  id: string;
  /** Title of the meeting. */
  title: string;
  /** Start, epoch ms. */
  start: number;
  /** End, epoch ms. */
  end: number;
  /** The other people in it. */
  attendees: Who[];
  /** A few words on what to read or settle first, when something needs prep. */
  prep?: string;
}

/** Something to move first today: usually a promise, with the person who owns it. */
export interface BriefingPriority {
  /** Stable id. */
  id: string;
  /** What has to happen, in the owner's words. */
  text: string;
  /** Who owns it. */
  owner: Who;
  /** When it is due, epoch ms. `null` when it has no date. */
  due: number | null;
  /** Where it stands. */
  status: PromiseStatus;
  /** Why it is on the list today, in a few words. */
  why?: string;
  /** What it moves, in the card's currency. */
  stake?: number | null;
  /** Who is waiting on it. */
  to?: string;
}

/** What one area (one executive) looks like this morning. */
export interface BriefingArea {
  /** Stable id. */
  id: string;
  /** Name of the area ("Sales"). */
  area: string;
  /** The executive accountable for it. */
  owner: Who;
  /** `neutral` on track, `warn` at risk, `crit` off track. */
  health: Tone;
  /** One sentence on what is off, or what is fine. */
  line: Rich;
  /** Promises of the area that are not yet kept. */
  open: number;
  /** Promises of the area that are late or at risk. */
  risk: number;
}

/** Something that changed since yesterday morning. */
export interface BriefingChange {
  /** Stable id. */
  id: string;
  /** What changed, in a few words. */
  text: string;
  /** More detail, one line. */
  why?: string;
  /** Name of the area it belongs to. */
  area: string;
  /** Whether it is news for the better, for the worse, or neither. */
  direction: 'better' | 'worse' | 'same';
  /** Who it is about. */
  who?: Who;
}

/** Input of `ceo.briefing`. A host fills it from the calendar, the chat tools and the other executives' cards. */
export interface BriefingData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** The working day the meetings sit on: its start and end, epoch ms. */
  workday: { start: number; end: number };
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** This month's revenue plan, to size a priority against it. */
  monthPlan?: number | null;
  /** The meetings of today the chief executive is in. */
  meetings: BriefingMeeting[];
  /** The three things to move first, most important first. */
  priorities: BriefingPriority[];
  /** One entry per area. */
  areas: BriefingArea[];
  /** What changed since yesterday morning. */
  changes: BriefingChange[];
  /** How many areas were off yesterday morning. `null` when there is no yesterday to compare with. */
  offYesterday: number | null;
}

/** The areas that are at risk or off track. */
export const areasOff = (d: BriefingData): BriefingArea[] =>
  d.areas.filter((a) => a.health === 'warn' || a.health === 'crit');

const areaNames = (d: BriefingData): string => joinNames(areasOff(d).map((a) => a.area));

/**
 * Morning briefing: today's meetings, three priorities and what is off in each area.
 * Attention: `act` when any area is off track or four or more are at risk; `watch` when one is at risk; else `calm`.
 */
export const briefing = defineExecCard<BriefingData>({
  id: 'ceo.briefing',
  persona: 'ceo',
  title: 'Morning briefing',
  question: 'What should I know this morning that I don’t already?',
  sources: ['calendar', 'chat', 'cards'],
  emptyText:
    'Today’s meetings, three priorities and what is off in each area will show here. Connect a calendar and a chat source.',
  attention(d) {
    if (d.areas.some((a) => a.health === 'crit') || areasOff(d).length >= 4) return 'act';
    return areasOff(d).length ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'meetings-today',
      label: 'Today’s meetings',
      kinds: { a: 'timeline', b: 'table' },
      a(d) {
        const list = [...d.meetings].sort((x, y) => x.start - y.start);
        return {
          kind: 'timeline',
          start: d.workday.start,
          end: d.workday.end,
          today: d.today,
          lanes: list.map((m) => ({
            id: m.id,
            label: m.title,
            sub: m.prep ? m.prep : say`${count(m.attendees.length)} attending`,
            bars: [{ start: m.start, end: m.end, tone: 'neutral' as const }],
          })),
        };
      },
      b(d) {
        const list = [...d.meetings].sort((x, y) => x.start - y.start);
        return {
          kind: 'table',
          columns: [{ label: 'Meeting' }, { label: 'People', align: 'end' }, { label: 'Prep' }],
          rows: list.map((m) => [m.title, count(m.attendees.length), m.prep ?? '']),
        };
      },
    },
    {
      id: 'three-priorities',
      label: 'Three things to move first',
      kinds: { a: 'promises', b: 'ranked' },
      a: (d) => ({
        kind: 'promises',
        rows: d.priorities.map((p) => ({
          id: p.id,
          text: p.text,
          owner: p.owner,
          due: p.due,
          status: p.status,
          stake: p.stake ? money(p.stake, d.currency) : undefined,
          stakeLabel:
            p.stake && d.monthPlan ? say`${percent((p.stake / d.monthPlan) * 100)} of this month’s plan` : undefined,
          to: p.to,
        })),
      }),
      b: (d) => ({
        kind: 'ranked',
        rows: d.priorities.map((p): RankedRowData => ({
          id: p.id,
          label: p.text,
          sub: p.why,
          value: date(p.due),
          who: p.owner,
          tone: STATUS_TONE[p.status],
          status: p.status === 'open' ? undefined : STATUS_WORD[p.status],
        })),
      }),
    },
    {
      id: 'off-by-area',
      label: 'What is off, by area',
      kinds: { a: 'heat', b: 'people' },
      a(d) {
        const off = areasOff(d);
        return {
          kind: 'heat',
          scale: 'status',
          columns: 4,
          cells: d.areas.map((a) => ({ label: a.area, value: a.risk, tone: a.health })),
          caption: off.length
            ? say`${count(off.length)} of ${count(d.areas.length)} areas are off. Each number is the area’s promises that are late or at risk.`
            : say`Every area is on track. Each number is the area’s promises that are late or at risk.`,
        };
      },
      b: (d) => ({
        kind: 'people',
        rows: [...d.areas].sort(by((a) => severity(a.health))).map((a): PersonPulse => ({
          who: a.owner,
          note: a.line,
          tone: a.health,
          chips: [
            { label: say`${a.area}` },
            ...(a.risk > 0
              ? [{ label: say`${count(a.risk)} late or at risk`, tone: a.health === 'crit' ? 'crit' : 'warn' } as const]
              : []),
          ],
        })),
      }),
    },
    {
      id: 'since-yesterday',
      label: 'What changed since yesterday',
      kinds: { a: 'agenda', b: 'split' },
      a(d) {
        const groups: Array<[BriefingChange['direction'], string, Tone]> = [
          ['worse', 'Got worse', 'warn'],
          ['better', 'Got better', 'good'],
          ['same', 'Other news', 'neutral'],
        ];
        return {
          kind: 'agenda',
          blocks: groups
            .map(([dir, label, tone]): AgendaBlock => ({
              id: dir,
              label,
              items: d.changes
                .filter((c) => c.direction === dir)
                .map((c) => ({ id: c.id, title: c.text, sub: c.why ?? c.area, tone, who: c.who })),
            }))
            .filter((b) => b.items.length > 0),
        };
      },
      b(d) {
        const off = areasOff(d);
        const worse = d.changes.filter((c) => c.direction === 'worse').length;
        const better = d.changes.filter((c) => c.direction === 'better').length;
        return {
          kind: 'split',
          parts: [
            {
              kind: 'stat',
              value: count(off.length),
              label: 'Areas off today',
              tone: worstOf(off.map((a) => a.health)),
              delta: {
                value: d.offYesterday === null ? null : off.length - d.offYesterday,
                unit: 'count',
                goodWhen: 'down',
                label: 'vs yesterday',
              },
              note: off.length ? say`${areaNames(d)}.` : 'Every area is on track.',
            },
            {
              kind: 'stat',
              value: count(d.changes.length),
              label: 'Changes since yesterday',
              note: say`${count(worse)} for the worse, ${count(better)} for the better.`,
            },
          ],
        };
      },
    },
  ],
});

// =============================================================================================== ceo.promises

/** A promise one of the chief executive's direct reports made. */
export interface TrackedPromise {
  /** Stable id. */
  id: string;
  /** What was promised, in the promiser's words. */
  text: string;
  /** Who promised. */
  owner: Who;
  /** When it is due, epoch ms. `null` when no date was given. */
  due: number | null;
  /** Where it stands. */
  status: PromiseStatus;
  /** When it was delivered, epoch ms. Only for a kept promise. */
  doneAt?: number | null;
  /** Who is waiting on it. */
  to?: string;
  /** What it moves, in the card's currency. */
  stake?: number | null;
}

/** Input of `ceo.promises`. A host fills it from the chat tools and the meeting notes, through Jody's promise records. */
export interface PromiseTrackerData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Midnight at the start of this week's Monday, in the host's zone, epoch ms. */
  weekStart: number;
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** The direct reports whose promises are tracked. */
  reports: Who[];
  /** This week's promises, kept ones included. */
  promises: TrackedPromise[];
  /** Earlier weeks, oldest first: when the week began (epoch ms), promises that came due, and how many were kept on time. */
  history: Array<{ label: string; t: number; made: number; kept: number }>;
  /** The share of promises kept on time (percent) the chief executive expects. */
  bar: number;
}

/** A kept promise that arrived by its date (or had no date). */
export const keptOnTime = (p: TrackedPromise): boolean =>
  p.status === 'kept' && (p.doneAt == null || p.due == null || p.doneAt <= p.due);

/** Counts of the promises, and the share that came due and were kept on time (`null` while none has come due). */
export function tally(list: readonly TrackedPromise[]) {
  const n = { kept: 0, onTime: 0, open: 0, risk: 0, late: 0 };
  for (const p of list) {
    if (p.status === 'kept') {
      n.kept += 1;
      if (keptOnTime(p)) n.onTime += 1;
    } else if (p.status === 'late') n.late += 1;
    else if (p.status === 'at-risk') n.risk += 1;
    else n.open += 1;
  }
  const decided = n.kept + n.late;
  return { ...n, decided, rate: decided > 0 ? (n.onTime / decided) * 100 : null };
}

interface PerPerson {
  who: Who;
  kept: number;
  open: number;
  risk: number;
  late: number;
  total: number;
  nextDue: number | null;
}
/** Each report's promises by status, those with the most trouble first. Reports with no promise are left out. */
export function perPerson(d: PromiseTrackerData): PerPerson[] {
  return d.reports
    .map((who): PerPerson => {
      const mine = d.promises.filter((p) => p.owner.id === who.id);
      const t = tally(mine);
      const dues = mine.filter((p) => p.status !== 'kept' && p.due !== null).map((p) => p.due as number);
      return {
        who,
        kept: t.kept,
        open: t.open,
        risk: t.risk,
        late: t.late,
        total: mine.length,
        nextDue: dues.length ? Math.min(...dues) : null,
      };
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.late - a.late || b.risk - a.risk || b.open - a.open);
}

const trouble = (d: PromiseTrackerData) => d.promises.filter((p) => p.status === 'late' || p.status === 'at-risk');
/** Promises not yet kept: late first, then at risk, then the rest by date. */
const unfinished = (d: PromiseTrackerData): TrackedPromise[] =>
  d.promises
    .filter((p) => p.status !== 'kept')
    .sort(
      (x, y) =>
        severity(STATUS_TONE[y.status]) - severity(STATUS_TONE[x.status]) || (x.due ?? Infinity) - (y.due ?? Infinity),
    );

/**
 * Promise tracker: what each direct report promised, by when, and what was delivered.
 * Attention: `act` when any promise is late, or fewer than the bar minus 25 points of those that came due were kept
 * on time; `watch` when any promise is at risk, or the rate is under the bar; else `calm`.
 */
export const promiseTracker = defineExecCard<PromiseTrackerData>({
  id: 'ceo.promises',
  persona: 'ceo',
  title: 'Promise tracker',
  question: 'Are my direct reports keeping their promises?',
  sources: ['promises', 'chat', 'notes'],
  emptyText:
    'What each direct report promised, by when, and what was delivered will show here. Connect a chat source and meeting notes.',
  attention(d) {
    const t = tally(d.promises);
    if (t.late > 0 || (t.rate !== null && t.rate < d.bar - 25)) return 'act';
    if (t.risk > 0 || (t.rate !== null && t.rate < d.bar)) return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'kept-open-late',
      label: 'Kept, open and late, by person',
      kinds: { a: 'stacked', b: 'people' },
      a: (d) => ({
        kind: 'stacked',
        unit: 'count',
        legend: [
          { label: 'Kept', tone: 'good' },
          { label: 'Open', tone: 'muted' },
          { label: 'At risk', tone: 'warn' },
          { label: 'Late', tone: 'crit' },
        ],
        bars: perPerson(d).map((r) => ({ label: r.who.name, values: [r.kept, r.open, r.risk, r.late] })),
      }),
      b: (d) => ({
        kind: 'people',
        rows: perPerson(d).map((r): PersonPulse => ({
          who: r.who,
          tone: r.late ? 'crit' : r.risk ? 'warn' : 'neutral',
          note: r.nextDue === null ? 'Nothing left to deliver' : say`Next due ${date(r.nextDue)}`,
          chips: [
            ...(r.late ? [{ label: say`${count(r.late)} late`, tone: 'crit' as const }] : []),
            ...(r.risk ? [{ label: say`${count(r.risk)} at risk`, tone: 'warn' as const }] : []),
            ...(r.open ? [{ label: say`${count(r.open)} open` }] : []),
            ...(r.kept ? [{ label: say`${count(r.kept)} kept`, tone: 'good' as const }] : []),
          ],
        })),
      }),
    },
    {
      id: 'late-then-next-due',
      label: 'Late first, then next due',
      kinds: { a: 'promises', b: 'ranked' },
      a(d) {
        const bad = trouble(d);
        const stake = sum(bad.map((p) => p.stake));
        return {
          kind: 'promises',
          summary: !bad.length
            ? 'Nothing is late or at risk.'
            : stake > 0
              ? say`${count(bad.length)} late or at risk, moving ${money(stake, d.currency)}.`
              : say`${count(bad.length)} late or at risk.`,
          rows: unfinished(d)
            .slice(0, 6)
            .map((p): PromiseRowData => ({
              id: p.id,
              text: p.text,
              owner: p.owner,
              due: p.due,
              status: p.status,
              stake: p.stake ? money(p.stake, d.currency) : undefined,
              to: p.to,
            })),
        };
      },
      b(d) {
        const rows = unfinished(d).slice(0, 7);
        const gap = (p: TrackedPromise) =>
          p.due === null ? 0 : p.status === 'late' ? daysBetween(p.due, d.today) : daysBetween(d.today, p.due);
        const longest = Math.max(1, ...rows.map(gap));
        const bad = trouble(d);
        return {
          kind: 'ranked',
          // "nothing is late" is the answer, not an empty card
          summary: bad.length ? say`${count(bad.length)} late or at risk.` : 'Nothing is late or at risk.',
          rows: rows.map((p): RankedRowData => ({
            id: p.id,
            label: p.text,
            sub: p.due === null ? say`${p.owner.name}, no date` : say`${p.owner.name}, due ${date(p.due)}`,
            value: days(gap(p)),
            share: shareOf(gap(p), longest),
            tone: STATUS_TONE[p.status],
            status: p.status === 'open' ? undefined : STATUS_WORD[p.status],
          })),
        };
      },
    },
    {
      id: 'due-this-week',
      label: 'Due this week',
      kinds: { a: 'timeline', b: 'agenda' },
      a(d) {
        const end = d.weekStart + 5 * DAY;
        const week = d.promises
          .filter((p) => p.due !== null && p.due >= d.weekStart && p.due < end)
          .sort((x, y) => (x.due as number) - (y.due as number));
        return {
          kind: 'timeline',
          start: d.weekStart,
          end,
          today: d.today,
          lanes: week.map((p) => ({
            id: p.id,
            label: p.text,
            sub: p.owner.name,
            bars: [{ start: p.due as number, end: p.due as number, tone: STATUS_TONE[p.status] } satisfies LaneBar],
          })),
        };
      },
      b(d) {
        const end = d.weekStart + 5 * DAY;
        const week = d.promises
          .filter((p) => p.due !== null && p.due >= d.weekStart && p.due < end)
          .sort((x, y) => (x.due as number) - (y.due as number))
          .slice(0, 6);
        return {
          kind: 'agenda',
          blocks: [0, 1, 2, 3, 4]
            .map((k): AgendaBlock => {
              const from = d.weekStart + k * DAY;
              return {
                id: `day-${k}`,
                at: from + 12 * 3_600_000,
                today: d.today >= from && d.today < from + DAY,
                items: week
                  .filter((p) => (p.due as number) >= from && (p.due as number) < from + DAY)
                  .map((p) => ({
                    id: p.id,
                    title: p.text,
                    sub: p.to ? `${STATUS_WORD[p.status]}, for ${p.to}` : STATUS_WORD[p.status],
                    tone: STATUS_TONE[p.status],
                    who: p.owner,
                    value: p.stake ? money(p.stake, d.currency) : undefined,
                  })),
              };
            })
            .filter((b) => b.items.length > 0 || b.today),
        };
      },
    },
    {
      id: 'delivery-rate',
      label: 'Delivery rate, week by week',
      kinds: { a: 'series', b: 'target' },
      a(d) {
        const t = tally(d.promises);
        const x = [...d.history.map((h) => h.t), d.weekStart + 12 * 3_600_000];
        return {
          kind: 'series',
          unit: 'percent',
          x,
          series: [
            {
              label: 'Kept on time',
              values: [...d.history.map((h) => (h.made > 0 ? (h.kept / h.made) * 100 : null)), t.rate],
              partial: true,
            },
          ],
          plan: { label: 'Your bar', values: x.map(() => d.bar) },
        };
      },
      b(d) {
        const t = tally(d.promises);
        const tone: Tone =
          t.rate === null ? 'neutral' : t.rate >= d.bar ? 'good' : t.rate >= d.bar - 15 ? 'warn' : 'crit';
        return {
          kind: 'target',
          unit: 'percent',
          target: d.bar,
          targetLabel: 'Your bar',
          max: 100,
          segments: [{ label: 'Kept on time', value: t.rate ?? 0, tone: tone === 'neutral' ? 'accent' : tone }],
          caption: t.decided
            ? say`${count(t.onTime)} of ${count(t.decided)} promises that came due this week were kept on time.`
            : 'No promise has come due yet this week.',
        };
      },
    },
  ],
});

// =============================================================================================== ceo.owe

/** Something the chief executive promised to someone and has not yet delivered, or delivered this week. */
export interface OweItem {
  /** Stable id. */
  id: string;
  /** What was promised, in the chief executive's words. */
  text: string;
  /** Who is waiting. */
  waiting: Who;
  /** When it was asked for or promised, epoch ms. */
  askedAt: number;
  /** When it is due, epoch ms. `null` when no date was given. */
  due: number | null;
  /** Where it stands. */
  status: PromiseStatus;
  /** Where it was said. */
  via: 'meeting' | 'chat' | 'email' | 'one-to-one';
  /** Name of the meeting, channel or thread. */
  where?: string;
  /** When it was delivered, epoch ms. Only for a kept promise. */
  doneAt?: number | null;
  /** What it moves, in the card's currency. */
  stake?: number | null;
}

/** Input of `ceo.owe`. A host fills it from the chat tools and the meeting notes: what the chief executive said they would do. */
export interface OweData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** The chief executive. */
  owner: Who;
  /** The promises, kept ones of the last week included. */
  items: OweItem[];
}

/** The promises not yet kept. */
export const openItems = (d: OweData): OweItem[] => d.items.filter((i) => i.status !== 'kept');
/** Whole days someone has waited. */
export const waitDays = (i: OweItem, today: number): number => daysBetween(i.askedAt, today);
const openAt = (d: OweData, t: number): number =>
  d.items.filter((i) => i.askedAt <= t && !(i.status === 'kept' && (i.doneAt == null || i.doneAt <= t))).length;
const owedTone = (i: OweItem, today: number): Tone =>
  i.status === 'late' ? 'crit' : waitDays(i, today) >= 14 || i.status === 'at-risk' ? 'warn' : 'neutral';
const dueSoon = (i: OweItem, today: number): boolean =>
  i.due !== null && i.due - today >= 0 && i.due - today <= 2 * DAY;

/**
 * What I owe: what the chief executive promised, and who is waiting.
 * Attention: `act` when any promise is late; `watch` when someone has waited 14 days or more, or three promises fall due
 * within two days; else `calm`.
 */
export const owe = defineExecCard<OweData>({
  id: 'ceo.owe',
  persona: 'ceo',
  title: 'What I owe',
  question: 'What have I promised, and who is waiting on me?',
  sources: ['promises', 'chat', 'notes'],
  emptyText: 'What you promised and who is waiting on it will show here. Connect a chat source and meeting notes.',
  attention(d) {
    const open = openItems(d);
    if (open.some((i) => i.status === 'late')) return 'act';
    if (open.some((i) => waitDays(i, d.today) >= 14) || open.filter((i) => dueSoon(i, d.today)).length >= 3)
      return 'watch';
    return 'calm';
  },
  takes: [
    {
      id: 'oldest-first',
      label: 'Oldest first, and who waits',
      kinds: { a: 'ranked', b: 'table' },
      a(d) {
        const rows = openItems(d).sort((x, y) => x.askedAt - y.askedAt);
        const longest = Math.max(1, ...rows.map((i) => waitDays(i, d.today)));
        return {
          kind: 'ranked',
          summary: rows.length ? undefined : 'Nothing is open. You have kept every promise.',
          total: rows.length ? count(rows.length) : undefined,
          totalLabel: 'Open promises',
          rows: rows.map((i): RankedRowData => ({
            id: i.id,
            label: i.text,
            sub: i.where ? say`${i.waiting.name}, ${i.where}` : i.waiting.name,
            value: days(waitDays(i, d.today)),
            share: shareOf(waitDays(i, d.today), longest),
            tone: owedTone(i, d.today),
            who: i.waiting,
            status: i.status === 'late' ? 'Late' : undefined,
          })),
        };
      },
      b: (d) => ({
        kind: 'table',
        columns: [
          { label: 'Promise' },
          { label: 'Waiting', align: 'end' },
          { label: 'Due', align: 'end' },
          { label: 'Status' },
        ],
        rows: openItems(d)
          .sort((x, y) => x.askedAt - y.askedAt)
          .map((i) => [
            i.text,
            days(waitDays(i, d.today)),
            date(i.due),
            { text: STATUS_WORD[i.status], tone: STATUS_TONE[i.status] },
          ]),
      }),
    },
    {
      id: 'due-soon',
      label: 'Due soon',
      kinds: { a: 'timeline', b: 'promises' },
      a(d) {
        const start = d.today - 10 * DAY;
        const end = d.today + 5 * DAY;
        const rows = openItems(d).sort((x, y) => (x.due ?? Infinity) - (y.due ?? Infinity));
        return {
          kind: 'timeline',
          start,
          end,
          today: d.today,
          lanes: rows.map((i) => {
            const to = i.due ?? d.today;
            return {
              id: i.id,
              label: i.text,
              sub: i.due === null ? say`${i.waiting.name}, no date` : i.waiting.name,
              bars: [{ start: Math.min(Math.max(i.askedAt, start), to), end: to, tone: owedTone(i, d.today) }],
            };
          }),
        };
      },
      b(d) {
        const rows = openItems(d).sort((x, y) => (x.due ?? Infinity) - (y.due ?? Infinity));
        const late = rows.filter((i) => i.status === 'late').length;
        return {
          kind: 'promises',
          summary: rows.length
            ? say`${count(rows.length)} open, ${count(late)} late.`
            : 'Nothing is open. You have kept every promise.',
          rows: rows.map((i): PromiseRowData => ({
            id: i.id,
            text: i.text,
            owner: d.owner,
            due: i.due,
            status: i.status,
            stake: i.stake ? money(i.stake, d.currency) : undefined,
            to: i.waiting.name,
          })),
        };
      },
    },
    {
      id: 'who-is-waiting',
      label: 'Who is waiting',
      kinds: { a: 'people', b: 'stacked' },
      a(d) {
        const groups = new Map<string, OweItem[]>();
        for (const i of openItems(d)) groups.set(i.waiting.id, [...(groups.get(i.waiting.id) ?? []), i]);
        return {
          kind: 'people',
          summary: groups.size ? undefined : 'Nobody is waiting on you.',
          rows: [...groups.values()]
            .map((list): PersonPulse => {
              const oldest = [...list].sort((x, y) => x.askedAt - y.askedAt)[0]!;
              const late = list.filter((i) => i.status === 'late').length;
              return {
                who: oldest.waiting,
                lastAt: oldest.askedAt,
                tone: worstOf(list.map((i) => owedTone(i, d.today))),
                note: oldest.text,
                chips: [
                  { label: say`${count(list.length)} waiting` },
                  ...(late ? [{ label: say`${count(late)} late`, tone: 'crit' as const }] : []),
                ],
              };
            })
            .sort(
              (x, y) =>
                severity(y.tone ?? 'neutral') - severity(x.tone ?? 'neutral') || (x.lastAt ?? 0) - (y.lastAt ?? 0),
            ),
        };
      },
      b(d) {
        const groups = new Map<string, { who: Who; list: OweItem[] }>();
        for (const i of openItems(d))
          groups.set(i.waiting.id, { who: i.waiting, list: [...(groups.get(i.waiting.id)?.list ?? []), i] });
        return {
          kind: 'stacked',
          unit: 'count',
          legend: [
            { label: 'Not due yet', tone: 'muted' },
            { label: 'Due in two days', tone: 'warn' },
            { label: 'Late', tone: 'crit' },
          ],
          bars: [...groups.values()]
            .sort((x, y) => y.list.length - x.list.length)
            .map(({ who, list }) => {
              const late = list.filter((i) => i.status === 'late').length;
              const soon = list.filter((i) => i.status !== 'late' && dueSoon(i, d.today)).length;
              return { label: who.name, values: [list.length - late - soon, soon, late] };
            }),
        };
      },
    },
    {
      id: 'how-many-how-old',
      label: 'How many, and how old',
      kinds: { a: 'stat', b: 'funnel' },
      a(d) {
        const open = openItems(d);
        const late = open.filter((i) => i.status === 'late').length;
        const oldest = Math.max(0, ...open.map((i) => waitDays(i, d.today)));
        const before = openAt(d, d.today - DAY);
        return {
          kind: 'stat',
          value: count(open.length),
          label: 'Promises still open',
          tone: late ? 'crit' : oldest >= 14 ? 'warn' : 'neutral',
          delta: { value: open.length - before, unit: 'count', goodWhen: 'down', label: 'vs yesterday' },
          spark: [4, 3, 2, 1, 0].map((k) => openAt(d, d.today - k * DAY)),
          note: open.length
            ? say`The oldest has waited ${days(oldest)}. ${count(late)} ${late === 1 ? 'is' : 'are'} late.`
            : 'Nothing is waiting on you.',
        };
      },
      b(d) {
        const open = openItems(d);
        const over = (n: number) => open.filter((i) => waitDays(i, d.today) > n).length;
        return {
          kind: 'funnel',
          stages: [
            { label: 'Open', value: open.length },
            { label: 'Waiting over 3 days', value: over(3) },
            { label: 'Waiting over a week', value: over(7) },
            { label: 'Waiting over 2 weeks', value: over(14) },
          ],
        };
      },
    },
  ],
});

// =============================================================================================== ceo.reports

/** A promise of one direct report, as the pulse needs it. */
export interface ReportPromise {
  /** Stable id. */
  id: string;
  /** What was promised. */
  text: string;
  /** When it is due, epoch ms. `null` when no date was given. */
  due: number | null;
  /** Where it stands. */
  status: PromiseStatus;
}

/** One thing to raise in the next 1:1. */
export interface AgendaTopic {
  /** Stable id. */
  id: string;
  /** The topic, a few words. */
  text: string;
  /** `promise`: one of their promises. `owed`: something the chief executive owes them. `topic`: anything else. */
  source: 'promise' | 'owed' | 'topic';
  /** For a promise: where it stands. */
  status?: PromiseStatus;
}

/** One direct report. */
export interface ReportPulse {
  /** The person. */
  who: Who;
  /** Their promises this week, kept ones included. */
  promises: ReportPromise[];
  /** Start of the last 1:1 that took place, epoch ms. `null` when there has not been one. */
  lastOneOnOne: number | null;
  /** Start of the next 1:1, epoch ms. `null` when none is booked. */
  nextOneOnOne: number | null;
  /** How many days there usually are between their 1:1s. */
  cadenceDays: number;
  /** What to raise in the next 1:1, most important first. */
  agenda: AgendaTopic[];
}

/** Input of `ceo.reports`. A host fills it from the chat tools, the calendar and the meeting notes. */
export interface ReportsPulseData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** The end of today (local midnight), epoch ms, so a 1:1 later today can be marked. */
  dayEnd: number;
  /** One entry per direct report. */
  reports: ReportPulse[];
  /** How many promises were open yesterday morning across all reports. `null` when there is no yesterday to compare with. */
  openYesterday: number | null;
}

const openOf = (r: ReportPulse) => r.promises.filter((p) => p.status !== 'kept');
const lateOf = (r: ReportPulse) => r.promises.filter((p) => p.status === 'late');
const riskOf = (r: ReportPulse) => r.promises.filter((p) => p.status === 'at-risk');
/** Whole days since the last 1:1. `null` when there has never been one. */
export const sinceLast = (r: ReportPulse, today: number): number | null =>
  r.lastOneOnOne === null ? null : daysBetween(r.lastOneOnOne, today);
/** True when the last 1:1 is 1.5 times the usual gap ago or more (or there has never been one). */
export const isStale = (r: ReportPulse, today: number): boolean => {
  const n = sinceLast(r, today);
  return n === null || n >= r.cadenceDays * 1.5;
};
const reportTone = (r: ReportPulse, today: number): Tone =>
  lateOf(r).length ? 'crit' : riskOf(r).length || isStale(r, today) ? 'warn' : 'neutral';
const nextUp = (d: ReportsPulseData): ReportPulse[] =>
  d.reports
    .filter((r) => r.nextOneOnOne !== null)
    .sort((x, y) => (x.nextOneOnOne as number) - (y.nextOneOnOne as number));

const DAY_MS = 86_400_000;
/** The next three 1:1s as agenda blocks, one block per calendar day so a day heading never repeats. */
const dayBlocks = (d: ReportsPulseData): AgendaBlock[] => {
  const blocks: AgendaBlock[] = [];
  const dayOf = (t: number) => Math.floor((t - d.dayEnd) / DAY_MS);
  const seen = new Map<number, AgendaBlock>();
  for (const r of nextUp(d).slice(0, 3)) {
    const at = r.nextOneOnOne as number;
    const items = r.agenda.slice(0, 3).map((t) => ({
      id: t.id,
      title: t.text,
      sub: r.who.name,
      who: r.who,
      tone: t.status ? STATUS_TONE[t.status] : ('neutral' as const),
    }));
    const k = dayOf(at);
    const hit = seen.get(k);
    if (hit) hit.items = [...hit.items, ...items];
    else {
      const blk: AgendaBlock = { id: r.who.id, at, today: at < d.dayEnd, items };
      seen.set(k, blk);
      blocks.push(blk);
    }
  }
  return blocks;
};

/**
 * Direct reports pulse: every direct report, with open promises, the last 1:1 and the agenda for the next.
 * Attention: `act` when a report has a late promise and is overdue for a 1:1 (1.5 times the usual gap), or has gone
 * twice the usual gap; `watch` when any report is overdue for a 1:1 or has a late or at-risk promise; else `calm`.
 */
export const reports = defineExecCard<ReportsPulseData>({
  id: 'ceo.reports',
  persona: 'ceo',
  title: 'Direct reports pulse',
  question: 'How is each direct report doing, and what should we talk about next?',
  sources: ['promises', 'calendar', 'notes'],
  emptyText:
    'Each direct report’s open promises, last 1:1 and next agenda will show here. Connect a calendar and meeting notes.',
  attention(d) {
    for (const r of d.reports) {
      const gap = sinceLast(r, d.today);
      if ((lateOf(r).length > 0 && isStale(r, d.today)) || (gap !== null && gap >= r.cadenceDays * 2)) return 'act';
    }
    return d.reports.some((r) => isStale(r, d.today) || lateOf(r).length > 0 || riskOf(r).length > 0)
      ? 'watch'
      : 'calm';
  },
  takes: [
    {
      id: 'promises-and-last-one-on-one',
      label: 'Open promises and last 1:1',
      kinds: { a: 'people', b: 'table' },
      a: (d) => ({
        kind: 'people',
        rows: [...d.reports]
          .sort((x, y) => severity(reportTone(y, d.today)) - severity(reportTone(x, d.today)))
          .map((r): PersonPulse => ({
            who: r.who,
            lastAt: r.lastOneOnOne,
            tone: reportTone(r, d.today),
            note: r.nextOneOnOne === null ? 'No 1:1 booked' : say`Next 1:1 ${date(r.nextOneOnOne)}`,
            chips: [
              ...(lateOf(r).length ? [{ label: say`${count(lateOf(r).length)} late`, tone: 'crit' as const }] : []),
              ...(riskOf(r).length ? [{ label: say`${count(riskOf(r).length)} at risk`, tone: 'warn' as const }] : []),
              { label: openOf(r).length ? say`${count(openOf(r).length)} open` : 'None open' },
            ],
          })),
      }),
      b: (d) => ({
        kind: 'table',
        columns: [
          { label: 'Report' },
          { label: 'Open', align: 'end' },
          { label: 'Late', align: 'end' },
          { label: 'Last 1:1', align: 'end' },
          { label: 'Next', align: 'end' },
        ],
        rows: d.reports.map((r) => [
          r.who.name,
          count(openOf(r).length),
          { value: count(lateOf(r).length), tone: lateOf(r).length ? ('crit' as const) : undefined },
          { value: date(r.lastOneOnOne), tone: isStale(r, d.today) ? ('warn' as const) : undefined },
          date(r.nextOneOnOne),
        ]),
      }),
    },
    {
      id: 'next-one-on-one',
      label: 'Agenda for the next 1:1',
      kinds: { a: 'agenda', b: 'promises' },
      a: (d) => ({
        kind: 'agenda',
        blocks: dayBlocks(d),
      }),
      b(d) {
        const next = nextUp(d)[0];
        if (!next) return { kind: 'promises', rows: [], summary: 'No 1:1 is booked.' };
        return {
          kind: 'promises',
          summary: say`Next up: ${next.who.name}, ${date(next.nextOneOnOne)}.`,
          rows: openOf(next)
            .sort(
              (x, y) =>
                severity(STATUS_TONE[y.status]) - severity(STATUS_TONE[x.status]) ||
                (x.due ?? Infinity) - (y.due ?? Infinity),
            )
            .map((p) => ({ id: p.id, text: p.text, owner: next.who, due: p.due, status: p.status })),
        };
      },
    },
    {
      id: 'one-on-one-recency',
      label: 'How recently we talked',
      kinds: { a: 'heat', b: 'ranked' },
      a(d) {
        const sorted = [...d.reports].sort((x, y) => (sinceLast(y, d.today) ?? 999) - (sinceLast(x, d.today) ?? 999));
        const long = sorted[0];
        const gap = long ? sinceLast(long, d.today) : null;
        return {
          kind: 'heat',
          scale: 'sequential',
          unit: 'days',
          columns: 4,
          cells: d.reports.map((r) => ({ label: r.who.name, value: sinceLast(r, d.today) })),
          caption:
            long && gap !== null
              ? say`Longest gap: ${first(long.who.name)}, ${days(gap)}.`
              : 'No 1:1 has taken place yet.',
        };
      },
      b(d) {
        const top = Math.max(30, ...d.reports.map((r) => sinceLast(r, d.today) ?? 0));
        return {
          kind: 'ranked',
          rows: [...d.reports]
            .sort((x, y) => (sinceLast(y, d.today) ?? 999) - (sinceLast(x, d.today) ?? 999))
            .map((r): RankedRowData => ({
              id: r.who.id,
              label: r.who.name,
              sub: say`Usually every ${days(r.cadenceDays)}`,
              value: days(sinceLast(r, d.today)),
              share: shareOf(sinceLast(r, d.today) ?? 0, top),
              mark: shareOf(r.cadenceDays, top),
              tone: isStale(r, d.today) ? 'warn' : 'neutral',
              status: isStale(r, d.today) ? 'Overdue' : undefined,
            })),
        };
      },
    },
    {
      id: 'promise-load',
      label: 'Where the promises sit',
      kinds: { a: 'stacked', b: 'stat' },
      a: (d) => ({
        kind: 'stacked',
        unit: 'count',
        legend: [
          { label: 'Open', tone: 'muted' },
          { label: 'At risk', tone: 'warn' },
          { label: 'Late', tone: 'crit' },
        ],
        bars: [...d.reports]
          .filter((r) => openOf(r).length > 0)
          .sort((x, y) => openOf(y).length - openOf(x).length)
          .map((r) => ({
            label: r.who.name,
            values: [openOf(r).length - lateOf(r).length - riskOf(r).length, riskOf(r).length, lateOf(r).length],
          })),
      }),
      b(d) {
        const total = sum(d.reports.map((r) => openOf(r).length));
        const late = sum(d.reports.map((r) => lateOf(r).length));
        const heaviest = [...d.reports].sort((x, y) => openOf(y).length - openOf(x).length)[0];
        return {
          kind: 'stat',
          value: count(total),
          label: 'Open promises across reports',
          tone: late ? 'crit' : 'neutral',
          delta: {
            value: d.openYesterday === null ? null : total - d.openYesterday,
            unit: 'count',
            label: 'vs yesterday',
          },
          note:
            heaviest && openOf(heaviest).length
              ? say`Most are with ${heaviest.who.name}: ${count(openOf(heaviest).length)}. ${count(late)} ${late === 1 ? 'is' : 'are'} late.`
              : 'Nothing is open.',
        };
      },
    },
  ],
});

// =============================================================================================== ceo.company

/** One executive's headline number and how it has gone this week. */
export interface PanelNumber {
  /** Stable id. */
  id: string;
  /** The executive. */
  who: Who;
  /** Name of the area ("Finance"). */
  area: string;
  /** What the number is ("Months of cash"). */
  label: string;
  /** The number now. `null` when it is missing. */
  value: number | null;
  /** What it measures. */
  unit: ValueUnit;
  /** Currency prefix for `money`. */
  currency?: string | null;
  /** The number yesterday morning. `null` when there is no yesterday to compare with. */
  previous: number | null;
  /** Which direction is good news. */
  goodWhen: 'up' | 'down';
  /** Where it should be, when there is a target. */
  target?: number | null;
  /** Name of the target ("Board floor"). */
  targetLabel?: string;
  /** `neutral` on track, `warn` at risk, `crit` off track. */
  health: Tone;
  /** One sentence on where it stands. */
  line: Rich;
  /** Monday to Friday: the number's health that morning and the area's promises that were late or at risk. `null` for a day that has not come. */
  week: Array<{ health: Tone; risk: number } | null>;
}

/** A promise that could move one of the headline numbers. */
export interface PanelPromise {
  /** Stable id. */
  id: string;
  /** What was promised. */
  text: string;
  /** Who promised. */
  owner: Who;
  /** When it is due, epoch ms. */
  due: number | null;
  /** Where it stands. */
  status: PromiseStatus;
  /** What it moves: an amount of money, or a count. */
  stake?: { value: number; unit: ValueUnit } | null;
  /** The id of the headline number it moves. */
  moves: string;
  /** Who is waiting on it. */
  to?: string;
}

/**
 * Input of `ceo.company`. A host fills it with one headline number from each other executive's area: the cards the
 * executives keep themselves (runway, booked revenue, delivery, customer promises and so on).
 */
export interface CompanyPanelData {
  /** When the figures were read, epoch ms. */
  today: number;
  /** Currency prefix. Default `$`. */
  currency?: string;
  /** Monday to Friday: the name of each day ("Mon") and a time in it (noon, in the host's zone), epoch ms. */
  days: Array<{ label: string; t: number }>;
  /** One headline number per executive. */
  numbers: PanelNumber[];
  /** The promises that could move those numbers. */
  promises: PanelPromise[];
  /** How many numbers were off yesterday morning. `null` when there is no yesterday to compare with. */
  offYesterday: number | null;
}

/** The numbers that are at risk or off track. */
export const numbersOff = (d: CompanyPanelData): PanelNumber[] => d.numbers.filter((n) => n.health !== 'neutral');
const numberTone = (n: PanelNumber): Tone => n.health;
const statusOfNumber = (n: PanelNumber): string =>
  n.health === 'crit' ? 'Off track' : n.health === 'warn' ? 'At risk' : 'On track';
const numberFmt = (n: PanelNumber): Fmt => fmtOf(n.value, n.unit, n.currency);

/**
 * Company panel: one headline number from each executive, coloured only when it goes off track.
 * Attention: `act` when two or more numbers are off track; `watch` when one is off track or any is at risk; else `calm`.
 * One number off track already makes its owner's own card loud; the panel shouts when the company, not one area, is off.
 */
export const company = defineExecCard<CompanyPanelData>({
  id: 'ceo.company',
  persona: 'ceo',
  title: 'Company panel',
  question: 'Which area is off track right now?',
  sources: ['cards'],
  emptyText: 'One headline number from each executive will show here. Add the other executives’ cards.',
  attention(d) {
    if (d.numbers.filter((n) => n.health === 'crit').length >= 2) return 'act';
    return d.numbers.some((n) => n.health === 'warn' || n.health === 'crit') ? 'watch' : 'calm';
  },
  takes: [
    {
      id: 'one-number',
      label: 'One number per executive',
      kinds: { a: 'table', b: 'people' },
      a: (d) => ({
        kind: 'table',
        columns: [{ label: 'Number' }, { label: 'Now', align: 'end' }, { label: 'Status' }],
        rows: d.numbers.map((n) => [
          `${n.area}: ${n.label}`,
          { value: numberFmt(n), tone: numberTone(n) },
          { text: statusOfNumber(n), tone: numberTone(n) },
        ]),
      }),
      b: (d) => ({
        kind: 'people',
        rows: d.numbers.map((n): PersonPulse => ({
          who: n.who,
          value: numberFmt(n),
          tone: numberTone(n),
          note: say`${n.area}: ${n.label.toLowerCase()}`,
          chips: n.health === 'neutral' ? [] : [{ label: statusOfNumber(n), tone: n.health }],
        })),
      }),
    },
    {
      id: 'worst-first',
      label: 'Worst first',
      kinds: { a: 'ranked', b: 'stat' },
      a: (d) => ({
        kind: 'ranked',
        rows: [...d.numbers].sort(by((n) => severity(n.health))).map((n): RankedRowData => ({
          id: n.id,
          label: `${n.area}: ${n.label}`,
          sub: n.line,
          value: numberFmt(n),
          share: n.health === 'crit' ? 1 : n.health === 'warn' ? 0.6 : 0.2,
          tone: numberTone(n),
          who: n.who,
          status: n.health === 'neutral' ? undefined : statusOfNumber(n),
        })),
      }),
      b(d) {
        const off = numbersOff(d);
        // how many numbers were off on each morning so far (a day that has not come is left out)
        const known = d.numbers[0]?.week.filter((w) => w !== null).length ?? 0;
        const history = Array.from(
          { length: Math.max(known, 1) },
          (_, k) => d.numbers.filter((n) => (n.week[k]?.health ?? 'neutral') !== 'neutral').length,
        );
        return {
          kind: 'stat',
          value: count(off.length),
          label: 'Areas off track or at risk',
          tone: worstOf(off.map((n) => n.health)),
          delta: {
            value: d.offYesterday === null ? null : off.length - d.offYesterday,
            unit: 'count',
            goodWhen: 'down',
            label: 'vs yesterday',
          },
          spark: history,
          note: off.length ? say`${joinNames(off.map((n) => n.area))}.` : 'Every headline number is on track.',
        };
      },
    },
    {
      id: 'week-so-far',
      label: 'The week so far',
      kinds: { a: 'heat', b: 'series' },
      a: (d) => ({
        kind: 'heat',
        scale: 'status',
        columns: d.days.length,
        rows: d.numbers.map((n) => n.area),
        cols: d.days.map((x) => x.label),
        cells: d.numbers.flatMap((n) =>
          d.days.map((x, k) => ({
            at: x.t,
            value: n.week[k]?.risk ?? null,
            tone: n.week[k]?.health ?? ('neutral' as const),
          })),
        ),
        caption: 'Colour shows whether the headline number is off. The number is the area’s promises late or at risk.',
      }),
      b: (d) => ({
        kind: 'series',
        unit: 'count',
        x: d.days.map((x) => x.t),
        series: [
          {
            label: 'Numbers off or at risk',
            values: d.days.map((_, k) =>
              d.numbers.some((n) => n.week[k] !== null && n.week[k] !== undefined)
                ? d.numbers.filter((n) => (n.week[k]?.health ?? 'neutral') !== 'neutral').length
                : null,
            ),
          },
          {
            label: 'Promises late or at risk',
            values: d.days.map((_, k) =>
              d.numbers.some((n) => n.week[k] !== null && n.week[k] !== undefined)
                ? sum(d.numbers.map((n) => n.week[k]?.risk))
                : null,
            ),
          },
        ],
      }),
    },
    {
      id: 'promises-behind-the-numbers',
      label: 'Promises behind the numbers',
      kinds: { a: 'promises', b: 'agenda' },
      a(d) {
        const rows = [...d.promises]
          .filter((p) => p.status !== 'kept')
          .sort(by((p) => severity(STATUS_TONE[p.status])));
        const label = (id: string) => d.numbers.find((n) => n.id === id)?.label.toLowerCase() ?? '';
        return {
          kind: 'promises',
          summary: rows.length
            ? say`${count(rows.length)} open promises could move these numbers.`
            : 'No open promise moves a headline number.',
          rows: rows.map((p): PromiseRowData => ({
            id: p.id,
            text: p.text,
            owner: p.owner,
            due: p.due,
            status: p.status,
            stake: p.stake ? fmtOf(p.stake.value, p.stake.unit, d.currency) : undefined,
            stakeLabel: say`moves ${label(p.moves)}`,
            to: p.to,
          })),
        };
      },
      b(d) {
        const groups = [...d.numbers]
          .sort(by((n) => severity(n.health)))
          .map((n): AgendaBlock => ({
            id: n.id,
            label: `${n.area}: ${n.label}`,
            items: d.promises
              .filter((p) => p.moves === n.id && p.status !== 'kept')
              .map((p) => ({
                id: p.id,
                title: p.text,
                sub: say`${p.owner.name}, due ${date(p.due)}`,
                tone: STATUS_TONE[p.status],
                who: p.owner,
              })),
          }))
          .filter((b) => b.items.length > 0);
        return { kind: 'agenda', blocks: groups };
      },
    },
  ],
});

/** The chief executive's cards, in the order of the brief. */
export const CEO_CARDS: AnyExecCardSpec[] = [briefing, promiseTracker, owe, reports, company];
