import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Count } from './Count';

describe('Count', () => {
  it('renders the number and the floating flag', () => {
    render(
      <Count floating tone="ink">
        12
      </Count>,
    );
    const c = screen.getByText('12');
    expect(c).toHaveAttribute('data-floating', 'true');
    expect(c).toHaveAttribute('data-tone', 'ink');
  });
});
