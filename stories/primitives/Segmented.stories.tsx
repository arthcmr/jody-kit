import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Eye, LayoutGrid, Pencil } from 'lucide-react';
import { Segmented, type SegmentedVariant } from 'jody-kit/primitives';

const OPTIONS = [
  { value: 'plan', label: 'Planning', icon: <LayoutGrid size={16} aria-hidden /> },
  { value: 'focus', label: 'Focus', icon: <Eye size={16} aria-hidden /> },
  { value: 'design', label: 'Design', icon: <Pencil size={16} aria-hidden /> },
];

function Live({ variant, size, disabled }: { variant: SegmentedVariant; size?: 'sm' | 'md'; disabled?: boolean }) {
  const [v, setV] = useState('plan');
  const options = disabled ? OPTIONS.map((o) => (o.value === 'focus' ? { ...o, disabled: true } : o)) : OPTIONS;
  return <Segmented aria-label="Mode" variant={variant} size={size} value={v} onChange={setV} options={options} />;
}

const meta = {
  title: 'Primitives/Segmented',
  component: Segmented,
  args: { options: OPTIONS, value: 'plan', onChange: () => {} },
} satisfies Meta<typeof Segmented>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Grid: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      {(['ink', 'thumb'] as const).map((variant) => (
        <div key={variant} className="flex flex-wrap items-center gap-4">
          <span className="w-16 text-xs text-ink-2">{variant}</span>
          <Live variant={variant} />
          <Live variant={variant} size="sm" />
          <Live variant={variant} disabled />
        </div>
      ))}
    </div>
  ),
};
export const Ink: Story = { render: () => <Live variant="ink" /> };
export const Thumb: Story = { render: () => <Live variant="thumb" /> };

export const KeyboardTest: Story = {
  render: () => <Live variant="thumb" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    c.getByRole('radio', { name: 'Planning' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(c.getByRole('radio', { name: 'Focus' })).toHaveAttribute('aria-checked', 'true');
    await expect(c.getByRole('radio', { name: 'Focus' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect(c.getByRole('radio', { name: 'Design' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.keyboard('{ArrowRight}');
    await expect(c.getByRole('radio', { name: 'Planning' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(c.getByRole('radio', { name: 'Design' }));
    await expect(c.getByRole('radio', { name: 'Design' })).toHaveAttribute('aria-checked', 'true');
  },
};
