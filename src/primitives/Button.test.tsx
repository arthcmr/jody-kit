import { describe, expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './Button';

describe('Button', () => {
  it('renders a type="button" by default with the data-jk hook', () => {
    render(<Button>Save</Button>);
    const b = screen.getByRole('button', { name: 'Save' });
    expect(b).toHaveAttribute('type', 'button');
    expect(b).toHaveAttribute('data-jk', 'button');
    expect(b).toHaveAttribute('data-variant', 'secondary');
  });

  it('applies variant, size and shape classes, className last', () => {
    render(
      <Button variant="primary" size="lg" shape="pill" className="extra">
        Go
      </Button>,
    );
    const b = screen.getByRole('button');
    expect(b.className).toContain('jk-btn-primary');
    expect(b.className).toContain('h-10');
    expect(b.className).toContain('rounded-full');
    expect(b.className.endsWith('extra')).toBe(true);
  });

  it('calls onClick and forwards the ref', async () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button ref={ref} onClick={onClick}>
        Click
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledOnce();
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it('does not fire when disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        No
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders icon and kbd hint', () => {
    render(
      <Button icon={<svg data-testid="icon" />} kbd="⌘K">
        Search
      </Button>,
    );
    expect(screen.getByTestId('icon')).toBeInTheDocument();
    expect(screen.getByText('⌘K').tagName).toBe('KBD');
  });
});
