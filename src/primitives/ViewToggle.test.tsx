import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ViewToggle } from './ViewToggle';

describe('ViewToggle', () => {
  it('is an icon-only radiogroup named View with labels as aria', async () => {
    const on = vi.fn();
    render(
      <ViewToggle
        value="gallery"
        onChange={on}
        options={[
          { value: 'gallery', label: 'Gallery', icon: <svg /> },
          { value: 'summary', label: 'Summary', icon: <svg /> },
        ]}
      />,
    );
    expect(screen.getByRole('radiogroup', { name: 'View' })).toHaveAttribute('data-icon-only', 'true');
    expect(screen.getByRole('radio', { name: 'Gallery' })).toHaveAttribute('title', 'Gallery');
    await userEvent.click(screen.getByRole('radio', { name: 'Summary' }));
    expect(on).toHaveBeenCalledWith('summary');
  });
});
