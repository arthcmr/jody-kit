// Every scenario page of the playground: id (the URL is #/s/<id>), title, kind and the component. Board scenarios are
// one seeded fixture on a full-screen FullBoard; screen scenarios compose the other modules with seeded data.
import { useState, type ComponentType } from 'react';
import { defineWidget, card } from 'jody-kit/board';
import { TimerPanel } from 'jody-kit/navigation';
import { masterBoard } from '../../fixtures/boards/master';
import {
  denseBoard,
  dockingBoard,
  dropInBoard,
  linkingBoard,
  notesBoard,
  emptyBoard,
  legacyRecords,
} from '../../fixtures/boards/scenarios';
import {
  CRASH_TYPE,
  FOCUS_IDS,
  errorsBoard,
  focusBoard,
  heavyBoard,
  mediaWebBoard,
  planningBoard,
  tablesChartsBoard,
  templatesBoard,
  workingBoard,
} from '../../fixtures/boards/screens';
import type { BoardFixture } from '../../fixtures/boards/build';
import { fromLegacyBoard } from 'jody-kit/board/compat';
import { BoardScenario } from './BoardScenario';
import { AppShellPage } from './AppShellPage';
import { ChatPage } from './ChatPage';
import { DashboardPage } from './DashboardPage';
import { FormsPage } from './FormsPage';
import { OverlaysPage } from './OverlaysPage';
import { SurfacesPage } from './SurfacesPage';
import { MasterBoard } from '../pages/MasterBoard';
import { EmptyState } from 'jody-kit/primitives';
import { Button } from 'jody-kit/primitives';

export interface ScenarioDef {
  id: string;
  title: string;
  kind: 'board' | 'screen';
  blurb: string;
  /** What docs/06 section 5 names it after. */
  recreates: string;
  Component: ComponentType;
}

function legacyBoard(): BoardFixture {
  return {
    id: 'legacy',
    title: 'Legacy board (compat codec)',
    blurb: 'jody-app records as stored today, decoded with fromLegacyBoard.',
    items: fromLegacyBoard(legacyRecords()),
    regions: [],
  };
}

const crash = defineWidget({
  type: CRASH_TYPE,
  title: 'Crash',
  render: () => {
    throw new Error('Synthetic crash: this widget always fails to draw');
  },
  caps: card({ min: { w: 120, h: 80 } }),
});
const EXTRA = [crash];

function FirstRun() {
  const [started, setStarted] = useState(false);
  return (
    <BoardScenario make={emptyBoard} maxZoom={1}>
      {!started && (
        <div data-pg="first-run" className="pointer-events-none absolute inset-0 z-20 grid place-items-center p-4">
          <div className="pointer-events-auto max-w-sm rounded-2xl bg-[var(--panel)] p-2 shadow-pop ring-1 ring-[var(--pline)]">
            <EmptyState
              title="Your board is empty"
              description="Jody fills it with what matters today: your meetings, mail and tasks."
              action={
                <Button variant="primary" onClick={() => setStarted(true)}>
                  Set up my board
                </Button>
              }
            />
          </div>
        </div>
      )}
    </BoardScenario>
  );
}

function Focus() {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(1500);
  return (
    <BoardScenario make={focusBoard} maxZoom={0.8} focusIds={FOCUS_IDS}>
      <div
        className="absolute inset-x-3 bottom-[76px] z-20 sm:inset-x-auto sm:right-3 sm:top-16 sm:bottom-auto sm:w-[340px]"
        data-pg="timer-panel"
      >
        <TimerPanel
          part="timer"
          seconds={seconds}
          running={running}
          onToggleRunning={() => setRunning((r) => !r)}
          onAddMinute={() => setSeconds((s) => s + 60)}
          onSetSeconds={setSeconds}
          showGoal
          goal="Write the brief"
          onDoneGoal={() => {}}
          onStuck={() => {}}
        />
      </div>
    </BoardScenario>
  );
}

const board = (make: () => BoardFixture, maxZoom = 0.9) =>
  function Scenario() {
    return <BoardScenario make={make} maxZoom={maxZoom} />;
  };

const WorkingBoard = board(workingBoard, 0.8);
const Planning = board(planningBoard, 0.7);
const Templates = board(templatesBoard, 0.5);
const TablesCharts = board(tablesChartsBoard, 0.8);
const MediaWeb = board(mediaWebBoard, 0.7);
const Notes = board(notesBoard, 1);
const DropIn = board(dropInBoard, 0.7);
const Linking = board(linkingBoard, 0.9);
const Docking = board(dockingBoard, 1);
const Dense = board(() => denseBoard(300), 0.3);
const Heavy = board(heavyBoard, 0.2);
const Legacy = board(legacyBoard, 0.7);
function Errors() {
  return <BoardScenario make={errorsBoard} maxZoom={0.8} extraWidgets={EXTRA} />;
}
function Everything() {
  void masterBoard;
  return <MasterBoard />;
}

