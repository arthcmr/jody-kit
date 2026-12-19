import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OrgPage, type OrgInfo, type OrgMemberItem } from './OrgPage';

const owner: OrgInfo = { id: 'o1', name: 'Northwind Studio', role: 'owner' };
const members: OrgMemberItem[] = [
  { id: 'm1', email: 'avery@example.com', role: 'owner', status: 'active' },
  { id: 'm2', email: 'riley@example.com', role: 'member', status: 'active' },
  { id: 'm3', email: 'sam@example.com', role: 'member', status: 'pending', safetyCode: '4821' },
];

describe('OrgPage', () => {
  it('creates an organization', async () => {
    const onCreate = vi.fn();
    render(<OrgPage org={null} onCreate={onCreate} />);
    const create = screen.getByRole('button', { name: 'Create' });
    expect(create).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: 'Organization name' }), ' Northwind ');
    await userEvent.click(create);
    expect(onCreate).toHaveBeenCalledWith('Northwind');
  });

  it('asks for a recovery passphrase before creating when keys need setup', async () => {
    const onCreate = vi.fn();
    const onSetupPassphrase = vi.fn();
    render(<OrgPage org={null} keyState="needs-setup" onCreate={onCreate} onSetupPassphrase={onSetupPassphrase} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Organization name' }), 'Northwind');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    const dialog = await screen.findByRole('dialog', { name: 'Set a recovery passphrase' });
    expect(onCreate).not.toHaveBeenCalled();
    const fields = within(dialog).getAllByLabelText(/passphrase/i, { selector: 'input' });
    await userEvent.type(fields[0]!, 'correct horse battery staple');
    await userEvent.type(fields[1]!, 'correct horse battery staple');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save passphrase' }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledWith('Northwind'));
    expect(onSetupPassphrase).toHaveBeenCalledWith('correct horse battery staple');
  });

  it('shows the unlock form when locked', async () => {
    const onUnlock = vi.fn();
    render(<OrgPage org={owner} keyState="locked" onUnlock={onUnlock} />);
    await userEvent.type(screen.getByLabelText('Recovery passphrase', { selector: 'input' }), 'secret words here');
    await userEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(onUnlock).toHaveBeenCalledWith('secret words here');
  });

  it('lists members with role and status, and removes an active one', async () => {
    const onRemove = vi.fn();
    render(<OrgPage org={owner} members={members} onRemove={onRemove} />);
    expect(screen.getByText('owner, active')).toBeInTheDocument();
    expect(screen.getByText('member, pending')).toBeInTheDocument();
    // owners cannot be removed, pending members get Approve instead
    expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalledWith(members[1]);
  });

  it('invites by email and shows the invite link', async () => {
    const onInvite = vi.fn();
    render(<OrgPage org={owner} members={members} inviteLink="https://example.org/join/abc" onInvite={onInvite} />);
    const invite = screen.getByRole('button', { name: 'Invite' });
    expect(invite).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: 'Invite by email' }), 'kim@example.com');
    await userEvent.click(invite);
    expect(onInvite).toHaveBeenCalledWith('kim@example.com');
    expect(screen.getByText('https://example.org/join/abc')).toBeInTheDocument();
  });

  it('approves a pending member after confirmation with the safety code', async () => {
    const onApprove = vi.fn();
    render(<OrgPage org={owner} members={members} onApprove={onApprove} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('alertdialog').catch(() => screen.getByRole('dialog'));
    expect(within(dialog).getByText(/4821/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(onApprove).toHaveBeenCalledWith(members[2]));
  });

  it('lets a member leave after confirmation and hides member management', async () => {
    const onLeave = vi.fn();
    render(<OrgPage org={{ ...owner, role: 'member' }} members={members} onLeave={onLeave} />);
    expect(screen.queryByRole('textbox', { name: 'Invite by email' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Leave organization' }));
    const dialog = await screen.findByRole('dialog').catch(() => screen.getByRole('alertdialog'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Leave' }));
    await waitFor(() => expect(onLeave).toHaveBeenCalled());
  });

  it('adds and edits shared knowledge', async () => {
    const onSaveKnowledge = vi.fn();
    render(
      <OrgPage
        org={owner}
        knowledge={[{ id: 'k1', title: 'Brand voice', body: 'Plain and warm.' }]}
        onSaveKnowledge={onSaveKnowledge}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Edit Brand voice' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit knowledge' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Title' }), '!');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(onSaveKnowledge).toHaveBeenCalledWith({ id: 'k1', title: 'Brand voice!', body: 'Plain and warm.' }),
    );
  });

  it('shows a loading state', () => {
    render(<OrgPage org={null} loading />);
    expect(screen.getByRole('status', { name: 'Loading organization' })).toBeInTheDocument();
  });
});
