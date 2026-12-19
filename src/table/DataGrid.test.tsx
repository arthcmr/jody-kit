import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataGrid, type DataGridProps, type TableChange } from './DataGrid';
import { SimpleTable } from './SimpleTable';
import type { TableData } from './core/model';

const sample = (): TableData => ({
  title: 'Orders',
  cols: [
    { id: 'item', name: 'Item', kind: 'text', w: 160 },
    { id: 'qty', name: 'Qty', kind: 'number', w: 100 },
    { id: 'price', name: 'Price', kind: 'currency', w: 120 },
    { id: 'done', name: 'Done', kind: 'checkbox', w: 96 },
  ],
  rows: [
    { id: 'r1', cells: { item: 'Pens', qty: '4', price: '2.5', done: true } },
    { id: 'r2', cells: { item: 'Paper', qty: '1', price: '10' } },
    { id: 'r3', cells: { item: 'Total', qty: '=SUM(B1:B2)', price: '=B1*C1+B2*C2' } },
  ],
});

function Harness(
  props: Partial<DataGridProps> & { initial?: TableData; spy?: (t: TableData, c: TableChange) => void },
) {
  const { initial = sample(), spy, ...rest } = props;
  const [t, setT] = useState(initial);
  let n = 0;
  return (
    <DataGrid
      table={t}
      locale="en-US"
      makeId={(p) => `${p}-new-${++n}`}
      onChange={(next, change) => {
        spy?.(next, change);
        setT(next);
      }}
      {...rest}
    />
  );
}

const cell = (r: number, c: number) => document.querySelector<HTMLElement>(`[data-cell="${r},${c}"]`)!;
const activeCell = () => document.querySelector<HTMLElement>('[data-active]');

