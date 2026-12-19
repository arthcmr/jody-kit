import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test';
import { DataGrid, type TableData } from 'jody-kit/table';
import { TableCardShell, bigTable, orders } from './_shared';

const meta = {
  title: 'Table/DataGrid',
  component: DataGrid,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Spreadsheet-like table ported from jody-app `tables/Grid.jsx`: range selection, TSV copy and paste that grows the table, inline editor, formulas with =, per-column type and sort menus, column resize. Extensions: sticky header, row virtualization (auto above 200 rows), column reorder, filter row, full keyboard navigation, pinned first column. Shown inside the table card chrome.',
      },
    },
  },
  args: { table: orders() },
} satisfies Meta<typeof DataGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

const cellOf = (root: HTMLElement, r: number, c: number) => root.querySelector<HTMLElement>(`[data-cell="${r},${c}"]`)!;
const frame = (children: ReactNode) => <div style={{ paddingTop: 34 }}>{children}</div>;

const formulasTable = (): TableData => ({
  title: 'Budget',
  cols: [
    { id: 'item', name: 'Item', kind: 'text', w: 180 },
    { id: 'qty', name: 'Qty', kind: 'number', w: 90 },
    { id: 'price', name: 'Unit price', kind: 'currency', w: 120 },
    { id: 'total', name: 'Total', kind: 'currency', w: 120 },
    { id: 'note', name: 'Note', kind: 'text', w: 200 },
  ],
  rows: [
    {
      id: 'a',
      cells: { item: 'Starter kit', qty: '4', price: '25', total: '=B1*C1', note: '=IF(D1>50,"Large","Small")' },
    },
    { id: 'b', cells: { item: 'Workshop seat', qty: '2', price: '120', total: '=B2*C2', note: '=UPPER(A2)' } },
    { id: 'c', cells: { item: 'Support pack', qty: '1', price: '60', total: '=B3*C3', note: '=CONCAT(A3," x",B3)' } },
    { id: 'd', cells: { item: 'Totals', qty: '=SUM(B1:B3)', total: '=SUM(D1:D3)', note: '=ROUND(AVERAGE(D1:D3),1)' } },
    { id: 'e', cells: { item: 'Broken', qty: '=1/0', price: '=NOPE()', total: '=D5', note: '=-2^2' } },
  ],
});

/** The orders table in the card. Play: arrows move, Shift extends, typing edits, Enter commits. */
export const Default: Story = {
  render: () => frame(<TableCardShell initial={orders()} />),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const grid = c.getByRole('grid');
    await userEvent.click(cellOf(grid, 0, 0));
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await expect(cellOf(grid, 1, 1)).toHaveAttribute('data-active');
    await expect(document.activeElement).toBe(cellOf(grid, 1, 1));
    await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');
    await expect(cellOf(grid, 2, 2)).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Escape}{Escape}');
    await userEvent.click(cellOf(grid, 0, 0));
    await userEvent.keyboard('Gift card{Enter}');
    await expect(cellOf(grid, 0, 0)).toHaveTextContent('Gift card');
    await expect(cellOf(grid, 1, 0)).toHaveAttribute('data-active');
    await userEvent.keyboard('{Escape}');
  },
};

/** Formulas, results and error codes. Play: an input change updates the formula results. */
export const Formulas: Story = {
  render: () => frame(<TableCardShell initial={formulasTable()} />),
  play: async ({ canvasElement }) => {
    const grid = within(canvasElement).getByRole('grid');
    await expect(cellOf(grid, 3, 3)).toHaveTextContent('$400.00');
    await expect(cellOf(grid, 4, 4)).toHaveTextContent('4');
    await userEvent.dblClick(cellOf(grid, 0, 1));
    const input = within(grid).getByRole('textbox', { name: 'Qty, row 1' });
    await userEvent.clear(input);
    await userEvent.type(input, '10{Enter}');
    await expect(cellOf(grid, 0, 3)).toHaveTextContent('$250.00');
    await expect(cellOf(grid, 3, 1)).toHaveTextContent('13');
    await expect(cellOf(grid, 3, 3)).toHaveTextContent('$550.00');
    // the formula line shows what the active cell holds
    await userEvent.click(cellOf(grid, 3, 3));
    await expect(canvasElement.querySelector('[data-jk-part="formula-line"]')).toHaveTextContent('D4: =SUM(D1:D3)');
  },
};

/** Every column type: text, number, currency, percent, date, checkbox. Play: sort from the column menu. */
export const TypedColumns: Story = {
  render: () =>
    frame(
      <TableCardShell
        initial={{
          ...orders(),
          cols: [...orders().cols, { id: 'paid', name: 'Paid', kind: 'checkbox', w: 80 }],
        }}
      />,
    ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const grid = c.getByRole('grid');
    await userEvent.click(c.getByRole('button', { name: 'Units column options' }));
    await userEvent.click(c.getByRole('menuitem', { name: 'Sort Z to A' }));
    const units = [0, 1, 2, 3, 4, 5].map((r) => Number(cellOf(grid, r, 1).textContent));
    await expect([...units].sort((a, b) => b - a)).toEqual(units);
    await expect(c.getAllByRole('columnheader')[2]).toHaveAttribute('aria-sort', 'descending');
  },
};

/** 5,000 rows: only the visible rows are drawn. Play: Ctrl+End reaches the last row. */
export const Large: Story = {
  render: () => frame(<TableCardShell initial={bigTable(5000)} height={520} />),
  play: async ({ canvasElement }) => {
    const grid = within(canvasElement).getByRole('grid');
    await expect(grid).toHaveAttribute('aria-rowcount', '5001');
    await expect(within(grid).getAllByRole('row').length).toBeLessThan(80);
    await userEvent.click(cellOf(grid, 0, 0));
    await userEvent.keyboard('{Control>}{End}{/Control}');
    await waitFor(() => expect(cellOf(grid, 4999, 5)).toHaveAttribute('data-active'));
    await userEvent.keyboard('{Control>}{Home}{/Control}');
    await waitFor(() => expect(cellOf(grid, 0, 0)).toHaveAttribute('data-active'));
  },
};

