import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DateField } from './DateField';
import { DateRange, type DateRangeValue } from './DateRange';
import { MonthGrid } from './MonthGrid';
import { TimeField } from './TimeField';

const TODAY = '2026-12-18';

describe('MonthGrid', () => {
  it('renders a labelled grid of the month with the week start applied', () => {
    render(<MonthGrid month="2026-12-01" today={TODAY} locale="en-US" weekStartsOn={1} />);
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeInTheDocument();
    const heads = screen.getAllByRole('columnheader');
    expect(heads[0]).toHaveTextContent('Mon');
    expect(heads[6]).toHaveTextContent('Sun');
    expect(screen.getByRole('button', { name: 'Friday, December 18, 2026' })).toHaveAttribute('aria-current', 'date');
  });
  it('selects with click, and gives the tab stop to the selected day', async () => {
    const onSelect = vi.fn();
    render(<MonthGrid value="2026-12-05" today={TODAY} locale="en-US" onSelect={onSelect} />);
    expect(screen.getByRole('button', { name: /December 5, 2026/ }).tabIndex).toBe(0);
    expect(document.querySelectorAll('[data-jk-day][tabindex="0"]')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: /December 9, 2026/ }));
    expect(onSelect).toHaveBeenCalledWith('2026-12-09');
  });
  it('navigates with arrows, Home, End, PageUp, PageDown and selects with Enter', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<MonthGrid value="2026-12-18" today={TODAY} locale="en-US" onSelect={onSelect} autoFocus />);
    const at = (name: RegExp) => expect(screen.getByRole('button', { name })).toHaveFocus();
    at(/December 18, 2026/);
    await user.keyboard('{ArrowRight}');
    at(/December 19, 2026/);
    await user.keyboard('{ArrowDown}');
    at(/December 26, 2026/);
    await user.keyboard('{ArrowUp}{ArrowLeft}');
    at(/December 18, 2026/);
    await user.keyboard('{Home}');
    at(/December 13, 2026/);
    await user.keyboard('{End}');
    at(/December 19, 2026/);
    await user.keyboard('{ArrowDown}{ArrowDown}'); // 26, then 2 Jan 2027
    expect(screen.getByRole('grid')).toHaveAccessibleName('January 2027');
    at(/January 2, 2027/);
    await user.keyboard('{PageUp}');
    expect(screen.getByRole('grid')).toHaveAccessibleName('December 2026');
    at(/December 2, 2026/);
    await user.keyboard('{Shift>}{PageDown}{/Shift}');
    expect(screen.getByRole('grid')).toHaveAccessibleName('December 2027');
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('2027-12-02');
  });
  it('respects min and max: no selecting, arrows clamp', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <MonthGrid
        value="2026-12-10"
        min="2026-12-08"
        max="2026-12-20"
        today={TODAY}
        locale="en-US"
        onSelect={onSelect}
        autoFocus
      />,
    );
    const d5 = screen.getByRole('button', { name: /December 5, 2026/ });
    expect(d5).toHaveAttribute('aria-disabled', 'true');
    await user.click(d5);
    expect(onSelect).not.toHaveBeenCalled();
    await user.keyboard('{ArrowUp}{ArrowUp}'); // 3 Dec clamps to 8 Dec
    expect(screen.getByRole('button', { name: /December 8, 2026/ })).toHaveFocus();
  });
  it('pages with the buttons without stealing focus', async () => {
    const user = userEvent.setup();
    render(<MonthGrid defaultMonth="2026-12-01" today={TODAY} locale="en-US" />);
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('grid')).toHaveAccessibleName('January 2027');
    expect(screen.getByRole('button', { name: 'Next month' })).toHaveFocus();
  });
  it('lets the host draw days', () => {
    render(
      <MonthGrid month="2026-12-01" today={TODAY} renderDay={(d) => <span data-testid="d">{d.iso.slice(8)}</span>} />,
    );
    expect(screen.getAllByTestId('d')).toHaveLength(42);
  });
});

