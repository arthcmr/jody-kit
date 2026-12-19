// Public entry for jody-kit/charts. Hand-drawn SVG, no chart library.
export { Sparkline, type SparklineProps } from './Sparkline';
export { KpiTile, type KpiTileProps } from './KpiTile';
export { LineChart, AreaChart, type LineChartProps, type AreaChartProps } from './LineChart';
export { BarChart, type BarChartProps } from './BarChart';
export { BarList, type BarListProps, type BarListItem } from './BarList';
export { Donut, type DonutProps, type DonutSlice } from './Donut';
export { AutoChart, type AutoChartProps } from './AutoChart';
export { ProgressRing, type ProgressRingProps } from '../primitives/ProgressRing';

export { ChartFrame, type ChartFrameProps } from './ChartFrame';
export { ChartTooltip, type ChartTooltipProps, type TooltipRow } from './ChartTooltip';
export { Legend, type LegendProps, type LegendItem } from './Legend';
export { ChartTable, type ChartTableProps } from './ChartTable';
export { useChartNav, type ChartNav } from './useChartNav';
export { DEFAULT_LABELS, resolveLabels, type ChartLabels } from './labels';
export { seriesColor, SERIES_COLORS, patternIndex, markerShape, markerPath, DASHES, type MarkerShape } from './palette';
export type { ChartBaseProps, ChartSeries, SeriesToggleProps } from './types';

// Pure helpers (no DOM): scales, ticks, paths, stack, arcs, formatting, column profiling and rule-based chart choice.
export * from './core';
