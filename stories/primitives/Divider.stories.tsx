import type { Meta, StoryObj } from '@storybook/react-vite';
import { Divider } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/Divider',
  component: Divider,
  decorators: [
    (S) => (
      <div className="w-72">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: { component: 'Rules. Source: `hr` in `.jd-pop`, vertical rules in StickyBar and the zoom bar.' },
    },
  },
} satisfies Meta<typeof Divider>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Horizontal: Story = {};
export const WithLabel: Story = { args: { label: 'or' } };
export const Vertical: Story = {
  args: { orientation: 'vertical' },
  render: (args) => (
    <div className="flex h-8 items-center text-sm">
      Bold
      <Divider {...args} />
      Italic
      <Divider {...args} />
      Link
    </div>
  ),
};
