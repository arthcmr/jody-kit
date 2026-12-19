// One display per kind of view. Each is checked with ordinary data and with the hard cases: long text, zero, negative
// and missing values, one row and fifty rows.
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExecDisplay } from '../ExecDisplay';
import { ExecSkeleton } from '../ExecSkeleton';
import { fitTicks } from '../../../charts';
import { checkView, isEmptyView } from '../check';
import { count, days, fmt, localDayStart, minutes, money, percent, sameLocalDay, say } from '../format';
import { execTableColumns } from '../size';
import { EXEC_VIEW_KINDS, type ExecView, type ExecViewOf, type RankedRowData } from '../types';
import { MAX_ROWS } from './shared';

const NOW = Date.UTC(2026, 0, 15, 17, 41);
const DAY = 86_400_000;
const LONG = 'A very long label that goes on well past the width of any card and must wrap or truncate, never spill';
const show = (view: ExecView) =>
  render(<ExecDisplay view={view} title="Card" now={NOW} timeZone="America/Los_Angeles" />);
const rows = (n: number): RankedRowData[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `r${i}`,
    label: `Row ${i + 1}`,
    value: money(i * 1000),
    share: i / Math.max(1, n),
  }));

describe('ExecDisplay', () => {
  it('marks its root with the kind and is a size container', () => {
    for (const kind of EXEC_VIEW_KINDS) {
      const view = SAMPLES[kind];
      const { container, unmount } = show(view);
      const root = container.firstElementChild!;
      expect(root, kind).toHaveAttribute('data-jk', 'exec-view');
      expect(root, kind).toHaveAttribute('data-kind', kind);
      expect(root.className, kind).toContain('jk-exec-view');
      unmount();
    }
  });
  it('has a loading placeholder for every kind', () => {
    for (const kind of EXEC_VIEW_KINDS) {
      const { container, unmount } = render(<ExecSkeleton kind={kind} />);
      const root = container.firstElementChild!;
      expect(root, kind).toHaveAttribute('aria-hidden', 'true');
      expect(root, kind).toHaveAttribute('data-kind', kind);
      expect(root.querySelectorAll('.jk-skeleton').length, kind).toBeGreaterThan(0);
      unmount();
    }
  });
});

