// Sub-barrel of the executive cards (JK-63 to JK-68): the view-model union, the card component, the displays, the
// generic row parts, the card registry and the `exec` board item.
export type {
  AgendaBlock,
  AnyExecCardSpec,
  Cell,
  Column,
  Delta,
  ExecCardSpec,
  ExecCardState,
  ExecSource,
  ExecTakes,
  ExecUnit,
  ExecVariant,
  ExecView,
  ExecViewKind,
  ExecViewOf,
  Fmt,
  HeatCell,
  Lane,
  LaneBar,
  LegendItem,
  PersonaId,
  PersonPulse,
  PromiseRowData,
  PromiseStatus,
  RankedRowData,
  Rich,
  Segment,
  SegmentTone,
  Series,
  SourceCategory,
  StackedBar,
  Stage,
  Take,
  TakeIndex,
  Target,
  Thumb,
  ThumbBadge,
  ExecHeadline,
  AnyExecHeadline,
  Tone,
  TreatmentId,
  Who,
} from './types';
export { EXEC_VIEW_KINDS, PERSONA_IDS, SOURCE_CATEGORIES } from './types';

export {
  count,
  date,
  days,
  deltaTone,
  fmt,
  fmtDelta,
  fmtFull,
  fmtValue,
  localDayStart,
  minutes,
  money,
  monthYear,
  months,
  percent,
  ratio,
  rich,
  sameLocalDay,
  say,
  shareOf,
  sum,
  type ExecFormatOptions,
} from './format';
export { checkSpec, checkView, isEmptyView } from './check';
export { defineExecCard, defineExecHeadline } from './spec';
export { EXEC_LABELS, resolveExecLabels, type ExecLabels } from './labels';

export { ExecCard, type ExecCardProps } from './ExecCard';
export { ExecDisplay, type ExecDisplayProps } from './ExecDisplay';
export { ExecSkeleton } from './ExecSkeleton';
export { ExecHostProvider, useExecHost, type ExecHost } from './host';

export { RankedRow, type RankedRowProps } from './parts/RankedRow';
export { PromiseRow, promiseStatusLabel, type PromiseRowProps, type PromiseRowLabels } from './parts/PromiseRow';
export { PersonPulseRow, type PersonPulseRowProps } from './parts/PersonPulseRow';
export { SourceCard, type SourceCardProps } from './parts/SourceCard';
export { ThumbGrid, type ThumbGridProps, type ThumbGridItem } from './parts/ThumbGrid';
export {
  ProvenanceRow,
  type ProvenanceRowProps,
  type ProvenanceRowLabels,
  type ProvenanceSource,
} from './parts/ProvenanceRow';

export {
  EXEC_CARDS,
  EXEC_CARDS_BY_PERSONA,
  EXEC_CROSS_CARDS,
  EXEC_HEADLINES,
  execCard,
  execCardsOf,
  execCrossCards,
  execHeadlineOf,
  execCeo,
  execCfo,
  execCmo,
  execCpo,
  execCro,
  execCross,
  execCto,
  execDesign,
  execPeople,
} from './cards';

export {
  EXEC_KIND_SIZE,
  EXEC_SOURCE_W,
  MAX_H as EXEC_MAX_H,
  execSourceSize,
  execTableColumns,
  execViewSize,
  type ExecViewSizeOptions,
} from './size';
export {
  execCardSize,
  execKindOf,
  execWidget,
  execWidgets,
  type ExecItem,
  type ExecItemData,
  type ExecSourceItem,
  type ExecWidgetDef,
} from './widgets';
