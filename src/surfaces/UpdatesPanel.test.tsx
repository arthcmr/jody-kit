import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { UpdatesPanel, type UpdateItem } from './UpdatesPanel';

const updates: UpdateItem[] = [
  {
    id: 'a',
    category: 'Canvas',
    kind: 'toggle',
    enabled: true,
    title: 'Connect cards',
    date: 'Dec 16',
    ref: 'D-91',
    now: 'Cards snap together.',
    before: 'Cards overlapped.',
  },
  { id: 'b', category: 'Canvas', kind: 'built', title: 'A tighter board', date: 'Dec 16', now: 'Zoom stops at 40%.' },
  {
    id: 'c',
    category: 'Look',
    kind: 'choice',
    title: 'Hover look',
    date: 'Dec 9',
    now: 'One hover.',
    options: [
      ['soft', 'Soft'],
      ['none', 'None'],
    ],
    value: 'soft',
  },
];

describe('UpdatesPanel', () => {
  it('groups entries by category with now and before copy', () => {
    render(<UpdatesPanel updates={updates} />);
    expect(screen.getByRole('region', { name: 'Canvas' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Look' })).toBeInTheDocument();
    expect(screen.getByText('Cards overlapped.')).toBeInTheDocument();
    expect(screen.getByText('Dec 16 · D-91')).toBeInTheDocument();
    expect(screen.getByText('Built in')).toBeInTheDocument();
  });

  it('filters by category chip', async () => {
    render(<UpdatesPanel updates={updates} />);
    await userEvent.click(screen.getByRole('button', { name: 'Look' }));
    expect(screen.queryByRole('region', { name: 'Canvas' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Look' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getByRole('region', { name: 'Canvas' })).toBeInTheDocument();
  });

  it('reports toggles and choices', async () => {
    const onToggle = vi.fn();
    const onChoose = vi.fn();
    render(<UpdatesPanel updates={updates} onToggle={onToggle} onChoose={onChoose} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Connect cards' }));
    expect(onToggle).toHaveBeenCalledWith('a', false);
    await userEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Hover look' })).getByRole('radio', { name: 'None' }),
    );
    expect(onChoose).toHaveBeenCalledWith('c', 'none');
  });

  it('offers a reset only while something is off', async () => {
    const onResetAll = vi.fn();
    const { rerender } = render(<UpdatesPanel updates={updates} onResetAll={onResetAll} />);
    expect(screen.queryByRole('button', { name: /Turn everything back on/ })).toBeNull();
    rerender(
      <UpdatesPanel
        updates={updates.map((u) => (u.id === 'a' ? { ...u, enabled: false } : u))}
        onResetAll={onResetAll}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Turn everything back on (1 off)' }));
    expect(onResetAll).toHaveBeenCalled();
  });

  it('shows loading, error and empty states', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(<UpdatesPanel updates={[]} loading />);
    expect(screen.getByRole('status', { name: 'Loading updates' })).toBeInTheDocument();
    rerender(<UpdatesPanel updates={[]} error="Could not load updates" onRetry={onRetry} />);
    expect(screen.getByText('Could not load updates')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
    rerender(<UpdatesPanel updates={[]} />);
    expect(screen.getByText('No updates yet.')).toBeInTheDocument();
  });

  it('hides the intro in compact mode', () => {
    const { rerender } = render(<UpdatesPanel updates={updates} />);
    expect(screen.getByText(/Everything we shipped/)).toBeInTheDocument();
    rerender(<UpdatesPanel updates={updates} compact />);
    expect(screen.queryByText(/Everything we shipped/)).toBeNull();
  });
});
