import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { CloseButton } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/CloseButton',
  component: CloseButton,
  args: { onClick: fn() },
  argTypes: { size: { control: 'inline-radio', options: ['sm', 'md'] } },
} satisfies Meta<typeof CloseButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      <CloseButton {...args} size="sm" />
      <CloseButton {...args} size="md" />
      <CloseButton {...args} disabled />
    </div>
  ),
};
export const ClickTest: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Close' }));
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};