export const SCENARIOS: readonly ScenarioDef[] = [
  {
    id: 'first-run',
    title: 'First run',
    kind: 'board',
    blurb: 'An empty board with the "Set up my board" hint.',
    recreates: 'New tab, first run',
    Component: FirstRun,
  },
  {
    id: 'working',
    title: 'Working board',
    kind: 'board',
    blurb: 'Stickies with sub-notes, a Kanban, Links, a Section, linked cards, data widgets.',
    recreates: 'New tab, working board',
    Component: WorkingBoard,
  },
  {
    id: 'planning',
    title: 'Planning',
    kind: 'board',
    blurb: 'Priority matrix with inbox and Jody lanes, a calendar, plan progress.',
    recreates: 'Planning',
    Component: Planning,
  },
  {
    id: 'focus',
    title: 'Focus',
    kind: 'board',
    blurb: 'Two items in focus, the rest faded, the timer panel open.',
    recreates: 'Focus',
    Component: Focus,
  },
  {
    id: 'docking',
    title: 'Docked sidebars',
    kind: 'board',
    blurb: 'Links, Slack and a connector docked left and right, one folded.',
    recreates: 'Docked sidebars',
    Component: Docking,
  },
  {
    id: 'linking',
    title: 'Connected cards',
    kind: 'board',
    blurb: 'Rows and columns of linked cards, seam resize.',
    recreates: 'Connected cards',
    Component: Linking,
  },
  {
    id: 'templates',
    title: 'Templates',
    kind: 'board',
    blurb: 'Every template frame from the gallery.',
    recreates: 'Templates',
    Component: Templates,
  },
  {
    id: 'tables-charts',
    title: 'Tables and charts',
    kind: 'board',
    blurb: 'A table card with formulas, chart cards, forced chart types.',
    recreates: 'Tables and charts',
    Component: TablesCharts,
  },
  {
    id: 'media-web',
    title: 'Media and web',
    kind: 'board',
    blurb: 'Image, video, audio, 3D model, a prompt node with an arrow, a web window.',
    recreates: 'Media and web',
    Component: MediaWeb,
  },
  {
    id: 'errors',
    title: 'Error states',
    kind: 'board',
    blurb: 'A crashed item, a connector that failed, loading, empty and not connected.',
    recreates: 'Error states',
    Component: Errors,
  },
  {
    id: 'heavy',
    title: 'Heavy board',
    kind: 'board',
    blurb: '500 items, for pan and drag performance.',
    recreates: 'Heavy board',
    Component: Heavy,
  },
  {
    id: 'everything',
    title: 'Everything board',
    kind: 'board',
    blurb: 'The master board: every registered type.',
    recreates: 'Everything board',
    Component: Everything,
  },
  {
    id: 'notes',
    title: 'Notes and sub-notes',
    kind: 'board',
    blurb: 'Drag a loose sticky under a note to make it a sub-note.',
    recreates: 'Working board (notes)',
    Component: Notes,
  },
  {
    id: 'drop-in',
    title: 'Kanban, Links and Section drop-in',
    kind: 'board',
    blurb: 'Drop stickies into columns, links into Links.',
    recreates: 'Working board (drop-in)',
    Component: DropIn,
  },
  {
    id: 'dense',
    title: 'Dense board',
    kind: 'board',
    blurb: '300 items in four blocks.',
    recreates: 'Heavy board (smaller)',
    Component: Dense,
  },
  {
    id: 'legacy',
    title: 'Legacy board',
    kind: 'board',
    blurb: 'jody-app records decoded by the compat codec.',
    recreates: 'Legacy records',
    Component: Legacy,
  },
  {
    id: 'app-shell',
    title: 'App shell',
    kind: 'screen',
    blurb: 'AppShell, TopBar, Dock with Gallery, sidebars and the working board.',
    recreates: 'New tab, working board (chrome), Gallery',
    Component: AppShellPage,
  },
  {
    id: 'dashboard',
    title: 'Dashboard',
    kind: 'screen',
    blurb: 'Filters, KPI tiles, charts and a table from one dataset.',
    recreates: 'Tables and charts (page)',
    Component: DashboardPage,
  },
  {
    id: 'forms',
    title: 'Forms',
    kind: 'screen',
    blurb: 'A profile form with validation and every form control.',
    recreates: 'Forms',
    Component: FormsPage,
  },
  {
    id: 'surfaces',
    title: 'Settings, onboarding, organization',
    kind: 'screen',
    blurb: 'Settings, onboarding, organization, popup, plan view and updates.',
    recreates: 'Settings, Onboarding, Organization, Popup',
    Component: SurfacesPage,
  },
  {
    id: 'chat',
    title: 'Chat',
    kind: 'screen',
    blurb: 'History, a conversation, a streaming reply.',
    recreates: 'Chat',
    Component: ChatPage,
  },
  {
    id: 'overlays',
    title: 'Overlays and toasts',
    kind: 'screen',
    blurb: 'Dialog, confirm, sheets, popover, menu, command bar, toasts.',
    recreates: 'Command bar',
    Component: OverlaysPage,
  },
];

export const scenarioById = (id: string): ScenarioDef | undefined => SCENARIOS.find((s) => s.id === id);
