import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Badge, type BadgeTone } from './Badge';

describe('Badge', () => {
  it('defaults to neutral and passes title', () => {
    render(<Badge title="hint">New</Badge>);
    const b = screen.getByText('New');
    expect(b).toHaveClass('jk-badge', 'jk-badge-neutral');
    expect(b).toHaveAttribute('title', 'hint');
  });
  it.each(['neutral', 'dark', 'gain', 'loss', 'outline', 'warn', 'info'] as BadgeTone[])('tone %s', (tone) => {
    render(<Badge tone={tone}>{tone}</Badge>);
    expect(screen.getByText(tone)).toHaveClass(`jk-badge-${tone}`);
  });
});