const SAMPLES: { [K in ExecView['kind']]: Extract<ExecView, { kind: K }> } = {
  stat: {
    kind: 'stat',
    value: money(182_000),
    label: 'Overdue',
    delta: { value: 11_000, unit: 'money', goodWhen: 'down', label: 'vs last week' },
    spark: [1, 3, 2],
    note: say`${count(6)} invoices.`,
  },
  target: {
    kind: 'target',
    segments: [
      { label: 'Booked', value: 498_000 },
      { label: 'Promised', value: 186_000, tone: 'warn' },
    ],
    target: 1_240_000,
    targetLabel: 'Plan',
    unit: 'money',
    caption: 'On course.',
  },
  ranked: { kind: 'ranked', rows: rows(3), total: money(3000), totalLabel: 'All' },
  promises: {
    kind: 'promises',
    summary: say`${count(1)} open.`,
    rows: [
      {
        id: 'p',
        text: 'Close the deal',
        owner: { id: 'o', name: 'Greta Haddad' },
        due: Date.UTC(2026, 0, 17, 1),
        status: 'at-risk',
        stake: money(186_000),
        stakeLabel: say`${percent(15)} of plan`,
        to: 'Harborline',
      },
    ],
  },
  people: {
    kind: 'people',
    rows: [
      {
        who: { id: 'a', name: 'Chiara Ferreira', role: 'CTO' },
        chips: [{ label: say`${count(1)} late`, tone: 'crit' }],
        lastAt: NOW - 12 * DAY,
        tone: 'crit',
        value: money(58_000),
      },
    ],
  },
  timeline: {
    kind: 'timeline',
    start: NOW - 10 * DAY,
    end: NOW + 10 * DAY,
    today: NOW,
    lanes: [
      {
        id: 'a',
        label: 'Single sign-on',
        sub: say`${percent(62)} done`,
        bars: [{ start: NOW - 5 * DAY, end: NOW + 5 * DAY, tone: 'crit', label: 'late' }],
      },
    ],
  },
  funnel: {
    kind: 'funnel',
    stages: [
      { label: 'Visitors', value: 1000, previous: 900 },
      { label: 'Leads', value: 250 },
    ],
  },
  stacked: {
    kind: 'stacked',
    bars: [
      { label: 'This month', values: [89_000, 59_000], mark: 100_000 },
      { label: 'Usual', values: [40_000, 60_000] },
    ],
    legend: [{ label: 'AI inference' }, { label: 'Cloud', tone: 'muted' }],
    unit: 'money',
  },
  heat: {
    kind: 'heat',
    scale: 'sequential',
    cells: [
      { at: Date.UTC(2026, 0, 1, 20), value: 2 },
      { at: Date.UTC(2026, 0, 2, 20), value: null },
      { label: 'Third', value: 8 },
    ],
    unit: 'money',
    caption: say`Peak ${money(8)}.`,
  },
  series: {
    kind: 'series',
    series: [{ label: 'Booked', values: [1, 2, null] }],
    plan: { label: 'Plan', values: [1, 2, 3] },
    unit: 'money',
    x: [0, 1, 2].map((i) => Date.UTC(2026, 0, i + 1, 20)),
  },
  table: {
    kind: 'table',
    columns: [{ label: 'Customer' }, { label: 'Overdue', align: 'end' }, { label: 'Late', align: 'end' }],
    rows: [['Halcyon Press', money(64_000), { value: days(60), tone: 'crit' }]],
  },
  thumbs: {
    kind: 'thumbs',
    items: [{ id: 't', title: 'Pricing page', meta: 'Cyrus', badge: { label: '4 d', tone: 'warn' } }],
  },
  agenda: {
    kind: 'agenda',
    blocks: [
      {
        id: 'thu',
        at: Date.UTC(2026, 0, 15, 8),
        today: true,
        items: [{ id: 'i', title: 'Collect the invoice', sub: 'Rafael', value: money(64_000), tone: 'warn' }],
      },
      { id: 'fri', label: 'Later', items: [] },
    ],
  },
  split: {
    kind: 'split',
    parts: [
      { kind: 'stat', value: money(590_000), label: 'A month ago' },
      { kind: 'stat', value: money(658_000), label: 'Now' },
    ],
  },
};

