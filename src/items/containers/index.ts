// Sub-barrel, owned by the containers unit: Kanban and template frames, Links, Section, Calendar, Matrix, Archive.
export { Frame, FRAME_LABELS, type FrameProps, type FrameLabels } from './Frame';
export { FrameCell, type FrameCellProps, type FrameCellLabels } from './FrameCell';
export { LinkSet, LINKSET_LABELS, type LinkSetProps, type LinkSetLabels } from './LinkSet';
export { LinkTile, LINK_TILE_LABELS, linkTitle, linkDesc, type LinkTileProps, type LinkTileLabels } from './LinkTile';
export { LinkFavicon, type LinkFaviconProps } from './LinkFavicon';
export { LinkMember, linkTileView, type LinkMemberProps } from './LinkMember';
export {
  LinkSetProvider,
  useLinkSetServices,
  type LinkSetServices,
  type LinkSetProviderProps,
} from './LinkSetServices';
export { linksIn, hostOf } from './urls';
export {
  Section,
  SECTION_LABELS,
  sectionVariant,
  sectionGripColor,
  useSectionGripLook,
  type SectionGripLook,
  type SectionProps,
  type SectionLabels,
} from './Section';
export {
  SectionBar,
  SECTION_BAR_LABELS,
  SECTION_BAR_PLACE,
  sectionBarPlace,
  type SectionBarProps,
  type SectionBarLabels,
} from './SectionBar';
export { Calendar, CALENDAR_LABELS, type CalendarProps, type CalendarLabels } from './Calendar';
export { Matrix, MATRIX_LABELS, type MatrixProps, type MatrixLabels } from './Matrix';
export { ArchiveZone, ARCHIVE_LABELS, type ArchiveZoneProps, type ArchiveLabels } from './ArchiveZone';
export {
  ContainerViewProvider,
  useDropPreview,
  useZoom,
  useZoomAtLeast,
  useLookNumber,
  useSoleSelected,
  useToday,
  type CameraSource,
  type ContainerView,
  type ContainerViewProviderProps,
} from './context';
export { sampleFrame, sampleLinks, sampleSection, sampleCalendar, sampleMatrix, sampleArchive } from './samples';
export { toneColor, cellLook, ZONE_BG } from './tones';
export {
  containerWidgets,
  containerItems,
  type ContainerWidgetDef,
  frameWidget,
  linksetWidget,
  areaWidget,
  sectionWidget,
  calendarWidget,
  matrixWidget,
  archiveWidget,
  templateItem,
  TEMPLATE_IDS,
  MATRIX_DEFAULT,
} from './widgets';
export type {
  FrameData,
  FrameItem,
  LinkData,
  LinkItem,
  LinkPreview,
  LinkSetData,
  LinkSetItem,
  SectionData,
  SectionItem,
  CalendarData,
  CalendarItem,
  MatrixData,
  MatrixItem,
  ArchiveData,
  ArchiveItem,
} from './types';
