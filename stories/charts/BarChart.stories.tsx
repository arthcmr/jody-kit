import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { BarChart } from 'jody-kit/charts';
import { barData } from './_data';

const one = barData(1, 6);
const three = barData(3, 6);

const meta = {
  title: 'Charts/BarChart',
  component: BarChart,
  args: {
    label: 'Sales by region',
    title: 'Sales by region',
    categories: one.categories,
    series: one.series,
    unit: 'money',
  },
  decorators: [
    (S) => (
      <div className="w-[568px]">
        <S />
      </div>
    ),
  ],
} satisfies Meta<typeof BarChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Vertical: Story = {};
export const ValueLabels: Story = { args: { valueLabels: true } };
export const Grouped: Story = { args: { categories: three.categories, series: three.series } };
export const Stacked: Story = {
  args: { categories: three.categories, series: three.series, mode: 'stacked', valueLabels: true },
};
export const Horizontal: Story = { args: { orientation: 'horizontal', valueLabels: true } };
export const HorizontalGrouped: Story = {
  args: { orientation: 'horizontal', categories: three.categories, series: three.series },
};
export const HorizontalStacked: Story = {
  args: { orientation: 'horizontal', mode: 'stacked', categories: three.categories, series: three.series },
};
export const Negative: Story = {
  args: {
    categories: ['Q1', 'Q2', 'Q3', 'Q4'],
    series: [
      { label: 'Net', values: [30, -20, 15, -5] },
      { label: 'Plan', values: [10, 10, 10, 10] },
    ],
  },
};
export const Patterns: Story = { args: { categories: three.categories, series: three.series, patterns: true } };
export const Empty: Story = { args: { categories: [], series: [] } };
export const Loading: Story = { args: { loading: true } };
export const Dark: Story = { args: { categories: three.categories, series: three.series }, globals: { theme: 'dark' } };
export const DarkStackedPatterns: Story = {
  args: { categories: three.categories, series: three.series, mode: 'stacked', patterns: true },
  globals: { theme: 'dark' },
};
export const Narrow220: Story = {
  args: { categories: three.categories, series: three.series },
  decorators: [
    (S) => (
      <div className="w-[220px]">
        <S />
      </div>
    ),
  ],
};
export const NarrowHorizontal220: Story = {
  args: { orientation: 'horizontal', valueLabels: true },
  decorators: [
    (S) => (
      <div className="w-[220px]">
        <S />
      </div>
    ),
  ],
};
export const Wide800: Story = {
  args: { categories: three.categories, series: three.series },
  decorators: [
    (S) => (
      <div className="w-[800px]">
        <S />
      </div>
    ),
  ],
};

export const KeyboardTooltip: Story = {
  args: { categories: three.categories, series: three.series, mode: 'stacked' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.tab();
    await expect(c.getByRole('group', { name: /Sales by region/ })).toHaveFocus();
    const tip = () => canvasElement.querySelector('[data-jk="chart-tooltip"]');
    await waitFor(() => expect(tip()).toHaveTextContent('North'));
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => expect(tip()).toHaveTextContent('South'));
    await expect(tip()).toHaveTextContent('Total');
    await userEvent.keyboard('{End}');
    await waitFor(() => expect(tip()).toHaveTextContent('Online'));
  },
};
