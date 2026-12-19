// One sample view of every kind, in a normal and an edge form, for the display stories and for any host that wants to
// see a display without a card. Built from the same invented company as the cards.
import { count, days, money, percent, say, type ExecView, type ExecViewKind } from 'jody-kit/exec';
import { DAY } from '../clock';
import { dayNow, dayStart, EXEC_DAYS } from './week';
import { EXEC_WORLD, reportsOf, whoOf } from './world';

const NOW = dayNow('thu');
const LONG =
  'A very long label that goes on well past the width of any card, to prove that text wraps or truncates and never spills out';
const team = reportsOf('ceo')
  .slice(0, 6)
  .map((p) => whoOf(p.id));
const customers = EXEC_WORLD.customers.map((c) => c.name);
const fifty = <T>(make: (i: number) => T): T[] => Array.from({ length: 50 }, (_, i) => make(i));

const NORMAL: { [K in ExecViewKind]: Extract<ExecView, { kind: K }> } = {
  stat: {
    kind: 'stat',
    value: money(1_204_300),
    label: 'Booked this month',
    delta: { value: 8.4, unit: 'percent', goodWhen: 'up', label: 'vs last month' },
    spark: [62, 64, 61, 70, 74, 73, 79, 84, 83, 91],
    target: { value: 1_204_300, target: 1_400_000, unit: 'money', label: 'Plan' },
    note: say`${count(14)} invoices went out this week.`,
  },
  target: {
    kind: 'target',
    segments: [
      { label: 'Closed', value: 640_000, tone: 'accent' },
      { label: 'Weighted pipeline', value: 310_000, tone: 'muted' },
    ],
    target: 1_100_000,
    targetLabel: 'Quarter target',
    unit: 'money',
    caption: say`${money(150_000)} still to find, with ${count(11)} weeks left.`,
  },
  ranked: {
    kind: 'ranked',
    total: money(412_000),
    totalLabel: 'Open pipeline',
    rows: EXEC_WORLD.deals.slice(0, 5).map((d, i) => ({
      id: d.id,
      label: d.name,
      sub: say`Closes in ${days(6 + i * 5)}`,
      value: money(d.value),
      share: d.value / EXEC_WORLD.deals[0]!.value,
      mark: i === 1 ? 0.8 : undefined,
      tone: i === 0 ? 'warn' : 'neutral',
      status: i === 0 ? 'Stalled' : undefined,
      who: whoOf(d.ownerId),
    })),
  },
  promises: {
    kind: 'promises',
    summary: say`${count(3)} open promises move ${money(298_000)}.`,
    rows: [
      {
        id: 'a',
        text: `Close the ${customers[0]} renewal by Friday`,
        owner: team[0]!,
        due: dayStart('fri'),
        status: 'at-risk',
        stake: money(186_000),
        stakeLabel: say`${percent(15)} of the month’s plan`,
        to: customers[0],
      },
      {
        id: 'b',
        text: 'Send the board the January forecast',
        owner: team[1]!,
        due: dayStart('wed'),
        status: 'late',
        stake: money(64_000),
      },
      {
        id: 'c',
        text: 'Collect the overdue invoice',
        owner: team[2]!,
        due: dayStart('thu'),
        status: 'kept',
        stake: money(48_000),
        to: customers[2],
      },
      { id: 'd', text: 'Agree the pilot start date', owner: team[3]!, due: null, status: 'open' },
    ],
  },
  people: {
    kind: 'people',
    rows: team.slice(0, 5).map((who, i) => ({
      who,
      tone: (['crit', 'warn', 'good', 'neutral', 'neutral'] as const)[i],
      chips: [
        ...(i === 0 ? [{ label: say`${count(2)} late`, tone: 'crit' as const }] : []),
        ...(i === 1 ? [{ label: say`${count(1)} at risk`, tone: 'warn' as const }] : []),
        { label: say`${count(3 + i)} open` },
      ],
      lastAt: NOW - (3 + i * 6) * DAY,
      value: i < 2 ? money(96_000 - i * 31_000) : undefined,
    })),
  },
  timeline: {
    kind: 'timeline',
    start: dayStart('mon') - 20 * DAY,
    end: dayStart('fri') + 40 * DAY,
    today: NOW,
    lanes: EXEC_WORLD.projects.slice(0, 5).map((p, i) => ({
      id: p.id,
      label: p.name,
      sub: say`${percent(Math.round(p.progress * 100))} done`,
      bars: [
        {
          start: Math.max(p.start, dayStart('mon') - 20 * DAY),
          end: p.end,
          tone: (['crit', 'good', 'warn', 'good', 'neutral'] as const)[i],
          progress: p.progress,
          label: ['late', 'on track', 'at risk', 'on track', 'not started'][i],
        },
        ...(i === 0
          ? [{ start: p.end + 14 * DAY, end: p.end + 14 * DAY, tone: 'crit' as const, label: 'new date' }]
          : []),
      ],
    })),
  },
  funnel: {
    kind: 'funnel',
    stages: [
      { label: 'Visitors', value: 48_200, previous: 45_100 },
      { label: 'Leads', value: 2_310, previous: 2_480 },
      { label: 'Opportunities', value: 164, previous: 151 },
      { label: 'Customers', value: 21, previous: 23 },
    ],
  },
  stacked: {
    kind: 'stacked',
    bars: [
      { label: 'This month', values: [89_000, 59_000, 51_000, 39_000], mark: 205_000 },
      { label: 'Usual by now', values: [40_000, 60_000, 49_000, 39_000] },
    ],
    legend: [{ label: 'AI inference' }, { label: 'Cloud' }, { label: 'Paid marketing' }, { label: 'Contractors' }],
    unit: 'money',
  },
  heat: {
    kind: 'heat',
    scale: 'sequential',
    columns: 14,
    unit: 'count',
    cells: Array.from({ length: 28 }, (_, i) => ({
      at: Date.UTC(2026, 0, i + 1),
      value: i === 12 ? 9 : i === 9 ? null : (i * 7) % 5,
    })),
    caption: say`Incidents by day. The worst day had ${count(9)}.`,
  },
  series: {
    kind: 'series',
    series: [
      {
        label: 'Booked',
        values: [40, 85, 121, 170, 205, 251, 290, 322, null, null].map((v) => (v === null ? null : v * 1000)),
      },
    ],
    plan: { label: 'Plan', values: [40, 80, 120, 160, 200, 240, 280, 320, 360, 400].map((v) => v * 1000) },
    unit: 'money',
    x: Array.from({ length: 10 }, (_, i) => Date.UTC(2026, 0, i + 1)),
  },
  table: {
    kind: 'table',
    columns: [
      { label: 'Customer' },
      { label: 'Overdue', align: 'end' },
      { label: 'Late', align: 'end' },
      { label: 'Chased by' },
    ],
    rows: customers
      .slice(0, 5)
      .map((name, i) => [
        name,
        money(64_000 - i * 9_500),
        { value: days(60 - i * 11), tone: i === 0 ? 'crit' : i === 1 ? 'warn' : 'neutral' },
        team[i % team.length]!.name.split(' ')[0]!,
      ]),
  },
  thumbs: {
    kind: 'thumbs',
    items: [
      'Pricing page',
      'Onboarding checklist',
      'Sales deck cover',
      'Empty states',
      'Invoice email',
      'Mobile sign-in',
    ].map((title, i) => ({
      id: `t${i}`,
      title,
      meta: team[i % team.length]!.name,
      badge:
        i < 2
          ? { label: say`${days(4 + i * 3)}`, tone: i === 1 ? ('warn' as const) : ('neutral' as const) }
          : undefined,
    })),
  },
  agenda: {
    kind: 'agenda',
    blocks: EXEC_DAYS.slice(2).map((d, i) => ({
      id: d,
      at: dayStart(d),
      today: d === 'thu',
      items:
        i === 0
          ? []
          : [
              {
                id: `${d}-1`,
                title: `Renewal call with ${customers[i]}`,
                sub: team[i]!.name,
                tone: i === 1 ? 'warn' : 'neutral',
                value: money(58_000),
              },
              { id: `${d}-2`, title: 'Publish the outage postmortem', who: team[i + 1], sub: say`due in ${days(i)}` },
            ],
    })),
  },
  split: {
    kind: 'split',
    parts: [
      { kind: 'stat', value: money(590_000), label: 'Burn a month ago' },
      {
        kind: 'stat',
        value: money(658_000),
        label: 'Burn now',
        tone: 'warn',
        delta: { value: 68_000, unit: 'money', goodWhen: 'down' },
        note: 'Four engineers approved.',
      },
    ],
  },
};

