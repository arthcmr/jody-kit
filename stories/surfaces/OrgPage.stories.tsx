import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { OrgPage, type OrgInfo, type OrgKnowledgeItem, type OrgMemberItem, type OrgPageProps } from 'jody-kit/surfaces';
import { makeMembers } from './_data';

const OWNER: OrgInfo = { id: 'org1', name: 'Northwind Studio', role: 'owner' };
const KNOWLEDGE: OrgKnowledgeItem[] = [
  { id: 'k1', title: 'Brand voice', body: 'Plain, warm and short. No exclamation marks, no long dashes.' },
  {
    id: 'k2',
    title: 'Client onboarding checklist',
    body: 'Kickoff call, shared folder, billing contact, first milestone date.',
  },
];

function Host({ org = OWNER, ...rest }: Partial<OrgPageProps>) {
  const [info, setInfo] = useState<OrgInfo | null>(org ?? null);
  const [members, setMembers] = useState<OrgMemberItem[]>(makeMembers);
  const [knowledge, setKnowledge] = useState(KNOWLEDGE);
  const [link, setLink] = useState('');
  return (
    <div className="w-[720px] max-w-full rounded-2xl border border-line bg-paper-2 p-6">
      <OrgPage
        org={info}
        members={members}
        knowledge={knowledge}
        inviteLink={link}
        onCreate={(name) => setInfo({ id: 'new', name, role: 'owner' })}
        onInvite={(email) => {
          setLink(`https://example.org/join/${email.split('@')[0]}`);
          setMembers((m) => [
            ...m,
            { id: `i-${m.length}`, email, role: 'member', status: 'pending', safetyCode: '9034' },
          ]);
        }}
        onApprove={(m) => setMembers((l) => l.map((x) => (x.id === m.id ? { ...x, status: 'active' } : x)))}
        onRemove={(m) => setMembers((l) => l.filter((x) => x.id !== m.id))}
        onSaveKnowledge={(d) =>
          setKnowledge((l) => (d.id ? l.map((k) => (k.id === d.id ? d : k)) : [...l, { ...d, id: `k${l.length + 1}` }]))
        }
        {...rest}
      />
    </div>
  );
}

// Fidelity values kept from jody-app: white on the accent blue (2.99:1) and ink-3 hints on the grey canvas (4.23:1). Only color-contrast is relaxed.
const CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Surfaces/OrgPage',
  component: OrgPage,
  args: { org: null },
  parameters: {
    ...CONTRAST_KNOWN,
    layout: 'centered',
    docs: {
      description: {
        component:
          'Organization settings approximated from jody-app `org/OrgPanel.jsx`: create form, members with role and status, an invite row, shared knowledge, and leave. All behavior is callbacks.',
      },
    },
  },
} satisfies Meta<typeof OrgPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Owner: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.type(c.getByRole('textbox', { name: 'Invite by email' }), 'kim@example.com');
    await userEvent.click(c.getByRole('button', { name: 'Invite' }));
    await expect(await c.findByText('https://example.org/join/kim')).toBeInTheDocument();
    await expect(c.getByText('kim@example.com')).toBeInTheDocument();
  },
};

export const ApproveMember: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('dialog');
    await expect(within(dialog).getByText(/4821/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(c.queryByRole('button', { name: 'Approve' })).toBeNull());
  },
};

export const EditKnowledge: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Edit Brand voice' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit knowledge' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Title' }), ' guide');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(c.getByText('Brand voice guide')).toBeInTheDocument());
  },
};

export const CreateOrganization: Story = {
  render: () => <Host org={null as unknown as OrgInfo} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.type(c.getByRole('textbox', { name: 'Organization name' }), 'Harbor Works');
    await userEvent.click(c.getByRole('button', { name: 'Create' }));
    await expect(await c.findByRole('heading', { name: 'Harbor Works' })).toBeInTheDocument();
  },
};

export const Member: Story = { render: () => <Host org={{ ...OWNER, role: 'member' }} /> };
export const PendingApproval: Story = { render: () => <Host org={{ ...OWNER, role: 'member', status: 'pending' }} /> };
export const Locked: Story = { render: () => <Host keyState="locked" /> };
export const Loading: Story = { render: () => <Host loading /> };
export const WithError: Story = {
  render: () => <Host org={null as unknown as OrgInfo} error="Could not create the organization. Try again." />,
};
export const Phone: Story = {
  render: () => <Host />,
  globals: { viewport: { value: 'phone' } },
  parameters: { layout: 'fullscreen' },
};
