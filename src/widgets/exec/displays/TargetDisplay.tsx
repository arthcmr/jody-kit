import { Progress } from '../../../primitives/Progress';
import { fmtValue, rich, sum } from '../format';
import { SEGMENT_COLOR } from '../tone';
import type { ExecDisplayProps } from './shared';

/** `target`: one bar in parts against a target tick, with the total, a legend and one supporting sentence. */
export function TargetDisplay({ view, title, locale, timeZone, labels }: ExecDisplayProps<'target'>) {
  const o = { locale, timeZone };
  const f = (v: number, compact: boolean | 'axis' = true) => fmtValue(v, view.unit, view.currency, o, compact);
  const total = sum(view.segments.map((s) => Math.max(0, s.value)));
  const max = view.max ?? (Math.max(view.target, total, 0) * 1.06 || 1);
  const name = view.targetLabel ?? labels.target;
  const said = labels.ofTarget(f(total), f(view.target), name);
  return (
    <div data-jk="exec-target" className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <b data-jk-part="value" className="text-figure-sm tabular-nums text-ink" title={f(total, false)}>
          {f(total)}
        </b>
        <span className="text-[12.5px] text-[color:var(--mute)]">
          {labels.ofTarget('', f(view.target), name).trim()}
        </span>
      </div>
      <Progress
        size="lg"
        max={max}
        segments={view.segments.map((s) => ({
          value: s.value,
          color: SEGMENT_COLOR[s.tone ?? 'accent'],
          label: `${s.label}: ${f(s.value, false)}`,
        }))}
        marker={view.target}
        markerLabel={`${name} ${f(view.target, false)}`}
        label={title}
        valueText={said}
      />
      <ul data-jk-part="legend" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[12px]">
        {view.segments.map((s, i) => (
          <li key={`${s.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
            <i
              aria-hidden
              className="block h-[8px] w-[8px] flex-none rounded-[2px]"
              style={{ background: SEGMENT_COLOR[s.tone ?? 'accent'] }}
            />
            <span className="min-w-0 truncate text-[color:var(--mute)]" title={s.label}>
              {s.label}
            </span>
            <b className="flex-none font-semibold tabular-nums text-ink">{f(s.value)}</b>
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <i aria-hidden className="block h-[10px] w-[2px] flex-none rounded-[1px] bg-viz-plan" />
          <span className="text-[color:var(--mute)]">{name}</span>
          <b className="font-semibold tabular-nums text-ink">{f(view.target)}</b>
        </li>
      </ul>
      {view.caption && (
        <p data-jk-part="caption" className="m-0 text-[12.5px] leading-snug text-[color:var(--mute)]">
          {rich(view.caption, o)}
        </p>
      )}
    </div>
  );
}
