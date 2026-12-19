import { LineChart, seriesColor } from '../../../charts';
import { useBox } from '../useBox';
import type { ExecDisplayProps } from './shared';

/** Smallest chart height in px, and the height drawn before the card has been measured (tests, the server). */
const MIN_H = 120;
const FALLBACK_H = 148;

/**
 * `series`: one or a few lines over time, with the plan drawn in the plan colour. The chart fills the height the card
 * gives it: the legend takes its own row above, and the plot takes the rest. The value axis starts at zero unless the
 * view asks to `fit` the data; a series whose last period is not over (`partial`) ends in a dashed segment.
 */
export function SeriesDisplay({ view, title, locale }: ExecDisplayProps<'series'>) {
  const [ref, box] = useBox<HTMLDivElement>();
  const series = [
    ...view.series.map((s, i) => ({ label: s.label, values: s.values, partial: s.partial, color: seriesColor(i) })),
    ...(view.plan
      ? [{ label: view.plan.label, values: view.plan.values, partial: false, color: 'var(--viz-plan)' }]
      : []),
  ];
  return (
    <div data-jk="exec-series" className="flex h-full min-h-0 min-w-0 flex-col gap-1.5">
      {series.length > 1 && (
        <ul
          data-jk-part="legend"
          className="m-0 flex flex-none list-none flex-wrap gap-x-3.5 gap-y-0.5 p-0 text-[12px] text-[color:var(--mute)]"
        >
          {series.map((s, i) => (
            <li key={`${s.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
              <i
                aria-hidden
                className="block h-[2px] w-[12px] flex-none rounded-full"
                style={{ background: s.color }}
              />
              <span className="min-w-0 truncate" title={s.label}>
                {s.label}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div ref={ref} data-jk-part="plot" className="min-h-0 flex-1 overflow-hidden" style={{ minHeight: MIN_H }}>
        <LineChart
          label={title}
          series={series}
          x={view.x}
          height={Math.max(MIN_H, box?.h ?? FALLBACK_H)}
          // a fill measures from zero: drawn only when the axis starts at zero
          area={view.series.length === 1 && view.yDomain !== 'fit' ? 0.08 : false}
          yDomain={view.yDomain ?? 'zero'}
          legend={false}
          unit={view.unit}
          currency={view.currency}
          locale={locale}
        />
      </div>
    </div>
  );
}
