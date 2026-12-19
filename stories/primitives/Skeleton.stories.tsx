import type { Meta, StoryObj } from '@storybook/react-vite';
import { Skeleton } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/Skeleton',
  component: Skeleton,
  parameters: {
    docs: { description: { component: 'Shimmer placeholder. Source: styles.css `.skeleton` (1.2s, 600px gradient).' } },
  },
} satisfies Meta<typeof Skeleton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Text: Story = { args: { width: 240 } };
export const Lines: Story = {
  args: { lines: 4 },
  decorators: [
    (S) => (
      <div className="w-72">
        <S />
      </div>
    ),
  ],
};
export const Block: Story = { args: { shape: 'block', width: 240 } };
export const Circle: Story = { args: { shape: 'circle' } };
export const Labelled: Story = { args: { label: 'Loading cards', shape: 'block', width: 240 } };

export const RowPlaceholder: Story = {
  render: () => (
    <div className="flex w-80 items-center gap-3 rounded-2xl bg-[color:var(--panel2)] p-3">
      <Skeleton shape="circle" />
      <div className="flex-1">
        <Skeleton lines={2} />
      </div>
    </div>
  ),
};