describe('stat', () => {
  it('shows the number, its label, a judged change, the trend, the target and the note', () => {
    const { container } = show({
      ...SAMPLES.stat,
      tone: 'warn',
      target: { value: 182_000, target: 150_000, unit: 'money', label: 'Limit' },
    });
    expect(container.querySelector('[data-jk-part="value"]')).toHaveTextContent('$182K');
    // a headline at `warn` stays ink; only `crit` colours it
    expect(screen.getByTitle('$182,000')).toHaveAttribute('data-tone', 'warn');
    expect(screen.getByTitle('$182,000').className).toContain('text-ink');
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(container.querySelector('[data-jk="delta-chip"]')).toHaveAttribute('data-tone', 'crit');
    expect(container.querySelector('[data-jk="delta-chip"]')).toHaveTextContent('up +$11Kvs last week');
    // with a target bar the card keeps to one shape: the bar, not the trend line
    expect(container.querySelector('[data-jk-part="spark"]')).toBeNull();
    expect(screen.getByRole('progressbar', { name: 'Overdue' })).toHaveAttribute(
      'aria-valuetext',
      '$182K of $150K limit',
    );
    expect(container.querySelector('[data-jk-part="note"]')).toHaveTextContent('6 invoices.');
  });
  it('handles zero, negative and missing values, and leaves out what it is not given', () => {
    const { container, rerender } = show({ kind: 'stat', value: money(0), label: 'Zero' });
    expect(container.querySelector('[data-jk-part="value"]')).toHaveTextContent('$0');
    expect(container.querySelector('[data-jk-part="delta"]')).toBeNull();
    expect(container.querySelector('[data-jk="sparkline"]')).toBeNull();
    expect(container.querySelector('[data-jk-part="note"]')).toBeNull();
    rerender(
      <ExecDisplay
        view={{
          kind: 'stat',
          value: money(-1_204_300),
          label: LONG,
          delta: { value: null, unit: 'money' },
          target: { value: -5, target: 0, unit: 'money' },
        }}
        title="Card"
        now={NOW}
      />,
    );
    expect(container.querySelector('[data-jk-part="value"]')).toHaveTextContent('-$1.2M');
    expect(screen.getByTitle('-$1,204,300').className).toContain('text-ink');
    expect(container.querySelector('[data-jk="delta-chip"]')).toBeNull();
    expect(screen.getByTitle(LONG)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    rerender(
      <ExecDisplay
        view={{ kind: 'stat', value: money(null), label: 'Missing', note: 'Nothing is burning.' }}
        title="Card"
        now={NOW}
      />,
    );
    expect(container.querySelector('[data-jk-part="value"]')).toHaveTextContent('–');
  });
});

describe('stat: the trend line', () => {
  it('spans the body under the number when there is no target bar', () => {
    const { container } = show(SAMPLES.stat);
    const spark = container.querySelector('[data-jk-part="spark"] [data-jk="sparkline"]')!;
    expect(spark).not.toBeNull();
    // one trend line, not a second small one beside the number
    expect(container.querySelectorAll('[data-jk="sparkline"]')).toHaveLength(1);
    // before the body is measured (no layout here) it draws at the fallback width
    expect(spark).toHaveAttribute('width', '200');
  });
});

describe('target', () => {
  it('draws the parts against the target tick, with the total, a legend and a spoken value', () => {
    const { container } = show(SAMPLES.target);
    expect(container.querySelector('[data-jk-part="value"]')).toHaveTextContent('$684K');
    expect(container).toHaveTextContent('of $1.24M plan');
    const bar = screen.getByRole('progressbar', { name: 'Card' });
    expect(bar).toHaveAttribute('aria-valuetext', '$684K of $1.24M plan');
    expect(container.querySelectorAll('[data-jk-part="fill"]')).toHaveLength(2);
    expect((container.querySelector('[data-jk-part="marker"]') as HTMLElement).style.left).not.toBe('100%');
    expect(
      within(container.querySelector('[data-jk-part="legend"]') as HTMLElement).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(container.querySelector('[data-jk-part="caption"]')).toHaveTextContent('On course.');
  });
  it('survives a zero target, negative and zero parts, and parts far past the target', () => {
    const { container } = show({
      kind: 'target',
      segments: [
        { label: LONG, value: 0 },
        { label: 'Neg', value: -400, tone: 'crit' },
        { label: 'Over', value: 9_000_000, tone: 'warn' },
      ],
      target: 0,
      unit: 'money',
    });
    expect(container.querySelectorAll('[data-jk-part="fill"]')).toHaveLength(1);
    expect(container.querySelector('[data-jk-part="value"]')).toHaveTextContent('$9M');
    expect(container).toHaveTextContent('-$400');
    expect((container.querySelector('[data-jk-part="marker"]') as HTMLElement).style.left).toBe('0%');
    expect(screen.getByTitle(LONG)).toBeInTheDocument();
  });
});

describe('ranked', () => {
  it('lists rows with values, bars and a total', () => {
    const { container } = show(SAMPLES.ranked);
    expect(within(screen.getByRole('list', { name: 'Card' })).getAllByRole('listitem')).toHaveLength(3);
    expect(container.querySelector('[data-jk-part="total"]')).toHaveTextContent('All$3,000');
    expect(container).toHaveTextContent('Row 2$1,000');
  });
  it('holds one row, stops at fifty, and shows zero, negative and missing values as text', () => {
    const { container, rerender } = show({ kind: 'ranked', rows: rows(1) });
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(container.querySelector('[data-jk-part="total"]')).toBeNull();
    rerender(<ExecDisplay view={{ kind: 'ranked', rows: rows(80) }} title="Card" now={NOW} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(MAX_ROWS);
    rerender(
      <ExecDisplay
        title="Card"
        now={NOW}
        view={{
          kind: 'ranked',
          total: money(null),
          rows: [
            {
              id: 'a',
              label: LONG,
              sub: say`${money(-5)} out`,
              value: money(-1_250_000),
              tone: 'crit',
              status: 'Late',
            },
            { id: 'b', label: 'None', value: money(null) },
            { id: 'c', label: 'Zero', value: count(0), share: 0 },
          ],
        }}
      />,
    );
    expect(container).toHaveTextContent('-$1.25M');
    expect(container).toHaveTextContent('-$5 out');
    expect(container).toHaveTextContent('None–');
    expect(container.querySelector('[data-jk-part="total"]')).toHaveTextContent('Total–');
    expect(screen.getAllByTitle(LONG)[0]!.className).toContain('truncate');
  });
});

describe('promises', () => {
  it('writes the due date in the zone, the stake and its name, and the summary', () => {
    const { container } = show(SAMPLES.promises);
    expect(container.querySelector('[data-jk-part="summary"]')).toHaveTextContent('1 open.');
    const row = screen.getByRole('listitem');
    // 01:00 UTC on the 17th is still Friday the 16th in Los Angeles
    expect(row).toHaveTextContent('Greta · due Fri, Jan 16 · for Harborline');
    expect(row).toHaveTextContent('$186K');
    expect(row).toHaveTextContent('15% of plan');
    expect(row).toHaveTextContent('At risk');
  });
  it('holds a promise with no date and no stake, and stops at fifty', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      id: `p${i}`,
      text: `${LONG} ${i}`,
      owner: { id: 'o', name: LONG },
      due: null,
      status: 'late' as const,
    }));
    show({ kind: 'promises', rows: many });
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(MAX_ROWS);
    expect(items[0]).toHaveTextContent('no date');
    expect(items[0]!.querySelector('[data-jk-part="stake"]')).toBeNull();
  });
});

