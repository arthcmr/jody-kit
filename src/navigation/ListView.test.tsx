import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ListView, type ListViewGroup, type ListViewRow } from './ListView';

const groups: ListViewGroup[] = [
  { key: 'now', label: 'Do now', dot: 'rgb(var(--loss))' },
  { key: 'later', label: 'Schedule' },
];
const rows: ListViewRow[] = [
  { id: '1', text: 'Draft the brief', group: 'now', column: 'todo', color: 'var(--acc-soft)' },
  { id: '2', text: 'Book the venue', group: 'later', column: 'jody' },
  { id: '3', text: 'Review pricing', group: null, column: 'you' },
  { id: '4', text: 'Send invoices', column: 'done' },
  { id: '5', text: '   ', column: 'todo' },
];

describe('ListView', () => {
  it('groups by quadrant with an unsorted group, and counts', () => {
    render(<ListView rows={rows} groups={groups} onOpen={() => {}} />);
    const side = screen.getByRole('complementary', { name: 'By quadrant' });
    expect(within(side).getByRole('region', { name: 'Do now' })).toHaveTextContent('Draft the brief');
    expect(within(side).getByRole('region', { name: 'Not sorted yet' })).toHaveTextContent('Review pricing');
    expect(within(side).getByRole('region', { name: 'Not sorted yet' })).toHaveTextContent('Send invoices');
    // rows with no text are skipped
    expect(screen.getAllByRole('button', { name: 'Draft the brief' })).toHaveLength(2);
  });

  it('puts rows in kanban columns and shows empty lines', () => {
    render(<ListView rows={rows.filter((r) => r.id !== '3')} groups={groups} onOpen={() => {}} />);
    expect(
      within(screen.getByRole('region', { name: 'Needs you' })).getByText('Nothing needs you'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Done' })).getByRole('button', { name: 'Send invoices' }),
    ).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'To do' })).getByRole('heading')).toHaveTextContent('To do1');
  });

  it('opens a row and marks a to-do done', async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    const done = vi.fn();
    render(<ListView rows={rows} groups={groups} onOpen={open} onMarkDone={done} />);
    const todo = screen.getByRole('region', { name: 'To do' });
    await user.click(within(todo).getByRole('button', { name: 'Draft the brief' }));
    expect(open).toHaveBeenCalledWith('1');
    await user.click(within(todo).getByRole('button', { name: 'Mark done: Draft the brief' }));
    expect(done).toHaveBeenCalledWith('1');
    expect(
      within(screen.getByRole('region', { name: 'Done' })).queryByRole('button', { name: /Mark done/ }),
    ).toBeNull();
  });

  it('has no done buttons without onMarkDone, and says so when empty', () => {
    const { rerender } = render(<ListView rows={rows} groups={groups} onOpen={() => {}} />);
    expect(screen.queryByRole('button', { name: /Mark done/ })).toBeNull();
    rerender(<ListView rows={[]} groups={groups} onOpen={() => {}} />);
    expect(screen.getByText(/Write a few stickies/)).toBeInTheDocument();
  });
});
