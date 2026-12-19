import { useMemo, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { act } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { SendRow, createManualClock } from 'jody-kit/chat';

const meta = {
  title: 'Chat/SendRow',
  component: SendRow,
  args: { mode: 'ask', label: 'Send reply', onSend: fn(), onUndo: fn(), onEdit: undefined, onSkip: undefined },
  decorators: [(Story) => <div className="w-[420px] p-4"><Story /></div>],
  parameters: { docs: { description: { component: 'The approval row under a drafted action. `ask` waits for a click, `auto` counts down 5 s with Undo, `suggest` only prepares. Source: jody-app tasks/Cards.jsx SendRow and tasks/autonomy.js.' } } },
} satisfies Meta<typeof SendRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Ask: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Send reply' }));
    await expect(args.onSend).toHaveBeenCalledOnce();
  },
};
export const AskWithEditAndSkip: Story = { args: { label: 'Approve', onEdit: fn(), onSkip: fn() } };
export const AutoIdle: Story = { args: { mode: 'auto' } };
export const Suggest: Story = { args: { mode: 'suggest', onSaveAsNote: fn(), onCopy: fn() } };

/** The countdown on a manual clock that the play function advances; it never touches real time. */
export const AutoCountdown: Story = {
  args: { mode: 'auto', autoStart: true },
  render: function Render(args) {
    const clock = useMemo(() => createManualClock(1_000_000), []);
    (window as unknown as { __sendClock?: typeof clock }).__sendClock = clock;
    return <SendRow {...args} clock={clock} />;
  },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    const clock = (window as unknown as { __sendClock: ReturnType<typeof createManualClock> }).__sendClock;
    await expect(c.getByText('Sending in 5…')).toBeInTheDocument();
    await act(async () => clock.advance(2000));
    await expect(c.getByText('Sending in 3…')).toBeInTheDocument();
    await expect(args.onSend).not.toHaveBeenCalled();
    await act(async () => clock.advance(3000));
    await expect(args.onSend).toHaveBeenCalledOnce();
  },
};

export const AutoUndo: Story = {
  args: { mode: 'auto', autoStart: true },
  render: function Render(args) {
    const clock = useMemo(() => createManualClock(5_000), []);
    (window as unknown as { __sendClock?: typeof clock }).__sendClock = clock;
    const [undone, setUndone] = useState(false);
    return (
      <>
        <SendRow {...args} clock={clock} onUndo={() => setUndone(true)} />
        {undone && <p className="m-0 mt-2 text-[12.5px] text-[color:var(--mute)]">Undone, nothing was sent.</p>}
      </>
    );
  },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    const clock = (window as unknown as { __sendClock: ReturnType<typeof createManualClock> }).__sendClock;
    await act(async () => clock.advance(1500));
    await userEvent.click(c.getByRole('button', { name: 'Undo' }));
    await expect(c.getByText('Undone, nothing was sent.')).toBeInTheDocument();
    await act(async () => clock.advance(10_000));
    await expect(args.onSend).not.toHaveBeenCalled();
    await expect(c.getByText(/Just do it/)).toBeInTheDocument();
  },
};
