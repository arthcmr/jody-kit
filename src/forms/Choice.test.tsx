import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';
import { Radio } from './Radio';
import { RadioGroup } from './RadioGroup';

describe('Checkbox', () => {
  it('toggles and reports the checked state', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Done" onChange={onChange} />);
    const c = screen.getByRole('checkbox', { name: 'Done' });
    await userEvent.click(c);
    expect(onChange).toHaveBeenLastCalledWith(true, expect.anything());
    expect(c).toBeChecked();
    await userEvent.keyboard(' ');
    expect(c).not.toBeChecked();
  });
  it('shows indeterminate and leaves it when toggled', async () => {
    function C() {
      const [on, setOn] = useState(false);
      return <Checkbox label="All" checked={on} indeterminate={!on} onChange={setOn} />;
    }
    render(<C />);
    const c = screen.getByRole('checkbox') as HTMLInputElement;
    expect(c.indeterminate).toBe(true);
    expect(c).toHaveAttribute('aria-checked', 'mixed');
    await userEvent.click(c);
    expect(c.indeterminate).toBe(false);
    expect(c).toBeChecked();
  });
  it('takes disabled and ink color variables', () => {
    render(<Checkbox aria-label="x" disabled ink="red" />);
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(screen.getByRole('checkbox').closest('label')!.style.getPropertyValue('--jk-check-ink')).toBe('red');
  });
});

describe('Radio', () => {
  it('is a native radio that reports its value', async () => {
    const onChange = vi.fn();
    render(<Radio name="g" value="a" label="A" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'A' }));
    expect(onChange).toHaveBeenCalledWith('a', expect.anything());
  });
});

const OPTS = [
  { value: 'main', label: 'Main' },
  { value: 'small', label: 'Small' },
  { value: 'tiny', label: 'Tiny', disabled: true },
  { value: 'huge', label: 'Huge' },
];

describe('RadioGroup', () => {
  it.each(['radio', 'segmented', 'choice'] as const)('%s: roles, roving tab stop and checked state', (variant) => {
    render(<RadioGroup label="Size" options={OPTS} variant={variant} defaultValue="small" />);
    expect(screen.getByRole('radiogroup', { name: 'Size' })).toBeInTheDocument();
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1]);
  });
  it('arrow keys move and select, skip disabled, wrap', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<RadioGroup label="Size" options={OPTS} defaultValue="main" onChange={onChange} />);
    screen.getByRole('radio', { name: 'Main' }).focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Small' })).toHaveFocus();
    expect(onChange).toHaveBeenLastCalledWith('small');
    await user.keyboard('{ArrowRight}'); // skips Tiny
    expect(screen.getByRole('radio', { name: 'Huge' })).toHaveFocus();
    await user.keyboard('{ArrowDown}'); // wraps
    expect(screen.getByRole('radio', { name: 'Main' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('radio', { name: 'Huge' })).toBeChecked();
    await user.keyboard('{Home}');
    expect(screen.getByRole('radio', { name: 'Main' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('radio', { name: 'Huge' })).toHaveFocus();
  });
  it('Tab enters on the checked item only; clicking selects; disabled cannot be picked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <button>before</button>
        <RadioGroup label="Size" options={OPTS} defaultValue="small" onChange={onChange} />
      </>,
    );
    await user.tab();
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Small' })).toHaveFocus();
    await user.click(screen.getByRole('radio', { name: 'Tiny' }));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole('radio', { name: 'Main' }));
    expect(onChange).toHaveBeenCalledWith('main');
  });
  it('writes a hidden input for forms', () => {
    const { container } = render(<RadioGroup label="x" options={OPTS} defaultValue="main" name="size" />);
    expect(container.querySelector('input[type="hidden"][name="size"]')).toHaveValue('main');
  });
});
