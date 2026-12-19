import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('is text only by default', () => {
    const { container } = render(<EmptyState>Clear day.</EmptyState>);
    expect(screen.getByText('Clear day.')).toBeInTheDocument();
    expect(container.querySelector('[data-jk-part="icon"]')).toBeNull();
    expect(container.querySelector('[data-jk-part="action"]')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-size', 'sm');
  });
  it('renders icon, title, description and action', () => {
    render(
      <EmptyState
        icon={<svg data-testid="i" />}
        title="No cards"
        description="Ask Jody to set up your board"
        action={<button>Set up</button>}
        size="md"
        fill
      />,
    );
    expect(screen.getByTestId('i')).toBeInTheDocument();
    expect(screen.getByText('No cards')).toBeInTheDocument();
    expect(screen.getByText('Ask Jody to set up your board')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set up' })).toBeInTheDocument();
  });
});
