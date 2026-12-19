import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { MessageActions } from 'jody-kit/chat';

const meta = {
  title: 'Chat/MessageActions',
  component: MessageActions,
  args: { text: 'Copied text', onCopy: fn(), onRetry: fn() },
} satisfies Meta<typeof MessageActions>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Copy' }));
    await expect(args.onCopy).toHaveBeenCalledWith('Copied text');
    await expect(c.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  },
};
export const CopyOnly: Story = { args: { onRetry: undefined } };
