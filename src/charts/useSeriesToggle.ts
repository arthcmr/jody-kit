import { useCallback } from 'react';
import { useControllable } from '../internal/controllable';
import type { ChartSeries, SeriesToggleProps } from './types';

export const seriesId = (s: ChartSeries, i: number): string => s.id ?? String(i);

/** Which series are hidden, controlled or not, and a toggle for the legend. */
export function useSeriesToggle(
  series: ChartSeries[],
  { hiddenSeries, defaultHiddenSeries, onHiddenSeriesChange }: SeriesToggleProps,
) {
  const [hidden, setHidden] = useControllable<string[]>({
    value: hiddenSeries,
    defaultValue: defaultHiddenSeries ?? [],
    onChange: onHiddenSeriesChange,
  });
  const toggle = useCallback(
    (id: string) => setHidden(hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id]),
    [hidden, setHidden],
  );
  const isHidden = (s: ChartSeries, i: number): boolean => hidden.includes(seriesId(s, i));
  /** Indices of the series that are drawn. */
  const visible = series.map((s, i) => (isHidden(s, i) ? -1 : i)).filter((i) => i >= 0);
  return { hidden, toggle, isHidden, visible };
}
