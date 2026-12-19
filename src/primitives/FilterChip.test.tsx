import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterChip } from './FilterChip';

describe('FilterChip', () => {
  it('reports the next state on click', async () => {
    const on = vi.fn();
    const { rerender } = render(
      <FilterChip selected={false} onSelectedChange={on}>
        Email
      </FilterChip>,
    );
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(screen.getByRole('button'));
    expect(on).toHaveBeenLastCalledWith(true);
    rerender(
      <FilterChip selected onSelectedChange={on}>
        Email
      </FilterChip>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(on).toHaveBeenLastCalledWith(false);
  });
  it('toggles with the keyboard', async () => {
    const on = vi.fn();
    render(
      <FilterChip selected={false} onSelectedChange={on}>
        Email
      </FilterChip>,
    );
    await userEvent.tab();
    await userEvent.keyboard(' ');
    expect(on).toHaveBeenCalledWith(true);
  });
});
