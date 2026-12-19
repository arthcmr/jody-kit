// Proof for docs/05-alvo-kit-replacement.md section 3, behaviors 1 to 6 and 13 (overlays and shortcuts scope), using
// fixtures that recreate jody-app's call sites with the exact props it passes.
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as overlays from 'jody-kit/overlays';
import { Confirm, Modal, overlayStack, useOverlayLayer } from 'jody-kit/overlays';
import { CommandBar } from 'jody-kit/shortcuts';
import { Commands, CommandsLauncher, Dialog, OrgFlows, PurgeSection, SettingsHost, useRaiseOverlays } from './fixtures';

const zOf = (el: Element | null) => Number((el?.closest('[data-overlay]') as HTMLElement | null)?.style.zIndex);
const deferred = () => {
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

afterEach(() => window.localStorage.clear());

describe('#1 no providers: every symbol mounts bare', () => {
  it('Modal, Confirm, useOverlayLayer and CommandBar render with nothing at the root', () => {
    expect(() =>
      render(
        <>
          <Modal open onClose={() => {}} title="Bare modal" />
          <Confirm open onClose={() => {}} onConfirm={() => {}} title="Bare confirm" />
          <CommandBar open onOpenChange={() => {}} hotkey={false} commands={[{ id: 'a', label: 'Alpha' }]} />
        </>,
      ),
    ).not.toThrow();
    expect(screen.getByRole('dialog', { name: 'Bare modal' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Bare confirm' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Command bar' })).toBeInTheDocument();
    const { result } = renderHook(() => useOverlayLayer(true));
    expect(result.current.zIndex).toBe(80);
  });
  it('exports every symbol jody-app imports from the overlays subpath', () => {
    expect(typeof overlays.Modal).toBe('object'); // forwardRef
    expect(typeof overlays.Confirm).toBe('function');
    expect(typeof overlays.useOverlayLayer).toBe('function');
  });
});

describe('#2 global stack shared by Modal, Confirm and CommandBar, z = 50 + 10 per layer', () => {
  it('useRaiseOverlays (four useOverlayLayer calls) lifts the next dialog to z 90, a nested confirm to 100', async () => {
    const user = userEvent.setup();
    render(
      <SettingsHost>
        <OrgFlows onApprove={async () => {}} onLeave={() => {}} />
      </SettingsHost>,
    );
    expect(overlayStack.size()).toBe(4);
    await user.click(screen.getByText('Invite people'));
    expect(zOf(screen.getByRole('dialog', { name: 'Invite people' }))).toBe(90);
    await user.click(screen.getByText('Send invites'));
    expect(zOf(screen.getByRole('dialog', { name: 'Approve this request?' }))).toBe(100);
  });
  it('the command bar joins the same stack', () => {
    render(
      <>
        <Modal open onClose={() => {}} title="Under" />
        <Commands open log={() => {}} notes={[]} />
      </>,
    );
    expect(zOf(screen.getByRole('dialog', { name: 'Command bar' }))).toBe(60);
  });
  it('without the raise, the first dialog is at z 50', () => {
    render(<Dialog open onClose={() => {}} title="Plain" />);
    expect(zOf(screen.getByRole('dialog', { name: 'Plain' }))).toBe(50);
    const { unmount } = renderHook(() => useRaiseOverlays(true));
    unmount();
  });
});

describe('#3 Escape: document bubble listener, top layer only, respects the app shield', () => {
  it('a nested Confirm closes first, the Dialog under it stays, then the Dialog, then the sheet', async () => {
    const user = userEvent.setup();
    const closeSettings = vi.fn();
    render(
      <SettingsHost onClose={closeSettings}>
        <OrgFlows onApprove={async () => {}} onLeave={() => {}} />
      </SettingsHost>,
    );
    await user.click(screen.getByText('Invite people'));
    await user.click(screen.getByText('Send invites'));
    expect(screen.getByRole('dialog', { name: 'Approve this request?' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Approve this request?' })).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Invite people' })).toBeInTheDocument();
    expect(closeSettings).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Invite people' })).toBeNull());
    expect(closeSettings).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(closeSettings).toHaveBeenCalledTimes(1);
  });
  it('without the shield, kit Escape on two stacked kit dialogs closes only the top one', () => {
    const lower = vi.fn();
    const upper = vi.fn();
    render(
      <>
        <Modal open onClose={lower} title="Lower" />
        <Confirm open onClose={upper} onConfirm={() => {}} title="Upper" />
      </>,
    );
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(upper).toHaveBeenCalledTimes(1);
    expect(lower).not.toHaveBeenCalled();
  });
});

describe('#4 closeOnEscape={false} on Modal', () => {
  it('keeps the modal open on Escape when nothing else claims the key', () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} closeOnEscape={false} title="Stay" />);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Stay' })).toBeInTheDocument();
  });
});

