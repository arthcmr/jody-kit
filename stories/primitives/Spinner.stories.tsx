import type { Meta, StoryObj } from '@storybook/react-vite';
import { Spinner } from 'jody-kit/primitives';

const meta = { title: 'Primitives/Spinner', component: Spinner } satisfies Meta<typeof Spinner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Labeled: Story = { args: { label: 'Loading' } };
export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-4 text-ink">
      <Spinner />
      <Spinner className="!h-5 !w-5" />
      <Spinner className="!h-7 !w-7 text-jody" />
      <Spinner className="text-loss" />
    </div>
  ),
};
