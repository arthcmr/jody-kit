import type { CapabilityColumn, CapabilityRow } from 'jody-kit/devtools';

/** Capability flags as columns (a subset of the matrix in docs/04 section 10). */
export const CAP_COLUMNS: CapabilityColumn[] = [
  { id: 'resize', label: 'Resize', hint: 'Edge and corner handles' },
  { id: 'link', label: 'Link', hint: 'Link and group with other cards' },
  { id: 'fold', label: 'Fold', hint: 'Fold to a header or a bar' },
  { id: 'dock', label: 'Dock', hint: 'Dock into a sidebar' },
  { id: 'tabs', label: 'Tabs', hint: 'Merge into a tab strip' },
  { id: 'drop', label: 'Drops', hint: 'Accepts dropped cards' },
  { id: 'ports', label: 'Ports', hint: 'Arrow ports on the sides' },
];

/** Widget types as rows. `gained` is new in the unified profile; `opt` is available but off by default. */
export const CAP_ROWS: CapabilityRow[] = [
  {
    id: 'brief',
    label: 'Brief card',
    group: 'Cards',
    caps: { resize: true, link: true, fold: true, dock: 'gained', tabs: 'opt', drop: 'gained', ports: 'gained' },
  },
  {
    id: 'data',
    label: 'Data widget',
    group: 'Cards',
    caps: { resize: true, link: true, fold: true, dock: true, tabs: true, drop: true, ports: 'gained' },
  },
  {
    id: 'sticky',
    label: 'Sticky',
    group: 'Cards',
    caps: { resize: true, link: 'opt', fold: 'gained', dock: 'gained', tabs: false, drop: true, ports: true },
  },
  {
    id: 'doc',
    label: 'Doc card',
    group: 'Cards',
    caps: { resize: true, link: true, fold: true, dock: 'gained', tabs: 'opt', drop: false, ports: 'gained' },
  },
  {
    id: 'media',
    label: 'Media card',
    group: 'Cards',
    caps: { resize: true, link: true, fold: 'gained', dock: 'gained', tabs: 'opt', drop: false, ports: 'gained' },
  },
  {
    id: 'web',
    label: 'Web window',
    group: 'Cards',
    caps: { resize: true, link: true, fold: true, dock: 'gained', tabs: 'opt', drop: 'gained', ports: 'gained' },
  },
  {
    id: 'links',
    label: 'Links card',
    group: 'Zones',
    caps: { resize: true, link: false, fold: 'gained', dock: true, tabs: 'gained', drop: true, ports: false },
  },
  {
    id: 'kanban',
    label: 'Kanban',
    group: 'Zones',
    caps: { resize: true, link: false, fold: false, dock: false, tabs: false, drop: true, ports: false },
  },
  {
    id: 'section',
    label: 'Section',
    group: 'Zones',
    caps: { resize: true, link: false, fold: 'gained', dock: false, tabs: false, drop: true, ports: false },
  },
  {
    id: 'calendar',
    label: 'Calendar',
    group: 'Zones',
    caps: { resize: true, link: false, fold: false, dock: 'gained', tabs: false, drop: true, ports: false },
  },
];

/** A board state sample for the JSON viewer. Synthetic. */
export const STATE_SAMPLE = {
  profile: 'unified',
  camera: { x: 120, y: -48, zoom: 0.9 },
  selection: ['item-3', 'item-7'],
  items: [
    { id: 'item-3', type: 'sticky', x: 320, y: 180, w: 160, h: 112, text: 'Send the proposal', locked: false },
    { id: 'item-7', type: 'doc', x: 540, y: 160, w: 280, h: 200, title: 'Kickoff notes', tags: ['client', 'draft'] },
    { id: 'item-9', type: 'kanban', x: 80, y: 420, w: 720, h: 320, columns: 3 },
  ],
  settings: { snap: 8, touch: false, enable: { link: true }, enableByType: { sticky: { link: false } } },
  lastEvent: null as null | string,
};
