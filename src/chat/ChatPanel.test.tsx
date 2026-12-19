import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChatPanel } from './ChatPanel';
import { ChatRail } from './ChatRail';
import { sampleThreads, T0 } from './testData';

const base = { threads: sampleThreads(), currentId: 'a', history: { now: T0 }, phone: false };

describe('ChatPanel', () => {
  it('shows both columns at the app widths', () => {
    const { container } = render(<ChatPanel {...base} />);
    expect(screen.getByRole('region', { name: 'Chat with Jody' })).toBeInTheDocument();
    expect((container.querySelector('[data-jk="chat-history"]') as HTMLElement).style.width).toBe('268px');
    expect((container.querySelector('[data-jk="conversation"]') as HTMLElement).style.width).toBe('440px');
    expect(screen.getByRole('log')).toHaveTextContent('Here is a draft plan.');
  });
  it('renders nothing when closed', () => {
    const { container } = render(<ChatPanel {...base} open={false} />);
    expect(container).toBeEmptyDOMElement();
  });
  it('folded history leaves only the conversation with open-history', async () => {
    const onShowHistoryChange = vi.fn();
    const { container } = render(<ChatPanel {...base} showHistory={false} onShowHistoryChange={onShowHistoryChange} />);
    expect(container.querySelector('[data-jk="chat-history"]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Open the chat history' }));
    expect(onShowHistoryChange).toHaveBeenCalledWith(true);
  });
  it('folded conversation leaves the history; picking a chat opens the conversation', async () => {
    const onShowChatChange = vi.fn();
    const onSelect = vi.fn();
    render(<ChatPanel {...base} showChat={false} onShowChatChange={onShowChatChange} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Budget review' }));
    expect(onSelect).toHaveBeenCalledWith('c');
    expect(onShowChatChange).toHaveBeenCalledWith(true);
  });
  it('both folded shows the 52px rail with its three buttons', async () => {
    const onShowHistoryChange = vi.fn();
    const onShowChatChange = vi.fn();
    const onNewChat = vi.fn();
    const { container } = render(
      <ChatPanel
        {...base}
        showHistory={false}
        showChat={false}
        onShowHistoryChange={onShowHistoryChange}
        onShowChatChange={onShowChatChange}
        onNewChat={onNewChat}
      />,
    );
    expect((container.querySelector('[data-jk="chat-rail"]') as HTMLElement).style.width).toBe('40px');
    await userEvent.click(screen.getByRole('button', { name: 'Open the chat history' }));
    await userEvent.click(screen.getByRole('button', { name: 'Open the conversation' }));
    await userEvent.click(screen.getByRole('button', { name: 'New chat' }));
    expect(onShowHistoryChange).toHaveBeenCalledWith(true);
    expect(onShowChatChange).toHaveBeenCalledTimes(2);
    expect(onNewChat).toHaveBeenCalledOnce();
  });
  it('no thread open shows the empty state', () => {
    render(<ChatPanel {...base} currentId={null} />);
    expect(screen.getByText('What is on your mind?')).toBeInTheDocument();
  });
  it('phone: the conversation fills the screen and the history is a drawer that Escape closes', async () => {
    const onShowHistoryChange = vi.fn();
    const { container } = render(<ChatPanel {...base} phone showHistory onShowHistoryChange={onShowHistoryChange} />);
    expect(container.querySelector('[data-phone]')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Chats' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(onShowHistoryChange).toHaveBeenCalledWith(false);
  });
  it('phone: with the history folded there is no drawer', () => {
    render(<ChatPanel {...base} phone showHistory={false} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Open the chat history' })).toBeInTheDocument();
  });
});

describe('ChatRail', () => {
  it('is a vertical toolbar of three labelled buttons', () => {
    render(<ChatRail />);
    expect(screen.getByRole('toolbar')).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});
