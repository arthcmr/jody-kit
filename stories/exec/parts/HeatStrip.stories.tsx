import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { HeatStrip } from 'jody-kit/widgets';

const days = Array.from({ length: 28 }, (_, i) => ({
  label: `Jan ${i + 1}`,
  value: i === 12 ? 52_000 : i === 20 ? null : 2600 + ((i * 739) % 900),
}));

const meta = {
  title: 'Widgets/Exec/Parts/HeatStrip',
  component: HeatStrip,
  args: { label: 'Spend by day', cells: days, columns: 14, unit: 'money' },
  decorators: [
    (S) => (
      <div className="w-96">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Cells coloured by value on the sequential ramp (`--heat-1` to `--heat-5`), or by state on the status scale. Each cell is named with its label and exact value.',
      },
    },
  },
} satisfies Meta<typeof HeatStrip>;
export default meta;
type Story = StoryObj<typeof meta>;

const Grid = () => (
  <HeatStrip
    label="Overdue by customer and age"
    scale="status"
    showValues
    unit="money"
    columns={3}
    colLabels={['Under 30 days', '30 to 59 days', '60 days or more']}
    rowLabels={['Halcyon Press', 'Orchard Row', 'Birchwood Mutual']}
    cells={[
      { label: 'Under 30 days', value: null },
      { label: '30 to 59 days', value: null },
      { label: '60 days or more', value: 64_000, tone: 'crit' },
      { label: 'Under 30 days', value: 16_000 },
      { label: '30 to 59 days', value: 38_000, tone: 'warn' },
      { label: '60 days or more', value: null },
      { label: 'Under 30 days', value: 27_000, tone: 'good' },
      { label: '30 to 59 days', value: null },
      { label: '60 days or more', value: null },
    ]}
  />
);

export const Sequential: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('listitem')).toHaveLength(28);
    await expect(c.getByRole('listitem', { name: 'Jan 13: $52,000' })).toBeInTheDocument();
  },
};
export const SequentialDark: Story = { globals: { theme: 'dark' } };
export const StatusGrid: Story = { render: () => <Grid /> };
export const StatusGridDark: Story = { render: () => <Grid />, globals: { theme: 'dark' } };
/** One cell, all zeros, negatives and long row names, and no cells. */
export const Edge: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <HeatStrip label="One cell" cells={[{ label: 'Only day', value: 3 }]} />
      <HeatStrip label="All zero" cells={Array.from({ length: 7 }, (_, i) => ({ label: `Day ${i + 1}`, value: 0 }))} />
      <HeatStrip
        label="Long names and negatives"
        scale="status"
        showValues
        unit="money"
        columns={2}
        colLabels={['A column name that is far too long for its column', 'B']}
        rowLabels={['A row name that goes on well past a third of the grid', 'Two']}
        cells={[
          { label: 'A', value: -300, tone: 'crit' },
          { label: 'B', value: 9_000_000, tone: 'warn' },
          { label: 'A', value: 0 },
          { label: 'B', value: null },
        ]}
      />
      <HeatStrip label="Empty strip" cells={[]} />
    </div>
  ),
};
