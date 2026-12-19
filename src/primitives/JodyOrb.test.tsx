import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { JodyOrb } from './JodyOrb';

describe('JodyOrb', () => {
  it('is decorative by default at 24px', () => {
    const { container } = render(<JodyOrb />);
    const o = container.firstElementChild!;
    expect(o).toHaveAttribute('data-jk', 'jody-orb');
    expect(o).toHaveAttribute('data-size', '24');
    expect(o).toHaveAttribute('aria-hidden', 'true');
  });
  it('takes each size and an accessible label', () => {
    for (const s of [20, 24, 32, 40] as const) {
      const { unmount } = render(<JodyOrb size={s} label="Jody" />);
      expect(screen.getByRole('img', { name: 'Jody' })).toHaveAttribute('data-size', String(s));
      unmount();
    }
  });
});
