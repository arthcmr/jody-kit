// Public entry for jody-kit/board: the <Board> component, its hooks and the runtime contract.
export { Board, type BoardProps } from './Board';
export { useBoardRuntime, useBoardState, useCamera, useItem, useSelection } from './context';
export { createMemoryStore, type MemoryBoardStore } from './memoryStore';
export { createControlledStore, type ControlledStore } from './controlled';
export {
  createBoardRuntime,
  type BoardController,
  type CreateRuntimeInput,
  type DragMode,
  type RuntimeOptions,
  type ToolTypes,
} from './createRuntime';
export {
  DEFAULT_KEYMAP,
  matchKey,
  matchChord,
  parseChord,
  hintFor,
  withHint,
  isTyping,
  type KeyBinding,
} from './keymap';
export type { WheelMode } from '../core/geometry';
export { DEFAULT_LABELS, type BoardLabels } from './labels';
export { ItemErrorBoundary, type ItemErrorBoundaryProps } from './ItemErrorBoundary';
export { defineWidget, type AnyWidgetDef, type BoardWidgetDef, type WidgetIcon, type WidgetRenderProps } from './defs';
export { mockApi, type MockApiOptions } from './mockApi';
export { card, zone, note, media, acceptKinds, NOTE_STEPS, resolveSettings } from '../core/model';
// board chrome: context menu, selection bar, mini map, edges, zoom controls (opt-in <Board> children)
export {
  BoardContextMenu,
  SelectionBar,
  MiniMap,
  EdgesLayer,
  ZoomControls,
  ChromeMenu,
  defaultMapLook,
  boardMenuEntries,
  menuHeading,
  lockOps,
  withDividers,
  placeBar,
  unionBox,
  mapFrame,
  toMap,
  fromMap,
  MAP_MAX,
  DEFAULT_CHROME_LABELS,
  type BoardContextMenuProps,
  type BoardMenuRenderProps,
  type SelectionBarProps,
  type SelectionBarRenderProps,
  type MiniMapProps,
  type MapLook,
  type EdgesLayerProps,
  type EdgesRenderProps,
  type EdgeView,
  type ZoomControlsProps,
  type ChromeMenuProps,
  type MenuCloseReason,
  type MenuInput,
  type BarPlacement,
  type PlaceBarOptions,
  type MapFrame,
  type ChromeLabels,
} from './chrome';
export type {
  BoardCallbacks,
  BoardLayerProps,
  BoardRuntime,
  CameraApi,
  GuideLineView,
  Hit,
  Modifiers,
  Phase,
  SessionState,
  Tool,
} from './runtime';
export type { HeldFx } from './itemStyle';
export type {
  Box,
  BoardStore,
  Camera,
  Capabilities,
  InteractionSettings,
  Item,
  ItemApi,
  MenuEntry,
  Op,
  Point,
  Txn,
} from '../core/types';
