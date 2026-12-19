import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NumberStepper } from './NumberStepper';
import { Range } from './Range';
import { RangeDual } from './RangeDual';
import { clamp, decimals, percent, snap, ticksFor } from './rangeMath';

describe('rangeMath', () => {
  it('clamps, snaps and measures', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(decimals(0.25)).toBe(2);
    expect(decimals(1)).toBe(0);
    expect(snap(0.34, 0, 1, 0.1)).toBe(0.3);
    expect(snap(7, 0, 10, 5)).toBe(5);
    expect(snap(99, 0, 10, 5)).toBe(10);
    expect(percent(25, 0, 100)).toBe(25);
    expect(percent(5, 5, 5)).toBe(0);
  });
  it('builds ticks', () => {
    expect(ticksFor(false, 0, 10, 1)).toEqual([]);
    expect(ticksFor(true, 0, 4, 1).map((t) => t.value)).toEqual([0, 1, 2, 3, 4]);
    expect(ticksFor(25, 0, 100, 1).map((t) => t.value)).toEqual([0, 25, 50, 75, 100]);
    expect(ticksFor([0, 50, 200], 0, 100, 1).map((t) => t.value)).toEqual([0, 50]);
    expect(ticksFor(true, 0, 1000, 1).length).toBeLessThanOrEqual(52);
    expect(ticksFor(25, 0, 100, 1)[0]!.major).toBe(true);
  });
});

describe('Range', () => {
  it('is a native slider with a label, value and fill', () => {
    render(<Range label="Volume" defaultValue={30} min={0} max={100} />);
    const r = screen.getByRole('slider', { name: 'Volume' }) as HTMLInputElement;
    expect(r.value).toBe('30');
    expect(r.style.getPropertyValue('--v')).toBe('30%');
  });
  it('reports numbers and updates the fill', () => {
    const onChange = vi.fn();
    render(<Range label="V" defaultValue={0} max={1} step={0.01} onChange={onChange} />);
    const r = screen.getByRole('slider');
    fireEvent.change(r, { target: { value: '0.6' } });
    expect(onChange).toHaveBeenCalledWith(0.6);
    expect((r as HTMLInputElement).style.getPropertyValue('--v')).toBe('60%');
  });
  it('shows a formatted value and ticks', () => {
    const { container } = render(
      <Range label="V" defaultValue={50} showValue={(v) => `${v}%`} ticks={25} tickLabels />,
    );
    expect(screen.getByRole('status', { hidden: true }) ?? null).toBeTruthy();
    expect(container.querySelector('output')).toHaveTextContent('50%');
    expect(container.querySelectorAll('.jk-range-tick')).toHaveLength(5);
  });
  it('keys: arrows, Home and End work on the native input', async () => {
    render(<Range label="V" defaultValue={50} />);
    const r = screen.getByRole('slider') as HTMLInputElement;
    r.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(r.value).toBe('51');
    await userEvent.keyboard('{Home}');
    expect(r.value).toBe('0');
    await userEvent.keyboard('{End}');
    expect(r.value).toBe('100');
  });
});

describe('RangeDual', () => {
  function C({ onChange }: { onChange?: (v: [number, number]) => void }) {
    const [v, setV] = useState<[number, number]>([20, 60]);
    return (
      <RangeDual
        label="Price"
        value={v}
        minDistance={10}
        showValue
        onChange={(n) => {
          setV(n);
          onChange?.(n);
        }}
      />
    );
  }
  it('has two named thumbs in a group', () => {
    render(<C />);
    expect(screen.getByRole('group', { name: 'Price' })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Minimum' })).toHaveValue('20');
    expect(screen.getByRole('slider', { name: 'Maximum' })).toHaveValue('60');
    expect(document.querySelector('output')).toHaveTextContent('20 to 60');
  });
  it('keeps the minimum distance', () => {
    const onChange = vi.fn();
    render(<C onChange={onChange} />);
    fireEvent.change(screen.getByRole('slider', { name: 'Minimum' }), { target: { value: '58' } });
    expect(onChange).toHaveBeenLastCalledWith([50, 60]);
    fireEvent.change(screen.getByRole('slider', { name: 'Maximum' }), { target: { value: '52' } });
    expect(onChange).toHaveBeenLastCalledWith([50, 60]);
  });
  it('moves each thumb with the keyboard', async () => {
    render(<C />);
    const lo = screen.getByRole('slider', { name: 'Minimum' });
    lo.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(lo).toHaveValue('22');
    const hi = screen.getByRole('slider', { name: 'Maximum' });
    hi.focus();
    await userEvent.keyboard('{End}');
    expect(hi).toHaveValue('100');
  });
});

describe('NumberStepper', () => {
  function C(p: { onChange?: (n: number | null) => void; allowEmpty?: boolean }) {
    const [v, setV] = useState<number | null>(14);
    return (
      <NumberStepper
        label="Size"
        value={v}
        min={8}
        max={96}
        allowEmpty={p.allowEmpty}
        placeholder="Auto"
        onChange={(n) => {
          setV(n);
          p.onChange?.(n);
        }}
      />
    );
  }
  it('steps with the buttons and clamps at the ends', async () => {
    const user = userEvent.setup();
    render(<C />);
    await user.click(screen.getByLabelText('Increase'));
    expect(screen.getByRole('spinbutton', { name: 'Size' })).toHaveValue('15');
    await user.click(screen.getByLabelText('Decrease'));
    await user.click(screen.getByLabelText('Decrease'));
    expect(screen.getByRole('spinbutton')).toHaveValue('13');
  });
  it('steps with ArrowUp and ArrowDown, Shift and PageUp take the big step, Home and End jump', async () => {
    const user = userEvent.setup();
    render(<C />);
    const s = screen.getByRole('spinbutton');
    s.focus();
    await user.keyboard('{ArrowUp}');
    expect(s).toHaveValue('15');
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}');
    expect(s).toHaveValue('25');
    await user.keyboard('{PageDown}');
    expect(s).toHaveValue('15');
    await user.keyboard('{End}');
    expect(s).toHaveValue('96');
    expect(s).toHaveAttribute('aria-valuenow', '96');
    await user.keyboard('{Home}');
    expect(s).toHaveValue('8');
    expect(screen.getByLabelText('Decrease')).toBeDisabled();
  });
  it('commits typed text on Enter, clamps, reverts on Escape and on garbage', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<C onChange={onChange} />);
    const s = screen.getByRole('spinbutton');
    await user.clear(s);
    await user.type(s, '200{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(96);
    await user.clear(s);
    await user.type(s, '30{Escape}');
    expect(s).toHaveValue('96');
    await user.clear(s);
    await user.type(s, 'abc');
    await user.tab();
    expect(s).toHaveValue('96');
    expect(s).toHaveAttribute('aria-invalid', 'true');
  });
  it('can be emptied when allowEmpty', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<C allowEmpty onChange={onChange} />);
    const s = screen.getByRole('spinbutton');
    await user.clear(s);
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(s).toHaveValue('');
  });
});
