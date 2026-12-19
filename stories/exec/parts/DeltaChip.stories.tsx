import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { DeltaChip } from 'jody-kit/widgets';

const meta = {
  title: 'Widgets/Exec/Parts/DeltaChip',
  component: DeltaChip,
  args: { value: -2.4, unit: 'months', goodWhen: 'up', label: 'vs last month' },
  parameters: {
    docs: {
      description: {
        component:
          'A change against an earlier value. The arrow and a spoken word carry the direction; the colour says whether that direction is good (`goodWhen`).',
      },
    },
  },
} satisfies Meta<typeof DeltaChip>;
export default meta;
type Story = StoryObj<typeof meta>;

const All = () => (
  <div className="flex flex-col items-start gap-3">
    <DeltaChip value={-2.4} unit="months" goodWhen="up" label="vs last month" />
    <DeltaChip value={11_000} unit="money" goodWhen="down" label="vs last week" />
    <DeltaChip value={8.4} unit="percent" goodWhen="up" label="vs last month" />
    <DeltaChip value={-41_000} unit="money" goodWhen="down" label="vs last week" />
    <DeltaChip value={2.5} unit="percent" points label="win rate" />
    <DeltaChip value={0} unit="percent" goodWhen="up" label="no change since Monday" />
    <DeltaChip value={-170} goodWhen="up" variant="plain" />
  </div>
);

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    // the sign comes from the same number as the arrow
    await expect(c.getByText('-2.4 mo')).toBeInTheDocument();
    await expect(c.getByText('down')).toBeInTheDocument();
  },
};
export const Directions: Story = { render: () => <All /> };
export const Dark: Story = { render: () => <All />, globals: { theme: 'dark' } };
/** Missing, huge and negative values, and a label longer than its row. */
export const Edge: Story = {
  render: () => (
    <div className="flex w-56 flex-col items-start gap-3">
      <DeltaChip value={null} label="renders nothing" />
      <DeltaChip
        value={-1_204_300_000}
        unit="money"
        goodWhen="up"
        label="a label that goes on well past the width of its row"
      />
      <DeltaChip value={0.004} unit="percent" goodWhen="down" label="tiny" />
    </div>
  ),
};
