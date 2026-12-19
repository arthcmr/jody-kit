import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Message } from './Message';
import { MessageActions } from './MessageActions';
import { TypingIndicator } from './TypingIndicator';
import { msg } from './testData';

describe('Message', () => {
  it('renders your message as plain text in a bubble', () => {
    render(<Message message={msg('1', 'you', '**not bold**')} />);
    expect(screen.getByText('**not bold**')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('renders Jody Markdown with copy and retry', async () => {
    const onCopy = vi.fn();
    const onRetry = vi.fn();
    render(<Message message={msg('2', 'jody', 'Hello **world**')} onCopy={onCopy} onRetry={onRetry} />);
    expect(screen.getByText('world').tagName).toBe('STRONG');
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(onCopy).toHaveBeenCalledWith('Hello **world**');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
  it('shows the caret and hides the actions while streaming', () => {
    const { container } = render(
      <Message message={msg('3', 'jody', 'Partial', { streaming: true })} onCopy={() => {}} />,
    );
    expect(container.querySelector('[data-jk="streaming-caret"]')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull();
  });
  it('shows the typing indicator before any text arrives', () => {
    render(<Message message={msg('4', 'jody', '', { streaming: true })} />);
    expect(screen.getByRole('status')).toHaveTextContent('Jody is replying');
  });
  it('error state is muted and offers Try again', async () => {
    const onRetry = vi.fn();
    const { container } = render(
      <Message message={msg('5', 'jody', 'Something went wrong.', { error: true })} onRetry={onRetry} />,
    );
    expect(container.firstElementChild).toHaveAttribute('data-error');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
  it('renders the footer slot', () => {
    render(<Message message={msg('6', 'jody', 'Draft ready')} footer={<p>approve me</p>} />);
    expect(screen.getByText('approve me')).toBeInTheDocument();
  });
});

describe('MessageActions', () => {
  it('confirms a copy briefly, through the status region', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onCopy = vi.fn();
    render(<MessageActions text="t" onCopy={onCopy} copiedMs={500} />);
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
    await vi.advanceTimersByTimeAsync(600);
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    vi.useRealTimers();
  });
  it('omits buttons without handlers and is a labelled group', () => {
    render(<MessageActions text="t" />);
    expect(screen.getByRole('group', { name: 'Message actions' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('TypingIndicator', () => {
  it('has an accessible label', () => {
    render(<TypingIndicator label="Working" />);
    expect(screen.getByRole('status')).toHaveTextContent('Working');
  });
});
