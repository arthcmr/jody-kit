import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChatRail } from 'jody-kit/chat';

const meta = {
  title: 'Chat/ChatRail',
  component: ChatRail,
  args: { onOpenHistory: () => {}, onOpenConversation: () => {}, onNewChat: () => {} },
  parameters: { docs: { description: { component: 'The slim rail (40 px card in a 52 px slot) when the history and the conversation are both folded.' } } },
} satisfies Meta<typeof ChatRail>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
