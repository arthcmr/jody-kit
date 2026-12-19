import { seriesColor } from '../../../charts';
import { Progress } from '../../../primitives/Progress';
import { fmtValue, sum } from '../format';
import { SEGMENT_COLOR } from '../tone';
import type { ExecDisplayProps } from './shared';

/** `stacked`: a few bars on one scale, split by the same categories, with a legend. */
export function StackedDisplay({ view, locale, timeZone, labels }: ExecDisplayProps<'stacked'>) {
  const o = { locale, timeZone };
  const f = (v: number, compact: boolean | 'axis' = true) => fmtValue(v, view.unit, view.currency, o, compact);
  const colour = (i: number) => {
    const tone = view.legend[i]?.tone;
    return tone ? SEGMENT_COLOR[tone] : seriesColor(i);
  };
  const totals = view.bars.map((b) => sum(b.values.map((v) => Math.max(0, v))));
  const max = Math.max(...totals, ...view.bars.map((b) => b.mark ?? 0), 0) || 1;
  return (
    <div data-jk="exec-stacked" className="flex min-w-0 flex-col gap-3">
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {view.bars.map((b, bi) => (
          <li key={`${b.label}-${bi}`} data-jk-part="bar" className="min-w-0">
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-[12.5px] text-ink" title={b.label}>
                {b.label}
              </span>
              <b className="flex-none text-[13px] font-semibold tabular-nums text-ink" title={f(totals[bi]!, false)}>
                {f(totals[bi]!)}
              </b>
            </div>
            <Progress
              size="lg"
              max={max}
              segments={b.values.map((v, i) => ({
                value: v,
                color: colour(i),
                label: `${view.legend[i]?.label ?? ''}: ${f(v, false)}`,
              }))}
              marker={b.mark}
              markerLabel={b.mark === undefined ? undefined : `${labels.target} ${f(b.mark, false)}`}
              label={b.label}
              valueText={b.values.map((v, i) => `${view.legend[i]?.label ?? ''} ${f(v)}`).join(', ')}
            />
          </li>
        ))}
      </ul>
      <ul
        data-jk-part="legend"
        className="m-0 flex list-none flex-wrap gap-x-3.5 gap-y-1 p-0 text-[12px] text-[color:var(--mute)]"
      >
        {view.legend.map((l, i) => (
          <li key={`${l.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
            <i
              aria-hidden
              className="block h-[8px] w-[8px] flex-none rounded-[2px]"
              style={{ background: colour(i) }}
            />
            <span className="min-w-0 truncate" title={l.label}>
              {l.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
