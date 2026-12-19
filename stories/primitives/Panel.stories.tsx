import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, ListRow, Panel } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/Panel',
  component: Panel,
  decorators: [
    (S) => (
      <div className="w-80 rounded-3xl bg-[color:var(--canvas)] p-6">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: { component: 'Floating chrome panel. Source: styles.css `.jd-panel`, widget shell (radius 24).' },
    },
  },
} satisfies Meta<typeof Panel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: <p className="p-4 text-[13px]">Panel content</p> } };

export const WithHeader: Story = {
  args: {
    title: 'Chats',
    actions: (
      <Button size="sm" variant="subtle">
        New
      </Button>
    ),
    children: (
      <div className="flex flex-col gap-1 p-2">
        <ListRow variant="plain" title="Quarterly plan" />
        <ListRow variant="plain" title="Weekly review" selected />
        <ListRow variant="plain" title="Hiring notes" />
      </div>
    ),
  },
};

export const Flat: Story = { args: { variant: 'flat', children: <p className="p-4 text-[13px]">No shadow</p> } };
