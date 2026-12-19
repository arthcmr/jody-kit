import type { CSSProperties } from 'react';
import { cx } from '../../internal/cx';
import { Progress } from '../../primitives/Progress';
import { progressPct } from './format';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** A goal row: `pct`, or `value` of `target`. */
export interface ProgressRow {
  label: string;
  /** 0 to 100. Wins over value and target. */
  pct?: number | null;
  value?: number;
  target?: number;
  id?: string;
}

export interface ProgressWidgetLabels {
  /** Default "No goals tracked yet." */
  empty?: string;
}

export interface ProgressWidgetProps extends WidgetStateProps {
  /** Goals, in order. */
  rows: ProgressRow[];
  /** Copy. */
  labels?: ProgressWidgetLabels;
}

// The widget's track is paper-3 (renderers/index.jsx:173), not the primitive's default hairline.
const TRACK = { '--jk-p-track': 'rgb(var(--paper-3))' } as CSSProperties;

/** Goals with a percentage and a bar each (renderers/index.jsx:163-179). */
export function ProgressWidget({ rows, labels, ...st }: ProgressWidgetProps) {
  const empty = widgetStateBody(st, !rows.length, labels?.empty ?? 'No goals tracked yet.', 'progress');
  if (empty) return empty;
  return (
    <ul
      data-jk="widget-progress"
      data-state="ready"
      className={cx('m-0 list-none space-y-3 px-4 pb-4 pt-1', st.className)}
    >
      {rows.map((r, i) => {
        const pct = progressPct(r);
        return (
          <li key={r.id ?? i} data-jk-part="row" className="text-[12.5px]">
            <div className="flex justify-between text-ink">
              <span className="truncate">{r.label}</span>
              <span className="tabular-nums text-ink-3">{Math.round(pct)}%</span>
            </div>
            <Progress value={pct} size="sm" label={r.label} className="mt-1" style={TRACK} />
          </li>
        );
      })}
    </ul>
  );
}
