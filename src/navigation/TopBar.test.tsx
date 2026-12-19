import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AvatarMenu } from './AvatarMenu';
import { ModeSwitch } from './ModeSwitch';
import { NavLink } from './NavLink';
import { PageSwitcher } from './PageSwitcher';
import { SidebarToggle } from './SidebarToggle';
import { TimerChip, MusicChip } from './TimerChip';
import { TopBar, type TopBarAction } from './TopBar';
import { TopBarBrand } from './TopBarBrand';
import { ViewSwitch } from './ViewSwitch';
import { ZoomControl } from './ZoomControl';

const actions = (spy: (id: string) => void): TopBarAction[] => [
  { id: 'history', label: 'History', icon: <i />, onSelect: () => spy('history'), badge: 3 },
  { id: 'settings', label: 'Settings', icon: <i />, onSelect: () => spy('settings'), priority: 'secondary' },
  {
    id: 'updates',
    label: 'Updates',
    icon: <i />,
    onSelect: () => spy('updates'),
    priority: 'secondary',
    active: false,
  },
];

describe('TopBar', () => {
  it('shows every action as a button on desktop and fires them', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(
      <TopBar breakpoint="desktop" actions={actions(spy)} center={<span>centre</span>} account={<span>me</span>} />,
    );
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
    expect(screen.getByRole('button', { name: 'History, 3' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(spy).toHaveBeenCalledWith('settings');
    expect(screen.getByText('centre')).toBeInTheDocument();
  });

  it('moves secondary actions into a More menu on a tablet', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<TopBar breakpoint="tablet" actions={actions(spy)} />);
    expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
    expect(screen.getByRole('button', { name: 'History, 3' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'More' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Settings' }));
    expect(spy).toHaveBeenCalledWith('settings');
  });

  it('keeps one compact row on a phone: title, More with every action, centre below', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(
      <TopBar
        breakpoint="phone"
        title="Launch plan"
        actions={actions(spy)}
        end={<span>chip</span>}
        center={<span>modes</span>}
      />,
    );
    expect(screen.getByText('Launch plan')).toBeInTheDocument();
    expect(screen.queryByText('chip')).toBeNull();
    expect(screen.getByText('modes').parentElement).toHaveClass('order-last');
    await user.click(screen.getByRole('button', { name: 'More, 3' }));
    expect(await screen.findByRole('menuitem', { name: 'History' })).toBeInTheDocument();
    expect(screen.getByRole('menuitemcheckbox', { name: 'Updates' })).toBeInTheDocument();
  });

  it('marks the active action as pressed', () => {
    render(
      <TopBar
        breakpoint="desktop"
        actions={[{ id: 'a', label: 'History', icon: <i />, onSelect: () => {}, active: true }]}
      />,
    );
    expect(screen.getByRole('button', { name: 'History' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('ModeSwitch and ViewSwitch', () => {
  it('switches modes with the arrow keys and shows the hint', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState('plan');
      return (
        <ModeSwitch
          value={v}
          onChange={setV}
          hint={v === 'focus' ? 'Heads down.' : undefined}
          modes={[
            { value: 'plan', label: 'Planning' },
            { value: 'focus', label: 'Focus' },
          ]}
        />
      );
    }
    render(<Demo />);
    const group = screen.getByRole('radiogroup', { name: 'Mode' });
    expect(within(group).getByRole('radio', { name: 'Planning' })).toBeChecked();
    await user.click(within(group).getByRole('radio', { name: 'Focus' }));
    expect(within(group).getByRole('radio', { name: 'Focus' })).toBeChecked();
    expect(screen.getByText('Heads down.')).toBeInTheDocument();
  });

  it('reports the picked view', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ViewSwitch value="board" onChange={onChange} />);
    await user.click(screen.getByRole('radio', { name: 'List view' }));
    expect(onChange).toHaveBeenCalledWith('list');
  });
});

describe('ZoomControl', () => {
  it('zooms, fits, and lists the view menu rows', async () => {
    const user = userEvent.setup();
    const fns = { onZoomIn: vi.fn(), onZoomOut: vi.fn(), onFit: vi.fn(), onZoomTo100: vi.fn() };
    const guides = vi.fn();
    render(
      <ZoomControl
        zoom={1.25}
        {...fns}
        viewOptions={[{ type: 'checkbox', label: 'Alignment guides', checked: true, onCheckedChange: guides }]}
      />,
    );
    expect(screen.getByRole('group', { name: 'Zoom' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    await user.click(screen.getByRole('button', { name: 'Zoom to fit' }));
    expect(fns.onZoomIn).toHaveBeenCalledTimes(1);
    expect(fns.onZoomOut).toHaveBeenCalledTimes(1);
    expect(fns.onFit).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Zoom 125%. View options' }));
    await user.click(await screen.findByRole('menuitem', { name: /Zoom to 100%/ }));
    expect(fns.onZoomTo100).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Zoom 125%. View options' }));
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Alignment guides' }));
    expect(guides).toHaveBeenCalledWith(false);
  });

  it('draws the shy switch with its count', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(
      <ZoomControl
        zoom={1}
        onZoomIn={() => {}}
        onZoomOut={() => {}}
        onFit={() => {}}
        shy={{ count: 4, hidden: true, onToggle, menu: [{ label: 'Unhide all' }] }}
      />,
    );
    const sw = screen.getByRole('button', { name: 'Show shy cards, 4' });
    expect(sw).toHaveAttribute('aria-pressed', 'true');
    await user.click(sw);
    expect(onToggle).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Hidden cards list' })).toBeInTheDocument();
  });
});

describe('PageSwitcher', () => {
  const pages = [
    { id: 'main', name: 'Main', protected: true },
    { id: 'p2', name: 'Launch' },
  ];
  it('lists pages, picks one, adds, renames and deletes', async () => {
    const user = userEvent.setup();
    const cb = { onSelect: vi.fn(), onAdd: vi.fn(), onRename: vi.fn(), onDelete: vi.fn() };
    render(<PageSwitcher pages={pages} currentId="main" {...cb} />);
    const trigger = screen.getByRole('button', { name: 'Page: Main. Pages' });
    await user.click(trigger);
    const list = await screen.findByRole('dialog', { name: 'Pages' });
    expect(within(list).getByRole('button', { name: 'Main' })).toHaveAttribute('aria-current', 'page');
    await user.click(within(list).getByRole('button', { name: 'Add a page' }));
    expect(cb.onAdd).toHaveBeenCalled();
    // the main page cannot be deleted
    await user.click(within(list).getByRole('button', { name: 'Main options' }));
    expect(screen.queryByRole('menuitem', { name: 'Delete page' })).toBeNull();
    await user.keyboard('{Escape}');
    await user.click(within(list).getByRole('button', { name: 'Launch options' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete page' }));
    expect(cb.onDelete).toHaveBeenCalledWith('p2');
    await user.keyboard('{Escape}');
  });

  it('renames inline and selects a page', async () => {
    const user = userEvent.setup();
    const cb = { onSelect: vi.fn(), onRename: vi.fn() };
    render(<PageSwitcher pages={pages} currentId="main" {...cb} />);
    await user.click(screen.getByRole('button', { name: 'Page: Main. Pages' }));
    // the popover moves focus in after 20 ms; wait for it so it does not land on the rename field
    const dialog = await screen.findByRole('dialog', { name: 'Pages' });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    await user.click(await screen.findByRole('button', { name: 'Launch options' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    expect(await screen.findByRole('textbox', { name: 'Page name' })).toHaveFocus();
    await user.keyboard('{Control>}a{/Control}Roadmap{Enter}');
    expect(cb.onRename).toHaveBeenCalledWith('p2', 'Roadmap');
    await user.click(screen.getByRole('button', { name: 'Launch' }));
    expect(cb.onSelect).toHaveBeenCalledWith('p2');
  });
});

describe('AvatarMenu', () => {
  it('shows who you are and runs a row', async () => {
    const user = userEvent.setup();
    const settings = vi.fn();
    render(
      <AvatarMenu
        user={{ name: 'Maya Okoye', email: 'maya@example.com' }}
        items={[{ label: 'Settings', kbd: ',', onSelect: settings }]}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Account menu' });
    expect(trigger).toHaveAttribute('data-initials', 'MO');
    await user.click(trigger);
    expect(await screen.findByText('Maya Okoye')).toBeInTheDocument();
    expect(screen.getByText('Jody is on')).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: /Settings/ }));
    expect(settings).toHaveBeenCalled();
  });

  it('says so when nobody is signed in', async () => {
    const user = userEvent.setup();
    render(<AvatarMenu items={[]} />);
    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    expect(await screen.findByText('Not signed in yet')).toBeInTheDocument();
  });
});

describe('small parts', () => {
  it('SidebarToggle names its action and toggles', async () => {
    const user = userEvent.setup();
    const on = vi.fn();
    render(<SidebarToggle side="left" open onOpenChange={on} />);
    const b = screen.getByRole('button', { name: 'Hide the left sidebar' });
    expect(b).toHaveAttribute('aria-expanded', 'true');
    await user.click(b);
    expect(on).toHaveBeenCalledWith(false);
  });

  it('TopBarBrand is a link only when it can navigate', async () => {
    const user = userEvent.setup();
    const nav = vi.fn();
    const { rerender } = render(<TopBarBrand />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('img', { name: 'jody' })).toBeInTheDocument();
    rerender(<TopBarBrand href="/home" onNavigate={nav} />);
    await user.click(screen.getByRole('link', { name: 'jody' }));
    expect(nav).toHaveBeenCalledWith('/home', expect.anything());
  });

  it('NavLink leaves modifier clicks to the browser and supports renderLink', async () => {
    const user = userEvent.setup();
    const nav = vi.fn();
    const { rerender } = render(
      <NavLink href="/a" onNavigate={nav}>
        go
      </NavLink>,
    );
    await user.keyboard('{Control>}');
    await user.click(screen.getByRole('link', { name: 'go' }));
    await user.keyboard('{/Control}');
    expect(nav).not.toHaveBeenCalled();
    rerender(
      <NavLink
        href="/b"
        onNavigate={nav}
        renderLink={({ href, linkProps, children }) => (
          <a data-router="yes" href={href} {...linkProps}>
            {children}
          </a>
        )}
      >
        routed
      </NavLink>,
    );
    const a = screen.getByRole('link', { name: 'routed' });
    expect(a).toHaveAttribute('data-router', 'yes');
    await user.click(a);
    expect(nav).toHaveBeenCalledWith('/b', expect.anything());
  });

  it('TimerChip toggles and opens', async () => {
    const user = userEvent.setup();
    const t = vi.fn();
    const o = vi.fn();
    render(<TimerChip seconds={1500} running={false} onToggle={t} onOpen={o} />);
    await user.click(screen.getByRole('button', { name: 'Start the timer' }));
    await user.click(screen.getByRole('button', { name: 'Timer: 25:00. Open the timer' }));
    expect(t).toHaveBeenCalled();
    expect(o).toHaveBeenCalled();
  });

  it('MusicChip is a note button without a station and a player with one', async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    const toggle = vi.fn();
    const { rerender } = render(<MusicChip onOpen={open} />);
    await user.click(screen.getByRole('button', { name: 'Music' }));
    expect(open).toHaveBeenCalled();
    rerender(
      <MusicChip station="Rain" playing onToggle={toggle} onOpen={open} volume={0.4} onVolumeChange={() => {}} />,
    );
    await user.click(screen.getByRole('button', { name: 'Pause Rain' }));
    expect(toggle).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Volume' }));
    expect(await screen.findByRole('slider', { name: 'Volume' })).toHaveValue('0.4');
  });
});
