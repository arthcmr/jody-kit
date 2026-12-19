import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { CapabilityTable, type CapabilityRow } from 'jody-kit/devtools';
import { CAP_COLUMNS, CAP_ROWS } from './_data';

const meta = {
  title: 'Dev tools/CapabilityTable',
  component: CapabilityTable,
  args: { columns: CAP_COLUMNS, rows: CAP_ROWS },
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Matrix of widget types (rows) against capability flags (columns). Data is a prop. With `onToggle`, boolean cells become switches for per-type settings.',
      },
    },
  },
  decorators: [
    (Story) => (
      <div className="w-[760px] max-w-full">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CapabilityTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('table', { name: 'Capabilities by widget type' })).toBeInTheDocument();
    await userEvent.type(c.getByRole('searchbox', { name: 'Filter types' }), 'kan');
    await expect(c.getByRole('row', { name: /Kanban/ })).toBeInTheDocument();
    await expect(c.queryByRole('row', { name: /Sticky/ })).toBeNull();
  },
};

function Switchable() {
  const [rows, setRows] = useState<CapabilityRow[]>(CAP_ROWS);
  return (
    <CapabilityTable
      columns={CAP_COLUMNS}
      rows={rows}
      onToggle={(r, col, on) =>
        setRows((l) => l.map((x) => (x.id === r ? { ...x, caps: { ...x.caps, [col]: on } } : x)))
      }
    />
  );
}
export const Switchable_: Story = {
  name: 'Switchable',
  render: () => <Switchable />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const cell = c.getByRole('button', { name: 'Sticky, Tabs' });
    await expect(cell).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(cell);
    await expect(cell).toHaveAttribute('aria-pressed', 'true');
  },
};

export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div className="w-[360px] bg-paper p-2">
        <Story />
      </div>
    ),
  ],
  globals: { viewport: { value: 'phone' } },
};
export const Empty: Story = { args: { rows: [] } };
