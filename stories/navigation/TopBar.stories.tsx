import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within, screen } from 'storybook/test';
import {
  AvatarMenu,
  ModeSwitch,
  PageSwitcher,
  SidebarToggle,
  TimerChip,
  MusicChip,
  ChipDockSpot,
  TopBar,
  TopBarBrand,
  ViewSwitch,
  ZoomControl,
  type BoardView,
  type Breakpoint,
} from 'jody-kit/navigation';
import { ME, MENU_ITEMS, PAGES, SHORTCUT_ACTIONS } from './_data';

const MODES = [
  { value: 'plan', label: 'Planning' },
  { value: 'focus', label: 'Focus' },
];

function Bar({ breakpoint }: { breakpoint: Breakpoint }) {
  const [page, setPage] = useState('main');
  const [mode, setMode] = useState('plan');
  const [view, setView] = useState<BoardView>('board');
  const [left, setLeft] = useState(true);
  return (
    <div className="bg-canvas pb-24">
      <TopBar
        breakpoint={breakpoint}
        title={PAGES.find((p) => p.id === page)?.name}
        brand={<TopBarBrand />}
        start={
          <>
            <SidebarToggle side="left" open={left} onOpenChange={setLeft} />
            <PageSwitcher
              pages={PAGES}
              currentId={page}
              onSelect={setPage}
              onAdd={() => {}}
              onRename={() => {}}
              onDelete={() => {}}
            />
          </>
        }
        center={
          <ModeSwitch
            modes={MODES}
            value={mode}
            onChange={setMode}
            hint={mode === 'focus' ? 'Heads down.' : undefined}
          />
        }
        end={
          <>
            <ViewSwitch value={view} onChange={setView} />
            <TimerChip seconds={1500} running={false} onToggle={() => {}} onOpen={() => {}} />
          </>
        }
        actions={SHORTCUT_ACTIONS}
        account={<AvatarMenu user={ME} items={MENU_ITEMS} />}
      />
    </div>
  );
}

const meta = {
  title: 'Navigation/TopBar',
  parameters: { layout: 'fullscreen', a11y: { test: 'error' } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Brand, sidebar toggle and page switcher at the left, modes in the middle, view, timer, actions and account at the right. */
export const Desktop: Story = {
  render: () => <Bar breakpoint="desktop" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('radio', { name: 'Focus' }));
    await expect(c.getByText('Heads down.')).toBeInTheDocument();
    await userEvent.click(c.getByRole('radio', { name: 'List view' }));
    await expect(c.getByRole('radio', { name: 'List view' })).toBeChecked();
  },
};

/** Secondary actions fold into More. */
export const Tablet: Story = {
  render: () => <Bar breakpoint="tablet" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'More' }));
    await expect(await screen.findByRole('menuitem', { name: 'Settings' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
  },
};

/** One compact row with the title; the mode switch drops to a second row. */
export const Phone: Story = {
  render: () => <Bar breakpoint="phone" />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'More, 3' }));
    await expect(await screen.findByRole('menuitem', { name: 'History' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
  },
};

/** The page switcher: pick, add, rename and delete pages. The main page cannot be deleted. */
export const Pages: Story = {
  render: function Render() {
    const [page, setPage] = useState('main');
    return (
      <div className="p-6">
        <PageSwitcher pages={PAGES} currentId={page} onSelect={setPage} onAdd={fn()} onRename={fn()} onDelete={fn()} />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Page: Main. Pages' }));
    const dlg = await screen.findByRole('dialog', { name: 'Pages' });
    await userEvent.click(within(dlg).getByRole('button', { name: 'Spring launch' }));
    await expect(within(canvasElement).getByRole('button', { name: 'Page: Spring launch. Pages' })).toBeInTheDocument();
  },
};

/** The account menu: who is signed in, then the app rows. */
export const Account: Story = {
  render: () => (
    <div className="flex justify-end p-6">
      <AvatarMenu user={ME} items={MENU_ITEMS} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Account menu' }));
    await expect(await screen.findByText('Jody is on')).toBeInTheDocument();
    await expect(screen.getByRole('menuitem', { name: /Settings/ })).toBeInTheDocument();
  },
};

/** Nobody signed in. */
export const SignedOut: Story = {
  render: () => (
    <div className="flex justify-end p-6">
      <AvatarMenu items={MENU_ITEMS} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Account menu' }));
    await expect(await screen.findByText('Not signed in yet')).toBeInTheDocument();
  },
};

/** Zoom with the shy-cards switch and view options. */
export const Zoom: Story = {
  render: function Render() {
    const [z, setZ] = useState(1);
    const [hidden, setHidden] = useState(false);
    return (
      <div className="p-6">
        <ZoomControl
          zoom={z}
          onZoomIn={() => setZ(z + 0.25)}
          onZoomOut={() => setZ(z - 0.25)}
          onFit={() => setZ(1)}
          onZoomTo100={() => setZ(1)}
          shy={{ count: 4, hidden, onToggle: () => setHidden(!hidden), menu: [{ label: 'Unhide all' }] }}
          viewOptions={[{ type: 'checkbox', label: 'Alignment guides', checked: true, onCheckedChange: () => {} }]}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Zoom in' }));
    await expect(c.getByRole('button', { name: /Zoom 125%/ })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: /shy cards, 4/ }));
    await expect(c.getByRole('button', { name: 'Show shy cards, 4' })).toHaveAttribute('aria-pressed', 'true');
  },
};

/** The timer and music chips. */
export const Chips: Story = {
  render: function Render() {
    const [run, setRun] = useState(false);
    return (
      <div className="flex items-center gap-3 p-6">
        <TimerChip seconds={1500} running={run} onToggle={() => setRun(!run)} onOpen={() => {}} />
        <MusicChip onOpen={() => {}} />
        <MusicChip
          station="Rain on a roof"
          playing
          onToggle={() => {}}
          onOpen={() => {}}
          volume={0.4}
          onVolumeChange={() => {}}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Start the timer' }));
    await expect(c.getByRole('button', { name: 'Pause the timer' })).toBeInTheDocument();
  },
};

/** Dragging a chip more than 6 px shows a ghost label; letting go outside the dock spot reports the point. */
export const ChipsDraggable: Story = {
  render: function Render() {
    const [out, setOut] = useState<string | null>(null);
    const [timerOut, setTimerOut] = useState(false);
    return (
      <div className="flex flex-col gap-3 p-6">
        <div className="flex items-center gap-3">
          <MusicChip onOpen={() => {}} onDragOut={(k, p) => setOut(`${k} at ${p.x}, ${p.y}`)} />
          <TimerChip
            seconds={1500}
            running={false}
            onToggle={() => {}}
            onOpen={() => {}}
            cardOut={timerOut}
            onDragOut={(k, p) => {
              setOut(`${k} at ${p.x}, ${p.y}`);
              setTimerOut(true);
            }}
          />
          {timerOut && <ChipDockSpot kind="timer" />}
        </div>
        <p className="text-xs text-ink-2">{out ?? 'Drag a chip.'}</p>
        <button type="button" className="jk-mini w-fit" onClick={() => setTimerOut(false)}>
          Put the timer back
        </button>
      </div>
    );
  },
};

/** The dashed target shown while a chip card is dragged near the top right. */
export const DockSpot: Story = {
  render: () => (
    <div className="flex items-center gap-3 p-6">
      <ChipDockSpot kind="timer" />
      <ChipDockSpot kind="music" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Let go to put the timer back here')).toBeInTheDocument();
  },
};
