import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Message } from 'jody-kit/chat';

const at = 0;
const meta = {
  title: 'Chat/Message',
  component: Message,
  args: { message: { id: '1', role: 'jody', text: 'Here is a short answer with **bold**, `code` and a [link](https://example.org/doc).\n\n- First\n- Second', at }, onCopy: fn(), onRetry: fn() },
  decorators: [(Story) => <div className="w-[400px] p-4"><Story /></div>],
} satisfies Meta<typeof Message>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Jody: Story = {
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Copy' }));
    await expect(args.onCopy).toHaveBeenCalledWith(args.message.text);
    await userEvent.click(c.getByRole('button', { name: 'Retry' }));
    await expect(args.onRetry).toHaveBeenCalled();
  },
};
export const You: Story = { args: { message: { id: '2', role: 'you', text: 'Can you summarize the pilot feedback?\nKeep it to three bullets.', at } } };
export const Streaming: Story = { args: { message: { id: '3', role: 'jody', text: 'The pilot feedback comes down to three points, starting with', at, streaming: true } } };
export const WaitingForFirstToken: Story = { args: { message: { id: '4', role: 'jody', text: '', at, streaming: true } } };
export const ErrorState: Story = {
  args: { message: { id: '5', role: 'jody', text: 'I could not reach the model. Check your connection and try again.', at, error: true } },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalled();
  },
};
