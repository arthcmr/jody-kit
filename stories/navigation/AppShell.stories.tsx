import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within, screen } from 'storybook/test';
import {
  AppShell,
  AvatarMenu,
  Dock,
  DockPanel,
  Gallery,
  Inspector,
  ListView,
  ModeSwitch,
  PageSwitcher,
  Sidebar,
  SidebarToggle,
  TimerChip,
  TopBar,
  TopBarBrand,
  ViewSwitch,
  ZoomControl,
  type Breakpoint,
  type BoardView,
} from 'jody-kit/navigation';
import { ENTRIES, GROUPS, ME, MENU_ITEMS, MockBoard, PAGES, SHORTCUT_ACTIONS, TOOLS } from './_data';

const MODES = [
  { value: 'plan', label: 'Planning' },
  { value: 'focus', label: 'Focus' },
  { value: 'design', label: 'Design' },
];

function FullApp({ breakpoint }: { breakpoint?: Breakpoint }) {
  const [left, setLeft] = useState(breakpoint === 'desktop');
  const [right, setRight] = useState(breakpoint === 'desktop');
  const [page, setPage] = useState('main');
  const [mode, setMode] = useState('plan');
  const [view, setView] = useState<BoardView>('board');
  const [tool, setTool] = useState('select');
  const [zoom, setZoom] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [running, setRunning] = useState(false);
  return (
    <div className="h-screen">
      <AppShell
        breakpoint={breakpoint}
        leftOpen={left}
        rightOpen={right}
        onLeftOpenChange={setLeft}
        onRightOpenChange={setRight}
        topBar={
          <TopBar
            breakpoint={breakpoint}
            brand={<TopBarBrand />}
            start={
              <>
                <SidebarToggle side="left" open={left} onOpenChange={setLeft} />
                <PageSwitcher pages={PAGES} currentId={page} onSelect={setPage} onAdd={() => {}} />
              </>
            }
            center={<ModeSwitch modes={MODES} value={mode} onChange={setMode} />}
            end={
              <>
                <ViewSwitch value={view} onChange={setView} />
                <TimerChip seconds={1500} running={running} onToggle={() => setRunning(!running)} onOpen={() => {}} />
              </>
            }
            actions={SHORTCUT_ACTIONS}
            account={<AvatarMenu user={ME} items={MENU_ITEMS} />}
          />
        }
        leftSidebar={
          <Sidebar>
            <DockPanel title="Priorities" menu={[{ label: 'Hide panel' }]}>
              <p className="p-3 text-[13px] text-mute">Four quadrants live here.</p>
            </DockPanel>
          </Sidebar>
        }
        rightSidebar={
          <Sidebar>
            <Inspector
              kind="Sticky note"
              title="Call the printer"
              rows={[
                { label: 'Made by', value: 'Jody' },
                { label: 'Size', value: '160 × 112' },
              ]}
              onClose={() => {}}
            />
          </Sidebar>
        }
        dock={
          <Dock
            breakpoint={breakpoint}
            tools={TOOLS}
            activeTool={tool}
            onToolSelect={setTool}
            onSubmit={() => {}}
            onMic={() => {}}
            onRecord={() => {}}
            addOpen={addOpen}
            onAddOpenChange={setAddOpen}
            renderGallery={({ open, setOpen, anchorRef }) => (
              <Gallery
                open={open}
                onOpenChange={setOpen}
                anchor={anchorRef}
                entries={ENTRIES}
                groups={GROUPS}
                onPick={() => {}}
              />
            )}
          />
        }
        bottomEnd={
          <ZoomControl
            zoom={zoom}
            onZoomIn={() => setZoom(zoom + 0.1)}
            onZoomOut={() => setZoom(zoom - 0.1)}
            onFit={() => setZoom(1)}
          />
        }
      >
        {view === 'board' ? (
          <MockBoard />
        ) : (
          <ListView
            rows={[
              { id: '1', text: 'Draft the brief', group: 'now', column: 'todo' },
              { id: '2', text: 'Book the venue', group: 'later', column: 'jody' },
            ]}
            groups={[
              { key: 'now', label: 'Do now' },
              { key: 'later', label: 'Schedule' },
            ]}
            onOpen={() => {}}
          />
        )}
      </AppShell>
    </div>
  );
}

const meta = {
  title: 'Navigation/AppShell',
  parameters: { layout: 'fullscreen', a11y: { test: 'error' } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Desktop: sidebars sit inline either side of the board; the top bar and dock float over it. */
export const Desktop: Story = {
  render: () => <FullApp breakpoint="desktop" />,
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('button', { name: 'Account menu' })).toBeInTheDocument();
    await expect(c.getByRole('region', { name: 'Priorities' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('radio', { name: 'Focus' }));
    await expect(c.getByRole('radio', { name: 'Focus' })).toBeChecked();
    await userEvent.click(c.getByRole('button', { name: 'Hide the left sidebar' }));
    await waitFor(() => expect(c.queryByRole('region', { name: 'Priorities' })).toBeNull());
  },
};

/** Tablet: a sidebar is a side sheet, opened from its toggle; secondary actions fold into More. */
export const Tablet: Story = {
  render: () => <FullApp breakpoint="tablet" />,
  globals: { viewport: { value: 'tablet' } },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.queryByRole('region', { name: 'Priorities' })).toBeNull();
    await userEvent.click(c.getByRole('button', { name: 'Show the left sidebar' }));
    await expect(await screen.findByRole('region', { name: 'Priorities' })).toBeInTheDocument();
  },
};

/** Phone: one compact top row, tools beyond two folded into More, sidebars as bottom sheets. */
export const Phone: Story = {
  render: () => <FullApp breakpoint="phone" />,
  globals: { viewport: { value: 'phone' } },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('Main')).toBeInTheDocument();
    await expect(c.getByRole('button', { name: 'More, 3' })).toBeInTheDocument();
  },
};
