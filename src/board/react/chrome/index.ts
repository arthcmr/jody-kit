// Board chrome: opt-in layers mounted as <Board> children. Each reads the board through its context.
export { BoardContextMenu, type BoardContextMenuProps, type BoardMenuRenderProps } from './BoardContextMenu';
export { SelectionBar, type SelectionBarProps, type SelectionBarRenderProps } from './SelectionBar';
export { MiniMap, defaultMapLook, type MiniMapProps, type MapLook } from './MiniMap';
export { EdgesLayer, type EdgesLayerProps, type EdgesRenderProps, type EdgeView } from './EdgesLayer';
export { ZoomControls, type ZoomControlsProps } from './ZoomControls';
export { ChromeMenu, type ChromeMenuProps, type MenuCloseReason } from './ChromeMenu';
export { boardMenuEntries, menuHeading, lockOps, withDividers, type MenuInput } from './entries';
export { placeBar, unionBox, rotatedBounds, type BarPlacement, type PlaceBarOptions } from './place';
export { mapFrame, toMap, fromMap, MAP_MAX, type MapFrame } from './mapGeom';
export { DEFAULT_CHROME_LABELS, type ChromeLabels } from './labels';
