import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, KeyValueRow } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/Card',
  component: Card,
  args: { title: 'Connections', description: 'Where Jody reads from' },
  decorators: [
    (S) => (
      <div className="w-96 rounded-3xl bg-[color:var(--canvas)] p-6">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component: 'Content card with optional header and footer. Source: settings `Card`, lab card look.',
      },
    },
  },
} satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Card
      {...args}
      actions={<Button size="sm">Add</Button>}
      footer={<span className="text-xs text-[color:var(--mute)]">Last sync 3m ago</span>}
    >
      <KeyValueRow layout="split" label="Calendar" hint="Read only">
        <span className="text-[13px] text-[color:var(--mute)]">Connected</span>
      </KeyValueRow>
      <KeyValueRow layout="split" label="Email" divided>
        <Button size="sm">Connect</Button>
      </KeyValueRow>
    </Card>
  ),
};

export const BodyOnly: Story = {
  args: { title: undefined, description: undefined, children: 'Just some content in a card.' },
};
export const Flat: Story = { args: { variant: 'flat', children: 'Flat variant' } };
export const Inset: Story = { args: { variant: 'inset', children: 'Inset variant' } };
export const SmallPadding: Story = { args: { padding: 'sm', children: 'Small padding' } };
export const NoPaddingBars: Story = {
  args: {
    padding: 'none',
    footer: 'Footer bar',
    children: <div className="px-4 py-3 text-[13px]">Content flush to the edges</div>,
  },
};
