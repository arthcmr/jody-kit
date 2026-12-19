import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { AlignJustify, LayoutGrid, List } from 'lucide-react';
import { ViewToggle, type SegmentedVariant } from 'jody-kit/primitives';

const OPTIONS = [
  { value: 'gallery', label: 'Gallery', icon: <LayoutGrid size={16} aria-hidden /> },
  { value: 'summary', label: 'Summary', icon: <List size={16} aria-hidden /> },
  { value: 'compact', label: 'Compact', icon: <AlignJustify size={16} aria-hidden /> },
];

function Live({ variant, size }: { variant?: SegmentedVariant; size?: 'sm' | 'md' }) {
  const [v, setV] = useState('gallery');
  return <ViewToggle variant={variant} size={size} value={v} onChange={setV} options={OPTIONS} />;
}

const meta = {
  title: 'Primitives/ViewToggle',
  component: ViewToggle,
  args: { options: OPTIONS, value: 'gallery', onChange: () => {} },
} satisfies Meta<typeof ViewToggle>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Grid: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-6">
      <Live variant="ink" />
      <Live variant="ink" size="sm" />
      <Live variant="thumb" />
      <Live variant="thumb" size="sm" />
    </div>
  ),
};
export const ClickTest: Story = {
  render: () => <Live />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('radio', { name: 'Compact' }));
    await expect(c.getByRole('radio', { name: 'Compact' })).toHaveAttribute('aria-checked', 'true');
  },
};