describe('DateField', () => {
  it('formats the value in the locale and parses typed text on Enter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DateField label="Due" locale="en-US" defaultValue="2026-12-18" onChange={onChange} today={TODAY} />);
    const i = screen.getByRole('textbox', { name: 'Due' });
    expect(i).toHaveValue('12/18/2026');
    await user.clear(i);
    await user.type(i, '1/2/2027{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('2027-01-02');
    expect(i).toHaveValue('01/02/2027');
  });
  it('reverts invalid or out-of-range text on blur and reports it', async () => {
    const user = userEvent.setup();
    const onInvalid = vi.fn();
    render(
      <DateField
        label="Due"
        locale="en-US"
        defaultValue="2026-12-18"
        min="2026-12-01"
        onInvalidInput={onInvalid}
        today={TODAY}
      />,
    );
    const i = screen.getByRole('textbox');
    await user.clear(i);
    await user.type(i, '11/01/2026');
    await user.tab();
    expect(onInvalid).toHaveBeenCalledWith('11/01/2026');
    expect(i).toHaveValue('12/18/2026');
  });
  it('empties to null', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DateField label="Due" locale="en-US" defaultValue="2026-12-18" onChange={onChange} />);
    await user.clear(screen.getByRole('textbox'));
    await user.tab();
    expect(onChange).toHaveBeenCalledWith(null);
  });
  it('opens with ArrowDown, moves focus into the grid, picks with the keyboard, closes and returns focus', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DateField label="Due" locale="en-US" defaultValue="2026-12-18" onChange={onChange} today={TODAY} />);
    const i = screen.getByRole('textbox', { name: 'Due' });
    i.focus();
    await user.keyboard('{ArrowDown}');
    const dialog = await screen.findByRole('dialog');
    expect(screen.getByRole('button', { name: 'Open calendar' })).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /December 18, 2026/ })).toHaveFocus());
    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-20');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(i).toHaveFocus());
    expect(i).toHaveValue('12/20/2026');
  });
  it('Escape closes the calendar without changing the value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DateField label="Due" locale="en-US" defaultValue="2026-12-18" onChange={onChange} today={TODAY} />);
    await user.click(screen.getByRole('button', { name: 'Open calendar' }));
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('TimeField', () => {
  it('parses typed times and shows them in the locale', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimeField label="Start" locale="en-US" hour12 onChange={onChange} />);
    const i = screen.getByRole('textbox', { name: 'Start' });
    await user.type(i, '9:30 pm{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('21:30');
    expect(i.getAttribute('value') ?? (i as HTMLInputElement).value).toMatch(/9:30\sPM/);
  });
  it('steps with ArrowUp and ArrowDown and shows a 24 hour display', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimeField label="Start" locale="en-GB" defaultValue="09:00" step={30} onChange={onChange} />);
    const i = screen.getByRole('textbox');
    expect(i).toHaveValue('09:00');
    i.focus();
    await user.keyboard('{ArrowUp}');
    expect(onChange).toHaveBeenLastCalledWith('09:30');
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(onChange).toHaveBeenLastCalledWith('08:30');
  });
  it('picks from the list with the keyboard', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimeField label="Start" locale="en-GB" defaultValue="09:00" step={30} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Choose a time' }));
    const list = await screen.findByRole('listbox', { name: 'Start' });
    await waitFor(() => expect(within(list).getByRole('option', { name: '09:00' })).toHaveFocus());
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('10:00');
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  });
  it('respects min and max in the list', async () => {
    const user = userEvent.setup();
    render(<TimeField label="Start" locale="en-GB" min="09:00" max="10:00" step={30} />);
    await user.click(screen.getByRole('button', { name: 'Choose a time' }));
    const list = await screen.findByRole('listbox');
    expect(
      within(list)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['09:00', '09:30', '10:00']);
  });
});

describe('DateRange', () => {
  function C({ onChange }: { onChange?: (v: DateRangeValue) => void }) {
    const [v, setV] = useState<DateRangeValue>({ start: null, end: null });
    return (
      <DateRange
        label="Trip"
        locale="en-US"
        today={TODAY}
        value={v}
        onChange={(n) => {
          setV(n);
          onChange?.(n);
        }}
      />
    );
  }
  it('picks the first then the last day, and closes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<C onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Open calendar' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('grid')).toHaveLength(2);
    await user.click(within(dialog).getByRole('button', { name: /December 20, 2026/ }));
    expect(onChange).toHaveBeenLastCalledWith({ start: '2026-12-20', end: null });
    await user.click(within(dialog).getByRole('button', { name: /January 3, 2027/ }));
    expect(onChange).toHaveBeenLastCalledWith({ start: '2026-12-20', end: '2027-01-03' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('textbox', { name: 'Start date' })).toHaveValue('12/20/2026');
    expect(screen.getByRole('textbox', { name: 'End date' })).toHaveValue('01/03/2027');
  });
  it('swaps ends picked out of order', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<C onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Open calendar' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /December 20, 2026/ }));
    await user.click(within(dialog).getByRole('button', { name: /December 10, 2026/ }));
    expect(onChange).toHaveBeenLastCalledWith({ start: '2026-12-10', end: '2026-12-20' });
  });
  it('accepts typed days and keyboard navigation across the two months', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<C onChange={onChange} />);
    await user.type(screen.getByRole('textbox', { name: 'Start date' }), '12/01/2026{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ start: '2026-12-01', end: null });
    await user.type(screen.getByRole('textbox', { name: 'End date' }), '12/05/2026{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ start: '2026-12-01', end: '2026-12-05' });
    screen.getByRole('textbox', { name: 'Start date' }).focus();
    await user.keyboard('{ArrowDown}');
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /December 1, 2026/ })).toHaveFocus());
    await user.keyboard('{PageDown}');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /January 1, 2027/ })).toHaveFocus());
    expect(within(dialog).getAllByRole('grid')).toHaveLength(2);
    expect(within(dialog).getByRole('grid', { name: 'December 2026' })).toBeInTheDocument();
  });
});
