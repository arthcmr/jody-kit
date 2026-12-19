import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusPill, type StatusPillTone } from './StatusPill';

describe('StatusPill', () => {
  it('defaults to neutral', () => {
    render(<StatusPill>To do</StatusPill>);
    expect(screen.getByText('To do')).toHaveAttribute('data-tone', 'neutral');
  });
  it.each(['neutral', 'blue', 'green', 'amber', 'red'] as StatusPillTone[])('tone %s', (tone) => {
    render(
      <StatusPill tone={tone} dot>
        {tone}
      </StatusPill>,
    );
    expect(screen.getByText(tone)).toHaveAttribute('data-tone', tone);
  });
});
