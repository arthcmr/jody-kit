import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { ProfileSwitcher, type SettingDef, type SettingValue } from 'jody-kit/devtools';

const PROFILES = [
  { id: 'unified', label: 'Unified', description: 'Every card type gets every applicable capability.' },
  { id: 'parity', label: 'Parity', description: 'Each type behaves exactly as in the app today.' },
];
const SETTINGS: SettingDef[] = [
  { id: 'link', type: 'toggle', label: 'Link stickies', hint: 'Off in the app today.', value: false },
  { id: 'touch', type: 'toggle', label: 'Touch handles', value: false },
  { id: 'depth', type: 'number', label: 'Max nest depth', hint: 'Sub-note levels.', value: 1, min: 1, max: 4 },
  {
    id: 'cull',
    type: 'select',
    label: 'Culling',
    value: 'on',
    options: [
      { value: 'on', label: 'On' },
      { value: 'off', label: 'Off' },
    ],
  },
];

function Host() {
  const [profile, setProfile] = useState('unified');
  const [values, setValues] = useState<Record<string, SettingValue>>({});
  const settings = SETTINGS.map((s) => ({ ...s, value: values[s.id] ?? s.value }) as SettingDef);
  return (
    <div className="w-[340px] max-w-full rounded-xl border border-line bg-paper p-3">
      <ProfileSwitcher
        profiles={PROFILES}
        profile={profile}
        onProfileChange={setProfile}
        settings={settings}
        onSettingChange={(id, v) => setValues((s) => ({ ...s, [id]: v }))}
        onReset={() => {
          setProfile('unified');
          setValues({});
        }}
      />
    </div>
  );
}

const meta = {
  title: 'Dev tools/ProfileSwitcher',
  component: ProfileSwitcher,
  args: { profiles: PROFILES, profile: 'unified', onProfileChange: () => {} },
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Switch between capability profiles and flip the settings that sit on top of them. Controlled: nothing is stored here.',
      },
    },
  },
} satisfies Meta<typeof ProfileSwitcher>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('radio', { name: 'Parity' }));
    await expect(c.getByText('Each type behaves exactly as in the app today.')).toBeInTheDocument();
    await userEvent.click(c.getByRole('switch', { name: 'Link stickies' }));
    await expect(c.getByRole('switch', { name: 'Link stickies' })).toBeChecked();
    await userEvent.selectOptions(c.getByRole('combobox', { name: 'Culling' }), 'off');
    await userEvent.click(c.getByRole('button', { name: 'Reset to defaults' }));
    await expect(c.getByRole('radio', { name: 'Unified' })).toBeChecked();
    await expect(c.getByRole('switch', { name: 'Link stickies' })).not.toBeChecked();
  },
};

export const ProfileOnly: Story = {
  decorators: [
    (Story) => (
      <div className="w-[340px] max-w-full rounded-xl border border-line bg-paper p-3">
        <Story />
      </div>
    ),
  ],
};
