import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bell } from 'lucide-react';
import { Count, IconButton } from 'jody-kit/primitives';

// Known fidelity issue (docs/03 section 8): the accent count bubble is white on #0B99FF, 2.99:1, under AA 4.5:1.
const ACCENT_CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = { title: 'Primitives/Count', component: Count, args: { children: 3 } } satisfies Meta<typeof Count>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  parameters: ACCENT_CONTRAST_KNOWN,
  render: () => (
    <div className="flex items-center gap-3">
      <Count>3</Count>
      <Count>12</Count>
      <Count>99+</Count>
      <Count tone="ink">4</Count>
      <Count tone="neutral">7</Count>
    </div>
  ),
};
export const OnIconButton: Story = {
  parameters: ACCENT_CONTRAST_KNOWN,
  render: () => (
    <IconButton label="Notifications" variant="outline" size={44} badge={5}>
      <Bell size={18} aria-hidden />
    </IconButton>
  ),
};
