import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Conversation, SendRow, type ChatThread } from 'jody-kit/chat';
import { errorThread, longThread, shortThread, streamingThread } from './_data';

const meta = {
  title: 'Chat/Conversation',
  component: Conversation,
  args: { thread: null },
  decorators: [(Story) => <div className="h-[600px] w-[440px] overflow-hidden rounded-[20px] border border-[color:var(--pline)] bg-[color:var(--panel)]"><Story /></div>],
  parameters: { docs: { description: { component: 'One column: header, role="log" message list with scroll-lock, composer. A new chat shows the serif "What is on your mind?" empty state.' } } },
} satisfies Meta<typeof Conversation>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const ShortThread: Story = { args: { thread: shortThread(), onCopy: () => {}, onRetry: () => {} } };
export const LongThread: Story = { args: { thread: longThread(), onCopy: () => {}, onRetry: () => {} } };
export const Streaming: Story = { args: { thread: streamingThread(), onStop: () => {} } };
export const ErrorState: Story = { args: { thread: errorThread(), onCopy: () => {}, onRetry: () => {} } };
export const HistoryFolded: Story = {
  args: { thread: shortThread(), historyFolded: true, onOpenHistory: () => {}, onNewChat: () => {}, onClose: () => {} },
};
export const WithSlots: Story = {
  args: {
    thread: shortThread(),
    composer: {
      contextChip: <span className="rounded-full border border-[color:var(--pline)] px-2 py-0.5 text-[12px] text-[color:var(--mute)]">Reading: Pricing page</span>,
      mic: <button type="button" aria-label="Dictate" className="focus-ring h-8 rounded-[9px] px-2 text-[12px] text-[color:var(--mute)]">Dictate</button>,
      attachments: <span className="rounded-[8px] bg-[color:var(--panel2)] px-2 py-1 text-[12px]">budget.pdf</span>,
    },
  },
};

/** A drafted reply with the approval row under it. */
export const WithApproval: Story = {
  args: { thread: shortThread() },
  render: function Render(args) {
    const [sent, setSent] = useState(false);
    const t: ChatThread = args.thread!;
    return (
      <Conversation
        {...args}
        renderMessageFooter={(_m, i) =>
          i === t.msgs.length - 1 ? (
            sent ? <p className="m-0 mt-2 text-[12.5px] text-[color:var(--mute)]">Sent.</p> : <SendRow className="mt-3" mode="ask" label="Send reply" onSend={() => setSent(true)} onSkip={() => {}} />
          ) : null
        }
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByRole('button', { name: 'Send reply' }));
    await expect(c.getByText('Sent.')).toBeInTheDocument();
  },
};

export const EnterVersusShiftEnter: Story = {
  args: { thread: shortThread() },
  render: function Render(args) {
    const [sent, setSent] = useState<string[]>([]);
    return (
      <>
        <Conversation {...args} onSend={(t) => setSent((s) => [...s, t])} />
        <pre data-testid="sent" className="sr-only">{JSON.stringify(sent)}</pre>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const box = c.getByRole('textbox', { name: 'Message Jody' });
    await userEvent.type(box, 'line one{Shift>}{Enter}{/Shift}line two');
    await expect(box).toHaveValue('line one\nline two');
    await expect(c.getByTestId('sent')).toHaveTextContent('[]');
    await userEvent.type(box, '{Enter}');
    await expect(c.getByTestId('sent')).toHaveTextContent('["line one\\nline two"]');
    await expect(box).toHaveValue('');
  },
};