const EDGE: { [K in ExecViewKind]: Extract<ExecView, { kind: K }> } = {
  stat: {
    kind: 'stat',
    value: money(-1_204_300_000),
    label: LONG,
    delta: { value: 0, unit: 'percent', goodWhen: 'up', label: LONG },
    spark: [0, 0, -4, 0],
    target: { value: -20, target: 0, unit: 'money' },
    note: LONG,
    tone: 'crit',
  },
  target: {
    kind: 'target',
    segments: [
      { label: LONG, value: 0 },
      { label: 'Negative part', value: -400, tone: 'crit' },
      { label: 'Far over', value: 9_000_000, tone: 'warn' },
    ],
    target: 0,
    unit: 'money',
    caption: LONG,
  },
  ranked: {
    kind: 'ranked',
    total: money(null),
    rows: fifty((i) => ({
      id: `r${i}`,
      label: `${i + 1}. ${LONG}`,
      sub: i % 2 ? LONG : undefined,
      value: money(i === 2 ? null : (i - 5) * 1_250_000),
      share: i % 3 === 0 ? 0 : (i % 10) / 10,
      mark: i % 4 === 0 ? 1 : undefined,
      tone: (['crit', 'warn', 'good', 'neutral'] as const)[i % 4],
      status: i % 4 === 0 ? 'Very long status word' : undefined,
      who: i % 5 === 0 ? { id: `w${i}`, name: LONG } : undefined,
    })),
  },
  promises: {
    kind: 'promises',
    summary: LONG,
    rows: fifty((i) => ({
      id: `p${i}`,
      text: `${i + 1}. ${LONG}`,
      owner: { id: `o${i}`, name: i % 2 ? LONG : 'Bo' },
      due: i % 3 === 0 ? null : NOW + (i - 25) * DAY,
      status: (['late', 'at-risk', 'open', 'kept'] as const)[i % 4],
      stake: i % 5 === 0 ? undefined : money((i - 3) * 90_000),
      stakeLabel: i % 2 ? LONG : undefined,
      to: i % 2 ? LONG : undefined,
    })),
  },
  people: {
    kind: 'people',
    rows: fifty((i) => ({
      who: { id: `w${i}`, name: i % 2 ? LONG : 'Li', role: i % 3 ? LONG : undefined },
      tone: (['crit', 'warn', 'good', 'neutral'] as const)[i % 4],
      chips:
        i % 6 === 0
          ? []
          : [{ label: say`${count(i)} late`, tone: 'crit' as const }, { label: LONG }, { label: 'Third' }],
      lastAt: i % 4 === 0 ? null : NOW - i * 9 * DAY,
      value: i % 3 ? money(-i * 1000) : undefined,
    })),
  },
  timeline: {
    kind: 'timeline',
    start: NOW - 400 * DAY,
    end: NOW + 400 * DAY,
    today: NOW,
    lanes: fifty((i) => ({
      id: `l${i}`,
      label: `${i + 1}. ${LONG}`,
      sub: i % 2 ? LONG : undefined,
      bars:
        i === 3
          ? []
          : [
              {
                start: NOW - (500 - i * 14) * DAY,
                end:
                  NOW + (i * 11 - 120) * DAY < NOW - (500 - i * 14) * DAY
                    ? NOW - (500 - i * 14) * DAY
                    : NOW + (i * 11 - 120) * DAY,
                tone: (['crit', 'warn', 'good', 'neutral'] as const)[i % 4],
                progress: i % 5 === 0 ? 0 : 1.4,
              },
            ],
    })),
  },
  funnel: {
    kind: 'funnel',
    stages: [
      { label: LONG, value: 0, previous: 12 },
      { label: 'Grows', value: 900_000_000, previous: null },
      { label: 'Zero again', value: 0 },
    ],
  },
  stacked: {
    kind: 'stacked',
    bars: [
      { label: LONG, values: [0, 0, 0] },
      { label: 'Negative and huge', values: [-500, 80_000_000, 12], mark: 200_000_000 },
    ],
    legend: [{ label: LONG }, { label: 'B', tone: 'crit' }, { label: 'C', tone: 'muted' }],
    unit: 'money',
  },
  heat: {
    kind: 'heat',
    scale: 'status',
    columns: 3,
    cols: [LONG, 'B', 'C'],
    rows: [LONG, 'Row two', 'Row three'],
    unit: 'money',
    cells: [0, null, -300, 9_000_000, 12, null, 1, 2, 3].map((value, i) => ({
      label: `Cell ${i + 1}`,
      value,
      tone: (['crit', 'warn', 'good', 'neutral'] as const)[i % 4],
    })),
    caption: LONG,
  },
  series: {
    kind: 'series',
    series: [
      { label: LONG, values: [0, -40_000, null, 1_200_000, 0] },
      { label: 'Second', values: [5, 5, 5, 5, 5] },
    ],
    plan: { label: 'Plan', values: [0, 0, 0, 0, 0] },
    unit: 'money',
    x: Array.from({ length: 5 }, (_, i) => Date.UTC(2026, 0, i + 1)),
  },
  table: {
    kind: 'table',
    columns: [{ label: LONG }, { label: 'Amount', align: 'end' }, { label: 'When', align: 'end' }],
    rows: fifty((i) => [
      `${i + 1}. ${LONG}`,
      { value: money(i === 1 ? null : (i - 4) * 73_000), tone: i % 3 ? 'neutral' : 'crit' },
      { value: NOW + i * DAY, unit: 'date' },
    ]),
  },
  thumbs: {
    kind: 'thumbs',
    items: fifty((i) => ({
      id: `t${i}`,
      title: i % 2 ? LONG : 'Hi',
      meta: i % 3 ? LONG : undefined,
      badge: i % 4 ? undefined : { label: say`${days(999)}`, tone: 'crit' as const },
    })),
  },
  agenda: {
    kind: 'agenda',
    blocks: [
      { id: 'empty', label: LONG, items: [] },
      {
        id: 'many',
        at: NOW,
        today: true,
        items: fifty((i) => ({
          id: `i${i}`,
          title: `${i + 1}. ${LONG}`,
          sub: i % 2 ? LONG : undefined,
          tone: 'crit' as const,
          value: money(-i * 500),
        })),
      },
    ],
  },
  split: {
    kind: 'split',
    parts: [
      { kind: 'stat', value: money(null), label: LONG, note: LONG },
      { kind: 'ranked', rows: [{ id: 'only', label: 'One row', value: count(0) }] },
    ],
  },
};

/** A sample view of a kind: `normal`, or `edge` (long text, zeros and negatives, missing values, fifty rows). */
export function sampleView<K extends ExecViewKind>(
  kind: K,
  form: 'normal' | 'edge' = 'normal',
): Extract<ExecView, { kind: K }> {
  return (form === 'edge' ? EDGE : NORMAL)[kind];
}
