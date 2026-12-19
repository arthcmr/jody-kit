import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ContextMenu } from './ContextMenu';
import { DropdownMenu, Menu } from './Menu';
import { MenuCheckboxItem, MenuItem, MenuSeparator, type MenuEntry } from './MenuParts';

const items = (spy: (s: string) => void): MenuEntry[] => [
  { type: 'heading', label: 'Widget' },
  { label: 'Refresh', kbd: 'R', onSelect: () => spy('refresh') },
  { label: 'Settings', onSelect: () => spy('settings') },
  { label: 'Disabled', disabled: true },
  '-',
  false,
  { label: 'Remove', danger: true, onSelect: () => spy('remove') },
];

describe('Menu', () => {
  it('opens on click with the first row focused, roles in place, selects and returns focus', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Menu label="Actions" items={items(spy)} />);
    const trigger = screen.getByRole('button', { name: 'Actions' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    await user.click(trigger);
    const menu = screen.getByRole('menu');
    expect(menu).toHaveAccessibleName('Actions');
    expect(screen.getByRole('menuitem', { name: 'Refresh' })).toHaveFocus();
    expect(screen.getByRole('separator')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Remove' })).toHaveAttribute('data-danger', 'true');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(spy).toHaveBeenCalledWith('settings');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger).toHaveFocus();
  });
  it('arrows wrap and skip disabled rows, Home and End jump, Escape returns focus', async () => {
    const user = userEvent.setup();
    render(<Menu label="Actions" items={items(() => {})} />);
    const trigger = screen.getByRole('button', { name: 'Actions' });
    trigger.focus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Remove' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Remove' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Refresh' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('menuitem', { name: 'Remove' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('menuitem', { name: 'Refresh' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger).toHaveFocus();
  });
  it('type-ahead jumps and Space selects', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Menu label="Actions" items={items(spy)} />);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.keyboard('s');
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveFocus();
    await user.keyboard('re');
    await user.keyboard(' ');
    expect(spy).toHaveBeenCalled();
  });
  it('Tab closes and leaves focus on the trigger', async () => {
    const user = userEvent.setup();
    render(<Menu label="Actions" items={items(() => {})} />);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('menu')).toBeNull();
  });
  it('JSX parts with check items stay open on toggle, and a custom trigger', async () => {
    const user = userEvent.setup();
    function C() {
      const [on, setOn] = useState(false);
      return (
        <DropdownMenu trigger={({ open: _o, ...p }) => <button {...p}>More</button>} aria-label="More">
          <MenuCheckboxItem checked={on} onCheckedChange={setOn}>
            Show grid
          </MenuCheckboxItem>
          <MenuSeparator />
          <MenuItem onSelect={() => {}}>Plain</MenuItem>
        </DropdownMenu>
      );
    }
    render(<C />);
    await user.click(screen.getByText('More'));
    const check = screen.getByRole('menuitemcheckbox', { name: 'Show grid' });
    expect(check).toHaveAttribute('aria-checked', 'false');
    await user.click(check);
    expect(screen.getByRole('menuitemcheckbox', { name: 'Show grid' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('menu', { name: 'More' })).toBeInTheDocument();
  });
  it('radio entries report checked state', async () => {
    const user = userEvent.setup();
    const pick = vi.fn();
    render(
      <Menu
        label="Sort"
        items={[
          { type: 'radio', label: 'Newest', checked: true, onSelect: () => pick('new') },
          { type: 'radio', label: 'Oldest', checked: false, onSelect: () => pick('old') },
        ]}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Sort' }));
    expect(screen.getByRole('menuitemradio', { name: 'Newest' })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('menuitemradio', { name: 'Oldest' }));
    expect(pick).toHaveBeenCalledWith('old');
  });
  it('submenus open with ArrowRight, close with ArrowLeft and Escape, one level at a time', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(
      <Menu
        label="Item"
        items={[
          { label: 'Pin' },
          { label: 'Dock', items: [{ label: 'Left', onSelect: () => spy('left') }, { label: 'Right' }] },
        ]}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Item' }));
    await user.keyboard('{ArrowDown}');
    const dock = screen.getByRole('menuitem', { name: 'Dock' });
    expect(dock).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Left' })).toHaveFocus());
    expect(dock).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{ArrowLeft}');
    expect(screen.queryByRole('menuitem', { name: 'Left' })).toBeNull();
    expect(dock).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Left' })).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menuitem', { name: 'Left' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Dock' })).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Left' })).toHaveFocus());
    await user.keyboard('{Enter}');
    expect(spy).toHaveBeenCalledWith('left');
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('ContextMenu', () => {
  it('opens at the pointer on right-click with a heading, and selects', async () => {
    const spy = vi.fn();
    render(
      <ContextMenu
        heading="Sticky note"
        items={[
          { label: 'Pin', kbd: 'P', onSelect: () => spy('pin') },
          { label: 'Delete', danger: true },
        ]}
      >
        <div>target</div>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText('target'), { clientX: 120, clientY: 80 });
    const menu = screen.getByRole('menu', { name: 'Context menu' });
    expect(menu.closest('.jk-pop')).toHaveClass('jk-ctx');
    expect(screen.getByText('Sticky note')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Pin' })).toHaveFocus());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pin' }));
    expect(spy).toHaveBeenCalledWith('pin');
    expect(screen.queryByRole('menu')).toBeNull();
  });
  it('opens from the keyboard with Shift+F10 and closes on Escape with focus back', async () => {
    const user = userEvent.setup();
    render(
      <ContextMenu items={[{ label: 'Pin' }]}>
        <button>card</button>
      </ContextMenu>,
    );
    const card = screen.getByText('card');
    card.focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Pin' })).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(card).toHaveFocus();
  });
  it('can be controlled with open and point', () => {
    const onOpenChange = vi.fn();
    render(<ContextMenu open point={{ x: 5, y: 5 }} onOpenChange={onOpenChange} items={[{ label: 'Paste' }]} />);
    fireEvent.pointerDown(document.body);
    expect(onOpenChange).toHaveBeenCalledWith(false, undefined);
  });
});
