import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PagesPanel, type PlanPage, type PlanPerson } from './PagesPanel';

const pages: PlanPage[] = [
  { id: 'mine', title: 'My page', kind: 'mine' },
  { id: 'g', title: 'Acme planning', kind: 'global', can: 'view' },
  { id: 's1', title: 'Launch', kind: 'shared', people: ['p1', 'p2'], owned: true },
  { id: 's2', title: 'Offsite', kind: 'shared', people: ['p1'] },
];
const people: PlanPerson[] = [
  { id: 'p1', name: 'Noor Haddad', email: 'noor@example.com' },
  { id: 'p2', email: 'elias@example.com' },
];

async function openPanel(user: ReturnType<typeof userEvent.setup>, name = 'Planning page: My page. Pages') {
  await user.click(screen.getByRole('button', { name }));
  const dialog = await screen.findByRole('dialog', { name: 'Planning pages' });
  // the popover moves focus in after 20 ms; wait so it does not land on a field opened later
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  return dialog;
}

describe('PagesPanel', () => {
  it('lists My page, company and shared pages with hints, and picks one', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<PagesPanel pages={pages} currentId="mine" onSelect={onSelect} />);
    const dlg = await openPanel(user);
    expect(within(dlg).getByRole('button', { name: /My page/ })).toHaveAttribute('aria-current', 'page');
    expect(within(dlg).getByRole('button', { name: /Acme planning/ })).toHaveTextContent('View only');
    expect(within(dlg).getByRole('button', { name: /Launch/ })).toHaveTextContent('2');
    await user.click(within(dlg).getByRole('button', { name: /Offsite/ }));
    expect(onSelect).toHaveBeenCalledWith('s2');
  });

  it('shows the view only pill and the live note on a shared page', () => {
    render(<PagesPanel pages={pages} currentId="g" onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: 'Planning page: Acme planning. Pages' })).toHaveTextContent('View only');
    expect(screen.getByRole('status')).toHaveTextContent('Only admins edit this page');
  });

  it('only the owner of a shared page gets the options menu', async () => {
    const user = userEvent.setup();
    render(
      <PagesPanel
        pages={pages}
        currentId="mine"
        onSelect={() => {}}
        onRename={() => {}}
        onDelete={() => {}}
        onShare={() => {}}
      />,
    );
    const dlg = await openPanel(user);
    expect(within(dlg).getByRole('button', { name: 'Launch options' })).toBeInTheDocument();
    expect(within(dlg).queryByRole('button', { name: 'Offsite options' })).toBeNull();
    expect(within(dlg).queryByRole('button', { name: 'My page options' })).toBeNull();
  });

  it('delete asks twice', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<PagesPanel pages={pages} currentId="mine" onSelect={() => {}} onDelete={onDelete} />);
    const dlg = await openPanel(user);
    await user.click(within(dlg).getByRole('button', { name: 'Launch options' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete page' }));
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('menuitem', { name: 'Delete for everyone' }));
    expect(onDelete).toHaveBeenCalledWith('s1');
  });

  it('makes a shared page from a name and picked people', async () => {
    const user = userEvent.setup();
    const onCreateShared = vi.fn();
    render(
      <PagesPanel pages={pages} currentId="mine" onSelect={() => {}} people={people} onCreateShared={onCreateShared} />,
    );
    const dlg = await openPanel(user);
    await user.click(within(dlg).getByRole('button', { name: 'New shared page' }));
    await user.type(await screen.findByRole('textbox', { name: 'Page name' }), 'Roadmap');
    await user.click(screen.getByRole('checkbox', { name: /Noor Haddad/ }));
    await user.click(screen.getByRole('checkbox', { name: /elias@example.com/ }));
    await user.click(screen.getByRole('button', { name: 'Make page' }));
    expect(onCreateShared).toHaveBeenCalledWith({ title: 'Roadmap', people: ['p1', 'p2'] });
    expect(screen.queryByRole('textbox', { name: 'Page name' })).toBeNull();
  });

  it('changes who is on a page you own', async () => {
    const user = userEvent.setup();
    const onShare = vi.fn();
    render(
      <PagesPanel
        pages={pages}
        currentId="mine"
        onSelect={() => {}}
        people={people}
        onShare={onShare}
        onCreateShared={() => {}}
      />,
    );
    const dlg = await openPanel(user);
    await user.click(within(dlg).getByRole('button', { name: 'Launch options' }));
    await user.click(await screen.findByRole('menuitem', { name: 'People…' }));
    expect(await screen.findByText('Who is on “Launch”')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Noor Haddad/ })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: /Noor Haddad/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onShare).toHaveBeenCalledWith('s1', ['p2']);
  });

  it('plus on a company page puts its picture on My page', async () => {
    const user = userEvent.setup();
    const onAddToMine = vi.fn();
    render(<PagesPanel pages={pages} currentId="mine" onSelect={() => {}} onAddToMine={onAddToMine} />);
    const dlg = await openPanel(user);
    await user.click(within(dlg).getByRole('button', { name: 'Put a picture of it on My page' }));
    expect(onAddToMine).toHaveBeenCalledWith('g');
  });

  it('explains signed out and no company states with a setup link', async () => {
    const user = userEvent.setup();
    const onSetup = vi.fn();
    const { rerender } = render(
      <PagesPanel
        pages={pages.slice(0, 1)}
        currentId="mine"
        onSelect={() => {}}
        status="signed-out"
        onSetup={onSetup}
      />,
    );
    let dlg = await openPanel(user);
    expect(within(dlg).getByText(/Sign in to share pages/)).toBeInTheDocument();
    expect(within(dlg).queryByText('Shared')).toBeNull();
    await user.click(within(dlg).getByRole('button', { name: 'Sign in' }));
    expect(onSetup).toHaveBeenCalledWith('signed-out');
    rerender(
      <PagesPanel
        pages={pages.slice(0, 1)}
        currentId="mine"
        onSelect={() => {}}
        status="no-company"
        onSetup={onSetup}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Planning page: My page. Pages' }));
    dlg = await screen.findByRole('dialog', { name: 'Planning pages' });
    expect(within(dlg).getByText(/Make a company space/)).toBeInTheDocument();
  });

  it('shows loading and tells the app when it opens', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(
      <PagesPanel pages={pages.slice(0, 1)} currentId="mine" onSelect={() => {}} status="loading" onOpen={onOpen} />,
    );
    const dlg = await openPanel(user);
    expect(within(dlg).getByText('Loading')).toBeInTheDocument();
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
