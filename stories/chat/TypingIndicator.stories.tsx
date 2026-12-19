import type { Meta, StoryObj } from '@storybook/react-vite';
import { TypingIndicator } from 'jody-kit/chat';

const meta = { title: 'Chat/TypingIndicator', component: TypingIndicator } satisfies Meta<typeof TypingIndicator>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
