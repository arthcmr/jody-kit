import type { Meta, StoryObj } from '@storybook/react-vite';
import { Kbd } from 'jody-kit/primitives';

const meta = { title: 'Primitives/Kbd', component: Kbd, args: { children: 'N' } } satisfies Meta<typeof Kbd>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Keys: Story = {
  render: () => (
    <div className="flex items-center gap-2 text-sm">
      <Kbd>N</Kbd>
      <Kbd>⌘</Kbd>
      <Kbd>⏎</Kbd>
      <span>
        <Kbd>⌘</Kbd> <Kbd>K</Kbd> opens the command bar
      </span>
      <Kbd>Esc</Kbd>
    </div>
  ),
};
