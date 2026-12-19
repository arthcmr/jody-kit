import { useState, type ReactNode } from 'react';
import { ErrorLine } from '../feedback/ErrorLine';
import { Notice } from '../feedback/Notice';
import { TextArea } from '../forms/TextArea';
import { Confirm } from '../overlays/Confirm';
import { Modal } from '../overlays/Modal';
import { Button } from '../primitives/Button';
import { Input } from '../primitives/Input';
import { Skeleton } from '../primitives/Skeleton';
import { OrgPassphraseForm } from './OrgPassphraseForm';
import { SettingsRow } from './SettingsRow';
import { SettingsSection } from './SettingsSection';

export type OrgRole = 'owner' | 'admin' | 'member';
export type OrgMemberStatus = 'active' | 'pending' | 'invited';

/** A person in the organization. */
export interface OrgMemberItem {
  /** Stable id. */
  id: string;
  /** Email address, shown as the row label when there is no name. */
  email: string;
  /** Display name. */
  name?: string;
  /** Role in the organization. */
  role: OrgRole;
  /** `pending` is waiting for approval, `invited` has an open invite. */
  status: OrgMemberStatus;
  /** Code the new member sees on their device, checked before approving. */
  safetyCode?: string;
}

/** A shared knowledge document. */
export interface OrgKnowledgeItem {
  /** Stable id. Leave out for a new document. */
  id?: string;
  /** Title. */
  title: string;
  /** Body text (Markdown). */
  body: string;
}

export interface OrgInfo {
  /** Stable id. */
  id: string;
  /** Organization name. */
  name: string;
  /** Your own role. Owners manage members; others can leave. */
  role: OrgRole;
  /** `pending` while an owner has not approved you. */
  status?: 'active' | 'pending';
}

export interface OrgPageLabels {
  createTitle?: string;
  createHint?: string;
  createPlaceholder?: string;
  create?: string;
  ownerHint?: string;
  memberHint?: string;
  pendingHint?: string;
  invitePlaceholder?: string;
  invite?: string;
  inviteLink?: string;
  approve?: string;
  remove?: string;
  knowledge?: string;
  add?: string;
  edit?: string;
  leave?: string;
  untitled?: string;
  unlockTitle?: string;
  unlockHint?: string;
  setupTitle?: string;
}

export interface OrgPageProps {
  /** The organization, or `null` to show the create form. */
  org: OrgInfo | null;
  /** People in the organization. Shown to owners only. */
  members?: ReadonlyArray<OrgMemberItem>;
  /** Shared knowledge documents. */
  knowledge?: ReadonlyArray<OrgKnowledgeItem>;
  /** `locked` asks for the passphrase first; `needs-setup` asks for a new one before creating. Defaults to `ready`. */
  keyState?: 'ready' | 'locked' | 'needs-setup';
  /** Link to send after an invite. */
  inviteLink?: string;
  /** Shows placeholders. */
  loading?: boolean;
  /** Error text shown under the form. */
  error?: ReactNode;
  /** Create an organization with this name. */
  onCreate?: (name: string) => void | Promise<unknown>;
  /** Invite this email address. */
  onInvite?: (email: string) => void | Promise<unknown>;
  /** Approve a pending member (after the safety code check). */
  onApprove?: (member: OrgMemberItem) => void | Promise<unknown>;
  /** Remove an active member. */
  onRemove?: (member: OrgMemberItem) => void | Promise<unknown>;
  /** Leave the organization (members only). */
  onLeave?: () => void | Promise<unknown>;
  /** Save a knowledge document (new when it has no `id`). */
  onSaveKnowledge?: (doc: OrgKnowledgeItem) => void | Promise<unknown>;
  /** Unlock with the recovery passphrase. */
  onUnlock?: (passphrase: string) => void | Promise<unknown>;
  /** Save a new recovery passphrase, before the organization is created. */
  onSetupPassphrase?: (passphrase: string) => void | Promise<unknown>;
  /** Visible strings. */
  labels?: OrgPageLabels;
}

const L: Required<OrgPageLabels> = {
  createTitle: 'Work with your team',
  createHint:
    'Create an organization to share company knowledge with teammates, encrypted so only your devices can read it.',
  createPlaceholder: 'Organization name',
  create: 'Create',
  ownerHint: 'You own this organization.',
  memberHint: 'You are a member.',
  pendingHint: 'Waiting for an owner to approve you.',
  invitePlaceholder: 'Invite by email',
  invite: 'Invite',
  inviteLink: 'Send this invite link:',
  approve: 'Approve',
  remove: 'Remove',
  knowledge: 'Shared knowledge',
  add: 'Add',
  edit: 'Edit',
  leave: 'Leave organization',
  untitled: 'Untitled',
  unlockTitle: 'Unlock your organization',
  unlockHint: 'This device needs your recovery passphrase to read encrypted org knowledge.',
  setupTitle: 'Set a recovery passphrase',
};

/**
 * Organization settings (jody-app `OrgPanel`): create form, then members with roles and an invite row, shared knowledge
 * and leave. Everything runs through callbacks; the page holds only form state.
 */
