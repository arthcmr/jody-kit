import type { Meta, StoryObj } from '@storybook/react-vite';
import { RefreshCw } from 'lucide-react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { Tooltip } from 'jody-kit/overlays';

const meta = {
  title: 'Overlays/Tooltip',
  component: Tooltip,
  parameters: { layout: 'centered' },
  args: { content: 'Refresh now', children: <button>r</button> },
} satisfies Meta<typeof Tooltip>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Rendered inline (not as a component) so Tooltip's cloned trigger props land on the button. */
const icon = (
  <button
    aria-label="Refresh"
    className="tap focus-ring grid h-9 w-9 place-items-center rounded-full border border-line bg-paper text-ink-2"
  >
    <RefreshCw size={15} />
  </button>
);

export const Open: Story = {
  render: () => (
    <div className="flex gap-16 p-10">
      {(['top', 'bottom', 'left', 'right'] as const).map((p) => (
        <Tooltip key={p} content={`Placed ${p}`} placement={p} open>
          <span className="text-sm text-ink-2">{p}</span>
        </Tooltip>
      ))}
    </div>
  ),
};

/** Focus shows it at once and links it with aria-describedby; Escape hides it. */
export const Interaction: Story = {
  render: () => <Tooltip content="Refresh now">{icon}</Tooltip>,
  play: async ({ canvasElement }) => {
    const btn = within(canvasElement).getByRole('button', { name: 'Refresh' });
    await userEvent.tab();
    await expect(btn).toHaveFocus();
    const tip = await screen.findByRole('tooltip');
    await expect(btn).toHaveAccessibleDescription('Refresh now');
    await expect(tip).toHaveTextContent('Refresh now');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
  },
};
