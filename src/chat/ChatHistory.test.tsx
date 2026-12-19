import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChatHistory } from './ChatHistory';
import { sampleThreads, T0 } from './testData';

const setup = (props: Partial<ComponentProps<typeof ChatHistory>> = {}) =>
  render(
    <ChatHistory threads={sampleThreads()} now={T0} groupOptions={{ startOfToday: T0 - 9 * 3_600_000 }} {...props} />,
  );

describe('ChatHistory', () => {
  it('shows day groups and rows', () => {
    setup();
    for (const g of ['Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older'])
      expect(screen.getByRole('group', { name: g })).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Today' })).getByText('Plan the launch week')).toBeInTheDocument();
  });
  it('selects, highlights the current row and starts a new chat', async () => {
    const onSelect = vi.fn();
    const onNewChat = vi.fn();
    setup({ onSelect, onNewChat, currentId: 'b' });
    expect(screen.getByRole('button', { name: 'Rename the sprint board' })).toHaveAttribute('aria-current', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Budget review' }));
    expect(onSelect).toHaveBeenCalledWith('c');
    await userEvent.click(screen.getByRole('button', { name: 'New chat' }));
    expect(onNewChat).toHaveBeenCalledOnce();
  });
  it('searches by title and message text, with empty state and Escape to close', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    const box = screen.getByRole('searchbox', { name: 'Search your chats' });
    await userEvent.type(box, 'budget');
    expect(screen.getByText('Budget review')).toBeInTheDocument();
    expect(screen.queryByText('Reading list')).toBeNull();
    await userEvent.clear(box);
    await userEvent.type(box, 'draft');
    expect(screen.getByText('Plan the launch week')).toBeInTheDocument();
    await userEvent.clear(box);
    await userEvent.type(box, 'nothing like this');
    expect(screen.getByText('No chats match.')).toBeInTheDocument();
    await userEvent.type(box, '{Escape}');
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByText('Reading list')).toBeInTheDocument();
  });
  it('shows the empty message with no threads', () => {
    setup({ threads: [] });
    expect(screen.getByText('Your chats with Jody show up here.')).toBeInTheDocument();
  });
  it('renames from the row menu on Enter, ignoring an empty title', async () => {
    const onRename = vi.fn();
    setup({ onRename });
    await userEvent.click(screen.getByRole('button', { name: 'More for Budget review' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    const input = screen.getByRole('textbox', { name: 'Rename chat' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Q1 budget{Enter}');
    expect(onRename).toHaveBeenCalledWith('c', 'Q1 budget');
    onRename.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'More for Budget review' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    await userEvent.clear(screen.getByRole('textbox', { name: 'Rename chat' }));
    await userEvent.keyboard('{Enter}');
    expect(onRename).not.toHaveBeenCalled();
  });
  it('Escape cancels a rename', async () => {
    const onRename = vi.fn();
    setup({ onRename });
    await userEvent.click(screen.getByRole('button', { name: 'More for Budget review' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Rename chat' }), 'zzz{Escape}');
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByText('Budget review')).toBeInTheDocument();
  });
  it('deletes from the row menu', async () => {
    const onDelete = vi.fn();
    setup({ onDelete });
    await userEvent.click(screen.getByRole('button', { name: 'More for Reading list' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith('d');
  });
  it('footer shows the account, its initial and the privacy note; the slot replaces it', () => {
    const { rerender } = setup({ account: { name: 'Ada Example' } });
    expect(screen.getByText('Ada Example')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('Chats stay on this computer')).toBeInTheDocument();
    rerender(<ChatHistory threads={[]} footer={<p>custom footer</p>} />);
    expect(screen.getByText('custom footer')).toBeInTheDocument();
    expect(screen.queryByText('Chats stay on this computer')).toBeNull();
  });
  it('header buttons: close and open conversation', async () => {
    const onClose = vi.fn();
    const onOpenConversation = vi.fn();
    setup({ onClose, conversationFolded: true, onOpenConversation });
    await userEvent.click(screen.getByRole('button', { name: 'Close the chat history' }));
    await userEvent.click(screen.getByRole('button', { name: 'Open the conversation' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onOpenConversation).toHaveBeenCalledOnce();
  });
});
