// Settings, onboarding, organization, popup and plan view: the kit's surfaces on one page, one at a time behind tabs.
// Every surface is fed seeded data and handles its own callbacks in local state. Tab ids are stable so a test can pick one.
import { useState, type ReactNode } from 'react';
import { Tabs } from 'jody-kit/primitives';
import { Notice } from 'jody-kit/feedback';
import { changelog, onboardingRoles, orgMembers, stickyTexts } from 'jody-kit/fixtures';
import {
  initialOnboarding,
  Onboarding,
  OrgPage,
  PlanView,
  PopupSurface,
  SettingsPage,
  SettingsRow,
  SettingsSection,
  UpdatesPanel,
  type OnboardingState,
  type OrgInfo,
  type OrgKnowledgeItem,
  type OrgMemberItem,
  type PlanCardItem,
  type PlanQuadrantId,
  type SettingsTab,
  type UpdateItem,
} from 'jody-kit/surfaces';
import type { StickyColorKey } from 'jody-kit/tokens';

const PROVIDERS = [
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'anthropic', label: 'Anthropic' },
];
const detect = (k: string) => (k.startsWith('sk-or-') ? 'openrouter' : k.startsWith('sk-ant-') ? 'anthropic' : null);
const ROLES = onboardingRoles(7).map((r) => r.label);

function useSettingsTabs(): SettingsTab[] {
  const [theme, setTheme] = useState('system');
  const [cursor, setCursor] = useState(true);
  const [notify, setNotify] = useState(true);
  const [limit, setLimit] = useState('2');
  return [
    {
      id: 'account',
      label: 'Account',
      content: (
        <SettingsSection hint="Jody signs in with Google. Your board and notes stay on this device.">
          <SettingsRow
            label="Jody account"
            hint="maya@example.com"
            control={{ type: 'button', label: 'Sign out', onClick: () => {} }}
          />
          <SettingsRow label="This device" hint="Studio laptop" />
          <Notice>Running in local demo mode: nothing leaves this page.</Notice>
        </SettingsSection>
      ),
    },
    {
      id: 'models',
      label: 'Models and keys',
      content: (
        <SettingsSection title="Spending">
          <SettingsRow
            label="Daily limit"
            hint="Jody asks before going over it."
            control={{
              type: 'input',
              inputType: 'number',
              value: limit,
              onChange: setLimit,
              width: 'w-24',
              min: 0,
              step: 0.5,
            }}
          />
        </SettingsSection>
      ),
    },
    {
      id: 'interruptions',
      label: 'Interruptions',
      content: (
        <SettingsSection hint="Jody batches most things into your briefs.">
          <SettingsRow
            label="Notifications"
            hint="At most 5 a day."
            control={{ type: 'toggle', checked: notify, onChange: setNotify }}
          />
        </SettingsSection>
      ),
    },
    {
      id: 'appearance',
      label: 'Appearance',
      content: (
        <SettingsSection>
          <SettingsRow
            label="Theme"
            control={{
              type: 'select',
              value: theme,
              onChange: setTheme,
              options: [
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ],
            }}
          />
          <SettingsRow
            label="Show Jody's cursor"
            hint="Jody moves on the board while she works."
            control={{ type: 'toggle', checked: cursor, onChange: setCursor }}
          />
        </SettingsSection>
      ),
    },
  ];
}

function SettingsDemo() {
  const tabs = useSettingsTabs();
  return (
    <div className="h-[560px] overflow-hidden rounded-xl border border-line bg-paper" data-pg="settings">
      <SettingsPage tabs={tabs} variant="page" />
    </div>
  );
}

function OnboardingDemo() {
  const [state, setState] = useState<OnboardingState>(initialOnboarding);
  const [signedIn, setSignedIn] = useState(false);
  const [setupDone, setSetupDone] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div className="relative h-[640px] overflow-hidden rounded-xl border border-line bg-paper-2" data-pg="onboarding">
      {done ? (
        <p role="status" data-pg="onboarding-done" className="p-6 text-ink-2">
          The board is open.
        </p>
      ) : (
        <Onboarding
          variant="inline"
          state={state}
          onStateChange={setState}
          onFinish={() => setDone(true)}
          signedIn={signedIn}
          setupDone={setupDone}
          providers={PROVIDERS}
          detectProvider={detect}
          roles={ROLES}
          keyHelpHref="https://example.org/keys"
          setupLine="Reading today's meetings"
          onGoogle={() => {
            setTimeout(() => setSignedIn(true), 100);
          }}
          onAddKey={() => {}}
          onStepEnter={(s) => {
            if (s === 'first_impression') setTimeout(() => setSetupDone(true), 300);
          }}
        />
      )}
    </div>
  );
}

const OWNER: OrgInfo = { id: 'org1', name: 'Northwind Studio', role: 'owner' };
const KNOWLEDGE: OrgKnowledgeItem[] = [
  { id: 'k1', title: 'Brand voice', body: 'Plain, warm and short.' },
  { id: 'k2', title: 'Client onboarding checklist', body: 'Kickoff call, shared folder, billing contact.' },
];

