import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Tabs } from 'jody-kit/primitives';

const TABS = [
  { value: 'casual', label: 'Casual' },
  { value: 'direct', label: 'Direct' },
  { value: 'warm', label: 'Warm', disabled: true },
  { value: 'formal', label: 'Formal' },
];

function Live({ size }: { size?: 'sm' | 'md' }) {
  const [v, setV] = useState('casual');
  return <Tabs aria-label="How Jody talks" size={size} tabs={TABS} value={v} onChange={setV} />;
}

const meta = {
  title: 'Primitives/Tabs',
  component: Tabs,
  args: { tabs: TABS, value: 'casual', onChange: () => {}, 'aria-label': 'How Jody talks' },
} satisfies Meta<typeof Tabs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Grid: Story = {
  render: () => (
    <div className="flex flex-col items-start gap-4">
      <Live />
      <Live size="sm" />
    </div>
  ),
};

export const KeyboardTest: Story = {
  render: () => <Live />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    c.getByRole('tab', { name: 'Casual' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(c.getByRole('tab', { name: 'Direct' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowRight}');
    await expect(c.getByRole('tab', { name: 'Formal' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Home}');
    await expect(c.getByRole('tab', { name: 'Casual' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect(c.getByRole('tab', { name: 'Formal' })).toHaveFocus();
  },
};
