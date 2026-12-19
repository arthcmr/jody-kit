import { cx } from '../../internal/cx';
import { useNow } from '../../internal/clock';
import {
  AgendaDisplay,
  FunnelDisplay,
  HeatDisplay,
  PeopleDisplay,
  PromisesDisplay,
  RankedDisplay,
  SeriesDisplay,
  SplitDisplay,
  StackedDisplay,
  StatDisplay,
  TableDisplay,
  TargetDisplay,
  ThumbsDisplay,
  TimelineDisplay,
} from './displays';
import type { ExecFormatOptions } from './format';
import { EXEC_LABELS, type ExecLabels } from './labels';
import type { ExecView } from './types';

export interface ExecDisplayProps extends ExecFormatOptions {
  /** The view to draw. */
  view: ExecView;
  /** Name of the card: names the charts and lists for assistive tech. */
  title: string;
  /** Current time, epoch ms. Default: the nearest `ClockProvider`, else the real clock. */
  now?: number;
  /** Visible strings. Default English. */
  labels?: ExecLabels;
  /** Extra classes on the root. */
  className?: string;
}

/**
 * Draws a view: one display per `kind`. The root is a size container (`jk-exec-view`), so every display lays itself
 * out by the width of the card it is in, never by the window.
 */
export function ExecDisplay({
  view,
  title,
  now: nowProp,
  labels = EXEC_LABELS,
  locale,
  timeZone,
  className,
}: ExecDisplayProps) {
  const now = useNow(nowProp);
  const p = { title, now, labels, locale, timeZone };
  return (
    <div data-jk="exec-view" data-kind={view.kind} className={cx('jk-exec-view', className)}>
      {(() => {
        switch (view.kind) {
          case 'stat':
            return <StatDisplay view={view} {...p} />;
          case 'target':
            return <TargetDisplay view={view} {...p} />;
          case 'ranked':
            return <RankedDisplay view={view} {...p} />;
          case 'promises':
            return <PromisesDisplay view={view} {...p} />;
          case 'people':
            return <PeopleDisplay view={view} {...p} />;
          case 'timeline':
            return <TimelineDisplay view={view} {...p} />;
          case 'funnel':
            return <FunnelDisplay view={view} {...p} />;
          case 'stacked':
            return <StackedDisplay view={view} {...p} />;
          case 'heat':
            return <HeatDisplay view={view} {...p} />;
          case 'series':
            return <SeriesDisplay view={view} {...p} />;
          case 'table':
            return <TableDisplay view={view} {...p} />;
          case 'thumbs':
            return <ThumbsDisplay view={view} {...p} />;
          case 'agenda':
            return <AgendaDisplay view={view} {...p} />;
          case 'split':
            return <SplitDisplay view={view} Part={ExecDisplay} {...p} />;
        }
      })()}
    </div>
  );
}
