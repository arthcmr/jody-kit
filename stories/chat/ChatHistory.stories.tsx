import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ChatHistory, type ChatThread } from 'jody-kit/chat';
import { FIXED_NOW, DAY, HOUR } from 'jody-kit/fixtures';
import { makeThreads } from './_data';

const spread = (): ChatThread[] =>
  makeThreads().map((t, i) => ({ ...t, updated: FIXED_NOW - [20 * 60_000, 14 * HOUR, 3 * DAY, 12 * DAY, 45 * DAY, 80 * DAY][i]! }));

const meta = {
  title: 'Chat/ChatHistory',
  component: ChatHistory,
  args: { threads: spread(), currentId: 'thread-1', now: FIXED_NOW, groupOptions: { startOfToday: FIXED_NOW - 9 * HOUR }, account: { name: 'Maya Example' }, onClose: () => {} },
  decorators: [(Story) => <div className="h-[560px] w-[268px] overflow-hidden rounded-[16px] border border-[color:var(--pline)]"><Story /></div>],
  parameters: { docs: { description: { component: 'The history column: New chat, search, day groups, row menu with rename and delete, account footer.' } } },
} satisfies Meta<typeof ChatHistory>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const NoChats: Story = { args: { threads: [] } };
export const ConversationFolded: Story = { args: { conversationFolded: true, onOpenConversation: () => {} } };
export const CustomFooter: Story = { args: { footer: <div className="border-t border-[color:var(--pline)] p-3 text-[13px]">Sign in to sync</div> } };

export const SearchAndRename: Story = {
  render: function Render(args) {
    const [threads, setThreads] = useState(args.threads);
    return <ChatHistory {...args} threads={threads} onRename={(id, title) => setThreads((ts) => ts.map((t) => (t.id === id ? { ...t, title } : t)))} onDelete={(id) => setThreads((ts) => ts.filter((t) => t.id !== id))} />;
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Search' }));
    const box = c.getByRole('searchbox', { name: 'Search your chats' });
    await userEvent.type(box, 'zzzz');
    await expect(c.getByText('No chats match.')).toBeInTheDocument();
    await userEvent.type(box, '{Escape}');
    await expect(c.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    const first = c.getAllByRole('button', { name: /^More for / })[0]!;
    const title = first.getAttribute('aria-label')!.replace('More for ', '');
    await userEvent.click(first);
    const menu = within(canvasElement.ownerDocument.body);
    await userEvent.click(await menu.findByRole('menuitem', { name: 'Rename' }));
    const input = c.getByRole('textbox', { name: 'Rename chat' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Renamed chat{Enter}');
    await expect(c.getByRole('button', { name: 'Renamed chat' })).toBeInTheDocument();
    await expect(c.queryByRole('button', { name: title })).toBeNull();
  },
};
