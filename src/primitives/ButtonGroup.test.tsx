import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ButtonGroup } from './ButtonGroup';
import { Button } from './Button';

describe('ButtonGroup', () => {
  it('renders a group, attached by default', () => {
    render(
      <ButtonGroup aria-label="Align">
        <Button>A</Button>
        <Button>B</Button>
      </ButtonGroup>,
    );
    const g = screen.getByRole('group', { name: 'Align' });
    expect(g).toHaveAttribute('data-attached', 'true');
    expect(g.children).toHaveLength(2);
  });
  it('spaces buttons when not attached', () => {
    render(
      <ButtonGroup attached={false} orientation="vertical" data-testid="g">
        <Button>A</Button>
      </ButtonGroup>,
    );
    const g = screen.getByTestId('g');
    expect(g.className).toContain('gap-2');
    expect(g).toHaveAttribute('data-orientation', 'vertical');
  });
});
