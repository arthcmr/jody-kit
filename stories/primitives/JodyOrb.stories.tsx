import type { Meta, StoryObj } from '@storybook/react-vite';
import { JodyOrb } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/JodyOrb',
  component: JodyOrb,
  argTypes: { size: { control: 'inline-radio', options: [20, 24, 32, 40] } },
  parameters: {
    docs: {
      description: {
        component: 'The gradient orb avatar. Source: cursors/TestCard.jsx `.av` (radial gradient at 35% 30%).',
      },
    },
  },
} satisfies Meta<typeof JodyOrb>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      {([20, 24, 32, 40] as const).map((s) => (
        <JodyOrb key={s} size={s} />
      ))}
    </div>
  ),
};

export const InContext: Story = {
  render: () => (
    <div className="flex items-center gap-2.5 rounded-2xl border border-[color:var(--pline)] bg-[color:var(--panel)] px-3.5 py-2.5">
      <JodyOrb size={32} />
      <div>
        <div className="text-[15px] font-semibold leading-tight">Jody</div>
        <div className="text-[13px] text-[color:var(--mute)]">Today, 9:41</div>
      </div>
    </div>
  ),
};

export const Labelled: Story = { args: { size: 32, label: 'Jody' } };
