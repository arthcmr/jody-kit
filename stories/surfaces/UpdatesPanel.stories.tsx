import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { UpdatesPanel, type UpdateItem, type UpdatesPanelProps } from 'jody-kit/surfaces';
import { makeUpdates } from './_data';

function Host({ width = 720, ...rest }: Partial<UpdatesPanelProps> & { width?: number }) {
  const [items, setItems] = useState<UpdateItem[]>(makeUpdates);
  return (
    <div className="rounded-2xl border border-line bg-paper p-4" style={{ width, maxWidth: '100%' }}>
      <UpdatesPanel
        updates={items}
        onToggle={(id, enabled) => setItems((l) => l.map((u) => (u.id === id ? { ...u, enabled } : u)))}
        onChoose={(id, value) => setItems((l) => l.map((u) => (u.id === id ? { ...u, value } : u)))}
        onResetAll={() =>
          setItems((l) =>
            l.map((u) =>
              u.kind === 'toggle' ? { ...u, enabled: true } : u.kind === 'choice' ? { ...u, value: 'soft' } : u,
            ),
          )
        }
        {...rest}
      />
    </div>
  );
}

const meta = {
  title: 'Surfaces/UpdatesPanel',
  component: UpdatesPanel,
  args: { updates: [] },
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'The changelog list from jody-app `settings/Updates.jsx`: category chips, Now and Before copy, a switch or a set of options per entry, and a "Built in" badge. The window chrome (dragging, position) stays in the app.',
      },
    },
  },
} satisfies Meta<typeof UpdatesPanel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const first = c.getAllByRole('switch')[0]!;
    await expect(first).toBeChecked();
    await userEvent.click(first);
    await expect(first).not.toBeChecked();
    await userEvent.click(await c.findByRole('button', { name: 'Turn everything back on (1 off)' }));
    await expect(c.getAllByRole('switch')[0]).toBeChecked();
  },
};

export const FilterByCategory: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const chip = c.getAllByRole('button', { pressed: false })[0]!;
    const name = chip.textContent ?? '';
    await userEvent.click(chip);
    await expect(c.getAllByRole('region')).toHaveLength(1);
    await expect(c.getByRole('region', { name })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'All' }));
    await expect(c.getAllByRole('region').length).toBeGreaterThan(1);
  },
};

export const Choice: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const group = c.getAllByRole('radiogroup')[0]!;
    await userEvent.click(within(group).getByRole('radio', { name: 'None' }));
    await expect(within(group).getByRole('radio', { name: 'None' })).toBeChecked();
  },
};

export const Compact: Story = { render: () => <Host width={460} compact /> };
export const Loading: Story = { render: () => <Host loading /> };
export const ErrorState: Story = { render: () => <Host error="We could not load the updates." onRetry={() => {}} /> };
export const Empty: Story = { render: () => <Host updates={[]} /> };
export const Phone: Story = {
  render: () => <Host width={390} />,
  globals: { viewport: { value: 'phone' } },
  parameters: { layout: 'fullscreen' },
};