export function OrgPage({
  org,
  members = [],
  knowledge = [],
  keyState = 'ready',
  inviteLink,
  loading,
  error,
  onCreate,
  onInvite,
  onApprove,
  onRemove,
  onLeave,
  onSaveKnowledge,
  onUnlock,
  onSetupPassphrase,
  labels,
}: OrgPageProps) {
  const t = { ...L, ...labels };
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [needPass, setNeedPass] = useState(false);
  const [approve, setApprove] = useState<OrgMemberItem | null>(null);
  const [leave, setLeave] = useState(false);
  const [doc, setDoc] = useState<OrgKnowledgeItem | null>(null);
  const owner = org?.role === 'owner';

  if (loading) {
    return (
      <div data-jk="org-page" role="status" aria-label="Loading organization" className="flex flex-col gap-3">
        <Skeleton shape="block" height={22} width="40%" />
        <Skeleton shape="block" height={120} />
      </div>
    );
  }
  if (keyState === 'locked') {
    return (
      <div data-jk="org-page">
        <SettingsSection title={t.unlockTitle} hint={t.unlockHint}>
          <OrgPassphraseForm mode="unlock" onSubmit={(p) => onUnlock?.(p)} />
        </SettingsSection>
      </div>
    );
  }
  const create = async () => {
    if (!name.trim()) return;
    if (keyState === 'needs-setup') {
      setNeedPass(true);
      return;
    }
    await onCreate?.(name.trim());
    setName('');
  };
  return (
    <div data-jk="org-page">
      {!org ? (
        <SettingsSection title={t.createTitle} hint={t.createHint}>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <Input
              aria-label={t.createPlaceholder}
              placeholder={t.createPlaceholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" variant="primary" disabled={!name.trim()}>
              {t.create}
            </Button>
          </form>
          <ErrorLine className="mt-2">{error}</ErrorLine>
        </SettingsSection>
      ) : (
        <SettingsSection
          title={org.name}
          hint={owner ? t.ownerHint : org.status === 'pending' ? t.pendingHint : t.memberHint}
        >
          {owner ? (
            <>
              <form
                className="flex gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!email.includes('@')) return;
                  await onInvite?.(email.trim());
                  setEmail('');
                }}
              >
                <Input
                  type="email"
                  aria-label={t.invitePlaceholder}
                  placeholder={t.invitePlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" disabled={!email.includes('@')}>
                  {t.invite}
                </Button>
              </form>
              {inviteLink ? (
                <div className="mt-2">
                  <Notice>
                    {t.inviteLink} <span className="select-all break-all font-mono text-[11.5px]">{inviteLink}</span>
                  </Notice>
                </div>
              ) : null}
              <ul data-jk-part="members" className="m-0 mt-3 list-none p-0">
                {members.map((m) => (
                  <li key={m.id}>
                    <SettingsRow label={m.name ? `${m.name} (${m.email})` : m.email} hint={`${m.role}, ${m.status}`}>
                      {m.status === 'pending' ? (
                        <Button variant="primary" onClick={() => setApprove(m)}>
                          {t.approve}
                        </Button>
                      ) : null}
                      {m.status === 'active' && m.role !== 'owner' ? (
                        <Button onClick={() => void onRemove?.(m)}>{t.remove}</Button>
                      ) : null}
                    </SettingsRow>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <div className="mt-4 flex items-center justify-between">
            <h4 className="text-[13.5px] font-medium text-ink">{t.knowledge}</h4>
            <Button onClick={() => setDoc({ title: '', body: '' })}>{t.add}</Button>
          </div>
          <ul className="m-0 list-none p-0">
            {knowledge.map((k) => (
              <li key={k.id ?? k.title}>
                <SettingsRow label={k.title || t.untitled} hint={k.body.slice(0, 90)}>
                  <Button aria-label={`${t.edit} ${k.title || t.untitled}`} onClick={() => setDoc(k)}>
                    {t.edit}
                  </Button>
                </SettingsRow>
              </li>
            ))}
          </ul>
          {!owner ? (
            <div className="mt-3">
              <Button onClick={() => setLeave(true)}>{t.leave}</Button>
            </div>
          ) : null}
          <ErrorLine className="mt-2">{error}</ErrorLine>
        </SettingsSection>
      )}
      <Modal open={needPass} onClose={() => setNeedPass(false)} title={t.setupTitle}>
        <OrgPassphraseForm
          onSubmit={async (p) => {
            await onSetupPassphrase?.(p);
            setNeedPass(false);
            await onCreate?.(name.trim());
            setName('');
          }}
        />
      </Modal>
      <Modal
        open={!!doc}
        onClose={() => setDoc(null)}
        title={doc?.id ? 'Edit knowledge' : 'New knowledge'}
        footer={
          <Button
            variant="primary"
            disabled={!doc?.title.trim()}
            onClick={async () => {
              if (!doc) return;
              await onSaveKnowledge?.(doc);
              setDoc(null);
            }}
          >
            Save
          </Button>
        }
      >
        {doc ? (
          <div className="space-y-2">
            <Input
              aria-label="Title"
              placeholder="Title"
              value={doc.title}
              onChange={(e) => setDoc({ ...doc, title: e.target.value })}
            />
            <TextArea
              aria-label="Body"
              rows={8}
              placeholder="What should everyone's Jody know?"
              value={doc.body}
              onChange={(e) => setDoc({ ...doc, body: e.target.value })}
            />
          </div>
        ) : null}
      </Modal>
      <Confirm
        open={!!approve}
        onClose={() => setApprove(null)}
        title={`Approve ${approve?.email ?? 'this member'}?`}
        confirmLabel={t.approve}
        body={`Check that their safety code matches what they see on their Jody: ${approve?.safetyCode ?? 'ask them for it'}.`}
        onConfirm={() => (approve ? onApprove?.(approve) : undefined)}
      />
      <Confirm
        open={leave}
        onClose={() => setLeave(false)}
        title="Leave this organization?"
        danger
        confirmLabel="Leave"
        body="Shared knowledge is removed from your devices."
        onConfirm={() => onLeave?.()}
      />
    </div>
  );
}
