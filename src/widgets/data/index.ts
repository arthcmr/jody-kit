// Sub-barrel, owned by the data widgets unit.
export { CardFrame, type CardFrameProps } from './CardFrame';
export {
  type CardFrameVariant,
  type CardFrameFoldLook,
  type CardFrameState,
  type CardFrameAttention,
  useCardFrame,
} from './cardFrameContext';
export { AttentionPill, type AttentionPillProps } from './AttentionPill';
export {
  CardFrameHeader,
  headerIconButton,
  type CardFrameHeaderProps,
  type CardFrameHeaderLabels,
  type CardFrameSource,
  type CardFrameAction,
} from './CardFrameHeader';
export { CardFrameTabs, type CardFrameTabsProps, type CardFrameTab } from './CardFrameTabs';
export {
  CardFrameBody,
  CardFrameFooter,
  hasMoreBelow,
  type CardFrameBodyProps,
  type CardFrameBodyPad,
  type CardFrameFooterProps,
} from './CardFrameBody';
export {
  CardFrameSkeleton,
  CardFrameNotice,
  CardFrameStateView,
  type CardFrameNoticeProps,
  type CardFrameStateLabels,
  type CardFrameStateViewProps,
} from './CardFrameStates';
export { DeltaChip, readDelta, type DeltaChipProps, type DeltaChipLabels, type DeltaReading } from './DeltaChip';
export { Funnel, type FunnelProps, type FunnelStage, type FunnelLabels } from './Funnel';
export { HeatStrip, type HeatStripProps, type HeatStripCell, type HeatStripLabels } from './HeatStrip';
export {
  StatusTimeline,
  type StatusTimelineProps,
  type StatusTimelineLane,
  type StatusTimelineBar,
  type StatusTimelineLabels,
} from './StatusTimeline';
export { widgetMenuItems, type WidgetMenuCtx, type WidgetMenuLabels } from './widgetMenu';

export {
  SafeText,
  WidgetEmpty,
  WidgetRow,
  type SafeTextProps,
  type WidgetEmptyProps,
  type WidgetRowProps,
} from './parts';
export { domainOf, safeUrl, fmtRel, senderInitials, senderName, progressPct } from './format';
export { widgetStateBody, type WidgetStateProps } from './widgetState';

export { Timeline, type TimelineProps, type TimelineEvent, type TimelineLabels } from './Timeline';
export { Meetings, type MeetingsProps, type MeetingEvent, type MeetingsLabels } from './Meetings';
export {
  Inbox,
  inboxAccountName,
  type InboxProps,
  type InboxThread,
  type InboxAccount,
  type InboxLabels,
} from './Inbox';
export { Brief, type BriefProps, type BriefLabels } from './Brief';
export { Checklist, type ChecklistProps, type ChecklistItem, type ChecklistLabels } from './Checklist';
export { ListWidget, type ListWidgetProps, type ListWidgetItem, type ListWidgetLabels } from './ListWidget';
export { NoteWidget, type NoteWidgetProps, type NoteWidgetLabels } from './NoteWidget';
export { LinksWidget, type LinksWidgetProps, type LinksWidgetLink, type LinksWidgetLabels } from './LinksWidget';
export { Kpi, type KpiProps, type KpiLabels } from './Kpi';
export {
  ProgressWidget,
  type ProgressWidgetProps,
  type ProgressRow,
  type ProgressWidgetLabels,
} from './ProgressWidget';
export { TableWidget, type TableWidgetProps, type TableWidgetRow, type TableWidgetLabels } from './TableWidget';
export {
  FilesWidget,
  FileKindIcon,
  filesEntriesOf,
  filesMetaOf,
  type FilesWidgetProps,
  type FilesEntry,
  type FilesView,
  type DriveFile,
  type FilesWidgetLabels,
} from './FilesWidget';

export {
  RENDERER_NAMES,
  AI_TIERS,
  RECIPE_NEEDS,
  RECIPE_TAGS,
  validateRecipe,
  isRendererName,
  type RendererName,
  type AiTier,
  type RecipeNeed,
  type RecipeTag,
  type RecipeSource,
  type RecipeRefresh,
  type RecipeAi,
  type WidgetRecipe,
  type RecipeError,
  type RecipeResult,
} from './recipe';
export {
  HOST_ACTIONS,
  SOURCE_ASK,
  NOT_YET_REASON,
  widgetAction,
  type WidgetAction,
  type WidgetActionName,
  type WidgetActionPayloads,
  type WidgetActionHandler,
} from './actions';
export {
  WIDGET_RENDERERS,
  getRenderer,
  UnknownRenderer,
  type WidgetRenderer,
  type RendererProps,
  type WidgetData,
  type WidgetLocal,
  type UnknownRendererLabels,
} from './renderers';
export { widgetSource, type WidgetSource, type WidgetLogoSources } from './sources';
export {
  WidgetView,
  frameStateOf,
  widgetMeta,
  type WidgetViewProps,
  type WidgetViewTab,
  type WidgetViewLabels,
  type WidgetStatus,
} from './WidgetView';
export {
  dataWidgets,
  createDataWidgets,
  widgetDef,
  timelineWidget,
  meetingsWidget,
  inboxWidget,
  briefWidget,
  checklistWidget,
  listWidget,
  noteWidget,
  linksWidget,
  kpiWidget,
  progressWidget,
  tableWidget,
  filesWidget,
  tableCardWidget,
  vizCardWidget,
  dataWidgetCaps,
  dataWidgetParityCaps,
  dataWidgetDrop,
  notesToRowsOps,
  dataWidgetType,
  kindOfItem,
  type DataWidgetDef,
  linksToRowsOps,
  type DataWidgetData,
  type DataWidgetItem,
  type DataWidgetOptions,
} from './boardDefs';
export { sampleWidgetData, inboxAccountsSample, SAMPLE_SIZE, SAMPLE_NOW } from './samples';
export { TableCard, TABLE_CARD_LABELS, FIT_MAX_ROWS, type TableCardProps, type TableCardLabels } from './TableCard';
export {
  VizCard,
  VIZ_CARD_LABELS,
  chartTableOf,
  type VizCardProps,
  type VizCardLabels,
  type VizChartType,
} from './VizCard';
export {
  createTableVizWidgets,
  tableCardCaps,
  vizCardCaps,
  TABLE_CARD_MIN,
  VIZ_CARD_MIN,
  type TableCardData,
  type TableCardItem,
  type TableCardDef,
  type VizCardData,
  type VizCardItem,
  type VizCardDef,
  type TableVizAction,
  type TableVizOptions,
} from './tableVizDefs';
export { sampleTable, sampleTableCard, sampleVizCard } from './tableVizSamples';
