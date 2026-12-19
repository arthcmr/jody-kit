// DeltaChip, Funnel, HeatStrip and StatusTimeline: the chart-like parts added for the executive cards.
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DeltaChip, readDelta } from './DeltaChip';
import { Funnel } from './Funnel';
import { HeatStrip } from './HeatStrip';
import { StatusTimeline, timelineTicks } from './StatusTimeline';

describe('DeltaChip', () => {
  const draw = (value: number, goodWhen?: 'up' | 'down') => {
    const { container, unmount } = render(<DeltaChip value={value} unit="months" goodWhen={goodWhen} />);
    const chip = container.firstElementChild!;
    const out = {
      dir: chip.getAttribute('data-dir'),
      tone: chip.getAttribute('data-tone'),
      size: container.querySelector('[data-jk-part="size"]')?.textContent,
      arrow: container.querySelector('svg')!.getAttribute('class') ?? '',
      said: chip.textContent,
      ink: container.querySelector('[data-jk-part="change"]')!.className,
    };
    unmount();
    return out;
  };

  // the four combinations: the arrow, the sign and the colour all come from the one signed number
  it.each([
    { value: 2.4, goodWhen: 'up', dir: 'up', size: '+2.4 mo', tone: 'good', arrow: 'arrow-up-right', word: 'up' },
    { value: 2.4, goodWhen: 'down', dir: 'up', size: '+2.4 mo', tone: 'crit', arrow: 'arrow-up-right', word: 'up' },
    {
      value: -2.4,
      goodWhen: 'up',
      dir: 'down',
      size: '-2.4 mo',
      tone: 'crit',
      arrow: 'arrow-down-right',
      word: 'down',
    },
    {
      value: -2.4,
      goodWhen: 'down',
      dir: 'down',
      size: '-2.4 mo',
      tone: 'good',
      arrow: 'arrow-down-right',
      word: 'down',
    },
  ] as const)(
    '$value with good $goodWhen: $arrow, "$size", $tone',
    ({ value, goodWhen, dir, size, tone, arrow, word }) => {
      const got = draw(value, goodWhen);
      expect(got.dir).toBe(dir);
      expect(got.size).toBe(size);
      expect(got.tone).toBe(tone);
      expect(got.arrow).toContain(arrow);
      expect(got.said).toBe(`${word} ${size}`);
      expect(got.ink).toContain(`text-state-${tone}-ink`);
      // and the reading itself, for anything else that needs to agree with the chip
      expect(readDelta(value, goodWhen)).toEqual({ dir, tone });
    },
  );

  it('a fall is never written with a plus, and a rise never with a minus, whatever is good', () => {
    for (const goodWhen of ['up', 'down', undefined] as const) {
      expect(draw(-0.1, goodWhen).size).toMatch(/^-/);
      expect(draw(-0.1, goodWhen).arrow).toContain('arrow-down-right');
      expect(draw(0.1, goodWhen).size).toMatch(/^\+/);
      expect(draw(0.1, goodWhen).arrow).toContain('arrow-up-right');
    }
  });

  it('is neutral without goodWhen and for no change', () => {
    expect(draw(12)).toMatchObject({ dir: 'up', tone: 'neutral', size: '+12 mo' });
    expect(draw(-12)).toMatchObject({ dir: 'down', tone: 'neutral', size: '-12 mo' });
    const { container } = render(<DeltaChip value={0} unit="percent" goodWhen="up" />);
    expect(container.firstElementChild).toHaveAttribute('data-dir', 'flat');
    expect(container.firstElementChild).toHaveAttribute('data-tone', 'neutral');
    expect(container.firstElementChild).toHaveTextContent('no change');
    expect(container.querySelector('[data-jk-part="size"]')).toBeNull();
    expect(readDelta(0, 'down')).toEqual({ dir: 'flat', tone: 'neutral' });
  });

  it('writes what it is compared with, money and points, follows the locale and takes its words from labels', () => {
    const { container, rerender } = render(
      <DeltaChip value={-11000} unit="money" goodWhen="down" label="vs last week" />,
    );
    expect(container.firstElementChild).toHaveTextContent('down -$11Kvs last week');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    rerender(<DeltaChip value={2.5} unit="percent" points />);
    expect(container.firstElementChild).toHaveTextContent('+2.5 pts');
    rerender(<DeltaChip value={1234.5} locale="de-DE" labels={{ up: 'hoch' }} />);
    expect(container.firstElementChild).toHaveTextContent('hoch +1.235');
  });

  it('renders nothing for a missing change; plain has no pill', () => {
    const { container, rerender } = render(<DeltaChip value={null} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<DeltaChip value={Number.NaN} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<DeltaChip value={3} variant="plain" />);
    expect(container.querySelector('[data-jk-part="change"]')!.className).not.toContain('rounded-full');
  });
});

