import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { blankTable } from 'jody-kit/table';
import { sampleTable } from 'jody-kit/widgets';
import { CardHost } from './_tableViz';

const orders = sampleTable('story', 8);
const dataOf = (t = orders) => ({ title: t.title, cols: t.cols, rows: t.rows });
const blank = blankTable();
const cell = (root: HTMLElement, r: number, c: number) => root.querySelector<HTMLElement>(`[data-cell="${r},${c}"]`)!;

const meta = {
  title: 'Widgets/Data/TableCard',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'The board `table` item (jody-app tables/TableCard.jsx): the name on the drag row (double-click renames), the row count, Fit to content and Visualize, and the editable DataGrid with formulas, column menus, add row and column, and paste. Data lives on the item (`cols`, `rows`, `title`, `sized`); the card follows its content until it is sized by hand. Rendered from its board declaration with mockApi.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Filled, following its content. Play: edit a cell, add a row, add a column, rename. */
export const Filled: Story = {
  render: () => <CardHost type="table" data={dataOf()} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(cell(canvasElement, 0, 0));
    await userEvent.keyboard('Gift card{Enter}');
    await expect(cell(canvasElement, 0, 0)).toHaveTextContent('Gift card');
    await expect(c.getByText('8 rows')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'New row' }));
    await expect(c.getByText('9 rows')).toBeInTheDocument();
    await expect(c.getAllByRole('row')).toHaveLength(10);
    const heads = c.getAllByRole('columnheader').length;
    await userEvent.click(c.getByRole('button', { name: 'Add a column' }));
    await expect(c.getAllByRole('columnheader')).toHaveLength(heads + 1);
    await userEvent.dblClick(c.getByText('Orders'));
    const input = c.getByRole('textbox', { name: 'Table name' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Q1 orders{Enter}');
    await expect(c.getByText('Q1 orders')).toBeInTheDocument();
  },
};

/** A new table: three blank rows. */
export const Empty: Story = { render: () => <CardHost type="table" data={dataOf(blank)} /> };

/** No rows at all. */
export const NoRows: Story = { render: () => <CardHost type="table" data={dataOf({ ...orders, rows: [] })} /> };

/** Sized by hand, small: the grid scrolls inside and Fit to content shows. Play: Fit to content hands the size back. */
export const SizedSmall: Story = {
  render: () => <CardHost type="table" data={{ ...dataOf(), sized: true }} w={420} h={280} sized />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(canvasElement.querySelector('[data-jk="table-card"]')).toHaveAttribute('data-sized');
    await userEvent.click(c.getByRole('button', { name: 'Fit to content' }));
    await expect(canvasElement.querySelector('[data-jk="table-card"]')).not.toHaveAttribute('data-sized');
  },
};

/** Sized by hand, large. */
export const SizedLarge: Story = {
  render: () => (
    <CardHost type="table" data={{ ...dataOf(sampleTable('story', 20)), sized: true }} w={760} h={560} sized />
  ),
};

export const Dark: Story = { render: () => <CardHost type="table" data={dataOf()} />, globals: { theme: 'dark' } };

/** Phone width: the card sized to the screen, the grid scrolls sideways. */
export const Phone: Story = {
  render: () => <CardHost type="table" data={{ ...dataOf(), sized: true }} w="fill" h={380} sized />,
  globals: { viewport: { value: 'phone' } },
};

export const Folded: Story = { render: () => <CardHost type="table" data={dataOf()} folded /> };

/** The host adds Visualize. Play: it calls back with the item id. */
export const WithVisualize: Story = {
  render: function Render() {
    return <CardHost type="table" data={dataOf()} onAction={onAction} />;
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /Visualize/ }));
    await expect(onAction).toHaveBeenCalledWith({ name: 'visualize', id: 'story-table' });
  },
};
const onAction = fn();
