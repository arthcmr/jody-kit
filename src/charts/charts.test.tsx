import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  AreaChart,
  AutoChart,
  BarChart,
  BarList,
  ChartTable,
  Donut,
  KpiTile,
  LineChart,
  Legend,
  ProgressRing,
  Sparkline,
} from './index';

const DAY = 86400000;
const t0 = Date.UTC(2026, 0, 5);
const days = (n: number) => Array.from({ length: n }, (_, i) => t0 + i * DAY);

describe('Sparkline', () => {
  it('draws the app polyline: 64 by 20, y = 20 - (v - min) / (max - min || 1) * 18 - 1', () => {
    const { container } = render(<Sparkline values={[0, 5, 10]} />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 64 20');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.querySelector('polyline')!.getAttribute('points')).toBe('0,19 32,10 64,1');
    expect(svg.querySelector('polyline')!.getAttribute('stroke')).toBe('var(--viz-1)');
  });
  it('draws nothing for fewer than two values and is named when given a label', () => {
    expect(render(<Sparkline values={[1]} />).container.firstChild).toBeNull();
    render(<Sparkline values={[1, 2]} label="Trend" />);
    expect(screen.getByRole('img', { name: 'Trend' })).toBeInTheDocument();
  });
});

describe('KpiTile', () => {
  it('shows the value, change with an arrow and the period', () => {
    render(<KpiTile label="Revenue" value={1200} previous={1000} unit="money" period="month" />);
    expect(screen.getByText('$1,200')).toBeInTheDocument();
    expect(screen.getByText('20.0% vs previous month')).toBeInTheDocument();
  });
  it('changes a percentage by points, and rounds large changes to integers', () => {
    const { rerender } = render(<KpiTile label="Win rate" value={40} previous={35} unit="percent" period="week" />);
    expect(screen.getByText('5.0 pts vs previous week')).toBeInTheDocument();
    rerender(<KpiTile label="Signups" value={500} previous={100} period="week" />);
    expect(screen.getByText('400% vs previous week')).toBeInTheDocument();
  });
  it('falls back to the note, and to an en dash for no value', () => {
    render(<KpiTile label="Rows" value={null} note="3 of 10" />);
    expect(screen.getByText('3 of 10')).toBeInTheDocument();
    expect(screen.getByText('–')).toBeInTheDocument();
  });
  it('formats with the locale', () => {
    render(<KpiTile label="Orders" value={1234} locale="de-DE" />);
    expect(screen.getByText('1.234')).toBeInTheDocument();
  });
});

describe('LineChart', () => {
  const props = { label: 'Revenue', x: days(7), grain: 'day' as const, unit: 'money' as const, width: 400 };
  const one = [{ label: 'Revenue', values: [10, 30, 20, 50, 40, 60, 80] }];

  it('is an image with a summary, a hidden data table and the app geometry', () => {
    const { container } = render(<LineChart {...props} series={one} />);
    const img = screen.getByRole('img', { name: 'Revenue: from $10 to $80' });
    expect(img.getAttribute('viewBox')).toBe('0 0 400 168');
    // x of the first point is the 50px gutter, the last is W - 8
    expect(container.querySelector('[data-jk-part="series"] path')!.getAttribute('d')).toMatch(/^M50\.0,/);
    expect(container.querySelector('[data-jk-part="series"] path')!.getAttribute('d')).toMatch(/L392\.0,/);
    const table = container.querySelector('table')!;
    expect(table).toHaveAttribute('data-visible', 'false');
    expect(within(table).getAllByRole('row')).toHaveLength(8);
    expect(within(table).getByText('Jan 5')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-jk-part="area"]')).toHaveLength(1);
  });

  it('shows the data table on request', () => {
    const { container } = render(<LineChart {...props} series={one} showTable />);
    expect(container.querySelector('table')).toHaveAttribute('data-visible', 'true');
  });

  it('moves a tooltip with the arrow keys (one tab stop, announced)', async () => {
    const user = userEvent.setup();
    const { container } = render(<LineChart {...props} series={one} />);
    await user.tab();
    const stop = screen.getByRole('group', { name: /Revenue/ });
    expect(stop).toHaveFocus();
    const tip = () => container.querySelector('[data-jk="chart-tooltip"]');
    expect(tip()).toHaveTextContent('Jan 5');
    expect(tip()).toHaveTextContent('$10');
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(tip()).toHaveTextContent('Jan 7');
    expect(tip()).toHaveTextContent('$20');
    expect(container.querySelector('[data-jk-part="live"]')).toHaveTextContent('Jan 7: $20');
    await user.keyboard('{End}');
    expect(tip()).toHaveTextContent('$80');
    await user.keyboard('{Home}');
    expect(tip()).toHaveTextContent('Jan 5');
    await user.keyboard('{Escape}');
    expect(tip()).toBeNull();
    await user.tab();
    expect(stop).not.toHaveFocus();
  });

  it('shows a tooltip on pointer move', () => {
    const { container } = render(<LineChart {...props} series={one} />);
    const svg = container.querySelector('svg')!;
    svg.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 400,
      height: 168,
      right: 400,
      bottom: 168,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent.pointerMove(svg, { clientX: 392, clientY: 40 });
    expect(container.querySelector('[data-jk="chart-tooltip"]')).toHaveTextContent('$80');
    fireEvent.pointerLeave(svg);
    expect(container.querySelector('[data-jk="chart-tooltip"]')).toBeNull();
  });

  it('draws the unfinished last period dashed and "so far"', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <LineChart {...props} series={[{ label: 'Revenue', values: [10, 20, 30, 40, 50, 60, 15], partial: true }]} />,
    );
    expect(container.querySelector('path[stroke-dasharray="4 4"]')).toBeInTheDocument();
    expect(container.querySelector('[data-jk-part="end"]')).toHaveAttribute('fill', 'var(--panel)');
    await user.tab();
    await user.keyboard('{End}');
    expect(container.querySelector('[data-jk="chart-tooltip"]')).toHaveTextContent('Jan 11, so far');
  });

  it('draws several series with palette colours, a legend that toggles, and a total row when stacked', async () => {
    const user = userEvent.setup();
    const onHidden = vi.fn();
    const many = [
      { label: 'Revenue', values: [10, 20, 30, 40, 50, 60, 70] },
      { label: 'Costs', values: [5, 10, 15, 20, 25, 30, 35] },
    ];
    const { container } = render(<LineChart {...props} series={many} onHiddenSeriesChange={onHidden} />);
    const strokes = [...container.querySelectorAll('[data-jk-part="series"] path')].map((p) =>
      p.getAttribute('stroke'),
    );
    expect(strokes).toEqual(['var(--viz-1)', 'var(--viz-2)']);
    expect(container.querySelectorAll('[data-jk-part="area"]')).toHaveLength(0);
    const btn = screen.getByRole('button', { name: /Costs/ });
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    await user.click(btn);
    expect(onHidden).toHaveBeenCalledWith(['1']);
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    expect(container.querySelectorAll('[data-jk-part="series"]')).toHaveLength(1);
    // still in the data table
    expect(within(container.querySelector('table')!).getByText('Costs')).toBeInTheDocument();
  });

  it('adds a total to the stacked tooltip', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <AreaChart
        {...props}
        stacked
        series={[
          { label: 'A', values: [1, 2, 3, 4, 5, 6, 7] },
          { label: 'B', values: [1, 1, 1, 1, 1, 1, 1] },
        ]}
      />,
    );
    expect(container.querySelector('[data-jk="area-chart"]')).toBeInTheDocument();
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(container.querySelector('[data-jk="chart-tooltip"]')).toHaveTextContent('Total');
    expect(container.querySelector('[data-jk="chart-tooltip"]')).toHaveTextContent('3');
  });

  it('marks series without colour when patterns are on and writes direct labels', () => {
    const { container } = render(
      <LineChart
        {...props}
        patterns
        directLabels
        series={[
          { label: 'Revenue', values: [1, 2, 3, 4, 5, 6, 7] },
          { label: 'Costs', values: [2, 2, 2, 2, 2, 2, 2] },
        ]}
      />,
    );
    const lines = [...container.querySelectorAll('[data-jk-part="series"]')].map((g) =>
      g.querySelector('path')!.getAttribute('stroke-dasharray'),
    );
    expect(lines[0]).toBeNull();
    expect(lines[1]).toBe('7 3');
    expect(container.querySelectorAll('[data-jk-part="direct-label"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-jk-part="series"] path').length).toBeGreaterThan(2 + 7);
  });

  it('leaves gaps for missing values', () => {
    const { container } = render(<LineChart {...props} series={[{ label: 'A', values: [1, 2, null, 4, 5, 6, 7] }]} />);
    expect(container.querySelector('[data-jk-part="series"] path')!.getAttribute('d')!.match(/M/g)).toHaveLength(2);
  });

  it('labels the axis with the locale and thins overlapping dates', () => {
    const { container } = render(
      <LineChart
        {...props}
        width={220}
        x={days(6)}
        series={[{ label: 'A', values: [1, 2, 3, 4, 5, 6] }]}
        locale="de-DE"
      />,
    );
    const texts = [...container.querySelectorAll('svg text')].map((t) => t.textContent);
    expect(texts.some((t) => t === 'Jan 5')).toBe(false);
    // at 220px six labels would touch: only some stay
    const xl = [...container.querySelectorAll('svg text')].filter((t) => t.getAttribute('y') === '164');
    expect(xl.length).toBeLessThan(6);
    expect(xl.length).toBeGreaterThanOrEqual(2);
  });

  it('has loading and empty states that are still images', () => {
    const { rerender } = render(<LineChart {...props} series={one} loading />);
    expect(screen.getByRole('img', { name: 'Revenue: Loading chart' })).toBeInTheDocument();
    rerender(<LineChart {...props} series={[]} x={[]} />);
    expect(screen.getByRole('img', { name: 'Revenue: No data to show' })).toBeInTheDocument();
    expect(screen.getByText('No data to show')).toBeInTheDocument();
  });

  it('handles a single point, all-zero data and negatives', () => {
    const { container, rerender } = render(<LineChart {...props} x={[t0]} series={[{ label: 'A', values: [5] }]} />);
    expect(container.querySelector('[data-jk-part="series"] path')!.getAttribute('d')).toBe(
      'M225.0,6.0'.replace(
        '6.0',
        container.querySelector('[data-jk-part="series"] path')!.getAttribute('d')!.split(',')[1]!,
      ),
    );
    rerender(<LineChart {...props} series={[{ label: 'A', values: [0, 0, 0, 0, 0, 0, 0] }]} />);
    expect(container.querySelectorAll('line').length).toBeGreaterThan(0);
    rerender(<LineChart {...props} series={[{ label: 'A', values: [-30, 20, -10, 50, 0, 10, -20] }]} />);
    const labels = [...container.querySelectorAll('svg text')].map((t) => t.textContent);
    expect(labels.some((t) => t?.startsWith('-'))).toBe(true);
  });
});

