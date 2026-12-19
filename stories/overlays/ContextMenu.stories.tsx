import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import { ContextMenu, type MenuEntry } from 'jody-kit/overlays';

const items = (log: (s: string) => void): MenuEntry[] => [
  { label: 'Details', onSelect: () => log('details') },
  { label: 'Centre on screen', kbd: 'C', onSelect: () => log('centre') },
  { label: 'Pin', onSelect: () => log('pin') },
  '-',
  { label: 'Archive', onSelect: () => log('archive') },
  { label: 'Delete', kbd: '⌫', danger: true, onSelect: () => log('delete') },
];

const meta = {
  title: 'Overlays/ContextMenu',
  component: ContextMenu,
  parameters: {
    docs: {
      description: {
        component:
          'Opens at the pointer on right-click, or at the element with Shift+F10 or the ContextMenu key. Clamped to the viewport; the denser `.jd-pop.jd-ctx` look.',
      },
    },
  },
  args: { onOpenChange: fn() },
} satisfies Meta<typeof ContextMenu>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Open at a point (screenshots). */
export const Open: Story = {
  render: () => <ContextMenu open point={{ x: 160, y: 60 }} heading="Sticky note" items={items(() => {})} />,
};

export const RightClick: Story = {
  args: { onOpenChange: fn() },
  render: (args) => (
    <ContextMenu heading="Sticky note" items={items(() => {})} onOpenChange={args.onOpenChange}>
      <button className="focus-ring grid h-40 w-64 place-items-center rounded-2xl border border-dashed border-line bg-paper text-sm text-ink-3">
        Right-click or Shift+F10
      </button>
    </ContextMenu>
  ),
  play: async ({ canvasElement }) => {
    const target = within(canvasElement).getByRole('button');
    target.focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Details' })).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}');
    await expect(screen.getByRole('menuitem', { name: 'Centre on screen' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    await expect(target).toHaveFocus();
    await userEvent.pointer({ keys: '[MouseRight]', target });
    await screen.findByRole('menu');
  },
};

/** Opened near the bottom-right corner: clamped inside the viewport. */
export const ClampedToViewport: Story = {
  render: () => <ContextMenu open point={{ x: 4000, y: 4000 }} items={items(() => {})} />,
};
