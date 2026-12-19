import { useState, type ReactNode } from 'react';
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
  IconSparkles,
} from 'jody-kit/icons';
import type { DockTool, GalleryEntry, GalleryGroup, PageInfo, TopBarAction } from 'jody-kit/navigation';

export const ME = { name: CAST[0]!.name, email: CAST[0]!.email };

export const PAGES: PageInfo[] = [
  { id: 'main', name: 'Main', protected: true },
  { id: 'launch', name: 'Spring launch' },
  { id: 'offsite', name: 'Team offsite' },
];

export const TOOLS: DockTool[] = [
  { id: 'select', label: 'Select', icon: <IconSelect size={18} />, keys: 'V' },
  { id: 'hand', label: 'Pan', icon: <IconHand size={18} />, keys: 'H' },
  { id: 'pen', label: 'Draw', icon: <IconPen size={18} />, keys: 'P' },
  {
    id: 'note',
    label: 'Sticky note',
    icon: <span aria-hidden className="h-4 w-4 rounded-[4px] bg-acc-soft shadow-[inset_0_0_0_1px_var(--pline)]" />,
    keys: 'S',
  },
  { id: 'section', label: 'Section', icon: <IconSection size={18} />, keys: 'G' },
];

export const GROUPS: GalleryGroup[] = [
  { id: 'basics', label: 'Basics', heading: 'Add', columns: 3 },
  { id: 'planning', label: 'Planning' },
  { id: 'data', label: 'Data' },
];

export const ENTRIES: GalleryEntry[] = [
  {
    type: 'sticky',
    title: 'Sticky note',
    group: 'basics',
    icon: <span aria-hidden className="h-4 w-4 rounded-[4px] bg-acc-soft" />,
    keys: 'S',
    description: 'A quick thought.',
  },
  {
    type: 'text',
    title: 'Text',
    group: 'basics',
    icon: <IconPen size={18} />,
    keys: 'T',
    description: 'Plain words on the board.',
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
    tags: ['eisenhower'],
  },
  {
    type: 'timeline',
    title: 'Timeline',
    group: 'planning',
    icon: <IconHistory size={18} />,
    description: 'Lay out the weeks ahead.',
  },
  {
    type: 'okr',
    title: 'Goals',
    group: 'planning',
    icon: <IconSparkles size={18} />,
    description: 'Objectives with measurable results.',
    soon: true,
  },
  {
    type: 'table',
    title: 'Table',
    group: 'data',
    icon: <IconSliders size={18} />,
    description: 'Rows and columns you can sort.',
  },
  {
    type: 'chat',
    title: 'Chat thread',
    group: 'data',
    icon: <IconChat size={18} />,
    description: 'A conversation pinned to the board.',
  },
];

export const STATIONS = [
  { id: 'rain', name: 'Rain on a roof', note: 'Soft and steady' },
  { id: 'lofi', name: 'Lofi radio', note: 'Opens in a new tab', external: true },
];

export const SHORTCUT_ACTIONS: TopBarAction[] = [
  { id: 'history', label: 'History', icon: <IconHistory size={18} />, onSelect: () => {}, badge: 3 },
  { id: 'settings', label: 'Settings', icon: <IconSliders size={18} />, onSelect: () => {}, priority: 'secondary' },
  { id: 'chat', label: 'Chat', icon: <IconChat size={18} />, onSelect: () => {}, priority: 'secondary' },
];

export const MENU_ITEMS = [
  { label: 'Settings', kbd: ',', onSelect: () => {} },
  { label: 'Keyboard shortcuts', kbd: '?', onSelect: () => {} },
  { label: 'Sign out', onSelect: () => {} },
];

/** A stand-in for the board: dotted canvas with a few cards. */
export function MockBoard({ children }: { children?: ReactNode }) {
  const cards = [
    ['Call the printer', 'left-[12%] top-[26%]'],
    ['Draft the launch brief', 'left-[34%] top-[40%]'],
    ['Book the venue', 'left-[56%] top-[24%]'],
    ['Review pricing', 'left-[48%] top-[58%]'],
  ];
  return (
    <div
      className="relative h-full w-full bg-canvas"
      style={{
        backgroundImage: 'radial-gradient(rgb(var(--ink) / 0.12) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    >
      {cards.map(([t, pos]) => (
        <div key={t} className={`absolute ${pos} w-[160px] rounded-[10px] bg-panel p-3 text-[13px] text-ink shadow-sh`}>
          {t}
        </div>
      ))}
      {children}
    </div>
  );
}

/** Small controlled holder for story state. */
export function useToggle(initial = false) {
  const [on, set] = useState(initial);
  return [on, set] as const;
}
