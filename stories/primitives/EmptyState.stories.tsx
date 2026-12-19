import type { Meta, StoryObj } from '@storybook/react-vite';
import { Inbox } from 'lucide-react';
import { Button, EmptyState } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/EmptyState',
  component: EmptyState,
  args: { children: 'Clear day.' },
  decorators: [
    (S) => (
      <div className="h-48 w-72 rounded-2xl border border-[color:var(--pline)] bg-[color:var(--panel)]">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Text only by default (widgets/renderers/parts.jsx Empty, overlays/EmptyHint.jsx); optional icon, title, action.',
      },
    },
  },
} satisfies Meta<typeof EmptyState>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TextOnly: Story = { args: { fill: true } };
export const WithTitle: Story = {
  args: { fill: true, title: 'Nothing here yet', children: 'Cards you add will show up on this page.' },
};
export const WithIcon: Story = {
  args: { fill: true, icon: <Inbox size={22} aria-hidden />, children: 'Inbox zero on what matters.' },
};
export const WithAction: Story = {
  args: {
    fill: true,
    title: 'Your board is empty',
    children: 'Double-click to write, or ask Jody to set up your board.',
    action: (
      <Button variant="primary" size="sm">
        Set up my board
      </Button>
    ),
  },
  parameters: { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } },
};
export const Roomy: Story = {
  args: {
    fill: true,
    size: 'md',
    icon: <Inbox size={22} aria-hidden />,
    title: 'No results',
    children: 'Try a different search.',
  },
};
