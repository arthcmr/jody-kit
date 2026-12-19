import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { InlineEdit } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/InlineEdit',
  component: InlineEdit,
  args: { value: 'Planning', label: 'Page name', onCommit: fn(), onCancel: fn() },
  parameters: {
    docs: {
      description: {
        component:
          'Single-line rename (Pages, area title, widget title). Click, Enter or F2 edits; Enter and blur commit; Escape cancels.',
      },
    },
  },
} satisfies Meta<typeof InlineEdit>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { args: { value: '', placeholder: 'Untitled' } };
export const Disabled: Story = { args: { disabled: true } };
export const Editing: Story = {
  render: function Render(args) {
    const [editing, setEditing] = useState(true);
    return <InlineEdit {...args} editing={editing} onEditingChange={setEditing} />;
  },
};

function Live(args: React.ComponentProps<typeof InlineEdit>) {
  const [v, setV] = useState(args.value);
  return (
    <div className="flex h-9 w-56 items-center rounded-[9px] bg-[color:var(--panel2)] pl-3">
      <InlineEdit
        {...args}
        value={v}
        onCommit={(n) => {
          setV(n);
          args.onCommit(n);
        }}
        className="flex-1"
        inputClassName="flex-1"
      />
    </div>
  );
}

export const ClickEnterCommit: Story = {
  render: (args) => <Live {...args} />,
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Planning' }));
    const input = c.getByRole('textbox', { name: 'Page name' });
    await expect(input).toHaveFocus();
    await userEvent.keyboard('{Control>}a{/Control}Roadmap{Enter}');
    await expect(args.onCommit).toHaveBeenCalledWith('Roadmap');
    await expect(c.getByRole('button', { name: 'Roadmap' })).toHaveFocus();
  },
};

export const EscapeCancels: Story = {
  render: (args) => <Live {...args} />,
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Planning' }));
    await userEvent.keyboard('Discard me{Escape}');
    await expect(args.onCommit).not.toHaveBeenCalled();
    await expect(args.onCancel).toHaveBeenCalledOnce();
    await expect(c.getByRole('button', { name: 'Planning' })).toBeInTheDocument();
  },
};

export const KeyboardAndBlur: Story = {
  render: (args) => <Live {...args} />,
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.tab();
    await userEvent.keyboard('{F2}');
    await userEvent.keyboard('{Control>}a{/Control}Focus');
    await userEvent.tab();
    await expect(args.onCommit).toHaveBeenCalledWith('Focus');
    await expect(c.getByRole('button', { name: 'Focus' })).toBeInTheDocument();
  },
};
