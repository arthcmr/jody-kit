import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Tag } from './Tag';

describe('Tag', () => {
  it('renders a dark tag by default and accepts a tone', () => {
    const { rerender } = render(<Tag>Beta</Tag>);
    expect(screen.getByText('Beta')).toHaveAttribute('data-tone', 'dark');
    rerender(
      <Tag tone="soft" className="x">
        Beta
      </Tag>,
    );
    expect(screen.getByText('Beta')).toHaveAttribute('data-tone', 'soft');
    expect(screen.getByText('Beta').className.endsWith('x')).toBe(true);
  });
});
