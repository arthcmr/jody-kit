import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Mail } from 'lucide-react';
import { Chip, type ChipSize } from 'jody-kit/primitives';

const SIZES: ChipSize[] = [28, 34];

const meta = {
  title: 'Primitives/Chip',
  component: Chip,
  args: { children: 'Email', onClick: fn() },
  argTypes: { size: { control: 'inline-radio', options: SIZES } },
} satisfies Meta<typeof Chip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Grid: Story = {
  render: (args) => (
    <div className="flex flex-col gap-4">
      {SIZES.map((size) => (
        <div key={size} className="flex flex-wrap items-center gap-2">
          <span className="w-10 text-xs text-ink-2">{size}</span>
          <Chip {...args} size={size} selected={false}>
            All
          </Chip>
          <Chip {...args} size={size} selected>
            Email
          </Chip>
          <Chip {...args} size={size} selected={false} count={4}>
            Calendar
          </Chip>
          <Chip {...args} size={size} selected count={12}>
            Tasks
          </Chip>
          <Chip {...args} size={size} icon={<Mail size={14} aria-hidden />}>
            With icon
          </Chip>
          <Chip {...args} size={size} onRemove={() => {}} removeLabel="Remove Finance">
            Finance
          </Chip>
          <Chip {...args} size={size} selected onRemove={() => {}} removeLabel="Remove Selected">
            Selected
          </Chip>
          <Chip {...args} size={size} disabled>
            Disabled
          </Chip>
        </div>
      ))}
    </div>
  ),
};

export const RemoveTest: Story = {
  args: { onRemove: fn(), removeLabel: 'Remove Email' },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Remove Email' }));
    await expect(args.onRemove).toHaveBeenCalledTimes(1);
    await expect(args.onClick).not.toHaveBeenCalled();
    await userEvent.click(c.getByRole('button', { name: 'Email' }));
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};