describe('people', () => {
  it('writes chips, the age of the last contact from the clock, the value and a named dot', () => {
    show(SAMPLES.people);
    const row = screen.getByRole('listitem');
    expect(row).toHaveTextContent('1 late');
    expect(row).toHaveTextContent('12 d ago');
    expect(row).toHaveTextContent('$58K');
    expect(screen.getByRole('img', { name: 'Off track' })).toBeInTheDocument();
  });
  it('says today for a contact today, nothing for none, and holds fifty people', () => {
    const many = Array.from({ length: 50 }, (_, i) => ({
      who: { id: `w${i}`, name: `Person ${i}` },
      chips: [],
      lastAt: i === 0 ? NOW - 1000 : i === 1 ? null : NOW - i * DAY,
    }));
    const { container } = show({ kind: 'people', rows: many });
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(50);
    expect(items[0]).toHaveTextContent('today');
    expect(items[1]!.querySelector('[data-jk-part="last"]')).toBeNull();
    expect(container.querySelector('[data-jk-part="dot"]')).toBeNull();
  });
});

describe('timeline, funnel, heat, series, thumbs', () => {
  it('timeline formats the lane text and draws the today line', () => {
    const { container } = show(SAMPLES.timeline);
    expect(container).toHaveTextContent('62% done');
    expect(container.querySelector('[data-jk-part="bar"]')).toHaveAttribute('data-tone', 'crit');
    expect(container.querySelector('[data-jk-part="today-label"]')).not.toBeNull();
  });
  it('funnel lists its stages', () => {
    show(SAMPLES.funnel);
    expect(within(screen.getByRole('list', { name: 'Card' })).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('25% continue')).toBeInTheDocument();
  });
  it('heat names a day cell by its date in the zone, keeps a given label, and formats the caption', () => {
    const { container } = show(SAMPLES.heat);
    const cells = screen.getAllByRole('listitem');
    expect(cells.map((c) => c.getAttribute('aria-label'))).toEqual(['Jan 1: $2', 'Jan 2: –', 'Third: $8']);
    expect(container.querySelector('[data-jk-part="caption"]')).toHaveTextContent('Peak $8.');
  });
  it('series draws the plan in the plan colour and names both lines', () => {
    const { container } = show(SAMPLES.series);
    // its own legend sits above the plot, and the plot is the part that fills the height
    expect(
      within(container.querySelector('[data-jk-part="legend"]') as HTMLElement).getAllByRole('listitem'),
    ).toHaveLength(2);
    expect(container.querySelector('[data-jk-part="plot"]')!.className).toContain('flex-1');
    expect(container.querySelector('[data-jk="exec-series"]')!.className).toContain('h-full');
    expect(container.querySelector('[data-jk="line-chart"], .jk-chart')).not.toBeNull();
    expect(container.innerHTML).toContain('var(--viz-plan)');
    expect(container).toHaveTextContent('Booked');
    expect(container).toHaveTextContent('Plan');
  });
  it('series survives an empty and an all-missing series', () => {
    const { container, rerender } = show({ kind: 'series', series: [], unit: 'money', x: [] });
    expect(container.querySelector('[data-state="empty"]')).not.toBeNull();
    rerender(
      <ExecDisplay
        title="Card"
        now={NOW}
        view={{ kind: 'series', series: [{ label: 'A', values: [null, null] }], unit: 'money', x: [1, 2] }}
      />,
    );
    expect(container.querySelector('[data-state="empty"]')).not.toBeNull();
    rerender(
      <ExecDisplay
        title="Card"
        now={NOW}
        view={{
          kind: 'series',
          series: [{ label: 'A', values: [0, -40_000, null, 1_200_000] }],
          unit: 'money',
          x: [1, 2, 3, 4].map((d) => d * DAY),
        }}
      />,
    );
    expect(container.querySelector('[data-state="ready"]')).not.toBeNull();
  });
  it('thumbs draws a tile per item and stops at fifty', () => {
    const { rerender } = show(SAMPLES.thumbs);
    expect(screen.getByRole('list', { name: 'Card' })).toHaveTextContent('Pricing page');
    rerender(
      <ExecDisplay
        title="Card"
        now={NOW}
        view={{ kind: 'thumbs', items: Array.from({ length: 70 }, (_, i) => ({ id: `t${i}`, title: `Shot ${i}` })) }}
      />,
    );
    expect(within(screen.getByRole('list', { name: 'Card' })).getAllByRole('listitem')).toHaveLength(MAX_ROWS);
  });
});