describe('DataGrid: rendering', () => {
  it('renders headers, typed values, formulas and roles', () => {
    render(<Harness />);
    const grid = screen.getByRole('grid', { name: 'Table' });
    expect(grid).toHaveAttribute('aria-rowcount', '4');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Row',
      'Item',
      'Qty',
      'Price',
      'Done',
      '',
    ]);
    expect(cell(0, 2)).toHaveTextContent('$2.50');
    expect(cell(2, 1)).toHaveTextContent('5');
    expect(cell(2, 2)).toHaveTextContent('$20.00');
    expect(cell(0, 1).className).toContain('justify-end');
    expect(within(cell(0, 3)).getByRole('checkbox')).toBeChecked();
    expect(screen.getByRole('button', { name: 'New row' })).toBeInTheDocument();
    // one tab stop in the body
    expect(document.querySelectorAll('[role="gridcell"][tabindex="0"]').length).toBe(1);
  });

  it('formula errors show their code in red', () => {
    const t = sample();
    t.rows[0]!.cells.item = '=1/0';
    render(<Harness initial={t} />);
    const span = cell(0, 0).querySelector('span')!;
    expect(span).toHaveTextContent('#DIV/0!');
    expect(span.className).toContain('text-loss');
  });

  it('read only hides editing chrome', () => {
    render(<DataGrid table={sample()} readOnly />);
    expect(screen.queryByRole('button', { name: 'New row' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a column' })).toBeNull();
    expect(screen.getByRole('grid')).toHaveAttribute('aria-readonly', 'true');
  });

  it('accepts the legacy check kind', () => {
    const t = sample();
    (t.cols[3] as { kind: string }).kind = 'check';
    render(<DataGrid table={t} />);
    expect(within(cell(0, 3)).getByRole('checkbox')).toBeChecked();
  });

  it('loading and error states', () => {
    const { rerender } = render(<DataGrid table={sample()} loading />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading table');
    rerender(<DataGrid table={sample()} error="Could not load" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load');
  });
});

describe('DataGrid: keyboard', () => {
  it('arrows, Home/End, Ctrl+arrows, Shift extends', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    act(() => cell(0, 0).focus());
    await user.keyboard('{ArrowDown}');
    expect(activeCell()).toBe(cell(0, 0));
    await user.keyboard('{ArrowDown}{ArrowRight}');
    expect(activeCell()).toBe(cell(1, 1));
    expect(document.activeElement).toBe(cell(1, 1));
    await user.keyboard('{End}');
    expect(activeCell()).toBe(cell(1, 3));
    await user.keyboard('{Home}');
    expect(activeCell()).toBe(cell(1, 0));
    await user.keyboard('{Control>}{ArrowDown}{/Control}');
    expect(activeCell()).toBe(cell(2, 0));
    await user.keyboard('{Shift>}{ArrowUp}{ArrowRight}{/Shift}');
    expect(cell(1, 1)).toHaveAttribute('aria-selected', 'true');
    expect(cell(2, 0)).toHaveAttribute('aria-selected', 'true');
    expect(cell(0, 0)).toHaveAttribute('aria-selected', 'false');
    await user.keyboard('{Escape}');
    expect(cell(2, 0)).toHaveAttribute('aria-selected', 'false');
  });

  it('Ctrl+A, Shift+Space, Ctrl+Space', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    act(() => cell(1, 1).focus());
    await user.keyboard('{ArrowRight}{ArrowLeft}');
    await user.keyboard('{Shift>} {/Shift}');
    expect([0, 1, 2, 3].every((c) => cell(1, c).getAttribute('aria-selected') === 'true')).toBe(true);
    expect(cell(0, 0)).toHaveAttribute('aria-selected', 'false');
    await user.keyboard('{Escape}{Control>} {/Control}');
    expect([0, 1, 2].every((r) => cell(r, 0).getAttribute('aria-selected') === 'true')).toBe(true);
    await user.keyboard('{Control>}a{/Control}');
    expect(document.querySelectorAll('[role="gridcell"][aria-selected="true"]').length).toBe(12);
  });

  it('typing edits, Enter commits and moves down, Escape cancels', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    act(() => cell(0, 0).focus());
    await user.keyboard('{ArrowDown}');
    await user.keyboard('Markers{Enter}');
    expect(cell(0, 0)).toHaveTextContent('Markers');
    expect(spy.mock.calls.at(-1)![1]).toMatchObject({ type: 'edit', row: 0, column: 0 });
    expect(activeCell()).toBe(cell(1, 0));
    await user.keyboard('{F2}');
    const input = screen.getByRole('textbox', { name: 'Item, row 2' });
    expect(input).toHaveValue('Paper');
    await user.keyboard('zzz{Escape}');
    expect(cell(1, 0)).toHaveTextContent('Paper');
    expect(document.activeElement).toBe(cell(1, 0));
  });

  it('Tab commits and moves right; double-click edits', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.dblClick(cell(1, 1));
    const input = screen.getByRole('textbox', { name: 'Qty, row 2' });
    await user.clear(input);
    await user.type(input, '6{Tab}');
    expect(cell(1, 1)).toHaveTextContent('6');
    expect(activeCell()).toBe(cell(1, 2));
  });

  it('formula results update when inputs change', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(cell(2, 1)).toHaveTextContent('5');
    act(() => cell(0, 1).focus());
    await user.keyboard('{ArrowRight}'); // the first key selects the focused cell
    await user.keyboard('10{Enter}');
    expect(cell(2, 1)).toHaveTextContent('11');
    expect(cell(2, 2)).toHaveTextContent('$35.00');
  });

  it('shows the formula line for the active formula cell', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(cell(2, 1));
    expect(document.querySelector('[data-jk-part="formula-line"]')).toHaveTextContent('B3: =SUM(B1:B2)');
  });

  it('Enter and Space toggle checkboxes; Delete clears the range', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(cell(1, 3));
    await user.keyboard('{Enter}');
    expect(within(cell(1, 3)).getByRole('checkbox')).toBeChecked();
    await user.keyboard(' ');
    expect(within(cell(1, 3)).getByRole('checkbox')).not.toBeChecked();
    await user.click(cell(0, 0));
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}{Delete}');
    expect(cell(0, 0)).toHaveTextContent('');
    expect(cell(0, 1)).toHaveTextContent('');
    expect(cell(0, 2)).toHaveTextContent('$2.50');
  });

  it('PageDown moves by a page and stays in bounds', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(cell(0, 0));
    await user.keyboard('{PageDown}');
    expect(activeCell()).toBe(cell(2, 0));
    await user.keyboard('{PageUp}');
    expect(activeCell()).toBe(cell(0, 0));
  });
});