describe('#5 focus trap, focus return and initial focus', () => {
  it('Dialog focuses its first non-close control, traps Tab, a nested Confirm focuses its button, focus returns level by level', async () => {
    const user = userEvent.setup();
    render(
      <SettingsHost>
        <OrgFlows onApprove={async () => {}} onLeave={() => {}} />
      </SettingsHost>,
    );
    const invite = screen.getByText('Invite people');
    await user.click(invite);
    const emails = screen.getByLabelText('Emails');
    await waitFor(() => expect(emails).toHaveFocus());
    await user.tab();
    expect(screen.getByText('Send invites')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab();
    expect(emails).toHaveFocus();

    await user.click(screen.getByText('Send invites'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toHaveFocus());
    await user.tab();
    await user.tab();
    await user.tab();
    const inConfirm = screen.getByRole('dialog', { name: 'Approve this request?' });
    expect(inConfirm.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByText('Send invites')).toHaveFocus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(invite).toHaveFocus());
  });
  it('initialFocus and [data-autofocus] win over the first control', async () => {
    render(
      <Modal open onClose={() => {}} title="Pick">
        <button>first</button>
        <button data-autofocus>preferred</button>
      </Modal>,
    );
    await waitFor(() => expect(screen.getByText('preferred')).toHaveFocus());
  });
});

describe("#6 Confirm's async contract", () => {
  it('approve: busy with aria-busy and a spinner, Cancel and backdrop ignored, closes on resolve', async () => {
    const user = userEvent.setup();
    const d = deferred();
    render(<OrgFlows onApprove={() => d.promise} onLeave={() => {}} />);
    await user.click(screen.getByText('Invite people'));
    await user.click(screen.getByText('Send invites'));
    const approve = screen.getByRole('button', { name: 'Approve' });
    await user.click(approve);
    expect(approve).toHaveAttribute('aria-busy', 'true');
    expect(approve.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    const overlaysEls = document.querySelectorAll('[data-overlay="modal"]');
    fireEvent.mouseDown(overlaysEls[overlaysEls.length - 1]);
    expect(screen.getByRole('dialog', { name: 'Approve this request?' })).toBeInTheDocument();
    await act(async () => d.resolve());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Approve this request?' })).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Invite people' })).toBeInTheDocument();
  });
  it('stays open when onConfirm rejects', async () => {
    const user = userEvent.setup();
    render(<OrgFlows onApprove={async () => {}} onLeave={() => Promise.reject(new Error('Network'))} />);
    await user.click(screen.getByText('Leave organization'));
    const leave = screen.getByRole('button', { name: 'Leave' });
    expect(leave).toHaveAttribute('data-variant', 'danger');
    await user.click(leave);
    await waitFor(() => expect(leave).not.toHaveAttribute('aria-busy'));
    expect(screen.getByRole('dialog', { name: 'Leave the organization?' })).toHaveAccessibleDescription(
      'You lose access to shared boards.',
    );
  });
  it('purge: requireText DELETE is case sensitive and Enter submits only on a match', async () => {
    const user = userEvent.setup();
    const purge = vi.fn();
    render(
      <SettingsHost>
        <PurgeSection onPurge={purge} />
      </SettingsHost>,
    );
    await user.click(screen.getByText('Delete all data'));
    const field = screen.getByLabelText('Type DELETE to confirm');
    await waitFor(() => expect(field).toHaveFocus());
    await user.type(field, 'Delete{Enter}');
    expect(purge).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    await user.clear(field);
    await user.type(field, 'DELETE{Enter}');
    expect(purge).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete everything?' })).toBeNull());
  });
});

describe('#13 CommandBar recents under jodykit.commandbar.recent, and the Commands.jsx call', () => {
  it('async providers with minLength group results under Ask Jody and Your notes; picks persist', async () => {
    const user = userEvent.setup();
    const log = vi.fn();
    render(<CommandsLauncher log={log} notes={['Seed round notes', 'Beta launch plan']} />);
    const launcher = screen.getByText('Search');
    await user.click(launcher);
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    expect(input).toHaveAttribute('placeholder', 'Ask Jody, add a widget, search your notes');
    expect(screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual([
      'Board',
      'Jody tasks',
      'Jody',
      'Widgets',
    ]);

    await user.type(input, 'pl');
    await waitFor(() => expect(screen.getByRole('group', { name: 'Your notes' })).toBeInTheDocument());
    expect(screen.queryByRole('group', { name: 'Ask Jody' })).toBeNull();
    await user.type(input, 'an');
    await waitFor(() => expect(screen.getByRole('group', { name: 'Ask Jody' })).toBeInTheDocument());
    expect(screen.getByText('Ask Jody: plan')).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'tidy');
    await user.keyboard('{Enter}');
    expect(log).toHaveBeenCalledWith('tidy');
    expect(screen.queryByRole('dialog', { name: 'Command bar' })).toBeNull();
    expect(launcher).toHaveFocus();
    const saved = JSON.parse(window.localStorage.getItem('jodykit.commandbar.recent') ?? '[]');
    expect(saved[0]).toMatchObject({ id: 'tidy', label: 'Tidy the board' });
    expect(window.localStorage.getItem('alvokit.commandbar.recent')).toBeNull();

    await user.click(launcher);
    expect(screen.getAllByRole('group')[0]).toHaveAccessibleName('Recent');
  });
  it('shortcut hints render as keycaps; Escape closes through onOpenChange(false)', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    function C() {
      const [open, setOpen] = useState(true);
      return (
        <Commands
          open={open}
          onClose={() => {
            onClose();
            setOpen(false);
          }}
          log={() => {}}
          notes={[]}
        />
      );
    }
    render(<C />);
    expect(screen.getAllByRole('option')[0].querySelector('kbd')).toHaveTextContent('N');
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
