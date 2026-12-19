import type { HTMLAttributes } from 'react';
import { cx } from '../../internal/cx';
import { formatValue, type ValueUnit } from '../../charts';
import { DeltaChip } from './DeltaChip';

/** A stage of a funnel. */
export interface FunnelStage {
  /** Name of the stage. */
  label: string;
  /** How many reached it. */
  value: number;
  /** The same stage in the earlier period. With it the row shows the change. */
  previous?: number | null;
  /** Which way the change is good news: `up` (the default: more reached the stage), `down`, or `none` to show the
   * change without judging it (more work coming in is neither good nor bad). */
  goodWhen?: 'up' | 'down' | 'none';
}

export interface FunnelLabels {
  /** The share that went on from the stage before, for example "38% continue". */
  step?: (share: string) => string;
  /** What `previous` is, after the change: default "vs last period". */
  previous?: string;
  /** Shown with no stages. Default "No stages yet." */
  empty?: string;
}

export interface FunnelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Stages, first to last. */
  stages: readonly FunnelStage[];
  /** Accessible name of the funnel. */
  label: string;
  /** Unit of the values. Default `count`. */
  unit?: ValueUnit;
  /** Currency prefix for `money`. */
  currency?: string | null;
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  /** Visible strings. */
  labels?: FunnelLabels;
}

/**
 * Stages as bars that narrow, with the share that continued written between them and, when the earlier period is
 * given, the change of each stage. Plain HTML: every number is text, and the bars are decoration.
 */
export function Funnel({ stages, label, unit = 'count', currency, locale, labels, className, ...rest }: FunnelProps) {
  const max = Math.max(...stages.map((s) => (Number.isFinite(s.value) ? s.value : 0)), 0) || 1;
  const step = labels?.step ?? ((share: string) => `${share} continue`);
  if (!stages.length)
    return (
      <div
        data-jk="funnel"
        data-state="empty"
        className={cx('text-[13px] text-[color:var(--mute)]', className)}
        {...rest}
      >
        {labels?.empty ?? 'No stages yet.'}
      </div>
    );
  return (
    <div data-jk="funnel" data-state="ready" className={cx('jk-funnel', className)} {...rest}>
      <ol aria-label={label} className="m-0 flex list-none flex-col p-0">
        {stages.map((s, i) => {
          const v = Number.isFinite(s.value) ? Math.max(0, s.value) : 0;
          const prev = i > 0 ? Math.max(0, stages[i - 1]!.value) : null;
          const share = prev ? formatValue((v / prev) * 100, 'percent', null, { locale }) : null;
          const change = s.previous !== null && s.previous !== undefined ? v - s.previous : null;
          return (
            <li key={`${s.label}-${i}`} data-jk-part="stage" className="min-w-0">
              {i > 0 && (
                <div data-jk-part="step" className="jk-funnel-step text-[11.5px] tabular-nums text-[color:var(--mute)]">
                  {share ? step(share) : ' '}
                </div>
              )}
              <div className="flex min-w-0 items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[13px] text-ink" title={s.label}>
                  {s.label}
                </span>
                <span className="flex flex-none items-center gap-2">
                  {change !== null && (
                    <DeltaChip
                      className="jk-funnel-delta"
                      value={change}
                      unit={unit}
                      currency={currency}
                      goodWhen={s.goodWhen === 'none' ? undefined : (s.goodWhen ?? 'up')}
                      variant="plain"
                      locale={locale}
                      title={labels?.previous ?? 'vs last period'}
                    />
                  )}
                  <b className="text-[13.5px] font-semibold tabular-nums text-ink">
                    {formatValue(v, unit, currency ?? null, { locale })}
                  </b>
                </span>
              </div>
              <div aria-hidden className="mt-1 h-[10px] rounded-[3px] bg-[color:var(--panel2)]">
                <div
                  data-jk-part="bar"
                  className="h-full rounded-[3px] bg-viz"
                  style={{
                    width: `${Math.max(1.5, (v / max) * 100)}%`,
                    opacity: 1 - (i / Math.max(1, stages.length)) * 0.45,
                  }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
