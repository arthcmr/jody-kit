import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { StreamingCaret } from './StreamingCaret';

describe('StreamingCaret', () => {
  it('is a hidden decorative span with the caret class', () => {
    const { container } = render(<StreamingCaret className="extra" />);
    const c = container.firstElementChild!;
    expect(c).toHaveAttribute('data-jk', 'streaming-caret');
    expect(c).toHaveAttribute('aria-hidden', 'true');
    expect(c.className).toBe('jk-caret extra');
  });
});
