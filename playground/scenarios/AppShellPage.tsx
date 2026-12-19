// The app shell: AppShell with a TopBar, the tool Dock with its Gallery, sidebars, a zoom control and the working
// board inside. Desktop shows the sidebars inline; tablet and phone get them as sheets (the shell decides). The page
// owns a few pieces of state (mode, view, tool, timer) so every control does something visible.
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import type { BoardRuntime, Tool } from 'jody-kit/board';
import { CAST } from 'jody-kit/fixtures';
import {
  IconArrange,
  IconChat,
  IconHand,
  IconHistory,
  IconPen,
  IconSection,
  IconSelect,
  IconSliders,
} from 'jody-kit/icons';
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
  type BoardView,
  type DockTool,
  type GalleryEntry,
  type GalleryGroup,
  type PageInfo,
  type TopBarAction,
} from 'jody-kit/navigation';
import { workingBoard } from '../../fixtures/boards/screens';
import { PlaygroundBoard } from '../board/PlaygroundBoard';
import { fitFree } from '../pages/MasterBoard';

const ME = { name: CAST[0]!.name, email: CAST[0]!.email };
const PAGES: PageInfo[] = [
  { id: 'main', name: 'Main', protected: true },
  { id: 'launch', name: 'Spring launch' },
  { id: 'offsite', name: 'Team offsite' },
];
const MODES = [
  { value: 'plan', label: 'Planning' },
  { value: 'focus', label: 'Focus' },
];
const TOOLS: DockTool[] = [
  { id: 'select', label: 'Select', icon: <IconSelect size={18} />, keys: 'V' },
  { id: 'pan', label: 'Pan', icon: <IconHand size={18} />, keys: 'H' },
  { id: 'draw', label: 'Draw', icon: <IconPen size={18} />, keys: 'P' },
  {
    id: 'sticky',
    label: 'Sticky note',
    icon: <span aria-hidden className="h-4 w-4 rounded-[4px] bg-acc-soft shadow-[inset_0_0_0_1px_var(--pline)]" />,
    keys: 'S',
  },
  { id: 'section', label: 'Section', icon: <IconSection size={18} />, keys: 'G' },
];
const GROUPS: GalleryGroup[] = [
  { id: 'basics', label: 'Basics', heading: 'Add', columns: 3 },
  { id: 'planning', label: 'Planning' },
  { id: 'data', label: 'Data' },
];
const ENTRIES: GalleryEntry[] = [
  {
    type: 'sticky',
    title: 'Sticky note',
    group: 'basics',
    icon: <span aria-hidden className="h-4 w-4 rounded-[4px] bg-acc-soft" />,
    keys: 'S',
    description: 'A quick thought.',
  },
  {
    type: 'section',
    title: 'Section',
    group: 'basics',
    icon: <IconSection size={18} />,
    keys: 'G',
    description: 'Frame a group of cards.',
  },
  {
    type: 'matrix',
    title: 'Priority matrix',
    group: 'planning',
    icon: <IconArrange size={18} />,
    description: 'Sort work into four quadrants.',
  },
  {
    type: 'table',
    title: 'Table',
    group: 'data',
    icon: <IconSliders size={18} />,
    description: 'Rows and columns you can sort.',
  },
];
const MENU_ITEMS = [
  { label: 'Settings', kbd: ',', onSelect: () => {} },
  { label: 'Sign out', onSelect: () => {} },
];

export function AppShellPage() {
  const fixture = useMemo(() => workingBoard(), []);
  const [left, setLeft] = useState<boolean | undefined>(undefined);
  const [right, setRight] = useState<boolean | undefined>(undefined);
  const [page, setPage] = useState('main');
  const [mode, setMode] = useState('plan');
  const [view, setView] = useState<BoardView>('board');
  const [tool, setTool] = useState<Tool>('select');
  const [addOpen, setAddOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [rt, setRt] = useState<BoardRuntime | null>(null);
  const [picked, setPicked] = useState<string>('');
  const [selection, setSelection] = useState<readonly string[]>([]);
  const zoom = useSyncExternalStore(
    (l) => (rt ? rt.camera.subscribe(l) : () => {}),
    () => (rt ? rt.camera.get().z : 1),
    () => 1,
  );
  const selected = rt && selection.length === 1 ? rt.store.getItem(selection[0]!) : undefined;

  const onReady = useCallback((r: BoardRuntime) => {
    setRt(r);
    window.__pgScenario = r;
    requestAnimationFrame(() => fitFree(r, null, { maxZoom: 0.8, docked: false }));
  }, []);

  const actions = useMemo<TopBarAction[]>(
    () => [
      { id: 'history', label: 'History', icon: <IconHistory size={18} />, onSelect: () => {}, badge: 3 },
      { id: 'settings', label: 'Settings', icon: <IconSliders size={18} />, onSelect: () => {}, priority: 'secondary' },
      { id: 'chat', label: 'Chat', icon: <IconChat size={18} />, onSelect: () => {}, priority: 'secondary' },
    ],
    [],
  );

  return (
    <div
      className="fixed inset-0"
      data-pg-scenario-root=""
      data-pg-scenario="app-shell"
      data-pg-ready={rt ? 'true' : 'false'}
    >
      <h1 className="sr-only">App shell</h1>
      <AppShell
        leftOpen={left}
        rightOpen={right}
        onLeftOpenChange={setLeft}
        onRightOpenChange={setRight}
        topBar={
          <TopBar
            brand={<TopBarBrand />}
            start={
              <>
                <SidebarToggle side="left" open={!!left} onOpenChange={setLeft} />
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
            actions={actions}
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
              kind={selected ? selected.type : 'Nothing selected'}
              title={selected ? selected.id : 'Select an item'}
              rows={selected ? [{ label: 'Size', value: `${Math.round(selected.w)} × ${Math.round(selected.h)}` }] : []}
              onClose={() => setRight(false)}
            />
          </Sidebar>
        }
        dock={
          <Dock
            tools={TOOLS}
            activeTool={tool}
            onToolSelect={(t) => setTool(t as Tool)}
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
                onPick={(e) => {
                  setPicked(e.title);
                  setOpen(false);
                }}
              />
            )}
          />
        }
        bottomEnd={
          <ZoomControl
            zoom={zoom}
            onZoomIn={() => rt?.camera.zoomBy(1.2, { x: rt.camera.viewport().w / 2, y: rt.camera.viewport().h / 2 })}
            onZoomOut={() =>
              rt?.camera.zoomBy(1 / 1.2, { x: rt.camera.viewport().w / 2, y: rt.camera.viewport().h / 2 })
            }
            onFit={() => rt && fitFree(rt, null, { maxZoom: 0.8, docked: false, animate: true })}
          />
        }
      >
        {view === 'board' ? (
          <PlaygroundBoard
            items={fixture.items}
            tool={tool}
            onToolChange={setTool}
            settings={{ minZoom: 0.03 }}
            onReady={onReady}
            onSelectionChange={setSelection}
            aria-label="Working board"
            style={{ position: 'absolute', inset: 0 }}
          />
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
      <p className="sr-only" role="status" data-pg="picked">
        {picked && `Picked ${picked}`}
      </p>
    </div>
  );
}