describe('Funnel', () => {
  const stages = [
    { label: 'Visitors', value: 1000, previous: 900 },
    { label: 'Leads', value: 250, previous: 300 },
    { label: 'Customers', value: 0 },
  ];
  it('lists the stages with their values, the share that continued and the change', () => {
    render(<Funnel label="Weekly funnel" stages={stages} />);
    const list = screen.getByRole('list', { name: 'Weekly funnel' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Visitors');
    expect(items[0]).toHaveTextContent('1,000');
    expect(items[1]).toHaveTextContent('25% continue');
    expect(items[1]).toHaveTextContent('down -50');
    expect(items[2]).toHaveTextContent('0% continue');
    expect(items[0]!.querySelector('[data-jk-part="step"]')).toBeNull();
  });
  it('bars narrow with the value and never vanish', () => {
    const { container } = render(<Funnel label="F" stages={stages} />);
    const widths = [...container.querySelectorAll('[data-jk-part="bar"]')].map((b) => (b as HTMLElement).style.width);
    expect(widths).toEqual(['100%', '25%', '1.5%']);
  });
  it('survives one stage, a stage after zero, negatives and no stages', () => {
    const { container, rerender } = render(<Funnel label="F" stages={[{ label: 'Only', value: 5 }]} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    rerender(
      <Funnel
        label="F"
        stages={[
          { label: 'A', value: 0 },
          { label: 'B', value: -4 },
        ]}
      />,
    );
    expect(container).toHaveTextContent('B');
    expect(container.querySelector('[data-jk-part="step"]')).not.toHaveTextContent('%');
    rerender(<Funnel label="F" stages={[]} labels={{ empty: 'No funnel yet.' }} />);
    expect(container.firstElementChild).toHaveAttribute('data-state', 'empty');
    expect(container).toHaveTextContent('No funnel yet.');
  });
  it('takes its copy from labels', () => {
    render(<Funnel label="F" stages={stages} labels={{ step: (s) => `${s} go on` }} />);
    expect(screen.getByText('25% go on')).toBeInTheDocument();
  });
});

describe('HeatStrip', () => {
  const cells = [0, 5, 10, null].map((value, i) => ({ label: `Jan ${i + 1}`, value }));
  it('names every cell with its label and exact value, and shades by share of the largest', () => {
    render(<HeatStrip label="Incidents by day" cells={cells} />);
    const items = within(screen.getByRole('list', { name: 'Incidents by day' })).getAllByRole('listitem');
    expect(items.map((c) => c.getAttribute('aria-label'))).toEqual(['Jan 1: 0', 'Jan 2: 5', 'Jan 3: 10', 'Jan 4: –']);
    expect(items.map((c) => (c as HTMLElement).style.background)).toEqual([
      'var(--heat-1)',
      'var(--heat-3)',
      'var(--heat-5)',
      '',
    ]);
    expect(items[3]).toHaveAttribute('data-empty');
    expect(items[3]!.className).toContain('border-dashed');
  });
  it('shows a less-to-more legend for the sequential scale, with the top value', () => {
    const { container, rerender } = render(<HeatStrip label="H" cells={cells} unit="money" />);
    const legend = container.querySelector('[data-jk-part="legend"]')!;
    expect(legend).toHaveTextContent('Less');
    expect(legend).toHaveTextContent('More');
    expect(legend).toHaveTextContent('$10');
    rerender(<HeatStrip label="H" cells={cells} legend={false} />);
    expect(container.querySelector('[data-jk-part="legend"]')).toBeNull();
  });
  it('status scale colours by tone and can write values on the soft fill', () => {
    const { container } = render(
      <HeatStrip
        label="Ageing"
        scale="status"
        showValues
        unit="money"
        columns={2}
        rowLabels={['Halcyon', 'Orchard']}
        colLabels={['Under 30', 'Over 60']}
        cells={[
          { label: 'Under 30', value: 16000, tone: 'neutral' },
          { label: 'Over 60', value: 64000, tone: 'crit' },
          { label: 'Under 30', value: null },
          { label: 'Over 60', value: -5, tone: 'warn' },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-label', 'Halcyon, Over 60: $64,000');
    expect((items[1] as HTMLElement).style.background).toBe('var(--state-crit-soft)');
    expect((items[1] as HTMLElement).style.color).toBe('var(--state-crit-ink)');
    expect(items[1]).toHaveTextContent('$64K');
    expect(items[2]).toHaveAttribute('aria-label', 'Orchard, Under 30: –');
    expect(items[3]).toHaveTextContent('-$5');
    expect(container.querySelector('[data-jk-part="legend"]')).toBeNull();
    expect(container).toHaveTextContent('Halcyon');
  });
  it('shades by the data’s own range: a strip of close values is not all at the top', () => {
    const close = [5, 6, 6, 7].map((value, i) => ({ label: `Jan ${i + 5}`, value }));
    const { container, rerender } = render(<HeatStrip label="Waiting" cells={close} />);
    const bg = () =>
      [...container.querySelectorAll('[data-jk-part="cell"]')].map((c) => (c as HTMLElement).style.background);
    expect(bg()).toEqual(['var(--heat-1)', 'var(--heat-3)', 'var(--heat-3)', 'var(--heat-5)']);
    expect(container.querySelector('[data-jk-part="range"]')).toHaveTextContent('5 to 7');
    // an explicit domain from zero, when the distance from zero is the point
    rerender(<HeatStrip label="Waiting" cells={close} domain={[0, 10]} />);
    expect(bg()).toEqual(['var(--heat-3)', 'var(--heat-4)', 'var(--heat-4)', 'var(--heat-4)']);
    // all equal: the middle shade, not the top
    rerender(<HeatStrip label="Waiting" cells={close.map((c) => ({ ...c, value: 4 }))} />);
    expect(new Set(bg())).toEqual(new Set(['var(--heat-3)']));
  });
  it('writes values in the cells when asked, in the step’s own ink, and a cell’s own text in its unit', () => {
    const { container } = render(
      <HeatStrip
        label="Mixed"
        showValues="auto"
        cells={[
          { label: 'Deals', value: 3 },
          { label: 'At stake', value: 9, text: '$84K' },
        ]}
      />,
    );
    const cells = [...container.querySelectorAll('[data-jk-part="cell"]')] as HTMLElement[];
    expect(container.firstElementChild).toHaveAttribute('data-values', 'auto');
    expect(cells[0]).toHaveTextContent('3');
    expect(cells[0]!.style.color).toBe('var(--heat-ink-1)');
    expect(cells[1]).toHaveTextContent('$84K');
    expect(cells[1]).toHaveAttribute('aria-label', 'At stake: $84K');
    expect(cells[1]!.style.color).toBe('var(--heat-ink-5)');
  });
  it('survives no cells, all zeros and one cell', () => {
    const { container, rerender } = render(<HeatStrip label="H" cells={[]} />);
    expect(container.firstElementChild).toHaveAttribute('data-state', 'empty');
    rerender(
      <HeatStrip
        label="H"
        cells={[
          { label: 'a', value: 0 },
          { label: 'b', value: 0 },
        ]}
      />,
    );
    expect(screen.getAllByRole('listitem').map((c) => (c as HTMLElement).style.background)).toEqual([
      'var(--heat-1)',
      'var(--heat-1)',
    ]);
    rerender(<HeatStrip label="H" cells={[{ label: 'a', value: 3 }]} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });
});

describe('StatusTimeline', () => {
  const DAY = 86_400_000;
  const t0 = Date.UTC(2026, 0, 1, 20);
  const lanes = [
    {
      id: 'a',
      label: 'Single sign-on',
      sub: '62% done',
      bars: [{ start: t0, end: t0 + 10 * DAY, tone: 'crit' as const, progress: 0.5, label: 'late' }],
    },
    {
      id: 'b',
      label: 'Invoice',
      bars: [{ start: t0 + 5 * DAY, end: t0 + 5 * DAY, tone: 'warn' as const, label: 'due' }],
    },
    { id: 'c', label: 'Empty lane', bars: [] },
  ];
  const props = { label: 'Deliveries', start: t0, end: t0 + 20 * DAY, timeZone: 'UTC' };
  it('draws a lane per row, a bar by its dates and a point for a single day, each read out in words', () => {
    const { container } = render(<StatusTimeline {...props} lanes={lanes} today={t0 + 4 * DAY} />);
    const rows = within(screen.getByRole('list', { name: 'Deliveries' })).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    const bar = container.querySelector('[data-jk-part="bar"]') as HTMLElement;
    expect(bar.style.left).toBe('min(0%, 100% - 6px)');
    expect(bar.style.width).toBe('50%');
    expect(bar.style.minWidth).toBe('6px');
    expect(bar).toHaveAttribute('data-tone', 'crit');
    expect(bar).toHaveTextContent('Jan 1 to Jan 11, late');
    expect((bar.firstElementChild as HTMLElement).style.width).toBe('50%');
    const point = container.querySelector('[data-jk-part="point"]') as HTMLElement;
    expect(point.style.left).toBe('25%');
    expect(point).toHaveTextContent('Jan 6, due');
    // today is a marker on the axis, not a line of text under the lanes
    const axis = container.querySelector('[data-jk-part="axis"]')!;
    const todayLabel = axis.querySelector('[data-jk-part="today-label"]') as HTMLElement;
    expect(todayLabel).toHaveTextContent('Today');
    expect(todayLabel.style.left).toBe('20%');
    // marks on midnights a week apart (twenty days fit four marks at most); a date the today marker would run into
    // gives way to it
    const ticks = [...axis.querySelectorAll('[data-jk-part="tick"]')] as HTMLElement[];
    expect(ticks.map((t) => t.getAttribute('style'))).toHaveLength(3);
    expect(ticks.map((t) => t.textContent)).toEqual(['', '', 'Jan 16']);
  });
  it('clips bars to the axis and hides a today line outside it', () => {
    const { container } = render(
      <StatusTimeline
        {...props}
        today={t0 - DAY}
        lanes={[{ id: 'x', label: 'Long', bars: [{ start: t0 - 90 * DAY, end: t0 + 900 * DAY }] }]}
      />,
    );
    const bar = container.querySelector('[data-jk-part="bar"]') as HTMLElement;
    expect(bar.style.left).toBe('min(0%, 100% - 6px)');
    expect(bar.style.width).toBe('100%');
    expect(container.querySelector('[data-jk-part="today"]')).toBeNull();
  });
  it('shows only the done part inside the axis when a bar starts before it, and keeps a very short bar visible', () => {
    // 100 days long, 60% done: done to day 60 of its own span, which is day 50 of a 100-day axis starting at day 10
    const { container } = render(
      <StatusTimeline
        {...props}
        start={t0 + 10 * DAY}
        end={t0 + 110 * DAY}
        lanes={[
          { id: 'x', label: 'Started early', bars: [{ start: t0, end: t0 + 100 * DAY, progress: 0.6 }] },
          { id: 'y', label: 'An hour', bars: [{ start: t0 + 50 * DAY, end: t0 + 50 * DAY + 3_600_000 }] },
        ]}
      />,
    );
    const [early, short] = [...container.querySelectorAll('[data-jk-part="bar"]')] as HTMLElement[];
    // drawn from the axis start to day 90 of the axis: 90% wide; done to day 60 = 50 of the 90 shown
    expect(early!.style.width).toBe('90%');
    expect(parseFloat((early!.firstElementChild as HTMLElement).style.width)).toBeCloseTo((50 / 90) * 100, 3);
    expect(short!.style.minWidth).toBe('6px');
  });
  it('marks hours on an axis under two days, so a one-day axis never writes the same date twice', () => {
    const day = Date.UTC(2026, 0, 14, 8);
    const { container } = render(
      <StatusTimeline
        label="Today"
        start={day}
        end={day + 10 * 3_600_000}
        timeZone="America/Los_Angeles"
        lanes={[{ id: 'm', label: 'Staff meeting', bars: [{ start: day + 3_600_000, end: day + 2 * 3_600_000 }] }]}
      />,
    );
    const ticks = [...container.querySelectorAll('[data-jk-part="tick"]')].map((t) => t.textContent);
    // 8 UTC is midnight in Los Angeles: the first mark says the day, the rest the hour
    expect(ticks).toEqual(['Jan 14', '3 AM', '6 AM', '9 AM']);
    expect(new Set(ticks.filter(Boolean)).size).toBe(ticks.filter(Boolean).length);
    expect(container.querySelector('[data-jk-part="bar"]')).toHaveTextContent('Jan 14, 1:00 AM to Jan 14, 2:00 AM');
  });
  it('picks round marks for any span: hours, days, weeks, months', () => {
    const t = Date.UTC(2026, 0, 12, 8);
    expect(timelineTicks(t, t + 12 * 3_600_000, 4, 'America/Los_Angeles').unit).toBe('hour');
    expect(timelineTicks(t, t + 5 * DAY, 6, 'America/Los_Angeles')).toEqual({
      unit: 'day',
      at: [0, 1, 2, 3, 4].map((i) => t + i * DAY),
    });
    expect(timelineTicks(t, t + 60 * DAY, 4, 'UTC').unit).toBe('day');
    expect(timelineTicks(t, t + 400 * DAY, 4, 'UTC').unit).toBe('month');
  });
  it('writes months on a long axis, and is empty with no lanes or a backwards axis', () => {
    const { container, rerender } = render(<StatusTimeline {...props} end={t0 + 500 * DAY} lanes={lanes} />);
    expect(container.querySelector('[data-jk-part="tick"]')).toHaveTextContent('Jul 2026');
    rerender(<StatusTimeline {...props} lanes={[]} labels={{ empty: 'Nothing on the calendar.' }} />);
    expect(container).toHaveTextContent('Nothing on the calendar.');
    rerender(<StatusTimeline {...props} end={t0 - 1} lanes={lanes} />);
    expect(container.firstElementChild).toHaveAttribute('data-state', 'empty');
  });
  it('holds fifty lanes', () => {
    const many = Array.from({ length: 50 }, (_, i) => ({
      id: `l${i}`,
      label: `Lane ${i}`,
      bars: [{ start: t0 + i * DAY, end: t0 + (i + 2) * DAY }],
    }));
    render(<StatusTimeline {...props} lanes={many} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(50);
  });
});
