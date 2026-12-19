import type { ReactNode } from 'react';
import type { ValueUnit } from './core/format';
import type { ChartLabels } from './labels';

/** One data series of a line, area or bar chart. */
export interface ChartSeries {
  /** Stable id; defaults to the index. Used by the legend and `hiddenSeries`. */
  id?: string;
  /** Name shown in the legend, tooltip and data table. */
  label: string;
  /** One value per x position. `null` leaves a gap. */
  values: (number | null)[];
  /** Colour override (any CSS colour). Defaults to the palette: `--viz-1` first. */
  color?: string;
  /** The last point is for a period that is not over: the last segment is drawn dashed and called "so far". */
  partial?: boolean;
}

/** Props every chart shares. */
export interface ChartBaseProps {
  /** Accessible name. The drawing is `role="img"` with this and a summary of the data. */
  label: string;
  /** Visible caption above the chart. */
  title?: ReactNode;
  /** Chart width in px. Without it the chart fills its container and follows its size (ResizeObserver). */
  width?: number;
  /** What the numbers are. Default `count`. */
  unit?: ValueUnit;
  /** Currency prefix for `money`, for example `$` or `R$`. */
  currency?: string | null;
  /** BCP 47 locale for numbers and dates. Default en-US, as in the app. */
  locale?: string;
  /** Show the loading state. */
  loading?: boolean;
  /** Show the table of the data on screen. It is always in the page for assistive tech. */
  showTable?: boolean;
  /** Fill and mark series with patterns, dashes and marker shapes in addition to colour. */
  patterns?: boolean;
  /** Override strings. */
  labels?: Partial<ChartLabels>;
  className?: string;
}

/** Controlled and uncontrolled series visibility, shared by charts with a legend. */
export interface SeriesToggleProps {
  /** Show a legend. `auto` (default) shows one when there are two or more series. */
  legend?: boolean | 'auto';
  /** Ids of hidden series (controlled). */
  hiddenSeries?: string[];
  /** Ids hidden at first (uncontrolled). */
  defaultHiddenSeries?: string[];
  /** Called when the legend hides or shows a series. */
  onHiddenSeriesChange?: (ids: string[]) => void;
}
