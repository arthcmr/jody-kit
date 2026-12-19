import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Conversation } from './Conversation';
import { msg, T0, thread } from './testData';

const t = thread('t1', 'Launch plan', T0, [msg('1', 'you', 'Plan it'), msg('2', 'jody', 'Here is the **plan**')]);

function geometry(el: HTMLElement, v: { scrollHeight: number; clientHeight: number }) {
  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => v.scrollHeight });
  Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => v.clientHeight });
}

describe('Conversation', () => {
  it('empty state: title in the serif font, big composer, hint', () => {
    render(<Conversation thread={null} />);
    const title = screen.getByText('What is on your mind?');
    expect(title.style.fontFamily).toContain('--font-serif');
    expect(screen.getByRole('textbox', { name: 'Message Jody' })).toHaveAttribute(
      'placeholder',
      'How can Jody help today?',
    );
    expect(screen.getByText(/Press A to open or close the chat/)).toBeInTheDocument();
    expect(screen.queryByRole('log')).toBeNull();
    expect(screen.getByText('New chat')).toBeInTheDocument();
  });
  it('the log is a polite live region and lists the messages', () => {
    render(<Conversation thread={t} />);
    const log = screen.getByRole('log', { name: 'Messages' });
    expect(log).toHaveAttribute('aria-live', 'polite');
    expect(log).toHaveTextContent('Plan it');
    expect(log).toHaveTextContent('Here is the plan');
    expect(screen.getByText('Launch plan')).toBeInTheDocument();
  });
  it('sends from the composer and passes retry with the index', async () => {
    const onSend = vi.fn();
    const onRetry = vi.fn();
    render(<Conversation thread={t} onSend={onSend} onRetry={onRetry} onCopy={() => {}} />);
    await userEvent.type(screen.getByRole('textbox'), 'next{Enter}');
    expect(onSend).toHaveBeenCalledWith('next');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledWith(t.msgs[1], 1);
  });
  it('streaming disables the composer and shows Stop', async () => {
    const onStop = vi.fn();
    const s = thread('t2', 'x', T0, [msg('1', 'you', 'q'), msg('2', 'jody', 'par', { streaming: true })]);
    render(<Conversation thread={s} onStop={onStop} />);
    expect(screen.getByRole('log')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('textbox')).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(onStop).toHaveBeenCalled();
  });
  it('header buttons appear only when the history is folded', async () => {
    const onOpenHistory = vi.fn();
    const { rerender } = render(<Conversation thread={t} />);
    expect(screen.queryByRole('button', { name: 'Open the chat history' })).toBeNull();
    rerender(
      <Conversation thread={t} historyFolded onOpenHistory={onOpenHistory} onNewChat={() => {}} onClose={() => {}} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open the chat history' }));
    expect(onOpenHistory).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'New chat' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close the conversation' })).toBeInTheDocument();
  });
  it('follows new content, stops when the user scrolls up, and Jump to latest follows again', () => {
    const dims = { scrollHeight: 1000, clientHeight: 400 };
    const { rerender } = render(<Conversation thread={t} />);
    const log = screen.getByRole('log');
    geometry(log, dims);
    // new text arrives while pinned
    const grow = (text: string) =>
      thread('t1', 'Launch plan', T0, [t.msgs[0]!, msg('2', 'jody', text, { streaming: true })]);
    dims.scrollHeight = 1200;
    rerender(<Conversation thread={grow('more')} />);
    expect(log.scrollTop).toBe(1200);
    // user scrolls up
    log.scrollTop = 100;
    fireEvent.scroll(log);
    dims.scrollHeight = 1500;
    rerender(<Conversation thread={grow('more and more')} />);
    expect(log.scrollTop).toBe(100);
    // a jump button appears
    fireEvent.click(screen.getByRole('button', { name: 'Jump to latest' }));
    expect(log.scrollTop).toBe(1500);
    expect(screen.queryByRole('button', { name: 'Jump to latest' })).toBeNull();
  });
  it('switching threads always scrolls to the bottom', () => {
    const dims = { scrollHeight: 1000, clientHeight: 400 };
    const { rerender } = render(<Conversation thread={t} />);
    const log = screen.getByRole('log');
    geometry(log, dims);
    log.scrollTop = 0;
    fireEvent.scroll(log);
    rerender(<Conversation thread={thread('other', 'Other', T0, [msg('9', 'you', 'hi')])} />);
    expect(screen.getByRole('log').scrollTop).toBe(1000);
  });
  it('renders message footers', () => {
    render(<Conversation thread={t} renderMessageFooter={(m) => (m.role === 'jody' ? <p>row for {m.id}</p> : null)} />);
    expect(screen.getByText('row for 2')).toBeInTheDocument();
  });
});
