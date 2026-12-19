// Public entry for jody-kit/board/full: the whole board experience from the kit. FullBoard is <Board> with every kit
// widget, the handles overlay and its chrome (context menu, selection bar, edges, zoom, dock sidebars; the mini map on request), and
// the providers the widgets read. Sits above jody-kit/board, which stays lean: nothing there imports this module.
export {
  FullBoard,
  OverlaysBoardMenu,
  toOverlayEntries,
  dayOf,
  fullBoardTypes,
  type FullBoardProps,
  type FullBoardHandle,
  type Piece,
} from './FullBoard';
export {
  DockLayer,
  DOCK_LAYER_LABELS,
  floatToCenter,
  type DockLayerProps,
  type DockLayerLabels,
  type DockChrome,
} from './DockLayer';
export { allWidgets, createAllWidgets, withLinkTiles, type AllWidgetsOptions } from './widgets';
export { ClockProvider, useClock, useNow, type Clock } from '../../internal/clock';