describe('DataGrid: clipboard', () => {
  it('copy writes TSV of the range through the native event', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(cell(0, 0));
    await user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');
    const setData = vi.fn();
    fireEvent.copy(cell(1, 1), { clipboardData: { setData, getData: () => '' } });
    expect(setData).toHaveBeenCalledWith('text/plain', 'Pens\t4\nPaper\t1');
  });

  it('paste grows the table', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    await user.click(cell(2, 3));
    fireEvent.paste(cell(2, 3), { clipboardData: { getData: () => 'yes\tA\nno\tB', setData: () => undefined } });
    const [next, change] = spy.mock.calls.at(-1)!;
    expect(change).toMatchObject({ type: 'paste', range: { r0: 2, r1: 3, c0: 3, c1: 4 } });
    expect(next.cols).toHaveLength(5);
    expect(next.cols[4].name).toBe('E');
    expect(next.rows).toHaveLength(4);
    expect(screen.getAllByRole('row')).toHaveLength(5);
    expect(cell(3, 4)).toHaveTextContent('B');
    expect(within(cell(2, 3)).getByRole('checkbox')).toBeChecked();
  });

  it('uses clipboard callbacks when given', async () => {
    const user = userEvent.setup();
    const write = vi.fn();
    const read = vi.fn(async () => 'X');
    render(<Harness clipboard={{ read, write }} />);
    await user.click(cell(0, 0));
    await user.keyboard('{Control>}c{/Control}');
    expect(write).toHaveBeenCalledWith('Pens');
    await user.keyboard('{Control>}v{/Control}');
    await act(async () => undefined);
    expect(cell(0, 0)).toHaveTextContent('X');
    await user.keyboard('{Control>}x{/Control}');
    expect(write).toHaveBeenLastCalledWith('X');
    expect(cell(0, 0)).toHaveTextContent('');
  });
});

describe('DataGrid: menus, sort, resize, rows and columns', () => {
  it('sorts from the column menu and shows an indicator', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    await user.click(screen.getByRole('button', { name: 'Item column options' }));
    const menu = screen.getByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((m) => m.textContent),
    ).toEqual([
      'Rename',
      'Text',
      'Number',
      'Currency',
      'Percent',
      'Checkbox',
      'Date',
      'Sort A to Z',
      'Sort Z to A',
      'Insert left',
      'Insert right',
      'Delete column',
    ]);
    await user.click(within(menu).getByRole('menuitem', { name: 'Sort Z to A' }));
    expect(spy.mock.calls.at(-1)![1]).toMatchObject({ type: 'sort', column: 0 });
    expect([0, 1, 2].map((r) => cell(r, 0).textContent)).toEqual(['Total', 'Pens', 'Paper']);
    expect(screen.getAllByRole('columnheader')[1]).toHaveAttribute('aria-sort', 'descending');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('changes a column type', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Qty column options' }));
    await user.click(screen.getByRole('menuitem', { name: 'Percent' }));
    expect(cell(0, 1)).toHaveTextContent('4%');
  });

  it('keyboard opens the column menu and arrows move through it', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(cell(0, 1));
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    const menu = screen.getByRole('menu', { name: 'Qty column' });
    expect(document.activeElement).toHaveTextContent('Rename');
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toHaveTextContent('Text');
    await user.keyboard('{Escape}');
    expect(menu).not.toBeInTheDocument();
    expect(document.activeElement).toBe(cell(0, 1));
  });

  it('row menu inserts, duplicates and deletes rows', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Row 1 options' }));
    await user.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(cell(1, 0)).toHaveTextContent('Pens');
    await user.click(screen.getByRole('button', { name: 'Row 2 options' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete row' }));
    expect(screen.getAllByRole('row')).toHaveLength(4);
    await user.click(screen.getByRole('button', { name: 'Row 1 options' }));
    await user.click(screen.getByRole('menuitem', { name: 'Insert above' }));
    expect(cell(0, 0)).toHaveTextContent('');
    expect(cell(1, 0)).toHaveTextContent('Pens');
  });

  it('adds rows and columns from the buttons', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'New row' }));
    expect(screen.getAllByRole('row')).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Add a column' }));
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toContain('E');
  });

  it('renames a column by double-click', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.dblClick(screen.getByText('Item'));
    const input = screen.getByRole('textbox', { name: 'Rename Item' });
    await user.clear(input);
    await user.type(input, 'Product{Enter}');
    expect(screen.getAllByRole('columnheader')[1]).toHaveTextContent('Product');
  });

  it('resizes a column with live steps then a final one', () => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    const grip = document.querySelector<HTMLElement>('[data-jk-part="resize"]')!;
    fireEvent.pointerDown(grip, { clientX: 100, button: 0 });
    fireEvent.pointerMove(window, { clientX: 140 });
    fireEvent.pointerMove(window, { clientX: 180 });
    fireEvent.pointerUp(window, { clientX: 180 });
    const changes = spy.mock.calls.map((c) => c[1] as TableChange);
    expect(changes.map((c) => c.live)).toEqual([true, true, false]);
    expect(spy.mock.calls.at(-1)![0].cols[0].w).toBe(240);
    expect(cell(0, 0).style.width).toBe('240px');
  });

  it('reorders columns by dragging the header', () => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    const grid = screen.getByRole('grid');
    // jsdom has no layout: give the grid a box so pointer x maps to columns
    grid.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 520,
      height: 200,
      right: 520,
      bottom: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    Object.defineProperty(grid, 'offsetWidth', { value: 520 });
    const head = screen.getAllByRole('columnheader')[1]!;
    fireEvent.pointerDown(head, { clientX: 60, button: 0 });
    fireEvent.pointerMove(window, { clientX: 300 });
    expect(document.querySelector('[data-jk-part="drop-line"]')).toBeTruthy();
    fireEvent.pointerUp(window, { clientX: 300 });
    expect(spy.mock.calls.at(-1)![1]).toMatchObject({ type: 'moveColumn', column: 1 });
    expect(spy.mock.calls.at(-1)![0].cols.map((c: { id: string }) => c.id)).toEqual(['qty', 'item', 'price', 'done']);
  });
});

