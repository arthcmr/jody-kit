import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ColorPicker } from './ColorPicker';
import { ColorSwatches } from './ColorSwatches';
import { CustomColor } from './CustomColor';
import { stickySwatches } from './swatchPalettes';

const COLORS = [
  { key: 'a', value: '#111111', label: 'Alpha' },
  { key: 'b', value: '#222222', label: 'Beta' },
  { key: 'c', value: '#333333', label: 'Gamma' },
  { key: 'd', value: '#444444', label: 'Delta' },
];

describe('ColorSwatches', () => {
  it('is a radio group with the chosen swatch checked', () => {
    render(<ColorSwatches colors={COLORS} value="b" label="Color" />);
    expect(screen.getByRole('radiogroup', { name: 'Color' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Beta' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Beta' }).tabIndex).toBe(0);
    expect(screen.getByRole('radio', { name: 'Alpha' }).tabIndex).toBe(-1);
  });
  it('picks by click and by arrow keys (auto activation)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ColorSwatches colors={COLORS} value="a" columns={2} onChange={onChange} />);
    await user.click(screen.getByRole('radio', { name: 'Gamma' }));
    expect(onChange).toHaveBeenLastCalledWith('c', COLORS[2]);
    screen.getByRole('radio', { name: 'Alpha' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('b', COLORS[1]);
    await user.keyboard('{ArrowDown}'); // two columns: b (index 1) -> index 3
    expect(onChange).toHaveBeenLastCalledWith('d', COLORS[3]);
  });
  it('manual activation only moves focus', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ColorSwatches colors={COLORS} value="a" activation="manual" onChange={onChange} />);
    screen.getByRole('radio', { name: 'Alpha' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Beta' })).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('b', COLORS[1]);
  });
  it('builds the sticky palette', () => {
    expect(stickySwatches()).toHaveLength(10);
    expect(stickySwatches()[0]).toMatchObject({ key: 'butter', label: 'Yellow' });
  });
});

describe('ColorPicker', () => {
  it('lists the ten colors and a custom swatch, picks and calls onDone', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    const onDone = vi.fn();
    render(<ColorPicker value="butter" onPick={onPick} onDone={onDone} />);
    expect(screen.getAllByRole('radio')).toHaveLength(10);
    expect(screen.getByRole('radio', { name: 'Yellow' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Coral' }));
    expect(onPick).toHaveBeenCalledWith('pink', { live: false });
    expect(onDone).toHaveBeenCalled();
  });
  it('opens the custom panel, commits a typed hex, and shows custom colors as selected', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    const onStart = vi.fn();
    render(<ColorPicker value={null} placement="below" onPick={onPick} onStart={onStart} />);
    await user.click(screen.getByRole('button', { name: 'Custom color' }));
    const hex = screen.getByRole('textbox', { name: 'Hex color' });
    await user.clear(hex);
    await user.type(hex, '0b99ff{Enter}');
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenLastCalledWith('#0B99FF', { live: false });
  });
});

describe('CustomColor', () => {
  it('moves hue and square with the keyboard, live', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<CustomColor value="#FF0000" onChange={onChange} />);
    const hue = screen.getByRole('slider', { name: 'Hue' });
    hue.focus();
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(hue).toHaveAttribute('aria-valuenow', '10');
    expect(onChange).toHaveBeenLastCalledWith(expect.stringMatching(/^#[0-9A-F]{6}$/), true);
    const sq = screen.getByRole('slider', { name: 'Saturation and brightness' });
    sq.focus();
    await user.keyboard('{ArrowLeft}');
    expect(sq).toHaveAttribute('aria-valuenow', '99');
  });
  it('rejects a bad hex and shows the old one', async () => {
    const user = userEvent.setup();
    render(<CustomColor value="#FF0000" onChange={() => {}} />);
    const hex = screen.getByRole('textbox', { name: 'Hex color' });
    await user.clear(hex);
    await user.type(hex, 'zzz');
    await user.tab();
    expect(hex).toHaveValue('#FF0000');
    expect(hex).toHaveAttribute('aria-invalid', 'true');
  });
  it('shows the eyedropper only when the API exists', () => {
    const { unmount } = render(<CustomColor value="#FF0000" onChange={() => {}} />);
    expect(screen.queryByLabelText('Pick a color from the screen')).toBeNull();
    unmount();
    (window as unknown as { EyeDropper: unknown }).EyeDropper = class {};
    render(<CustomColor value="#FF0000" onChange={() => {}} />);
    expect(screen.getByLabelText('Pick a color from the screen')).toBeInTheDocument();
    delete (window as unknown as { EyeDropper?: unknown }).EyeDropper;
  });
  it('drags on the hue bar', () => {
    const onChange = vi.fn();
    render(<CustomColor value="#FF0000" onChange={onChange} />);
    const hue = screen.getByRole('slider', { name: 'Hue' });
    hue.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 200,
      height: 16,
      right: 200,
      bottom: 16,
      x: 0,
      y: 0,
      toJSON() {},
    });
    fireEvent.pointerDown(hue, { clientX: 100, clientY: 8, pointerId: 1 });
    expect(hue).toHaveAttribute('aria-valuenow', '180');
  });
});
