import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { DevPanel, type DevPanelProps } from 'jody-kit/devtools';
import { CAP_COLUMNS, CAP_ROWS, STATE_SAMPLE } from './_data';

function Host({ placement = 'docked' }: Pick<DevPanelProps, 'placement'>) {
  const [profile, setProfile] = useState('unified');
  const [snap, setSnap] = useState(true);
  return (
    <div className="h-[560px] w-[520px] max-w-full">
      <DevPanel
        placement={placement}
        state={{ ...STATE_SAMPLE, profile, settings: { ...STATE_SAMPLE.settings, snap: snap ? 8 : 0 } }}
        capabilities={{ columns: CAP_COLUMNS, rows: CAP_ROWS }}
        profile={{
          profiles: [
            { id: 'unified', label: 'Unified', description: 'Every type gets every capability.' },
            { id: 'parity', label: 'Parity' },
          ],
          profile,
          onProfileChange: setProfile,
          settings: [{ id: 'snap', type: 'toggle', label: 'Snap to grid', value: snap }],
          onSettingChange: (_id, v) => setSnap(Boolean(v)),
        }}
        extraTabs={[
          { id: 'events', label: 'Events', content: <p className="m-0 text-[12px] text-ink-3">No events yet.</p> },
        ]}
      />
    </div>
  );
}

const meta = {
  title: 'Dev tools/DevPanel',
  component: DevPanel,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'The developer panel: State (JSON viewer), Capabilities (type by flag matrix) and Profile (profile and setting switcher) tabs, plus your own. `placement="floating"` pins it bottom right.',
      },
    },
  },
} satisfies Meta<typeof DevPanel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Docked: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('tree', { name: 'State' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('tab', { name: 'Capabilities' }));
    await expect(c.getByRole('table')).toBeInTheDocument();
    await userEvent.click(c.getByRole('tab', { name: 'Profile' }));
    await userEvent.click(c.getByRole('radio', { name: 'Parity' }));
    await userEvent.click(c.getByRole('tab', { name: 'State' }));
    await expect(c.getByText('"parity"')).toBeInTheDocument();
  },
};

export const Collapse: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Collapse Dev tools' }));
    await expect(c.getByRole('button', { name: 'Open Dev tools' })).toHaveAttribute('aria-expanded', 'false');
    await expect(c.queryByRole('tree')).toBeNull();
    await userEvent.click(c.getByRole('button', { name: 'Open Dev tools' }));
    await expect(c.getByRole('tree')).toBeVisible();
  },
};

export const Floating: Story = { render: () => <Host placement="floating" />, parameters: { layout: 'fullscreen' } };
export const Phone: Story = { render: () => <Host />, globals: { viewport: { value: 'phone' } } };
