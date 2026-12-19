import type { Meta, StoryObj } from '@storybook/react-vite';
import { AreaChart } from 'jody-kit/charts';
import { lineData } from './_data';

const one = lineData(1, 14);
const three = lineData(3, 14);

const meta = {
  title: 'Charts/AreaChart',
  component: AreaChart,
  args: { label: 'Traffic', title: 'Traffic', x: one.x, series: one.series, grain: 'day' },
  decorators: [
    (S) => (
      <div className="w-[568px]">
        <S />
      </div>
    ),
  ],
} satisfies Meta<typeof AreaChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SingleSeries: Story = {};
export const Stacked: Story = { args: { x: three.x, series: three.series, stacked: true } };
export const StackedPatterns: Story = { args: { x: three.x, series: three.series, stacked: true, patterns: true } };
export const Overlapping: Story = { args: { x: three.x, series: three.series } };
export const Empty: Story = { args: { x: [], series: [] } };
export const Loading: Story = { args: { loading: true } };
export const Dark: Story = { args: { x: three.x, series: three.series, stacked: true }, globals: { theme: 'dark' } };
export const Narrow220: Story = {
  args: { x: three.x, series: three.series, stacked: true },
  decorators: [
    (S) => (
      <div className="w-[220px]">
        <S />
      </div>
    ),
  ],
};
export const Wide800: Story = {
  args: { x: three.x, series: three.series, stacked: true },
  decorators: [
    (S) => (
      <div className="w-[800px]">
        <S />
      </div>
    ),
  ],
};
