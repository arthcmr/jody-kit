// Sub-barrel, owned by its unit: sticky notes, sub-notes, the sticky bar, text, strokes, stickers.
export { Sticky, STICKY_LABELS, type StickyProps, type StickyLabels } from './Sticky';
export { SubNote, SUB_NOTE_LABELS, type SubNoteProps, type SubNoteLabels } from './SubNote';
export { TextEditor, type TextEditorProps } from './TextEditor';
export { StickyActions, type StickyActionsProps } from './StickyActions';
export {
  stickyActions,
  STICKY_ACTION_LABELS,
  type StickyAction,
  type StickyActionKey,
  type StickyQuadrant,
  type StickyActionsOptions,
} from './stickyActionList';
export {
  StickyBar,
  STICKY_BAR_LABELS,
  type StickyBarProps,
  type StickyBarLabels,
  type StickyBarMenu,
} from './StickyBar';
export { stickyBarFor, stickyFormat, type StickyBarForOptions } from './stickyBarFor';
export { StepConnector, stepConnectorBox, STEP_LINE_X, type StepConnectorProps } from './StepConnector';
export { AddStep, addStepBox, ADD_STEP_H, type AddStepProps } from './AddStep';
export { DropSlot, type DropSlotProps } from './DropSlot';
export { TextItem, type TextItemProps } from './TextItem';
export { Stroke, type StrokeProps } from './Stroke';
export { Sticker, type StickerProps } from './Sticker';
export { StickerGlyph, type StickerGlyphProps } from './StickerGlyph';
export { PortDots, portPoint, PORT_LOOK, type PortDotsProps, type PortSide } from './PortDots';
export {
  FONTS,
  SIZES,
  FS_MIN,
  FS_MAX,
  BASE_H,
  SMALL_TEXT,
  STICKY_TAG_LABELS,
  sizeName,
  fontCss,
  faceScale,
  stickyAutoSize,
  textStyle,
  bullets,
  safeHref,
  stickyTag,
  paperVars,
  type StickyTagLabels,
} from './stickyText';
export {
  noteId,
  stepsIn,
  makeStep,
  canHoldSteps,
  addSubNoteOps,
  nextSubNoteOps,
  removeSubNoteOps,
  previousSubNote,
  parentFromStep,
  takeOutOps,
  setSizeOps,
  subNoteKey,
  toggleFormat,
  type SubNoteKey,
} from './noteOps';
export {
  createNoteWidgets,
  noteItems,
  noteWidgets,
  stickyWidget,
  textWidget,
  strokeWidget,
  stickerWidget,
  stickyCaps,
  stickyMenu,
  TEXT_SIZE,
  STICKER_SIZE,
  type NoteWidgetsOptions,
  type NoteItemDef,
} from './widgets';
export { stickySample, textSample, strokeSample, stickerSample, seededRng, type SampleOptions } from './samples';
export type {
  StickyData,
  StickyItem,
  StickyAlign,
  StickyFont,
  StickyFormat,
  TextData,
  TextItemModel,
  StrokeData,
  StrokeItem,
  StickerData,
  StickerItem,
  StickerQuestion,
  NoteApiExtras,
} from './types';
