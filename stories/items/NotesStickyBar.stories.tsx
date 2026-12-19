import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Sticky, StickyBar, stickyBarFor, stickyFormat, type StickyBarMenu, type StickyItem } from 'jody-kit/items';
import { mockApi } from '../../src/board/react/mockApi';

const base: StickyItem = {
  id: 'p',
  type: 'sticky',
  x: 0,
  y: 0,
  w: 160,
  h: 112,
  by: 'you',
  data: { text: 'Plan the offsite' },
};
const step: StickyItem = {
  id: 's',
  type: 'sticky',
  x: 0,
  y: 0,
  w: 142,
  h: 44,
  by: 'you',
  parent: { id: 'p', order: 0 },
  data: { text: 'Book the room', size: 'small' },
};
const noop = () => {};

/** The bar wired to a sticky through stickyBarFor (local state). */
function Wired({ initial = base }: { initial?: StickyItem }) {
  const [item, setItem] = useState(initial);
  const api = mockApi(item, {
    onChange: setItem,
    onOps: (ops) => {
      for (const o of ops)
        if (o.op === 'patch' && o.id === item.id)
          setItem((it) => ({ ...it, ...o.set, data: { ...it.data, ...o.data } }));
    },
  });
  return (
    <div className="flex flex-col items-center gap-6">
      <StickyBar {...stickyBarFor(api)} />
      <div className="relative" style={{ width: item.w, height: item.h }}>
        <Sticky item={item} api={api} />
      </div>
    </div>
  );
}

const Static = ({
  menu,
  item = base,
  ...rest
}: { menu?: StickyBarMenu; item?: StickyItem } & Partial<Parameters<typeof StickyBar>[0]>) => (
  <div className="min-h-[300px]">
    <StickyBar
      value={stickyFormat(item)}
      onChange={noop}
      canHoldSteps={!item.parent}
      kind={item.parent ? 'step' : 'main'}
      onSize={noop}
      onAddStep={noop}
      onBreakdown={noop}
      onTakeOut={noop}
      onToggleHidden={noop}
      onDelete={noop}
      defaultMenu={menu ?? null}
      className="w-max"
      {...rest}
    />
  </div>
);

const meta = {
  title: 'Items/Notes/StickyBar',
  parameters: {
    a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } },
    docs: {
      description: {
        component:
          "The selected sticky's bar (overlays/StickyBar.jsx). Positioning above the card is the board layer's job.",
      },
    },
  },
  decorators: [
    (S) => (
      <div className="bg-canvas p-8">
        <S />
      </div>
    ),
  ],
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { render: () => <Static /> };
export const ColorMenu: Story = { render: () => <Static menu="color" /> };
export const FontMenu: Story = {
  render: () => <Static menu="font" item={{ ...base, data: { ...base.data, font: 'serif' } }} />,
};
export const SizeMenu: Story = {
  render: () => <Static menu="size" item={{ ...base, data: { ...base.data, fs: 24 } }} />,
};
export const LinkForm: Story = {
  render: () => <Static menu="link" item={{ ...base, data: { ...base.data, href: 'https://example.org/' } }} />,
};
export const AlignMenu: Story = { render: () => <Static menu="align" /> };
export const Formatted: Story = {
  render: () => (
    <Static
      item={{
        ...base,
        data: { ...base.data, bold: true, strike: true, list: true, align: 'left', color: 'sky', colorSet: true },
      }}
    />
  ),
};
export const WithSteps: Story = { render: () => <Static hasSteps /> };
export const SmallCard: Story = {
  render: () => <Static item={{ ...base, h: 44, data: { ...base.data, size: 'small' } }} canHoldSteps={false} />,
};
export const SubNote: Story = { render: () => <Static item={step} /> };
export const FocusMode: Story = {
  render: () => (
    <Static
      onHandToJody={noop}
      autonomy={{ label: 'Ask first', hint: 'Jody asks before acting', onCycle: noop }}
      pinned
      onTogglePinned={noop}
      onAskJody={noop}
    />
  ),
};

export const WiredToSticky: Story = {
  render: () => <Wired />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Bold' }));
    await expect(c.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(c.getByRole('button', { name: 'Colour' }));
    await userEvent.click(c.getByRole('radio', { name: 'Lavender' }));
    await userEvent.click(c.getByRole('radio', { name: 'Small' }));
    await expect(c.getByRole('radio', { name: 'Small' })).toHaveAttribute('aria-checked', 'true');
  },
};
