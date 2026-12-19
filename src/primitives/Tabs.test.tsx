import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tabs } from './Tabs';

const TABS = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B', disabled: true },
  { value: 'c', label: 'C' },
];

describe('Tabs', () => {
  it('has tablist and tab roles with roving tabindex', () => {
    render(<Tabs aria-label="Voice" tabs={TABS} value="a" onChange={() => {}} />);
    expect(screen.getByRole('tablist', { name: 'Voice' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'C' })).toHaveAttribute('tabindex', '-1');
  });
  it('moves with arrows, skipping disabled tabs, wraps, Home and End', async () => {
    const on = vi.fn();
    render(<Tabs aria-label="t" value="a" onChange={on} tabs={TABS} />);
    screen.getByRole('tab', { name: 'A' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(on).toHaveBeenLastCalledWith('c');
    await userEvent.keyboard('{End}');
    expect(on).toHaveBeenLastCalledWith('c');
    await userEvent.keyboard('{Home}');
    expect(on).toHaveBeenLastCalledWith('a');
    await userEvent.keyboard('{ArrowLeft}');
    expect(on).toHaveBeenLastCalledWith('c');
  });
  it('sets ids and aria-controls from idPrefix and panelId', () => {
    render(<Tabs tabs={TABS} value="a" onChange={() => {}} idPrefix="set" panelId={(v) => `panel-${v}`} />);
    const t = screen.getByRole('tab', { name: 'A' });
    expect(t).toHaveAttribute('id', 'set-a');
    expect(t).toHaveAttribute('aria-controls', 'panel-a');
  });
  it('clicking selects and size sets data-size', async () => {
    const on = vi.fn();
    render(<Tabs tabs={TABS} value="a" onChange={on} size="sm" />);
    await userEvent.click(screen.getByRole('tab', { name: 'C' }));
    expect(on).toHaveBeenCalledWith('c');
    expect(screen.getByRole('tablist')).toHaveAttribute('data-size', 'sm');
  });
});
