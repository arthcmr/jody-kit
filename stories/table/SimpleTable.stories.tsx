import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { SimpleTable } from 'jody-kit/table';
import { tableData } from 'jody-kit/fixtures';

const fixture = tableData(8, 4);
const columns = fixture.columns.map((c) => c.name);
const rows = fixture.rows.map((r) => fixture.columns.map((c) => r.cells[c.id] ?? ''));
const many = Array.from({ length: 20 }, (_, i) => [`Item ${i + 1}`, String((i * 7) % 31), `${(i * 3) % 40}%`]);

const meta = {
  title: 'Table/SimpleTable',
  component: SimpleTable,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Static compact table: the widget `table` renderer from jody-app (12-row cap) with a "+ n more" footer.',
      },
    },
  },
  decorators: [
    (Story) => (
      <div className="w-[380px] rounded-[16px] border border-[color:var(--pline)] bg-[color:var(--panel)] pt-3">
        <Story />
      </div>
    ),
  ],
  args: { columns, rows, label: 'Orders' },
} satisfies Meta<typeof SimpleTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** 20 rows capped at 12. */
export const Dense: Story = {
  args: { columns: ['Item', 'Units', 'Margin'], rows: many },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('row')).toHaveLength(13);
    await expect(c.getByText('+ 8 more')).toBeInTheDocument();
  },
};

export const CustomCap: Story = { args: { columns: ['Item', 'Units', 'Margin'], rows: many, maxRows: 5 } };

export const NoHeader: Story = { args: { columns: undefined } };

export const Empty: Story = {
  args: { rows: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('No rows yet.')).toBeInTheDocument();
  },
};

export const Loading: Story = { args: { rows: [], loading: true } };

export const ErrorState: Story = { args: { rows: [], error: 'Could not load the rows' } };
