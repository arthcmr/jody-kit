import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { sampleTable } from 'jody-kit/widgets';
import { CardHost } from './_tableViz';

const orders = sampleTable('story', 12);
const tables = { orders1: orders };

const meta = {
  title: 'Widgets/Data/VizCard',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'The board `viz` item (jody-app tables/VizCard.jsx): key numbers and charts drawn by AutoChart from a table, the model sentence, the source line and Ask again, plus a chart type switch (Auto, Line, Bars). The source is inline data (`data.table`) or a table item linked by `data.src`, which the host passes through `tableOf` or the board supplies. Rendered from its board declaration with mockApi.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const lineCount = (root: HTMLElement) => root.querySelectorAll('[data-jk="line-chart"]').length;
const barCount = (root: HTMLElement) => root.querySelectorAll('[data-jk="bar-list"]').length;

/** Inline data, charted by simple rules. Play: switch the chart type. */
export const Filled: Story = {
  render: () => <CardHost type="viz" data={{ title: 'Orders at a glance', table: orders }} w={600} h={720} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const group = c.getByRole('radiogroup', { name: 'Chart type' });
    await expect(lineCount(canvasElement)).toBe(1);
    await expect(barCount(canvasElement)).toBe(1);
    await userEvent.click(within(group).getByRole('radio', { name: 'Line' }));
    await waitFor(() => expect(barCount(canvasElement)).toBe(0));
    await expect(lineCount(canvasElement)).toBe(1);
    await expect(c.getByText('Chosen by you')).toBeInTheDocument();
    await userEvent.click(within(group).getByRole('radio', { name: 'Bars' }));
    await waitFor(() => expect(lineCount(canvasElement)).toBe(0));
    await expect(barCount(canvasElement)).toBe(1);
    await userEvent.click(within(group).getByRole('radio', { name: 'Auto' }));
    await waitFor(() => expect(lineCount(canvasElement)).toBe(1));
    await expect(c.getByText('Picked by simple rules')).toBeInTheDocument();
  },
};

/** A linked table item: the host passes its data. Play: the source line and Ask again call the host. */
export const Linked: Story = {
  render: () => (
    <CardHost
      type="viz"
      data={{
        src: 'orders1',
        spec: { kpis: [], charts: [], insight: 'Revenue grows through the year, led by team licenses.', by: 'jody' },
      }}
      tables={tables}
      onAction={onAction}
      w={600}
      h={720}
    />
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('Revenue grows through the year, led by team licenses.')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: /From Orders/ }));
    await expect(onAction).toHaveBeenCalledWith({ name: 'select-source', id: 'story-viz', src: 'orders1' });
    await userEvent.click(c.getByRole('button', { name: /Ask Jody again/ }));
    await expect(onAction).toHaveBeenCalledWith({ name: 'ask-again', id: 'story-viz' });
  },
};
const onAction = fn();

/** Nothing linked and no data. */
export const Empty: Story = { render: () => <CardHost type="viz" data={{ title: 'Chart' }} w={420} h={300} /> };

/** The linked table was deleted. */
export const SourceDeleted: Story = {
  render: () => (
    <CardHost type="viz" data={{ title: 'Orders at a glance', src: 'gone' }} tables={tables} w={420} h={300} />
  ),
};

/** The table has no rows. */
export const NoRows: Story = {
  render: () => <CardHost type="viz" data={{ table: { ...orders, rows: [] } }} w={420} h={300} />,
};

/** Small: the card scrolls inside. */
export const Small: Story = {
  render: () => <CardHost type="viz" data={{ title: 'Orders at a glance', table: orders }} w={380} h={420} />,
};

/** Large. */
export const Large: Story = {
  render: () => <CardHost type="viz" data={{ title: 'Orders at a glance', table: orders }} w={760} h={760} />,
};

export const Dark: Story = {
  render: () => <CardHost type="viz" data={{ title: 'Orders at a glance', table: orders }} w={600} h={720} />,
  globals: { theme: 'dark' },
};

/** Phone width. */
export const Phone: Story = {
  render: () => <CardHost type="viz" data={{ title: 'Orders at a glance', table: orders }} w="fill" h={640} />,
  globals: { viewport: { value: 'phone' } },
};

export const Folded: Story = {
  render: () => <CardHost type="viz" data={{ title: 'Orders at a glance', table: orders }} w={600} folded />,
};
