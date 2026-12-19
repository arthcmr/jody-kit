import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Funnel } from 'jody-kit/widgets';

const stages = [
  { label: 'Visitors', value: 48_200, previous: 45_100 },
  { label: 'Leads', value: 2_310, previous: 2_480 },
  { label: 'Opportunities', value: 164, previous: 151 },
  { label: 'Customers', value: 21, previous: 23 },
];

const meta = {
  title: 'Widgets/Exec/Parts/Funnel',
  component: Funnel,
  args: { label: 'Weekly funnel', stages },
  decorators: [
    (S) => (
      <div className="w-80">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Stages with the share that continued between them and the change of each stage against the earlier period.',
      },
    },
  },
} satisfies Meta<typeof Funnel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('listitem')).toHaveLength(4);
    await expect(c.getByText('4.8% continue')).toBeInTheDocument();
  },
};
export const Dark: Story = { globals: { theme: 'dark' } };
export const Narrow: Story = {
  decorators: [
    (S) => (
      <div className="w-52">
        <S />
      </div>
    ),
  ],
};
/** Long names, zeros, a stage larger than the one before, and no stages at all. */
export const Edge: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <Funnel
        label="Edge funnel"
        stages={[
          { label: 'A stage name that goes on well past the width of the funnel it sits in', value: 0, previous: 12 },
          { label: 'Grows', value: 900_000_000 },
          { label: 'Zero again', value: 0, previous: 0 },
        ]}
      />
      <Funnel label="One stage" stages={[{ label: 'Only stage', value: 7 }]} />
      <Funnel label="Empty funnel" stages={[]} />
    </div>
  ),
};
