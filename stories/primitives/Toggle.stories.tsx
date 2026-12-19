import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Toggle } from 'jody-kit/primitives';

function Live({
  size,
  disabled,
  start = false,
  label,
}: {
  size?: 'sm' | 'md';
  disabled?: boolean;
  start?: boolean;
  label: string;
}) {
  const [on, setOn] = useState(start);
  return <Toggle label={label} size={size} disabled={disabled} checked={on} onChange={setOn} />;
}

const meta = {
  title: 'Primitives/Toggle',
  component: Toggle,
  args: { label: 'Notifications', checked: false, onChange: () => {} },
} satisfies Meta<typeof Toggle>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Grid: Story = {
  render: () => (
    <div className="grid grid-cols-[auto_auto_auto_auto] items-center gap-x-6 gap-y-3 text-xs text-ink-2">
      <span />
      <span>off</span>
      <span>on</span>
      <span>disabled</span>
      <span>md</span>
      <Live label="md off" />
      <Live label="md on" start />
      <Live label="md disabled" disabled start />
      <span>sm</span>
      <Live label="sm off" size="sm" />
      <Live label="sm on" size="sm" start />
      <Live label="sm disabled" size="sm" disabled />
    </div>
  ),
};

export const KeyboardTest: Story = {
  render: () => <Live label="Notifications" />,
  play: async ({ canvasElement }) => {
    const t = within(canvasElement).getByRole('switch', { name: 'Notifications' });
    await expect(t).toHaveAttribute('aria-checked', 'false');
    await userEvent.tab();
    await expect(t).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(t).toHaveAttribute('aria-checked', 'true');
    await userEvent.keyboard('{Enter}');
    await expect(t).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(t);
    await expect(t).toHaveAttribute('aria-checked', 'true');
  },
};
