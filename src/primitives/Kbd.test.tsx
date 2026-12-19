import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Kbd } from './Kbd';

describe('Kbd', () => {
  it('renders a kbd element', () => {
    render(<Kbd className="extra">N</Kbd>);
    const k = screen.getByText('N');
    expect(k.tagName).toBe('KBD');
    expect(k).toHaveClass('jk-kbd', 'extra');
  });
});
