import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import { Button } from 'jody-kit/primitives';
import { CommandsLauncher, OrgFlows, PurgeSection, SettingsHost } from '../../tests/alvo-swap/fixtures';

const ACCENT_CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

interface SwapArgs {
  onCloseSettings: () => void;
  log: (s: string) => void;
}

const meta = {
  title: 'Overlays/AlvoSwap',
  args: { onCloseSettings: fn(), log: fn() },
  parameters: {
    ...ACCENT_CONTRAST_KNOWN,
    docs: {
      description: {
        component:
          "jody-app's call sites (settings/bits.jsx Dialog, ConfirmDialog, useRaiseOverlays and the Escape shield; Settings.jsx; OrgPanel.jsx; Commands.jsx) recreated against jody-kit with the exact props. Source: tests/alvo-swap/fixtures.tsx.",
      },
    },
  },
} satisfies Meta<SwapArgs>;
export default meta;
type Story = StoryObj<SwapArgs>;

function SettingsWithOrg({ onCloseSettings }: { onCloseSettings: () => void }) {
  const [open, setOpen] = useState(true);
  return open ? (
    <SettingsHost
      onClose={() => {
        onCloseSettings();
        setOpen(false);
      }}
    >
      <h2 className="mb-6 text-[20px] font-semibold text-ink">Organization</h2>
      <div className="flex gap-2">
        <OrgFlows onApprove={() => new Promise((r) => setTimeout(r, 300))} onLeave={() => {}} />
      </div>
      <div className="mt-6">
        <PurgeSection onPurge={() => {}} />
      </div>
    </SettingsHost>
  ) : (
    <Button onClick={() => setOpen(true)}>Settings closed</Button>
  );
}

/**
 * Settings sheet (z 80, raised overlays, window Escape closes it) > Dialog (z 90) > nested ConfirmDialog (z 100).
 * Escape closes the confirm, then the dialog, then the sheet; focus returns at each level.
 */
export const NestedDialogEscapeOrder: Story = {
  render: (args) => <SettingsWithOrg onCloseSettings={args.onCloseSettings} />,
  play: async ({ args }) => {
    const spy = args.onCloseSettings;
    const settings = await screen.findByRole('dialog', { name: 'Settings' });
    const invite = within(settings).getByRole('button', { name: 'Invite people' });
    await userEvent.click(invite);
    const dialog = await screen.findByRole('dialog', { name: 'Invite people' });
    await expect((dialog.parentElement as HTMLElement).style.zIndex).toBe('90');
    await waitFor(() => expect(within(dialog).getByLabelText('Emails')).toHaveFocus());
    const send = within(dialog).getByRole('button', { name: 'Send invites' });
    await userEvent.click(send);
    const confirm = await screen.findByRole('dialog', { name: 'Approve this request?' });
    await expect((confirm.parentElement as HTMLElement).style.zIndex).toBe('100');
    await waitFor(() => expect(within(confirm).getByRole('button', { name: 'Approve' })).toHaveFocus());

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Approve this request?' })).toBeNull());
    await expect(screen.getByRole('dialog', { name: 'Invite people' })).toBeInTheDocument();
    await waitFor(() => expect(send).toHaveFocus());
    await expect(spy).not.toHaveBeenCalled();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Invite people' })).toBeNull());
    await waitFor(() => expect(invite).toHaveFocus());
    await expect(spy).not.toHaveBeenCalled();

    await userEvent.keyboard('{Escape}');
    await expect(spy).toHaveBeenCalledTimes(1);
  },
};

/** The purge confirm from Settings.jsx (requireText DELETE, danger). */
export const PurgeConfirm: Story = {
  render: () => (
    <SettingsHost>
      <PurgeSection onPurge={() => {}} />
    </SettingsHost>
  ),
  play: async () => {
    const settings = await screen.findByRole('dialog', { name: 'Settings' });
    await userEvent.click(within(settings).getByRole('button', { name: 'Delete all data' }));
    const field = await screen.findByLabelText('Type DELETE to confirm');
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.type(field, 'DELETE');
    await expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
  },
};

/** Commands.jsx: the command bar with the two async providers; picking returns focus to the launcher. */
export const CommandsList: Story = {
  render: (args) => <CommandsLauncher log={args.log} notes={['Seed round notes', 'Beta launch plan']} />,
  play: async ({ canvasElement, args }) => {
    const log = args.log;
    const launcher = within(canvasElement).getByRole('button', { name: 'Search' });
    await userEvent.click(launcher);
    const input = await screen.findByRole('combobox', { name: 'Search commands' });
    await userEvent.type(input, 'plan');
    await screen.findByRole('group', { name: 'Ask Jody' });
    await screen.findByRole('group', { name: 'Your notes' });
    await userEvent.keyboard('{Enter}');
    await expect(log).toHaveBeenCalledWith('demo-plan');
    await waitFor(() => expect(launcher).toHaveFocus());
  },
};