describe('stacked', () => {
  it('draws each bar on one scale with its total, tick, legend and a spoken breakdown', () => {
    const { container } = show(SAMPLES.stacked);
    const bars = screen.getAllByRole('progressbar');
    expect(bars).toHaveLength(2);
    expect(bars[0]).toHaveAttribute('aria-valuetext', 'AI inference $89K, Cloud $59K');
    expect(bars[0]).toHaveAttribute('aria-valuemax', bars[1]!.getAttribute('aria-valuemax')!);
    expect(container).toHaveTextContent('This month$148K');
    expect(container.querySelectorAll('[data-jk-part="marker"]')).toHaveLength(1);
    const fills = [...container.querySelectorAll('[data-jk-part="fill"]')] as HTMLElement[];
    expect(fills[0]!.style.background).toBe('var(--viz-1)');
    expect(fills[1]!.style.background).toBe('var(--viz-muted)');
    expect(
      within(container.querySelector('[data-jk-part="legend"]') as HTMLElement).getAllByRole('listitem'),
    ).toHaveLength(2);
  });
  it('survives all zeros and negatives', () => {
    const { container } = show({
      kind: 'stacked',
      bars: [
        { label: LONG, values: [0, 0] },
        { label: 'Neg', values: [-500, 12] },
      ],
      legend: [{ label: 'A' }, { label: 'B' }],
      unit: 'money',
    });
    expect(container.querySelectorAll('[data-jk-part="fill"]')).toHaveLength(1);
    expect(container).toHaveTextContent('$0');
    expect(screen.getByTitle(LONG)).toBeInTheDocument();
  });
});

