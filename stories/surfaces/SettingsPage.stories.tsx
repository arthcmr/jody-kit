import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Notice } from 'jody-kit/feedback';
import { Segmented } from 'jody-kit/primitives';
import { SettingsPage, SettingsRow, SettingsSection, type SettingsTab } from 'jody-kit/surfaces';

/**
 * Tabs with synthetic content: rows with toggle, select, input and button controls.
 *
 * The Canvas tab keeps the two board modes in React state. An app passes the same two values to the board:
 * `<Board dragMode={dragMode} wheelMode={wheelMode} />`, with `dragMode` `'select' | 'pan'` and `wheelMode`
 * `'scroll' | 'zoom'`. This story does not import the board.
 */
function useTabs(): SettingsTab[] {
  const [dragMode, setDragMode] = useState<'select' | 'pan'>('select');
  const [wheelMode, setWheelMode] = useState<'scroll' | 'zoom'>('scroll');
  const [extraGmail, setExtraGmail] = useState(['name@example.com']);
  const [theme, setTheme] = useState('system');
  const [cursor, setCursor] = useState(true);
  const [notify, setNotify] = useState(true);
  const [quiet, setQuiet] = useState({ start: '19:00', end: '07:00' });
  const [limit, setLimit] = useState('2');
  return [
    {
      id: 'account',
      label: 'Account',
      content: (
        <SettingsSection hint="Jody signs in with Google. Your board, notes and keys stay on this device and in your own Drive.">
          <SettingsRow
            label="Jody account"
            hint="sam@example.com"
            control={{ type: 'button', label: 'Sign out', onClick: () => {} }}
          />
          <SettingsRow label="Google" hint="Connected (3 permissions)" />
          <SettingsRow label="This device" hint="Studio laptop" />
          <Notice>Running in local demo mode: Google and the Jody server are simulated.</Notice>
        </SettingsSection>
      ),
    },
    {
      id: 'models',
      label: 'Models and keys',
      content: (
        <>
          <SettingsSection title="Spending">
            <SettingsRow
              label="Daily limit"
              hint="Jody asks before going over it. Today so far: about $0.42."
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
            <SettingsRow
              label="Creativity"
              hint="Lower is more predictable."
              control={{ type: 'input', inputType: 'number', value: '0.3', onChange: () => {}, width: 'w-24' }}
            />
          </SettingsSection>
        </>
      ),
    },
    {
      id: 'connections',
      label: 'Connections',
      content: (
        <SettingsSection hint="Jody asks Google for each of these only when you turn it on. Nothing is copied to Jody's server.">
          <SettingsRow label="Gmail" hint="Read flagged and important mail in sam@example.com" />
          {extraGmail.map((email) => (
            <SettingsRow
              key={email}
              label="Gmail"
              hint={`Also reading ${email}`}
              control={{
                type: 'button',
                label: 'Remove',
                onClick: () => setExtraGmail((l) => l.filter((x) => x !== email)),
              }}
            />
          ))}
          <SettingsRow
            label="Another Gmail"
            hint="Read a second inbox too, like work and personal. The Flagged inbox shows them together or one per tab."
            control={{
              type: 'button',
              label: 'Add',
              onClick: () => setExtraGmail((l) => (l.length ? l : ['name@example.com'])),
            }}
          />
        </SettingsSection>
      ),
    },
    {
      id: 'interruptions',
      label: 'Interruptions',
      content: (
        <SettingsSection hint="Jody batches most things into your briefs and only interrupts for what is urgent.">
          <SettingsRow
            label="Notifications"
            hint="Notifications for urgent items, at most 5 a day."
            control={{ type: 'toggle', checked: notify, onChange: setNotify }}
          />
          <SettingsRow label="Quiet hours" hint="No interruptions in this window.">
            <input
              aria-label="Quiet hours start"
              type="time"
              className="ui-input h-9 w-28 rounded-control border border-line bg-paper px-2 text-sm"
              value={quiet.start}
              onChange={(e) => setQuiet({ ...quiet, start: e.target.value })}
            />
            <span className="text-ink-3">to</span>
            <input
              aria-label="Quiet hours end"
              type="time"
              className="ui-input h-9 w-28 rounded-control border border-line bg-paper px-2 text-sm"
              value={quiet.end}
              onChange={(e) => setQuiet({ ...quiet, end: e.target.value })}
            />
          </SettingsRow>
        </SettingsSection>
      ),
    },
    {
      id: 'canvas',
      label: 'Canvas',
      content: (
        <SettingsSection hint="How the board answers your mouse. Inside a section, a template or Links, a drag always selects.">
          <SettingsRow
            label="Click and drag"
            hint={
              dragMode === 'pan'
                ? 'Dragging the empty board moves it. Hold Shift or ⌘ while you drag to select.'
                : 'Dragging the empty board draws a box that selects what it touches. Hold Space to move the board.'
            }
          >
            <Segmented
              aria-label="Click and drag"
              variant="thumb"
              value={dragMode}
              onChange={setDragMode}
              options={[
                { value: 'select', label: 'Select' },
                { value: 'pan', label: 'Pan' },
              ]}
            />
          </SettingsRow>
          <SettingsRow
            label="Mouse wheel"
            hint={
              wheelMode === 'zoom'
                ? 'Scrolling zooms in and out where your pointer is, with or without ⌘. Hold Shift and scroll to move the board. A list under your pointer still scrolls.'
                : 'Scrolling moves the board up and down (with Shift, sideways). Hold ⌘ and scroll to zoom.'
            }
          >
            <Segmented
              aria-label="Mouse wheel"
              variant="thumb"
              value={wheelMode}
              onChange={setWheelMode}
              options={[
                { value: 'scroll', label: 'Scroll' },
                { value: 'zoom', label: 'Zoom' },
              ]}
            />
          </SettingsRow>
          <p className="mt-2 text-[12.5px] leading-snug text-ink-3">
            On a trackpad, two fingers always move the board and a pinch zooms.
          </p>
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

function Host(props: { variant?: 'sheet' | 'page'; onClose?: () => void }) {
  const tabs = useTabs();
  return (
    <div className="h-[560px] w-full max-w-[920px] overflow-hidden rounded-xl border border-line">
      <SettingsPage tabs={tabs} {...props} />
    </div>
  );
}

// Fidelity values kept from jody-app: white on the accent blue (2.99:1) and ink-3 hints on the grey canvas (4.23:1). Only color-contrast is relaxed.
const CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Surfaces/SettingsPage',
  component: SettingsPage,
  args: { tabs: [] },
  parameters: {
    ...CONTRAST_KNOWN,
    layout: 'centered',
    docs: {
      description: {
        component:
          'Settings shell approximated from jody-app `Settings.jsx`: a 220px list on the left, a 720px content column, a section picker on phones. Tab content is supplied by the app, built here from `SettingsSection` and `SettingsRow`.',
      },
    },
  },
} satisfies Meta<typeof SettingsPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('heading', { name: 'Account' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Appearance' }));
    await expect(c.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument();
    const cursor = c.getByRole('switch', { name: "Show Jody's cursor" });
    await expect(cursor).toBeChecked();
    await userEvent.click(cursor);
    await expect(cursor).not.toBeChecked();
    await userEvent.selectOptions(c.getByRole('combobox', { name: 'Theme' }), 'dark');
    await expect(c.getByRole('combobox', { name: 'Theme' })).toHaveValue('dark');
  },
};

export const Canvas: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Canvas' }));
    await expect(c.getByText(/draws a box that selects/)).toBeInTheDocument();
    await userEvent.click(
      within(c.getByRole('radiogroup', { name: 'Click and drag' })).getByRole('radio', { name: 'Pan' }),
    );
    await expect(c.getByText(/Dragging the empty board moves it/)).toBeInTheDocument();
    await userEvent.click(
      within(c.getByRole('radiogroup', { name: 'Mouse wheel' })).getByRole('radio', { name: 'Zoom' }),
    );
    await expect(c.getByText(/Scrolling zooms in and out/)).toBeInTheDocument();
  },
};

export const Connections: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Connections' }));
    await expect(c.getByText('Also reading name@example.com')).toBeInTheDocument();
    await expect(c.getByRole('button', { name: 'Add' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Remove' }));
    await expect(c.queryByText('Also reading name@example.com')).toBeNull();
  },
};

export const Controls: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Models and keys' }));
    const limit = c.getByRole('spinbutton', { name: 'Daily limit' });
    await userEvent.clear(limit);
    await userEvent.type(limit, '5');
    await expect(limit).toHaveValue(5);
    await userEvent.click(c.getByRole('button', { name: 'Interruptions' }));
    await userEvent.click(c.getByRole('switch', { name: 'Notifications' }));
    await expect(c.getByRole('switch', { name: 'Notifications' })).not.toBeChecked();
  },
};

/** Below 640px the side list becomes a section picker. Check it at the Phone viewport (390 wide). */
export const Phone: Story = {
  render: () => <Host />,
  globals: { viewport: { value: 'phone' } },
  parameters: { layout: 'fullscreen' },
};

function SheetHost() {
  const [open, setOpen] = useState(true);
  const tabs = useTabs();
  return open ? (
    <SettingsPage tabs={tabs} variant="sheet" onClose={() => setOpen(false)} />
  ) : (
    <p className="p-4 text-ink-2">Closed. Reload the story to open it again.</p>
  );
}

export const Sheet: Story = {
  render: () => <SheetHost />,
  parameters: { layout: 'fullscreen' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await expect(c.getByText(/Closed/)).toBeInTheDocument();
  },
};