/** No editing chrome. Play: range select then copy produces TSV through the clipboard callback. */
export const ReadOnly: Story = {
  args: { clipboard: { write: fn() } },
  render: (args) => frame(<TableCardShell initial={orders()} readOnly clipboard={args.clipboard} />),
  play: async ({ canvasElement, args }) => {
    const grid = within(canvasElement).getByRole('grid');
    await expect(within(canvasElement).queryByRole('button', { name: 'New row' })).toBeNull();
    await userEvent.click(cellOf(grid, 0, 0));
    await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');
    await userEvent.keyboard('{Control>}c{/Control}');
    const text = cellOf(grid, 0, 0).textContent + '\t' + orders().rows[0]!.cells.units;
    await expect(args.clipboard!.write).toHaveBeenCalledWith(expect.stringContaining(text));
    const written = (args.clipboard!.write as ReturnType<typeof fn>).mock.calls[0]![0] as string;
    await expect(written.split('\n')).toHaveLength(2);
    await expect(written.split('\n')[0]!.split('\t')).toHaveLength(2);
  },
};

/** Filter row under the headers. Play: filter by text, then a number range; an impossible filter is empty. */
export const WithFilterRow: Story = {
  render: () => frame(<TableCardShell initial={bigTable(40)} filterRow height={460} />),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const grid = c.getByRole('grid');
    await userEvent.type(c.getByRole('textbox', { name: 'Filter Region' }), 'north');
    await waitFor(() => expect(cellOf(grid, 0, 1)).toHaveTextContent('North'));
    await userEvent.type(c.getByRole('textbox', { name: 'Filter Units' }), '> 1000');
    await expect(c.getByRole('status')).toHaveTextContent('No rows match the filters');
    await userEvent.clear(c.getByRole('textbox', { name: 'Filter Units' }));
    await userEvent.clear(c.getByRole('textbox', { name: 'Filter Region' }));
  },
};

/** A narrow card: the grid scrolls sideways with the row numbers and first column pinned. Play: paste grows it. */
export const NarrowContainer: Story = {
  args: { clipboard: { read: fn(async () => 'North\t3\nSouth\t5\nEast\t8') } },
  render: (args) => frame(<TableCardShell initial={orders()} width={420} clipboard={args.clipboard} />),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const grid = c.getByRole('grid');
    await userEvent.click(cellOf(grid, 5, 0));
    await userEvent.keyboard('{Control>}v{/Control}');
    await waitFor(() => expect(c.getAllByRole('row')).toHaveLength(9));
    await expect(cellOf(grid, 7, 1)).toHaveTextContent('8');
    await expect(c.getByText('8 rows')).toBeInTheDocument();
    // the pinned first column stays at the left edge while scrolling sideways
    const viewport = canvasElement.querySelector<HTMLElement>('[data-jk-part="viewport"]')!;
    viewport.scrollLeft = 300;
    await waitFor(() =>
      expect(cellOf(grid, 0, 0).getBoundingClientRect().left).toBeLessThan(viewport.getBoundingClientRect().left + 50),
    );
  },
};

/** Phone width (360px). */
export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1' } },
  render: () => frame(<TableCardShell initial={orders()} width={344} />),
};

/** Column resize. Play: drag the grip, the column grows. */
export const ColumnResize: Story = {
  render: () => frame(<TableCardShell initial={orders()} />),
  play: async ({ canvasElement }) => {
    const grid = within(canvasElement).getByRole('grid');
    const before = cellOf(grid, 0, 0).getBoundingClientRect().width;
    const grip = grid.querySelector<HTMLElement>('[data-jk-part="resize"]')!;
    const r = grip.getBoundingClientRect();
    await fireEvent.pointerDown(grip, { clientX: r.left + 4, clientY: r.top + 4, button: 0, pointerId: 1 });
    await fireEvent.pointerMove(window, { clientX: r.left + 64, clientY: r.top + 4, pointerId: 1 });
    await fireEvent.pointerUp(window, { clientX: r.left + 64, clientY: r.top + 4, pointerId: 1 });
    await waitFor(() =>
      expect(Math.round(cellOf(grid, 0, 0).getBoundingClientRect().width)).toBe(Math.round(before + 60)),
    );
  },
};

/** Column reorder by dragging a header. */
export const ColumnReorder: Story = {
  render: () => frame(<TableCardShell initial={orders()} />),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const head = c.getAllByRole('columnheader')[1]!;
    const third = c.getAllByRole('columnheader')[3]!.getBoundingClientRect();
    const r = head.getBoundingClientRect();
    await fireEvent.pointerDown(head, { clientX: r.left + 20, clientY: r.top + 10, button: 0 });
    await fireEvent.pointerMove(window, { clientX: third.right - 5, clientY: r.top + 10 });
    await fireEvent.pointerUp(window, { clientX: third.right - 5, clientY: r.top + 10 });
    await waitFor(() => expect(c.getAllByRole('columnheader')[3]).toHaveTextContent('Item'));
  },
};

/** Loading placeholder rows. */
export const Loading: Story = {
  render: () => frame(<TableCardShell initial={orders()} loading />),
};

/** Error message instead of rows. */
export const ErrorState: Story = {
  render: () => frame(<TableCardShell initial={orders()} error="Could not load this table" />),
};