describe('table', () => {
  it('formats cells, right-aligns numbers and bolds a judged cell in its ink', () => {
    show(SAMPLES.table);
    const table = screen.getByRole('table', { name: 'Card' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Customer', 'Overdue', 'Late']);
    const cells = within(table).getAllByRole('cell');
    expect(cells.map((c) => c.textContent)).toEqual(['Halcyon Press', '$64K', '60 d']);
    expect(cells[1]!.firstElementChild!.className).toContain('text-right');
    expect(cells[1]!.firstElementChild).toHaveAttribute('title', '$64,000');
    expect(cells[2]!.firstElementChild!.className).toContain('text-state-crit-ink');
  });
  it('holds fifty rows, missing values and dates', () => {
    show({
      kind: 'table',
      columns: [{ label: 'A' }, { label: 'B', align: 'end' }],
      rows: Array.from({ length: 50 }, (_, i) => [
        `${LONG} ${i}`,
        i === 0 ? money(null) : { value: Date.UTC(2026, 0, 16, 20), unit: 'date' as const },
      ]),
    });
    const body = screen.getAllByRole('row');
    expect(body.length).toBeGreaterThanOrEqual(50);
    expect(screen.getAllByRole('cell')[1]).toHaveTextContent('–');
    expect(screen.getAllByRole('cell')[3]).toHaveTextContent('Jan 16');
  });
});

describe('agenda', () => {
  it('heads each block with its date or label, marks today, and says when a block is empty', () => {
    const { container } = show(SAMPLES.agenda);
    const blocks = container.querySelectorAll('[data-jk-part="block"]');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toHaveAttribute('data-today');
    expect(blocks[0]).toHaveTextContent('Thu, Jan 15');
    expect(blocks[0]).toHaveTextContent('today');
    expect(blocks[0]).toHaveTextContent('Collect the invoice');
    expect(blocks[0]).toHaveTextContent('$64K');
    expect(blocks[1]).toHaveTextContent('Later');
    expect(blocks[1]).toHaveTextContent('Nothing here');
  });
});

describe('split', () => {
  it('draws two parts, each its own size container', () => {
    const { container } = show(SAMPLES.split);
    const split = container.querySelector('[data-jk="exec-split"]')!;
    expect(split).toHaveAttribute('data-parts', '2');
    expect(split.querySelectorAll(':scope > [data-jk="exec-view"]')).toHaveLength(2);
    expect(container).toHaveTextContent('A month ago');
    expect(container).toHaveTextContent('$658K');
  });
  it('draws at most two parts and never a split inside a split', () => {
    const stat: ExecView = { kind: 'stat', value: money(1), label: 'S' };
    const { container } = show({ kind: 'split', parts: [{ kind: 'split', parts: [stat] }, stat, stat, stat] });
    const split = container.querySelector('[data-jk="exec-split"]')!;
    expect(container.querySelectorAll('[data-jk="exec-split"]')).toHaveLength(1);
    expect(split.querySelectorAll(':scope > [data-jk="exec-view"]')).toHaveLength(2);
  });
});

describe('options added after the persona cards (JK-74 to JK-76)', () => {
  it('ranked and people: a summary sentence, which is the answer when there are no rows', () => {
    const { container, rerender } = show({ kind: 'ranked', rows: [], summary: 'Nothing is late.' });
    expect(container.querySelector('[data-jk-part="summary"]')).toHaveTextContent('Nothing is late.');
    expect(screen.queryByRole('list')).toBeNull();
    expect(isEmptyView({ kind: 'ranked', rows: [], summary: 'Nothing is late.' })).toBe(false);
    expect(isEmptyView({ kind: 'ranked', rows: [] })).toBe(true);
    rerender(
      <ExecDisplay
        title="Card"
        now={NOW}
        view={{ kind: 'people', rows: [], summary: say`Everyone met their manager in the last ${days(14)}.` }}
      />,
    );
    expect(container.querySelector('[data-jk-part="summary"]')).toHaveTextContent(
      'Everyone met their manager in the last 14 d.',
    );
    expect(isEmptyView({ kind: 'people', rows: [], summary: 'x' })).toBe(false);
    expect(checkView({ kind: 'people', rows: [], summary: 'Fine.' })).toEqual([]);
  });
  it('table: a cell holds a rich value, and a low-priority column is left out, never clipped, when the card is narrow', () => {
    const view: ExecViewOf<'table'> = {
      kind: 'table',
      columns: [
        { label: 'Deal' },
        { label: 'Owner', priority: 3 },
        { label: 'Value', align: 'end' },
        { label: 'Stage', priority: 2 },
      ],
      rows: [
        [
          'Harborline Freight',
          'Mariana Okafor-Lindqvist',
          money(186_000),
          { text: say`Quiet ${days(25)}`, tone: 'warn' },
        ],
      ],
    };
    expect(checkView(view)).toEqual([]);
    expect(execTableColumns(view, 1000)).toEqual([0, 1, 2, 3]);
    // the owner (3) goes first, then the stage (2); the deal and its value always stay
    expect(execTableColumns(view, 260)).toEqual([0, 2, 3]);
    expect(execTableColumns(view, 150)).toEqual([0, 2]);
    expect(execTableColumns(view, 10)).toEqual([0, 2]);
    show(view);
    // without a measured width (tests, the server) every column shows
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Deal', 'Owner', 'Value', 'Stage']);
    expect(screen.getAllByRole('cell')[3]).toHaveTextContent('Quiet 25 d');
    expect(checkView({ ...view, columns: [{ label: 'X', priority: 4 as 1 }], rows: [] })).toEqual([
      'view.columns[0].priority: 1, 2 or 3',
    ]);
  });
  it('thumbs: a hero layout puts the first one large, and a badge is typed with its tone', () => {
    const { container } = show({
      kind: 'thumbs',
      layout: 'hero',
      items: [
        { id: 'a', title: 'Wordmark', badge: { label: say`${days(5)}`, tone: 'crit' } },
        { id: 'b', title: 'Pricing page', badge: { label: 'Today' } },
      ],
    });
    expect(container.querySelector('[data-jk="thumb-grid"]')).toHaveAttribute('data-layout', 'hero');
    const badges = [...container.querySelectorAll('[data-jk-part="badge"]')];
    expect(badges.map((b) => b.textContent)).toEqual(['5 d', 'Today']);
    expect(badges[0]!.className).toContain('crit');
    expect(checkView({ kind: 'thumbs', items: [{ id: 'a', title: 'A', badge: '4 d' as never }] })).toEqual([
      'view.items[0].badge: { label, tone }',
    ]);
  });
  it('series: the value axis starts at zero by default, and fits the data when asked', () => {
    const base: ExecViewOf<'series'> = {
      kind: 'series',
      unit: 'count',
      x: [0, 1, 2, 3].map((i) => NOW - (3 - i) * 7 * DAY),
      series: [{ label: 'Weekly actives', values: [4120, 4180, 4210, 3600], partial: true }],
    };
    const ticks = (v: ExecView) => {
      const { container, unmount } = show(v);
      const out = [...container.querySelectorAll('svg text')].map((t) => t.textContent);
      unmount();
      return out;
    };
    expect(ticks(base)).toContain('0');
    const fit = ticks({ ...base, yDomain: 'fit' });
    expect(fit).not.toContain('0');
    expect(checkView({ ...base, yDomain: 'fit' })).toEqual([]);
    expect(checkView({ ...base, yDomain: 'log' as never })).toEqual(['view.yDomain: "zero" or "fit"']);
    expect(fitTicks(3600, 4210)[0]).toBeGreaterThan(0);
    expect(fitTicks(3600, 4210)[0]).toBeLessThanOrEqual(3600);
  });
  it('heat: a cell can carry its own unit or a word, and a strip shades by its own range', () => {
    const { container } = show({
      kind: 'heat',
      scale: 'sequential',
      cells: [
        { label: 'Deals', value: 3 },
        { label: 'At stake', value: 4, text: say`${money(84_000)}` },
        { label: 'Days quiet', value: 5 },
      ],
    });
    const cells = [...container.querySelectorAll('[data-jk-part="cell"]')] as HTMLElement[];
    expect(cells[1]).toHaveAttribute('aria-label', 'At stake: $84K');
    expect(cells.map((c) => c.style.background)).toEqual(['var(--heat-1)', 'var(--heat-3)', 'var(--heat-5)']);
    expect(container.querySelector('[data-jk="heat-strip"]')).toHaveAttribute('data-values', 'auto');
  });
  it('format: minutes, and the same local day in a zone', () => {
    expect(fmt(minutes(47))).toBe('47 min');
    const la = 'America/Los_Angeles';
    // 11 pm and 1 am Pacific are different days, though both are January 15 in UTC
    const a = Date.UTC(2026, 0, 15, 7);
    const b = Date.UTC(2026, 0, 15, 9);
    expect(sameLocalDay(a, b, la)).toBe(false);
    expect(sameLocalDay(a, b, 'UTC')).toBe(true);
    expect(localDayStart(b, la)).toBe(Date.UTC(2026, 0, 15, 8));
  });
});
