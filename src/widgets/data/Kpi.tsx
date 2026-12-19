import { cx } from '../../internal/cx';
import { Sparkline } from '../../charts';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

export interface KpiLabels {
  /** Default "No number to show yet." */
  empty?: string;
}

export interface KpiProps extends WidgetStateProps {
  /** The number, as shown ("$48.2K", 42). Empty when undefined. */
  value?: string | number | null;
  /** Line under the number. */
  label?: string;
  /** Change, for example "+4.2%". A leading "-" shows it in the loss color, anything else in gain. */
  delta?: string | number | null;
  /** Recent values for a trend line under the number. */
  spark?: number[];
  /** Copy. */
  labels?: KpiLabels;
}

/** One big number with its label and change (renderers/index.jsx:151-161), plus an optional trend line. */
export function Kpi({ value, label, delta, spark, labels, ...st }: KpiProps) {
  const empty = widgetStateBody(
    st,
    value === undefined || value === null,
    labels?.empty ?? 'No number to show yet.',
    'kpi',
  );
  if (empty) return empty;
  const down = String(delta ?? '').startsWith('-');
  return (
    <div data-jk="widget-kpi" data-state="ready" className={cx('px-4 pb-4 pt-2', st.className)}>
      <div data-jk-part="value" className="text-[32px] font-semibold tabular-nums text-ink">
        {String(value)}
      </div>
      {label && <div className="text-[12px] text-ink-3">{label}</div>}
      {delta != null && delta !== '' && (
        <div
          data-jk-part="delta"
          data-trend={down ? 'down' : 'up'}
          className={cx('mt-1 text-[12px]', down ? 'text-loss' : 'text-gain')}
        >
          {delta}
        </div>
      )}
      {spark && spark.length > 1 && (
        <Sparkline
          values={spark}
          width={118}
          height={28}
          strokeWidth={1.6}
          color="currentColor"
          data-trend={spark[spark.length - 1]! < spark[0]! ? 'down' : 'up'}
          data-jk-part="spark"
          className="jk-kpi-spark ml-px mt-2 block"
        />
      )}
    </div>
  );
}
