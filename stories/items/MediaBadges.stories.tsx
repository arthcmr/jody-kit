import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ItemBadges } from 'jody-kit/items';

const meta = { title: 'Items/ItemBadges', parameters: { layout: 'centered' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const Card = ({ children }: { children: React.ReactNode }) => (
  <div
    style={{
      position: 'relative',
      width: 220,
      height: 120,
      margin: 24,
      borderRadius: 20,
      border: '1px solid var(--pline)',
      background: 'var(--panel)',
    }}
  >
    {children}
  </div>
);

export const Hidden: Story = {
  render: () => (
    <Card>
      <ItemBadges shy hideMode="hide" />
    </Card>
  ),
};
export const Shy: Story = {
  render: () => (
    <Card>
      <ItemBadges shy hideMode="shy" />
    </Card>
  ),
};
export const KeptVisible: Story = {
  render: () => (
    <Card>
      <ItemBadges pinned focusMode />
    </Card>
  ),
};
export const Both: Story = {
  render: () => (
    <Card>
      <ItemBadges shy pinned focusMode />
    </Card>
  ),
};
/** Nothing shows when the item is neither hidden nor kept. */
export const None: Story = {
  render: () => (
    <Card>
      <ItemBadges />
    </Card>
  ),
};
const onToggleShy = fn();
export const Click: Story = {
  render: () => (
    <Card>
      <ItemBadges shy onToggleShy={onToggleShy} />
    </Card>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Unhide' }));
    await expect(onToggleShy).toHaveBeenCalled();
  },
};
