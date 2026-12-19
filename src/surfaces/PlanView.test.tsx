import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PlanView, type PlanCardItem } from './PlanView';

const card = (id: string, text: string, extra: Partial<PlanCardItem> = {}): PlanCardItem => ({
  id,
  text,
  tag: 'You',
  ...extra,
});
const data = {
  inbox: [card('i1', 'Review the vendor contract')],
  quadrants: {
    now: [card('n1', 'Send the proposal', { status: 'Due today' }), card('n2', 'Fix the invoice', { done: true })],
    later: [card('l1', 'Plan the offsite')],
    delegate: [card('d1', 'Book travel')],
  },
  tasks: [
    { id: 't1', title: 'Summarize the board packet', stage: 'working' as const },
    { id: 't2', title: 'Draft reply to Riley', stage: 'done' as const },
  ],
};

describe('PlanView', () => {
  it('renders the inbox, four quadrants with counts and the task lane', () => {
    render(<PlanView {...data} />);
    expect(screen.getByRole('button', { name: /Review the vendor contract/ })).toBeInTheDocument();
    for (const name of ['Do now', 'Later', 'Eliminate', 'Delegate'])
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Do now' })).getByLabelText('2 cards')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Eliminate' })).getByText('Drag cards here')).toBeInTheDocument();
    expect(screen.getByText('✓ Done')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Summarize the board packet' })).toHaveAttribute(
      'aria-valuenow',
      '45',
    );
  });

  it('shows per-quadrant actions and reports them', async () => {
    const onAction = vi.fn();
    render(<PlanView {...data} onAction={onAction} />);
    const now = screen.getByRole('region', { name: 'Do now' });
    await userEvent.click(within(now).getAllByRole('button', { name: 'Focus' })[0]!);
    expect(onAction).toHaveBeenCalledWith('n1', 'focus');
    await userEvent.click(within(now).getByRole('button', { name: 'Undo' }));
    expect(onAction).toHaveBeenCalledWith('n2', 'undo');
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Delegate' })).getByRole('button', { name: 'Ready to delegate?' }),
    );
    expect(onAction).toHaveBeenCalledWith('d1', 'delegate');
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Later' })).getByRole('button', { name: 'Block time' }),
    );
    expect(onAction).toHaveBeenCalledWith('l1', 'block');
  });

  it('moves a card by dropping it on a quadrant', () => {
    const onMove = vi.fn();
    render(<PlanView {...data} onMove={onMove} />);
    const data_ = new Map<string, string>();
    const dataTransfer = {
      setData: (k: string, v: string) => data_.set(k, v),
      getData: (k: string) => data_.get(k) ?? '',
      effectAllowed: '',
    };
    fireEvent.dragStart(screen.getByRole('button', { name: /Review the vendor contract/ }), { dataTransfer });
    fireEvent.drop(screen.getByRole('region', { name: 'Eliminate' }), { dataTransfer });
    expect(onMove).toHaveBeenCalledWith('i1', 'eliminate');
  });

  it('moves a focused card with Alt plus a number', async () => {
    const onMove = vi.fn();
    render(<PlanView {...data} onMove={onMove} />);
    const inbox = screen.getByRole('button', { name: /Review the vendor contract/ });
    inbox.focus();
    await userEvent.keyboard('{Alt>}2{/Alt}');
    expect(onMove).toHaveBeenCalledWith('i1', 'now');
  });

  it('adds a card with Enter and cancels with Escape', async () => {
    const onAddCard = vi.fn();
    const onCancelAdd = vi.fn();
    render(<PlanView {...data} adding onAddCard={onAddCard} onCancelAdd={onCancelAdd} />);
    const field = screen.getByRole('textbox', { name: 'New card, then Enter' });
    await userEvent.type(field, 'Call the printer{Enter}');
    expect(onAddCard).toHaveBeenCalledWith('Call the printer');
    await userEvent.keyboard('{Escape}');
    expect(onCancelAdd).toHaveBeenCalled();
  });

  it('shows empty copy and renders the aside', () => {
    const { rerender } = render(<PlanView quadrants={{}} />);
    expect(screen.getByText(/Nothing to sort/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing yet/)).toBeInTheDocument();
    expect(screen.getByText(/Add widgets/)).toBeInTheDocument();
    rerender(<PlanView quadrants={{}} aside={<p>Widgets here</p>} />);
    expect(screen.getByText('Widgets here')).toBeInTheDocument();
  });
});
