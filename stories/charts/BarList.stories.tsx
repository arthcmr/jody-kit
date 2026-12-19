import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { BarList } from 'jody-kit/charts';

const items = [
  { label: 'North', value: 46000, rows: 12 },
  { label: 'South', value: 31000, rows: 9 },
  { label: 'West', value: 18500, rows: 5 },
  { label: 'Central', value: 9000, rows: 3 },
  { label: 'Other (3)', value: 2100, rows: 3, other: true },
];

const meta = {
  title: 'Charts/BarList',
  component: BarList,
  args: { label: 'Revenue by region', title: 'Revenue by region', items, unit: 'money' },
  decorators: [
    (S) => (
      <div className="w-[568px]">
        <S />
      </div>
    ),
  ],
  parameters: { docs: { description: { component: 'Port of VizCard ranking bars (HTML, not SVG).' } } },
} satisfies Meta<typeof BarList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { args: { items: [] } };
export const Loading: Story = { args: { loading: true } };
export const Dark: Story = { globals: { theme: 'dark' } };
export const Narrow220: Story = {
  decorators: [
    (S) => (
      <div className="w-[220px]">
        <S />
      </div>
    ),
  ],
};
export const Wide800: Story = {
  decorators: [
    (S) => (
      <div className="w-[800px]">
        <S />
      </div>
    ),
  ],
};
export const WithTable: Story = { args: { showTable: true } };
export const KeyboardHighlight: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('group', { name: /Revenue by region/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-jk-part="live"]')).toHaveTextContent('South: $31,000'),
    );
  },
};
