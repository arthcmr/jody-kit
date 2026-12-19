import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Frame, ChatDemo, errorThread, longThread, makeThreads, shortThread, streamingThread } from './_data';

const meta = {
  title: 'Chat/ChatPanel',
  component: ChatDemo,
  parameters: {
    docs: {
      description: {
        component:
          'The floating chat card: history (268) and conversation (440), or a 52 px rail when both are folded. Fully controlled. Source: jody-app chat/ChatPanel.jsx. These stories use `floating={false}` so the panel fills a frame.',
      },
    },
  },
  decorators: [(Story) => <Frame><Story /></Frame>],
} satisfies Meta<typeof ChatDemo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { startId: null } };

export const ShortThread: Story = {
  args: { initial: [shortThread(), ...makeThreads().slice(1)], startId: 'thread-1' },
};

export const LongThread: Story = {
  args: { initial: [longThread(), ...makeThreads().slice(1)], startId: 'thread-1' },
};

export const Streaming: Story = {
  args: { initial: [streamingThread(), ...makeThreads().slice(1)], startId: 'thread-1' },
};

export const ErrorState: Story = {
  args: { initial: [errorThread(), ...makeThreads().slice(1)], startId: 'thread-1' },
};

export const HistoryFolded: Story = {
  args: { initial: [shortThread(), ...makeThreads().slice(1)], startId: 'thread-1' },
  render: (args) => <ChatDemo {...args} showHistory={false} />,
};

export const ConversationFolded: Story = {
  args: { initial: [shortThread(), ...makeThreads().slice(1)], startId: 'thread-1' },
  render: (args) => <ChatDemo {...args} showChat={false} />,
};

export const Rail: Story = {
  args: { initial: [shortThread(), ...makeThreads().slice(1)], startId: 'thread-1' },
  render: (args) => <ChatDemo {...args} showHistory={false} showChat={false} />,
  decorators: [(Story) => <Frame h={220} w={160}><Story /></Frame>],
};

/** Forced phone layout: the conversation fills the screen, the history is a drawer. */
export const Phone: Story = {
  args: { initial: [shortThread(), ...makeThreads().slice(1)], startId: 'thread-1', phone: true, historyOpen: false },
  decorators: [(Story) => <Frame w={390} h={720}><Story /></Frame>],
};

/** Phone with the drawer open. */
export const PhoneDrawer: Story = {
  args: { initial: [shortThread(), ...makeThreads().slice(1)], startId: 'thread-1', phone: true, historyOpen: true },
  decorators: [(Story) => <Frame w={390} h={720}><Story /></Frame>],
};

/** Follows the viewport: below 640 px it is the phone layout, pinned over the whole screen. Resize to try. */
export const Responsive: Story = {
  parameters: { layout: 'fullscreen' },
  args: { initial: [shortThread(), ...makeThreads().slice(1)], startId: 'thread-1', floating: true },
  decorators: [(Story) => <div style={{ height: '100vh' }}><Story /></div>],
};

export const TypeAndSend: Story = {
  args: { startId: null },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const box = c.getByRole('textbox', { name: 'Message Jody' });
    await userEvent.type(box, 'Plan my week');
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}with focus time');
    await expect(box).toHaveValue('Plan my week\nwith focus time');
    await userEvent.keyboard('{Enter}');
    const log = await c.findByRole('log');
    await expect(within(log).getByText(/Plan my week/)).toBeInTheDocument();
    await waitFor(() => expect(within(log).getByText('First point')).toBeInTheDocument(), { timeout: 4000 });
    await waitFor(() => expect(c.getByRole('button', { name: 'Send' })).toBeInTheDocument());
    await expect(c.getByRole('textbox', { name: 'Message Jody' })).toHaveValue('');
  },
};

export const FoldAndUnfold: Story = {
  args: { initial: [shortThread(), ...makeThreads().slice(1)], startId: 'thread-1' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Close the chat history' }));
    await userEvent.click(await c.findByRole('button', { name: 'Close the conversation' }));
    await expect(c.getByRole('toolbar')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Open the chat history' }));
    await expect(c.getByRole('navigation', { name: 'Chats' })).toBeInTheDocument();
  },
};
