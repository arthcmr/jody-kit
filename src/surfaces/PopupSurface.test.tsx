import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PopupSurface } from './PopupSurface';

const status = [
  { id: 'auth', label: 'Signed in as sam@example.com', ok: true },
  { id: 'key', label: 'No model key yet', ok: false },
  { id: 'sync', label: 'Not synced yet', ok: false },
];

describe('PopupSurface', () => {
  it('lists the status lines and opens the board', async () => {
    const onOpenBoard = vi.fn();
    render(<PopupSurface status={status} onOpenBoard={onOpenBoard} />);
    expect(screen.getByText('Signed in as sam@example.com').closest('li')).toHaveAttribute('data-ok', 'true');
    expect(screen.getByText('No model key yet').closest('li')).toHaveAttribute('data-ok', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Open board' }));
    expect(onOpenBoard).toHaveBeenCalled();
  });

  it('submits a trimmed question with Enter and ignores an empty one', async () => {
    const onAsk = vi.fn();
    render(<PopupSurface status={status} onAsk={onAsk} />);
    const field = screen.getByRole('textbox', { name: 'Ask Jody' });
    await userEvent.type(field, '{Enter}');
    expect(onAsk).not.toHaveBeenCalled();
    await userEvent.type(field, '  What is next?  {Enter}');
    expect(onAsk).toHaveBeenCalledWith('What is next?');
  });

  it('disables the field while asking and shows the reply politely', () => {
    render(<PopupSurface status={status} asking reply="Call Riley first." />);
    expect(screen.getByRole('textbox', { name: 'Ask Jody' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Call Riley first.');
  });

  it('shows pause and resume for the current host', async () => {
    const onTogglePause = vi.fn();
    const { rerender } = render(<PopupSurface status={status} host="example.org" onTogglePause={onTogglePause} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pause Jody on example.org' }));
    expect(onTogglePause).toHaveBeenCalled();
    rerender(<PopupSurface status={status} host="example.org" paused onTogglePause={onTogglePause} />);
    expect(screen.getByRole('button', { name: 'Resume Jody on example.org' })).toBeInTheDocument();
  });

  it('hides the pause link without a host', () => {
    render(<PopupSurface status={status} />);
    expect(screen.queryByRole('button', { name: /Pause Jody/ })).toBeNull();
  });
});
