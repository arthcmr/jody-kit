import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Segmented } from './Segmented';

const OPTS = [
  { value: 'a', label: 'Planning' },
  { value: 'b', label: 'Focus', disabled: true },
  { value: 'c', label: 'Design' },
];

describe('Segmented', () => {
  it('is a radiogroup with a roving tabindex', () => {
    render(<Segmented aria-label="Mode" options={OPTS} value="a" onChange={() => {}} />);
    expect(screen.getByRole('radiogroup', { name: 'Mode' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Planning' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Planning' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'Design' })).toHaveAttribute('tabindex', '-1');
  });
  it('moves with arrows, skipping disabled, and Home and End', async () => {
    const on = vi.fn();
    render(<Segmented options={OPTS} value="a" onChange={on} />);
    screen.getByRole('radio', { name: 'Planning' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(on).toHaveBeenLastCalledWith('c');
    await userEvent.keyboard('{ArrowLeft}');
    expect(on).toHaveBeenLastCalledWith('a');
    await userEvent.keyboard('{Home}');
    expect(on).toHaveBeenLastCalledWith('a');
    await userEvent.keyboard('{End}');
    expect(on).toHaveBeenLastCalledWith('c');
  });
  it('selection follows focus when controlled', async () => {
    function Host() {
      const [v, setV] = useState('a');
      return <Segmented options={OPTS} value={v} onChange={setV} variant="thumb" />;
    }
    render(<Host />);
    screen.getByRole('radio', { name: 'Planning' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Design' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Design' })).toHaveFocus();
  });
  it('clicks select and iconOnly uses labels as aria', async () => {
    const on = vi.fn();
    render(
      <Segmented
        iconOnly
        options={[
          { value: 'x', label: 'Gallery', icon: <svg /> },
          { value: 'y', label: 'Compact', icon: <svg /> },
        ]}
        value="x"
        onChange={on}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Compact' }));
    expect(on).toHaveBeenCalledWith('y');
    expect(screen.queryByText('Gallery')).toBeNull();
  });
});
