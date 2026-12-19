/** Every visible string of the board chrome (context menu, selection bar, mini map, zoom controls), English defaults. */
export interface ChromeLabels {
  /** Accessible name of the context menu. */
  menu: string;
  /** Menu heading when several things are selected. */
  selected: (n: number) => string;
  /** Menu heading for one item of an unknown type. */
  item: string;
  copy: string;
  lock: string;
  unlock: string;
  /** Accessible name of the selection bar. */
  bar: string;
  /** Selection bar: the button that opens the rest of the actions. */
  more: string;
  colour: string;
  moreColours: string;
  link: string;
  unlink: string;
  fold: string;
  unfold: string;
  dock: string;
  undock: string;
  delete: string;
  /** Selection bar Delete with several selected. */
  deleteN: (n: number) => string;
  /** Mini map. */
  minimap: string;
  minimapHint: string;
  showMinimap: string;
  hideMinimap: string;
  /** Zoom controls. */
  zoom: string;
  zoomIn: string;
  zoomOut: string;
  zoomFit: string;
  zoom100: string;
  /** Accessible name of the percentage button. */
  zoomAt: (pct: number) => string;
  /** Edges. */
  line: string;
  arrow: string;
  connector: string;
}

export const DEFAULT_CHROME_LABELS: ChromeLabels = {
  menu: 'Context menu',
  selected: (n) => `${n} selected`,
  item: 'Item',
  copy: 'Copy',
  lock: 'Lock',
  unlock: 'Unlock',
  bar: 'Selection',
  more: 'More actions',
  colour: 'Colour',
  moreColours: 'More colours',
  link: 'Link',
  unlink: 'Unlink',
  fold: 'Fold',
  unfold: 'Open',
  dock: 'Dock to the right',
  undock: 'Float on the board',
  delete: 'Delete',
  deleteN: (n) => `Delete ${n}`,
  minimap: 'Mini map of the board',
  minimapHint: 'Mini map: click or drag to move the view',
  showMinimap: 'Show the mini map',
  hideMinimap: 'Hide the mini map',
  zoom: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  zoomFit: 'Zoom to fit',
  zoom100: 'Zoom to 100%',
  zoomAt: (pct) => `Zoom ${pct}%. Zoom to 100%`,
  line: 'Line',
  arrow: 'Arrow',
  connector: 'Connector',
};

/** Defaults with `labels` on top. */
export const chromeLabels = (labels?: Partial<ChromeLabels>): ChromeLabels =>
  labels ? { ...DEFAULT_CHROME_LABELS, ...labels } : DEFAULT_CHROME_LABELS;
