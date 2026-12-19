import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BriefCard, briefTitle, type BriefItem } from './BriefCard';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'email', label: 'Email' },
  { key: 'calendar', label: 'Calendar' },
];
const ITEMS: BriefItem[] = [
  { id: 'a', title: 'Budget sign-off', meta: 'From Maya', kind: 'email', action: 'Approve' },
  { id: 'b', title: 'Investor draft', kind: 'email', action: 'Open' },
  { id: 'c', title: 'Clash', kind: 'calendar', action: 'Fix' },
];

describe('BriefCard', () => {
  it('derives the title and handles singular and none', () => {
    expect(briefTitle(3)).toBe('3 things need you');
    expect(briefTitle(1)).toBe('1 thing needs you');
    expect(briefTitle(0)).toBe('Nothing needs you');
    render(<BriefCard items={ITEMS} filters={FILTERS} />);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('3 things need you');
  });

  it('filters rows by chip and reports the change', async () => {
    const onFilterChange = vi.fn();
    render(<BriefCard items={ITEMS} filters={FILTERS} onFilterChange={onFilterChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(onFilterChange).toHaveBeenCalledWith('calendar');
    expect(screen.getByRole('button', { name: 'Calendar' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('fires the action once and marks the row done', async () => {
    const onAction = vi.fn();
    render(<BriefCard items={ITEMS} filters={FILTERS} onAction={onAction} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(onAction).toHaveBeenCalledWith(ITEMS[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('2 things need you');
  });

  it('folds uncontrolled and controlled', async () => {
    const onFoldChange = vi.fn();
    const { rerender } = render(<BriefCard items={ITEMS} cta={{ label: 'Go' }} onFoldChange={onFoldChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Fold' }));
    expect(onFoldChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('button', { name: 'Go' })).toBeNull();
    rerender(<BriefCard items={ITEMS} folded={false} onFoldChange={onFoldChange} cta={{ label: 'Go' }} />);
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
  });

  it('renders loading, empty and error states', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(<BriefCard items={ITEMS} loading />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    rerender(<BriefCard items={[]} />);
    expect(screen.getByText('Nothing needs you right now.')).toBeInTheDocument();
    rerender(<BriefCard items={ITEMS} error="Nope" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('toggles the call to action label', async () => {
    const onClick = vi.fn();
    render(<BriefCard items={ITEMS} cta={{ label: 'Start my brief', toggledLabel: 'Brief started', onClick }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Start my brief' }));
    expect(screen.getByRole('button', { name: 'Brief started' })).toBeInTheDocument();
    expect(onClick).toHaveBeenCalled();
  });
});
