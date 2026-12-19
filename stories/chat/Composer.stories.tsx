import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Composer } from 'jody-kit/chat';

const meta = {
  title: 'Chat/Composer',
  component: Composer,
  args: { onSend: fn(), onStop: fn() },
  decorators: [(Story) => <div className="w-[408px] p-4"><Story /></div>],
  parameters: { docs: { description: { component: 'Auto-growing textarea (to 220 px). Enter sends, Shift+Enter adds a line, disabled while streaming with a stop button.' } } },
} satisfies Meta<typeof Composer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    const box = c.getByRole('textbox', { name: 'Message Jody' });
    await userEvent.type(box, 'first line{Shift>}{Enter}{/Shift}second line');
    await expect(args.onSend).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    await expect(args.onSend).toHaveBeenCalledWith('first line\nsecond line');
    await expect(box).toHaveValue('');
  },
};
export const Big: Story = { args: { big: true } };
export const Streaming: Story = { args: { streaming: true, defaultValue: 'A draft I was typing' } };
export const Disabled: Story = { args: { disabled: true } };
export const LongText: Story = {
  args: { defaultValue: Array.from({ length: 14 }, (_, i) => `Line ${i + 1} of a long message`).join('\n') },
};
export const WithSlots: Story = {
  args: {
    contextChip: <span className="rounded-full border border-[color:var(--pline)] px-2 py-0.5 text-[12px] text-[color:var(--mute)]">Reading: Pricing page</span>,
    mic: <button type="button" aria-label="Dictate" className="focus-ring h-8 rounded-[9px] px-2 text-[12px] text-[color:var(--mute)]">Dictate</button>,
    attachments: <span className="rounded-[8px] bg-[color:var(--panel2)] px-2 py-1 text-[12px]">budget.pdf</span>,
  },
};
export const Controlled: Story = {
  render: function Render(args) {
    const [v, setV] = useState('Edit me');
    return (
      <>
        <Composer {...args} value={v} onValueChange={setV} />
        <p className="mt-2 text-[12px] text-[color:var(--mute)]">Value: {JSON.stringify(v)}</p>
      </>
    );
  },
};
