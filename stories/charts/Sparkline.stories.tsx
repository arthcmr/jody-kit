import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Sparkline } from 'jody-kit/charts';
import { lineData } from './_data';

const meta = {
  title: 'Charts/Sparkline',
  component: Sparkline,
  args: { values: lineData(1, 12).series[0]!.values as number[] },
  parameters: { docs: { description: { component: 'Port of VizCard `Spark`: 64 by 20, one polyline, no end dot.' } } },
} satisfies Meta<typeof Sparkline>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const svg = canvasElement.querySelector('svg')!;
    await expect(svg).toHaveAttribute('viewBox', '0 0 64 20');
  },
};
export const Flat: Story = { args: { values: [3, 3, 3, 3] } };
export const Large: Story = { args: { width: 160, height: 40, strokeWidth: 2 } };
export const Labelled: Story = {
  args: { label: 'Revenue, last 12 days' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: 'Revenue, last 12 days' })).toBeInTheDocument();
  },
};
export const Dark: Story = { globals: { theme: 'dark' } };
