import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge, type BadgeTone } from 'jody-kit/primitives';

const TONES: BadgeTone[] = ['neutral', 'dark', 'gain', 'loss', 'outline', 'warn', 'info'];
const meta = {
  title: 'Primitives/Badge',
  component: Badge,
  args: { children: 'Looks like OpenRouter' },
} satisfies Meta<typeof Badge>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {TONES.map((t) => (
        <Badge key={t} tone={t}>
          {t}
        </Badge>
      ))}
    </div>
  ),
};