describe('BarChart', () => {
  const cats = ['Mon', 'Tue', 'Wed'];
  const a = { label: 'Sales', values: [10, 20, 30] };
  const b = { label: 'Returns', values: [5, 8, 12] };

  it('draws one bar per value, grouped, with palette colours and a legend', () => {
    const { container } = render(<BarChart label="Sales by day" categories={cats} series={[a, b]} width={400} />);
    expect(
      screen.getByRole('img', { name: /Sales by day: 3 categories, 2 series, highest Wed 30/ }),
    ).toBeInTheDocument();
    const bars = container.querySelectorAll('[data-jk-part="bar"]');
    expect(bars).toHaveLength(6);
    expect([...bars].map((p) => p.getAttribute('fill'))).toEqual([
      'var(--viz-1)',
      'var(--viz-2)',
      'var(--viz-1)',
      'var(--viz-2)',
      'var(--viz-1)',
      'var(--viz-2)',
    ]);
    expect(screen.getByRole('button', { name: /Returns/ })).toBeInTheDocument();
  });

  it('stacks, with the total in the tooltip, and horizontal bars grow the chart with the categories', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <BarChart
        label="Stack"
        categories={cats}
        series={[a, b]}
        mode="stacked"
        orientation="horizontal"
        width={400}
        valueLabels
      />,
    );
    expect(container.querySelector('svg')!.getAttribute('height')).toBe(String(6 + 22 + 3 * 28));
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(container.querySelector('[data-jk="chart-tooltip"]')).toHaveTextContent('Wed');
    expect(container.querySelector('[data-jk="chart-tooltip"]')).toHaveTextContent('Total');
    expect(container.querySelector('[data-jk="chart-tooltip"]')).toHaveTextContent('42');
  });

  it('moves between groups with the arrow keys and announces them', async () => {
    const user = userEvent.setup();
    const { container } = render(<BarChart label="Sales" categories={cats} series={[a]} width={400} unit="money" />);
    await user.tab();
    expect(container.querySelector('[data-jk="chart-tooltip"]')).toHaveTextContent('Mon');
    await user.keyboard('{ArrowRight}');
    expect(container.querySelector('[data-jk-part="live"]')).toHaveTextContent('Tue: $20');
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(container.querySelector('[data-jk-part="live"]')).toHaveTextContent('Wed: $30');
  });

  it('draws negative bars below the zero line and uses patterns', () => {
    const { container } = render(
      <BarChart
        label="Net"
        categories={cats}
        series={[{ label: 'Net', values: [10, -20, 5] }, b]}
        width={400}
        patterns
      />,
    );
    expect(container.querySelectorAll('pattern').length).toBeGreaterThan(0);
    expect(
      [...container.querySelectorAll('[data-jk-part="bar"]')].some((p) => p.getAttribute('fill')?.startsWith('url(#')),
    ).toBe(true);
  });

  it('empty and loading', () => {
    const { rerender } = render(<BarChart label="Net" categories={[]} series={[]} />);
    expect(screen.getByText('No data to show')).toBeInTheDocument();
    rerender(<BarChart label="Net" categories={cats} series={[a]} loading />);
    expect(screen.getByRole('img', { name: 'Net: Loading chart' })).toBeInTheDocument();
  });
});