function OrgDemo() {
  const [members, setMembers] = useState<OrgMemberItem[]>(() =>
    orgMembers(6).map((m, i) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      role: m.role,
      status: m.status === 'invited' ? ('pending' as const) : ('active' as const),
      safetyCode: i === 5 ? '4821' : undefined,
    })),
  );
  const [knowledge, setKnowledge] = useState(KNOWLEDGE);
  const [link, setLink] = useState('');
  return (
    <div className="rounded-2xl border border-line bg-paper-2 p-3 sm:p-6" data-pg="org">
      <OrgPage
        org={OWNER}
        members={members}
        knowledge={knowledge}
        inviteLink={link}
        onCreate={() => {}}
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
      />
    </div>
  );
}

function PopupDemo() {
  const [reply, setReply] = useState('');
  const [paused, setPaused] = useState(false);
  return (
    <div className="mx-auto w-[300px] max-w-full rounded-xl border border-line shadow-pop" data-pg="popup">
      <PopupSurface
        status={[
          { id: 'auth', label: 'Signed in as maya@example.com', ok: true },
          { id: 'key', label: 'Model key ready', ok: true },
          { id: 'sync', label: 'Synced 9:41 AM', ok: true },
        ]}
        host="example.org"
        paused={paused}
        reply={reply}
        onOpenBoard={() => {}}
        onTogglePause={() => setPaused((p) => !p)}
        onAsk={(text) => setReply(`You asked: ${text}. Start with the proposal, then the invoice.`)}
      />
    </div>
  );
}

const COLORS: StickyColorKey[] = ['butter', 'mint', 'sky', 'peach', 'lavender', 'pink'];
function PlanDemo() {
  const t = stickyTexts(10);
  const card = (i: number, extra: Partial<PlanCardItem> = {}): PlanCardItem => ({
    id: `c${i}`,
    text: t[i]!,
    tag: i % 3 === 0 ? 'Jody' : 'You',
    color: COLORS[i % COLORS.length],
    ...extra,
  });
  const [state, setState] = useState<{ inbox: PlanCardItem[]; quadrants: Record<PlanQuadrantId, PlanCardItem[]> }>(
    () => ({
      inbox: [card(0), card(1)],
      quadrants: {
        later: [card(2), card(3)],
        now: [card(4, { status: 'Due today' }), card(5), card(6, { done: true })],
        eliminate: [],
        delegate: [card(7)],
      },
    }),
  );
  const all = [...state.inbox, ...Object.values(state.quadrants).flat()];
  const move = (id: string, q: PlanQuadrantId) => {
    const it = all.find((c) => c.id === id);
    if (!it) return;
    setState({
      inbox: state.inbox.filter((c) => c.id !== id),
      quadrants: Object.fromEntries(
        (Object.keys(state.quadrants) as PlanQuadrantId[]).map((k) => [
          k,
          [...state.quadrants[k].filter((c) => c.id !== id), ...(k === q ? [it] : [])],
        ]),
      ) as Record<PlanQuadrantId, PlanCardItem[]>,
    });
  };
  return (
    <div className="h-[860px] overflow-hidden rounded-xl border border-line bg-paper-2" data-pg="plan">
      <PlanView
        className="h-full"
        inbox={state.inbox}
        quadrants={state.quadrants}
        tasks={[
          { id: 't1', title: 'Summarize the board packet', stage: 'working' },
          { id: 't2', title: 'Draft reply to the vendor', stage: 'needs' },
          { id: 't3', title: 'Book the offsite venue', stage: 'review' },
        ]}
        onMove={move}
        onAction={() => {}}
      />
    </div>
  );
}

function UpdatesDemo() {
  const cats = { new: 'Canvas', improved: 'Cards', fixed: 'Fixes' } as const;
  const items: UpdateItem[] = changelog(6).map((r, i) => ({
    id: r.id,
    category: cats[r.tag],
    title: r.title,
    date: new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
    ref: `D-${90 - i}`,
    now: r.notes[0] ?? r.title,
    kind: 'built' as const,
  }));
  return (
    <div className="mx-auto max-w-[480px]" data-pg="updates">
      <UpdatesPanel updates={items} />
    </div>
  );
}

const TABS: { value: string; label: string; render: () => ReactNode }[] = [
  { value: 'settings', label: 'Settings', render: () => <SettingsDemo /> },
  { value: 'onboarding', label: 'Onboarding', render: () => <OnboardingDemo /> },
  { value: 'org', label: 'Organization', render: () => <OrgDemo /> },
  { value: 'popup', label: 'Popup', render: () => <PopupDemo /> },
  { value: 'plan', label: 'Plan view', render: () => <PlanDemo /> },
  { value: 'updates', label: 'Updates', render: () => <UpdatesDemo /> },
];

export function SurfacesPage() {
  const [tab, setTab] = useState('settings');
  const cur = TABS.find((t) => t.value === tab)!;
  return (
    <main data-pg="surfaces" className="min-h-full bg-paper-2 px-3 py-4 sm:px-6">
      <div className="mx-auto flex max-w-[960px] flex-col gap-4">
        <h1 className="text-[22px] font-semibold text-ink">Surfaces</h1>
        <div className="max-w-full overflow-x-auto">
          <Tabs
            aria-label="Surface"
            tabs={TABS.map(({ value, label }) => ({ value, label }))}
            value={tab}
            onChange={setTab}
          />
        </div>
        <section aria-label={cur.label}>{cur.render()}</section>
      </div>
    </main>
  );
}
