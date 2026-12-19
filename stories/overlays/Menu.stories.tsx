import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Info, PanelRight, RefreshCw, SlidersHorizontal, Trash2, MoreHorizontal } from 'lucide-react';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import {
  Menu,
  MenuCheckboxItem,
  MenuHeading,
  MenuItem,
  MenuSeparator,
  MenuSub,
  type MenuEntry,
} from 'jody-kit/overlays';

const widgetItems = (onSelect: (s: string) => void): MenuEntry[] => [
  { label: 'Refresh', icon: <RefreshCw size={15} />, kbd: 'R', onSelect: () => onSelect('refresh') },
  { label: 'Settings', icon: <SlidersHorizontal size={15} />, onSelect: () => onSelect('settings') },
  { label: 'Details', icon: <Info size={15} />, onSelect: () => onSelect('details') },
  {
    label: 'Dock to a sidebar',
    icon: <PanelRight size={15} />,
    items: [
      { label: 'Left', onSelect: () => onSelect('left') },
      { label: 'Right', onSelect: () => onSelect('right') },
    ],
  },
  { label: 'Archived', disabled: true },
  '-',
  { label: 'Remove', icon: <Trash2 size={15} />, danger: true, kbd: '⌫', onSelect: () => onSelect('remove') },
];

const meta = {
  title: 'Overlays/Menu',
  component: Menu,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Dropdown menu on Popover with the `.jd-pop .it` row look. Data (`items`) or JSX parts. Arrows, Home, End, type-ahead, Enter and Space, Escape returns focus, Tab closes. An action sheet on phones. `DropdownMenu` is an alias.',
      },
    },
  },
  args: { onOpenChange: fn() },
} satisfies Meta<typeof Menu>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {
  render: () => <Menu label="Widget" defaultOpen items={widgetItems(() => {})} />,
};

/** Keyboard: ArrowDown opens on the first row, arrows wrap past the disabled row, type-ahead, Escape returns focus. */
export const KeyboardNav: Story = {
  args: { onOpenChange: fn() },
  render: (args) => <Menu label="Widget" items={widgetItems(() => {})} onOpenChange={args.onOpenChange} />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: 'Widget' });
    trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Refresh' })).toHaveFocus());
    await userEvent.keyboard('{ArrowUp}');
    await expect(screen.getByRole('menuitem', { name: 'Remove' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(screen.getByRole('menuitem', { name: 'Dock to a sidebar' })).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect(screen.getByRole('menuitem', { name: 'Refresh' })).toHaveFocus();
    await userEvent.keyboard('d');
    await expect(screen.getByRole('menuitem', { name: 'Details' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    await expect(trigger).toHaveFocus();
  },
};

/** Submenu: ArrowRight opens, ArrowLeft closes; Escape closes one level at a time. */
export const Submenu: Story = {
  render: () => <Menu label="Widget" items={widgetItems(() => {})} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Widget' }));
    await userEvent.keyboard('{End}{ArrowUp}');
    await expect(screen.getByRole('menuitem', { name: 'Dock to a sidebar' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Left' })).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'Left' })).toBeNull());
    await expect(screen.getByRole('menuitem', { name: 'Dock to a sidebar' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  },
};

function Parts() {
  const [grid, setGrid] = useState(true);
  const [snap, setSnap] = useState(false);
  return (
    <Menu
      aria-label="View"
      defaultOpen
      trigger={({ open: _open, ...p }) => (
        <button
          {...p}
          aria-label="View options"
          className="tap focus-ring grid h-9 w-9 place-items-center rounded-full border border-line bg-paper"
        >
          <MoreHorizontal size={16} />
        </button>
      )}
    >
      <MenuHeading>Board</MenuHeading>
      <MenuCheckboxItem checked={grid} onCheckedChange={setGrid} kbd="G">
        Show grid
      </MenuCheckboxItem>
      <MenuCheckboxItem checked={snap} onCheckedChange={setSnap}>
        Snap to grid
      </MenuCheckboxItem>
      <MenuSeparator />
      <MenuSub
        label="Zoom"
        items={[
          { label: 'Fit to screen', kbd: '⇧1' },
          { label: '100%', kbd: '⇧0' },
        ]}
      />
      <MenuItem kbd="?">Keyboard shortcuts</MenuItem>
    </Menu>
  );
}

/** JSX parts: heading, check items, separator, submenu, custom icon trigger. */
export const JsxParts: Story = { render: () => <Parts /> };

function Radio() {
  const [sort, setSort] = useState('recent');
  return (
    <Menu
      label={`Sort: ${sort}`}
      defaultOpen
      items={['recent', 'name', 'type'].map((s) => ({
        type: 'radio',
        label: s[0].toUpperCase() + s.slice(1),
        checked: sort === s,
        onSelect: () => setSort(s),
      }))}
    />
  );
}

/** Radio items (role menuitemradio). */
export const RadioItems: Story = { render: () => <Radio /> };

/** Denser rows, like the right-click menu. */
export const Dense: Story = { render: () => <Menu label="Widget" dense defaultOpen items={widgetItems(() => {})} /> };

/** Phones: an action sheet with big rows. */
export const PhoneActionSheet: Story = {
  render: () => <Menu label="Widget" defaultOpen items={widgetItems(() => {})} />,
  globals: { viewport: { value: 'phone' } },
};
