// Public entry for jody-kit/navigation: the app chrome. Everything here is presentational: state, data and navigation
// come in through props and callbacks (`onNavigate`, `href`, `renderLink`). No router, no fetch, no storage.
export { AppShell, type AppShellProps, type AppShellLabels } from './AppShell';
export { BreakpointProvider, useBreakpoint, useViewportBreakpoint, DESKTOP_QUERY, type Breakpoint } from './breakpoint';
export { NavLink, type NavLinkProps, type NavLinkRenderProps, type NavigationProps } from './NavLink';

export { TopBar, type TopBarProps, type TopBarAction } from './TopBar';
export { TopBarBrand, type TopBarBrandProps } from './TopBarBrand';
export { ModeSwitch, type ModeSwitchProps, type ModeOption } from './ModeSwitch';
export { ViewSwitch, type ViewSwitchProps, type BoardView } from './ViewSwitch';
export { ZoomControl, type ZoomControlProps, type ZoomControlLabels, type ZoomShy } from './ZoomControl';
export { PageSwitcher, type PageSwitcherProps, type PageSwitcherLabels, type PageInfo } from './PageSwitcher';
export { AvatarMenu, type AvatarMenuProps, type AvatarMenuUser, type AvatarMenuLabels } from './AvatarMenu';
export { SidebarToggle, type SidebarToggleProps } from './SidebarToggle';
export {
  TimerChip,
  MusicChip,
  ChipDockSpot,
  inChipDockSpot,
  CHIP_DOCK_SPOT_H,
  CHIP_DOCK_SPOT_W,
  CHIP_DRAG_THRESHOLD,
  type TimerChipProps,
  type TimerChipLabels,
  type MusicChipProps,
  type ChipDockSpotProps,
  type ChipKind,
  type ChipDragPoint,
} from './TimerChip';

export { Dock, type DockProps, type DockTool, type DockLabels, type DockStatus, type DockGalleryApi } from './Dock';
export {
  Gallery,
  GalleryPanel,
  type GalleryProps,
  type GalleryPanelProps,
  type GalleryEntry,
  type GalleryGroup,
  type GalleryLabels,
} from './Gallery';

export { Sidebar, type SidebarProps } from './Sidebar';
export { DockPanel, type DockPanelProps, type DockPanelSize, type DockPanelLabels } from './DockPanel';
export {
  Inspector,
  type InspectorProps,
  type InspectorAction,
  type InspectorContextItem,
  type InspectorLabels,
} from './Inspector';
export { itemRows, agoLabel, DEFAULT_ITEM_ROW_LABELS, type InspectorRow, type ItemRowLabels } from './inspectorRows';
export {
  TimerPanel,
  type TimerPanelProps,
  type TimerPanelPart,
  type TimerPanelLabels,
  type TimerStation,
} from './TimerPanel';
export { formatTimer } from './timerFormat';
export {
  ListView,
  DEFAULT_LIST_COLUMNS,
  type ListViewProps,
  type ListViewRow,
  type ListViewGroup,
  type ListViewColumn,
  type ListViewLabels,
} from './ListView';
export {
  PagesPanel,
  type PagesPanelProps,
  type PagesPanelLabels,
  type PagesPanelStatus,
  type PlanPage,
  type PlanPageKind,
  type PlanPerson,
} from './PagesPanel';
export {
  ShortcutsModal,
  DEFAULT_SHORTCUTS,
  type ShortcutsModalProps,
  type ShortcutRow,
  type ShortcutKey,
} from './ShortcutsModal';
