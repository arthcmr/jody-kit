import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { PopupSurface, type PopupStatusLine } from 'jody-kit/surfaces';

const READY: PopupStatusLine[] = [
  { id: 'auth', label: 'Signed in as sam@example.com', ok: true },
  { id: 'key', label: 'Model key ready', ok: true },
  { id: 'sync', label: 'Synced 9:41 AM', ok: true },
];
const FRESH: PopupStatusLine[] = [
  { id: 'auth', label: 'Not signed in', ok: false },
  { id: 'key', label: 'No model key yet', ok: false },
  { id: 'sync', label: 'Not synced yet', ok: false },
];

const onOpenBoard = fn();

function Host({ status = READY, host = 'example.org' }: { status?: PopupStatusLine[]; host?: string }) {
  const [reply, setReply] = useState('');
  const [asking, setAsking] = useState(false);
  const [paused, setPaused] = useState(false);
  return (
    <div className="rounded-xl border border-line shadow-pop">
      <PopupSurface
        status={status}
        host={host}
        paused={paused}
        asking={asking}
        reply={reply}
        onOpenBoard={onOpenBoard}
        onTogglePause={() => setPaused((p) => !p)}
        onAsk={(text) => {
          setAsking(true);
          setReply('');
          setTimeout(() => {
            setReply(`You asked: ${text}. Start with the proposal, then the invoice.`);
            setAsking(false);
          }, 150);
        }}
      />
    </div>
  );
}

const meta = {
  title: 'Surfaces/PopupSurface',
  component: PopupSurface,
  args: { status: READY },
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'The 300px toolbar popup from jody-app `popup/index.jsx`: wordmark, "Open board", three status lines, a quick ask field and a pause link. The accent follows the kit token (blue by default; the popup is still orange in the app).',
      },
    },
  },
} satisfies Meta<typeof PopupSurface>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Ready: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    onOpenBoard.mockClear();
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Open board' }));
    await expect(onOpenBoard).toHaveBeenCalledTimes(1);
    await userEvent.type(c.getByRole('textbox', { name: 'Ask Jody' }), 'What is next?{Enter}');
    await expect(await c.findByRole('status')).toHaveTextContent('You asked: What is next?');
  },
};

export const Fresh: Story = { render: () => <Host status={FRESH} host="" /> };

export const PauseOnSite: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Pause Jody on example.org' }));
    await expect(c.getByRole('button', { name: 'Resume Jody on example.org' })).toBeInTheDocument();
  },
};

export const Phone: Story = { render: () => <Host />, globals: { viewport: { value: 'phone' } } };
