import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { LineChart } from 'jody-kit/charts';
import { lineData } from './_data';

const one = lineData(1, 14);
const three = lineData(3, 14);

const meta = {
  title: 'Charts/LineChart',
  component: LineChart,
  args: { label: 'Revenue by day', title: 'Revenue by day', x: one.x, series: one.series, grain: 'day', unit: 'money' },
  decorators: [
    (S) => (
      <div className="w-[568px]">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Port of VizCard `LineChart` (168 high, gutter 50, nice ticks, faint area, dashed so-far segment) with several series, legend, tooltip, keyboard and a data table. Width follows the container unless `width` is set.',
      },
    },
  },
} satisfies Meta<typeof LineChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SingleSeries: Story = {};
export const MultiSeries: Story = { args: { x: three.x, series: three.series, title: 'Three series' } };
export const DirectLabelsAndPatterns: Story = {
  args: { x: three.x, series: three.series, directLabels: true, patterns: true, legend: false },
};
export const Partial: Story = { args: { series: [{ ...one.series[0]!, partial: true }] } };
export const TimeScale: Story = {
  args: {
    x: [one.x[0]!, one.x[1]!, one.x[2]!, one.x[8]!, one.x[13]!],
    series: [{ label: 'Revenue', values: [10, 14, 12, 30, 28] }],
    xScale: 'time',
  },
};
export const Negative: Story = {
  args: { series: [{ label: 'Net', values: [-30, 20, -10, 50, 0, 10, -20, 15, 5, -8, 12, 40, 22, 30] }] },
};
export const Empty: Story = { args: { x: [], series: [] } };
export const Loading: Story = { args: { loading: true } };
export const Dark: Story = { args: { x: three.x, series: three.series }, globals: { theme: 'dark' } };
export const DarkPatterns: Story = {
  args: { x: three.x, series: three.series, patterns: true },
  globals: { theme: 'dark' },
};
export const Narrow220: Story = {
  args: { x: three.x, series: three.series },
  decorators: [
    (S) => (
      <div className="w-[220px]">
        <S />
      </div>
    ),
  ],
};
export const Wide800: Story = {
  args: { x: three.x, series: three.series },
  decorators: [
    (S) => (
      <div className="w-[800px]">
        <S />
      </div>
    ),
  ],
};
export const GermanLocale: Story = {
  args: {
    locale: 'de-DE',
    unit: 'count',
    series: [{ label: 'Sessions', values: one.series[0]!.values.map((v) => (v ?? 0) * 100) }],
  },
};
export const WithTable: Story = {
  args: {
    showTable: true,
    x: three.x.slice(0, 5),
    series: three.series.map((s) => ({ ...s, values: s.values.slice(0, 5) })),
  },
};

export const KeyboardTooltip: Story = {
  args: { x: three.x, series: three.series },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.tab();
    const stop = c.getByRole('group', { name: /Revenue by day/ });
    await expect(stop).toHaveFocus();
    const tip = () => canvasElement.querySelector('[data-jk="chart-tooltip"]');
    await waitFor(() => expect(tip()).toHaveTextContent('Jan 5'));
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await waitFor(() => expect(tip()).toHaveTextContent('Jan 7'));
    await userEvent.keyboard('{End}');
    await waitFor(() => expect(tip()).toHaveTextContent('Jan 18'));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(tip()).toBeNull());
  },
};

export const LegendToggle: Story = {
  args: { x: three.x, series: three.series },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const btn = c.getByRole('button', { name: /Signups/ });
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(btn);
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await expect(canvasElement.querySelectorAll('[data-jk-part="series"]')).toHaveLength(2);
  },
};
