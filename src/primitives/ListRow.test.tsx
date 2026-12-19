import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ListRow } from './ListRow';

describe('ListRow', () => {
  it('renders title, subtitle, leading and trailing', () => {
    render(
      <ListRow
        title="Budget sign-off"
        subtitle="From Sam, Finance"
        leading={<i data-testid="lead" />}
        trailing={<button>Approve</button>}
      />,
    );
    expect(screen.getByText('Budget sign-off')).toBeInTheDocument();
    expect(screen.getByText('From Sam, Finance')).toBeInTheDocument();
    expect(screen.getByTestId('lead')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
  });
  it('is not a button without onClick', () => {
    render(<ListRow title="Plain" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('makes the body a button with onClick, and the trailing action does not trigger it', async () => {
    const onClick = vi.fn();
    const onAct = vi.fn();
    render(<ListRow title="Open me" onClick={onClick} trailing={<button onClick={onAct}>Act</button>} />);
    await userEvent.click(screen.getByRole('button', { name: 'Open me' }));
    expect(onClick).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Act' }));
    expect(onAct).toHaveBeenCalledOnce();
    expect(onClick).toHaveBeenCalledOnce();
  });
  it('supports keyboard activation', async () => {
    const onClick = vi.fn();
    render(<ListRow title="Key" onClick={onClick} />);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });
  it('marks selected, density, variant and dimmed', () => {
    const { container } = render(<ListRow title="Sel" selected density="compact" variant="divided" dimmed as="li" />);
    const r = container.firstElementChild!;
    expect(r.tagName).toBe('LI');
    expect(r).toHaveAttribute('aria-current', 'true');
    expect(r).toHaveAttribute('data-selected');
    expect(r).toHaveAttribute('data-density', 'compact');
    expect(r).toHaveAttribute('data-variant', 'divided');
    expect(r).toHaveAttribute('data-dimmed');
  });
  it('does not fire when disabled', async () => {
    const onClick = vi.fn();
    render(<ListRow title="Off" onClick={onClick} disabled />);
    await userEvent.click(screen.getByRole('button', { name: 'Off' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});
