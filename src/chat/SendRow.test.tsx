import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createManualClock } from './autonomy';
import { SendRow } from './SendRow';

describe('SendRow', () => {
  it('ask: status text and one click sends', async () => {
    const onSend = vi.fn();
    render(<SendRow mode="ask" label="Send reply" onSend={onSend} />);
    expect(screen.getByText('Ask first: nothing is sent without your click')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Send reply' }));
    expect(onSend).toHaveBeenCalledOnce();
  });
  it('ask: shows Edit and Skip only when given handlers', async () => {
    const onEdit = vi.fn();
    const onSkip = vi.fn();
    const { rerender } = render(<SendRow mode="ask" />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    rerender(<SendRow mode="ask" onEdit={onEdit} onSkip={onSkip} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onSkip).toHaveBeenCalledOnce();
  });
  it('ask: disabled blocks the click', async () => {
    const onSend = vi.fn();
    render(<SendRow mode="ask" disabled onSend={onSend} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(onSend).not.toHaveBeenCalled();
  });
  it('suggest: no send button, only Save as note and Copy', async () => {
    const onSaveAsNote = vi.fn();
    const onCopy = vi.fn();
    render(<SendRow mode="suggest" onSend={vi.fn()} onSaveAsNote={onSaveAsNote} onCopy={onCopy} />);
    expect(screen.getByText('Suggest only: Jody only prepares this')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Save as note' }));
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(onSaveAsNote).toHaveBeenCalledOnce();
    expect(onCopy).toHaveBeenCalledOnce();
  });
  it('auto: counts down 5 seconds, then sends once', async () => {
    const clock = createManualClock(10_000);
    const onSend = vi.fn();
    render(<SendRow mode="auto" autoStart clock={clock} onSend={onSend} />);
    expect(screen.getByText('Sending in 5…')).toBeInTheDocument();
    act(() => clock.advance(1000));
    expect(screen.getByText('Sending in 4…')).toBeInTheDocument();
    act(() => clock.advance(3000));
    expect(screen.getByText('Sending in 1…')).toBeInTheDocument();
    expect(onSend).not.toHaveBeenCalled();
    act(() => clock.advance(1000));
    expect(onSend).toHaveBeenCalledTimes(1);
    act(() => clock.advance(5000));
    expect(onSend).toHaveBeenCalledTimes(1);
  });
  it('auto: Undo cancels the send and returns to the idle row', async () => {
    const clock = createManualClock(0);
    const onSend = vi.fn();
    const onUndo = vi.fn();
    render(<SendRow mode="auto" autoStart clock={clock} onSend={onSend} onUndo={onUndo} />);
    act(() => clock.advance(2000));
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledOnce();
    act(() => clock.advance(10_000));
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByText('Just do it: sends after 5 seconds you can undo')).toBeInTheDocument();
  });
  it('auto: the main button starts the countdown instead of sending', async () => {
    const clock = createManualClock(0);
    const onSend = vi.fn();
    render(<SendRow mode="auto" clock={clock} onSend={onSend} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByText('Sending in 5…')).toBeInTheDocument();
  });
  it('auto: honors a custom undoMs and the progress bar width', () => {
    const clock = createManualClock(0);
    const { container } = render(<SendRow mode="auto" autoStart undoMs={2000} clock={clock} />);
    expect(screen.getByText('Sending in 2…')).toBeInTheDocument();
    act(() => clock.advance(1000));
    const bar = container.querySelector('[aria-hidden="true"]') as HTMLElement;
    expect(bar.style.width).toBe('50%');
  });
  it('a mode change cancels a running countdown', () => {
    const clock = createManualClock(0);
    const onSend = vi.fn();
    const { rerender } = render(<SendRow mode="auto" autoStart clock={clock} onSend={onSend} />);
    rerender(<SendRow mode="ask" clock={clock} onSend={onSend} />);
    act(() => clock.advance(10_000));
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByText(/Ask first/)).toBeInTheDocument();
  });
});
