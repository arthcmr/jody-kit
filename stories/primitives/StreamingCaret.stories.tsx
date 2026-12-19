import type { Meta, StoryObj } from '@storybook/react-vite';
import { StreamingCaret } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/StreamingCaret',
  component: StreamingCaret,
  parameters: {
    docs: { description: { component: 'Blinking accent block after streaming text. Source: chat/ChatPanel.jsx.' } },
  },
} satisfies Meta<typeof StreamingCaret>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AfterText: Story = {
  render: () => (
    <p className="max-w-sm break-words text-[15px] leading-[1.65]">
      Your board has three open items, and the first one is due on Thursday
      <StreamingCaret />
    </p>
  ),
};
