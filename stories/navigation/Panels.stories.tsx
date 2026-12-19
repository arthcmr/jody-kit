import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within, screen } from 'storybook/test';
import {
  DockPanel,
  Inspector,
  ListView,
  PagesPanel,
  ShortcutsModal,
  Sidebar,
  TimerPanel,
  type PlanPage,
  type PlanPerson,
} from 'jody-kit/navigation';
import { STATIONS } from './_data';

const meta = {
  title: 'Navigation/Panels',
  parameters: { layout: 'padded', a11y: { test: 'error' } },
  decorators: [
    (Story) => (
      <div className="max-w-[420px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** A docked panel: header, menu, fold arrow, and a scrolling body. */
export const Panel: Story = {
  render: () => (
    <Sidebar className="h-[360px]">
      <DockPanel title="Priorities" menu={[{ label: 'Hide panel' }]} height={240}>
        <p className="p-3 text-[13px] text-mute">Four quadrants live here.</p>
      </DockPanel>
    </Sidebar>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('Four quadrants live here.')).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: 'Collapse' }));
    await expect(c.queryByText('Four quadrants live here.')).toBeNull();
  },
};

/** Resize handles move with the keyboard. */
export const Resizable: Story = {
  render: function Render() {
    const [h, setH] = useState(220);
    return (
      <Sidebar className="h-[360px]">
        <DockPanel title="Notes" height={h} onResize={(s) => s.height && setH(s.height)}>
          <p className="p-3 text-[13px] text-mute">Height {Math.round(h)} px</p>
        </DockPanel>
      </Sidebar>
    );
  },
};

const ITEM = {
  id: 'a',
  type: 'sticky',
  x: 0,
  y: 0,
  w: 160,
  h: 112,
  by: 'jody',
  born: 1_700_000_000_000,
  data: { text: 'Call the printer' },
};

/** One selected card. */
export const InspectorOne: Story = {
  render: () => (
    <Inspector
      item={ITEM}
      kind="Sticky note"
      now={1_700_000_300_000}
      onTextCommit={fn()}
      context={[{ id: 'x', label: 'Budget sticky' }]}
      onContextPick={fn()}
      actions={[{ id: 'del', label: 'Delete', danger: true, onSelect: fn() }]}
      onClose={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('textbox', { name: 'Text' })).toHaveValue('Call the printer');
    await expect(c.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  },
};

/** Several selected. */
export const InspectorMany: Story = {
  render: () => (
    <Inspector
      selectionCount={3}
      summary="Sticky note, Text"
      actions={[{ id: 'del', label: 'Delete 3', danger: true, onSelect: fn() }]}
      onClose={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('region', { name: '3 selected' })).toBeInTheDocument();
  },
};

function Timer({ part }: { part: 'timer' | 'music' | 'both' }) {
  const [run, setRun] = useState(false);
  const [st, setSt] = useState<string | null>(null);
  const [vol, setVol] = useState(0.5);
  return (
    <TimerPanel
      part={part}
      seconds={1500}
      running={run}
      onToggleRunning={() => setRun(!run)}
      onAddMinutes={fn()}
      onPutOnBoard={part === 'both' ? undefined : fn()}
      onSetSeconds={fn()}
      showGoal
      goal="Write the brief"
      onDoneGoal={fn()}
      onStuck={fn()}
      stations={STATIONS}
      stationId={st}
      playing={!!st}
      onStationPick={setSt}
      onStop={() => setSt(null)}
      volume={vol}
      onVolumeChange={setVol}
      onClose={fn()}
    />
  );
}

export const TimerAndMusic: Story = {
  render: () => <Timer part="both" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Start the timer' }));
    await expect(c.getByRole('button', { name: 'Pause the timer' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: /Rain on a roof/ }));
    await expect(c.getByRole('button', { name: 'Stop' })).toBeInTheDocument();
  },
};
export const TimerOnly: Story = { render: () => <Timer part="timer" /> };
export const MusicOnly: Story = { render: () => <Timer part="music" /> };

export const List: Story = {
  render: () => (
    <div className="h-[520px] w-[820px] max-w-none">
      <ListView
        rows={[
          { id: '1', text: 'Draft the brief', group: 'now', column: 'todo' },
          { id: '2', text: 'Book the venue', group: 'later', column: 'jody' },
          { id: '3', text: 'Review pricing', group: 'now', column: 'you' },
          { id: '4', text: 'Send invoices', column: 'done' },
        ]}
        groups={[
          { key: 'now', label: 'Do now' },
          { key: 'later', label: 'Schedule' },
        ]}
        onOpen={fn()}
        onMarkDone={fn()}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('region', { name: 'To do' })).toBeInTheDocument();
    await expect(c.getByRole('region', { name: 'Done' })).toBeInTheDocument();
  },
};

const PAGES_DATA: PlanPage[] = [
  { id: 'mine', title: 'My page', kind: 'mine' },
  { id: 'g', title: 'Northwind planning', kind: 'global', can: 'view' },
  { id: 's1', title: 'Launch', kind: 'shared', people: ['p1'], owned: true },
];
const PEOPLE: PlanPerson[] = [{ id: 'p1', name: 'Noor Haddad', email: 'noor@example.com' }];

export const Pages: Story = {
  render: function Render() {
    const [cur, setCur] = useState('mine');
    return (
      <PagesPanel
        pages={PAGES_DATA}
        currentId={cur}
        onSelect={setCur}
        people={PEOPLE}
        onCreateShared={fn()}
        onRename={fn()}
        onDelete={fn()}
        onShare={fn()}
      />
    );
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /Planning page: My page/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Planning pages' });
    await expect(within(dlg).getByRole('button', { name: /Northwind planning/ })).toHaveTextContent('View only');
  },
};

export const PagesSignedOut: Story = {
  render: () => (
    <PagesPanel pages={[PAGES_DATA[0]!]} currentId="mine" onSelect={fn()} status="signed-out" onSetup={fn()} />
  ),
};

export const Shortcuts: Story = {
  render: () => <ShortcutsModal open onClose={fn()} />,
  play: async () => {
    const dlg = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(within(dlg).getByText('Undo and redo')).toBeInTheDocument();
  },
};
