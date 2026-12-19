/** Every visible string of the board, with English defaults. Pass `labels` to <Board> to translate. */
export interface BoardLabels {
  board: string;
  /** aria-roledescription of the board and of one item. */
  boardRole: string;
  itemRole: string;
  /** Appended to an item's accessible name while it is selected. */
  selected: string;
  bringToFront: string;
  duplicate: string;
  link: string;
  unlink: string;
  dockLeft: string;
  dockRight: string;
  float: string;
  fold: string;
  unfold: string;
  putInSection: string;
  delete: string;
  itemError: string;
  tryAgain: string;
  remove: string;
  // transaction labels (undo UI)
  move: string;
  resize: string;
  rotate: string;
  linkCards: string;
  unlinkCards: string;
  dock: string;
  dropIn: string;
  addStep: string;
  makeTabs: string;
  add: string;
  edit: string;
  nudge: string;
  draw: string;
  paste: string;
  cut: string;
}

export const DEFAULT_LABELS: BoardLabels = {
  board: 'Board',
  boardRole: 'board',
  itemRole: 'card',
  selected: 'selected',
  bringToFront: 'Bring to front',
  duplicate: 'Duplicate',
  link: 'Link',
  unlink: 'Unlink',
  dockLeft: 'Dock left',
  dockRight: 'Dock right',
  float: 'Float',
  fold: 'Fold',
  unfold: 'Unfold',
  putInSection: 'Put in a section',
  delete: 'Delete',
  itemError: 'This card could not be shown',
  tryAgain: 'Try again',
  remove: 'Remove',
  move: 'Move',
  resize: 'Resize',
  rotate: 'Rotate',
  linkCards: 'Link cards',
  unlinkCards: 'Unlink cards',
  dock: 'Dock',
  dropIn: 'Drop in',
  addStep: 'Add step',
  makeTabs: 'Make tabs',
  add: 'Add',
  edit: 'Edit',
  nudge: 'Nudge',
  draw: 'Draw',
  paste: 'Paste',
  cut: 'Cut',
};
