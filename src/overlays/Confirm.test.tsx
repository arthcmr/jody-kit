import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Confirm } from './Confirm';

const deferred = () => {
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('Confirm', () => {
  it('closes after a sync confirm and links the body', async () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(
      <Confirm
        open
        onClose={onClose}
        onConfirm={onConfirm}
        title="Leave the team?"
        body="You lose access."
        confirmLabel="Leave"
        danger
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Leave the team?' })).toHaveAccessibleDescription('You lose access.');
    const btn = screen.getByRole('button', { name: 'Leave' });
    expect(btn).toHaveAttribute('data-variant', 'danger');
    await waitFor(() => expect(btn).toHaveFocus());
    fireEvent.click(btn);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
  it('shows busy state while the promise runs, ignores dismissal, closes on resolve', async () => {
    const d = deferred();
    const onClose = vi.fn();
    render(<Confirm open onClose={onClose} onConfirm={() => d.promise} title="Approve?" confirmLabel="Approve" />);
    const btn = screen.getByRole('button', { name: 'Approve' });
    fireEvent.click(btn);
    await waitFor(() => expect(btn).toHaveAttribute('aria-busy', 'true'));
    expect(btn.querySelector('[data-jk-part="spinner"]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    fireEvent.mouseDown(document.querySelector('[data-overlay="modal"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(btn);
    await act(async () => d.resolve());
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
  it('stays open and re-enables when onConfirm throws or rejects', async () => {
    const onClose = vi.fn();
    const d = deferred();
    const { rerender } = render(<Confirm open onClose={onClose} onConfirm={() => d.promise} title="Approve?" />);
    const btn = screen.getByRole('button', { name: 'Confirm' });
    fireEvent.click(btn);
    await act(async () => d.reject(new Error('nope')));
    await waitFor(() => expect(btn).not.toHaveAttribute('aria-busy'));
    expect(onClose).not.toHaveBeenCalled();
    rerender(
      <Confirm
        open
        onClose={onClose}
        onConfirm={() => {
          throw new Error('sync');
        }}
        title="Approve?"
      />,
    );
    fireEvent.click(btn);
    await act(async () => {});
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
  it('requireText is case sensitive, Enter submits only on a match, the field gets focus', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const { rerender } = render(
      <Confirm
        open
        onClose={onClose}
        onConfirm={onConfirm}
        title="Delete everything?"
        requireText="DELETE"
        confirmLabel="Delete"
        danger
      />,
    );
    const field = screen.getByLabelText('Type DELETE to confirm');
    await waitFor(() => expect(field).toHaveFocus());
    const btn = screen.getByRole('button', { name: 'Delete' });
    await user.type(field, 'delete');
    expect(btn).toBeDisabled();
    await user.keyboard('{Enter}');
    expect(onConfirm).not.toHaveBeenCalled();
    await user.clear(field);
    await user.type(field, 'DELETE');
    expect(btn).toBeEnabled();
    await user.keyboard('{Enter}');
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    rerender(<Confirm open={false} onClose={onClose} onConfirm={onConfirm} title="x" requireText="DELETE" />);
    rerender(<Confirm open onClose={onClose} onConfirm={onConfirm} title="x" requireText="DELETE" />);
    expect(screen.getByTestId('confirm-text')).toHaveValue('');
  });
  it('Cancel closes, and labels override defaults', () => {
    const onClose = vi.fn();
    render(
      <Confirm open onClose={onClose} onConfirm={() => {}} title="T" labels={{ cancel: 'Keep', confirm: 'Go' }} />,
    );
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