describe('DataGrid: filters and virtualization', () => {
  it('filter row hides rows and keeps data row numbers', async () => {
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    render(<Harness filterRow onFiltersChange={onFiltersChange} />);
    await user.type(screen.getByRole('textbox', { name: 'Filter Item' }), 'pa');
    expect(onFiltersChange).toHaveBeenLastCalledWith({ item: 'pa' });
    expect(cell(0, 0)).toHaveTextContent('Paper');
    expect(cell(1, 0)).toBeNull();
    expect(screen.getByRole('button', { name: 'Row 2 options' })).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter Done' }), 'checked');
    expect(screen.getByRole('status')).toHaveTextContent('No rows match the filters');
  });

  it('edits through a filtered view hit the right data row', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Harness filterRow filters={{ item: 'paper' }} spy={spy} />);
    await user.dblClick(cell(0, 1));
    await user.type(screen.getByRole('textbox', { name: 'Qty, row 2' }), '0{Enter}');
    expect(spy.mock.calls.at(-1)![0].rows[1].cells.qty).toBe('10');
  });

  it('virtualizes long tables', () => {
    const rows = Array.from({ length: 1000 }, (_, i) => ({ id: `r${i}`, cells: { a: `Row ${i}` } }));
    render(<DataGrid table={{ cols: [{ id: 'a', name: 'A', kind: 'text' }], rows }} style={{ height: 300 }} />);
    const drawn = screen.getAllByRole('row').length - 1;
    expect(drawn).toBeLessThan(60);
    expect(screen.getByRole('grid')).toHaveAttribute('aria-rowcount', '1001');
  });

  it('keyboard navigation reaches virtualized rows', async () => {
    const user = userEvent.setup();
    const rows = Array.from({ length: 500 }, (_, i) => ({ id: `r${i}`, cells: { a: `Row ${i}` } }));
    render(<DataGrid table={{ cols: [{ id: 'a', name: 'A', kind: 'text' }], rows }} onChange={() => undefined} />);
    act(() => cell(0, 0).focus());
    await user.keyboard('{ArrowDown}{Control>}{ArrowDown}{/Control}');
    expect(activeCell()).toBe(cell(499, 0));
    expect(document.activeElement).toBe(cell(499, 0));
  });

  it('does not virtualize small tables', () => {
    render(<DataGrid table={sample()} virtualize="auto" />);
    expect(screen.getAllByRole('row')).toHaveLength(4);
  });
});

describe('SimpleTable', () => {
  it('caps rows and shows the more footer', () => {
    const rows = Array.from({ length: 15 }, (_, i) => [`Item ${i}`, i]);
    render(<SimpleTable columns={['Name', 'Count']} rows={rows} label="Items" />);
    expect(screen.getByRole('table', { name: 'Items' })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(13);
    expect(screen.getByText('+ 3 more')).toBeInTheDocument();
  });

  it('object rows, maxRows, no footer when everything fits', () => {
    render(<SimpleTable rows={[{ a: 'x', b: 2 }]} maxRows={5} />);
    expect(screen.getByRole('cell', { name: '2' })).toBeInTheDocument();
    expect(screen.queryByText(/more/)).toBeNull();
    expect(document.querySelector('thead')).toBeNull();
  });

  it('empty, loading and error', () => {
    const { rerender } = render(<SimpleTable rows={[]} />);
    expect(screen.getByText('No rows yet.')).toBeInTheDocument();
    rerender(<SimpleTable rows={[]} loading columns={['A']} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    rerender(<SimpleTable rows={[]} error="Nope" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Nope');
  });
});