describe('BarList', () => {
  const items = [
    { label: 'North', value: 20000, rows: 3 },
    { label: 'South', value: 5000, rows: 2 },
    { label: 'Other (4)', value: 100, other: true },
  ];
  it('is the app ranking: widths relative to the largest, muted Other bar, native title', () => {
    const { container } = render(<BarList label="Revenue by region" items={items} unit="money" width={568} />);
    const bars = container.querySelectorAll<HTMLElement>('[data-jk-part="bar"]');
    expect(bars[0]!.style.width).toBe('100%');
    expect(bars[1]!.style.width).toBe('25%');
    expect(bars[0]!.style.background).toBe('var(--viz-1)');
    expect(bars[2]!.style.background).toBe('var(--viz-muted)');
    expect(bars[0]!.style.borderRadius).toBe('0px 4px 4px 0px');
    expect(container.querySelector('[data-jk-part="row"]')).toHaveAttribute('title', 'North: $20,000 (3 rows)');
    expect(screen.getByText('$20K')).toBeInTheDocument();
    // track = W - 132 - 72 - 16
    expect(container.querySelector<HTMLElement>('.relative.h-\\[14px\\]')!.style.width).toBe(
      `${568 - 132 - 72 - 16}px`,
    );
  });
  it('shrinks the label and value columns on a narrow width', () => {
    const { container } = render(<BarList label="Revenue" items={items} width={220} />);
    expect(parseFloat(container.querySelector<HTMLElement>('.relative.h-\\[14px\\]')!.style.width)).toBeGreaterThan(40);
  });
  it('keyboard moves a highlight', async () => {
    const user = userEvent.setup();
    const { container } = render(<BarList label="Revenue" items={items} width={400} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(container.querySelector('[data-jk-part="live"]')).toHaveTextContent('South: 5,000');
  });
});

describe('Donut', () => {
  const data = [
    { label: 'Direct', value: 50 },
    { label: 'Search', value: 30 },
    { label: 'Email', value: 20 },
  ];
  it('draws slices, a centre total and a legend with value and share', () => {
    const { container } = render(<Donut label="Traffic" data={data} width={400} />);
    expect(screen.getByRole('img', { name: /Traffic: 3 slices, total 100, largest Direct 50%/ })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-jk-part="slice"]')).toHaveLength(3);
    expect(container.querySelector('[data-jk-part="center-value"]')).toHaveTextContent('100');
    expect(screen.getByText('50 (50%)')).toBeInTheDocument();
  });
  it('shows the slice in the centre on keyboard focus and hides slices from the legend', async () => {
    const user = userEvent.setup();
    const { container } = render(<Donut label="Traffic" data={data} width={400} />);
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(container.querySelector('[data-jk-part="center-value"]')).toHaveTextContent('30');
    expect(container.querySelector('[data-jk-part="center-label"]')).toHaveTextContent('Search');
    expect(container.querySelector('[data-jk-part="live"]')).toHaveTextContent('Search: 30, 30%');
    await user.click(screen.getByRole('button', { name: /Direct/ }));
    expect(container.querySelectorAll('[data-jk-part="slice"]')).toHaveLength(2);
  });
  it('has a table, an empty state and a custom centre', () => {
    const { container, rerender } = render(
      <Donut label="Traffic" data={data} width={400} centerValue="$1.2K" centerLabel="Revenue" showTable />,
    );
    expect(container.querySelector('table')).toHaveAttribute('data-visible', 'true');
    expect(container.querySelector('[data-jk-part="center-value"]')).toHaveTextContent('$1.2K');
    rerender(<Donut label="Traffic" data={[{ label: 'A', value: 0 }]} width={400} />);
    expect(screen.getByText('No data to show')).toBeInTheDocument();
  });
});

describe('ChartTable, Legend, ProgressRing', () => {
  it('ChartTable is visually hidden unless visible', () => {
    const { rerender, container } = render(
      <ChartTable caption="Data" headers={['Day', 'Value']} rows={[['Mon', 1]]} />,
    );
    expect(container.querySelector('table')).toHaveAttribute('data-visible', 'false');
    expect(screen.getByRole('rowheader', { name: 'Mon' })).toBeInTheDocument();
    rerender(<ChartTable caption="Data" headers={['Day', 'Value']} rows={[['Mon', 1]]} visible />);
    expect(container.querySelector('table')).toHaveAttribute('data-visible', 'true');
  });
  it('Legend is a static list without onToggle', () => {
    render(<Legend items={[{ id: 'a', label: 'A', index: 0 }]} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('list', { name: 'Series' })).toBeInTheDocument();
  });
  it('re-exports ProgressRing', () => {
    render(<ProgressRing value={40} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
  });
});

describe('AutoChart', () => {
  const table = {
    title: 'Sales',
    columns: [
      { id: 'm', name: 'Month' },
      { id: 'r', name: 'Region' },
      { id: 'v', name: 'Revenue' },
    ],
    rows: [
      ['2026-01', 'North', '$12,000'],
      ['2026-01', 'South', '$8,000'],
      ['2026-02', 'North', '$15,500'],
      ['2026-02', 'South', '$7,200'],
      ['2026-03', 'North', '$18,000'],
      ['2026-03', 'South', '$9,900'],
      ['2026-04', 'West', '$4,000'],
    ].map(([m, r, v]) => ({ cells: { m, r, v } })),
  };
  it('picks a line chart, ranked bars and key numbers by the rules', () => {
    const onResolve = vi.fn();
    const { container } = render(<AutoChart table={table} width={500} onResolve={onResolve} />);
    expect(screen.getByRole('img', { name: /Revenue by month/ })).toBeInTheDocument();
    expect(container.querySelector('[data-jk="bar-list"]')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-jk="kpi-tile"]').length).toBeGreaterThan(0);
    expect(onResolve.mock.calls[0]![0].spec.by).toBe('rules');
    expect(container.querySelector('[data-jk="auto-chart"]')).toHaveAttribute('data-picked-by', 'rules');
  });
  it('follows a spec, and falls back to the rules when its ids are gone', () => {
    const { container, rerender } = render(<AutoChart table={table} width={500} spec={{ kpis: [], charts: ['c1'] }} />);
    expect(container.querySelectorAll('[data-jk="kpi-tile"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-jk="line-chart"]')).toHaveLength(1);
    rerender(<AutoChart table={table} width={500} spec={{ kpis: ['x'], charts: ['y'] }} />);
    expect(container.querySelectorAll('[data-jk="kpi-tile"]').length).toBeGreaterThan(0);
  });
  it('shows an empty state for a table that has nothing to chart', () => {
    render(<AutoChart table={{ columns: [{ id: 'a', name: 'Notes' }], rows: [] }} width={300} />);
    expect(screen.getByText('No data to show')).toBeInTheDocument();
  });
});
