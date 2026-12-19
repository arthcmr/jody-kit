import { fmt, fmtFull, rich } from '../format';
import { RankedRow } from '../parts/RankedRow';
import { MAX_ROWS, type ExecDisplayProps } from './shared';

/** `ranked`: rows with a value, an optional bar and reference tick, a total and a sentence above them. With no rows the
 * sentence is the answer ("Nothing is late."). */
export function RankedDisplay({ view, title, locale, timeZone, labels }: ExecDisplayProps<'ranked'>) {
  const o = { locale, timeZone };
  return (
    <div data-jk="exec-ranked" className="flex min-w-0 flex-col gap-2">
      {view.summary && (
        <p data-jk-part="summary" className="m-0 text-[12.5px] leading-snug text-[color:var(--mute)]">
          {rich(view.summary, o)}
        </p>
      )}
      {view.total && (
        <div data-jk-part="total" className="flex items-baseline justify-between gap-3 pb-0.5">
          <span className="min-w-0 truncate text-[12.5px] text-[color:var(--mute)]">
            {view.totalLabel ?? labels.total}
          </span>
          <b className="text-figure-sm tabular-nums text-ink" title={fmtFull(view.total, o)}>
            {fmt(view.total, o)}
          </b>
        </div>
      )}
      {view.rows.length > 0 && (
        <ul aria-label={title} className="m-0 list-none p-0">
          {view.rows.slice(0, MAX_ROWS).map((r) => (
            <RankedRow
              key={r.id}
              label={r.label}
              sub={r.sub === undefined ? undefined : rich(r.sub, o)}
              value={<span title={fmtFull(r.value, o)}>{fmt(r.value, o)}</span>}
              share={r.share}
              mark={r.mark}
              tone={r.tone}
              who={r.who}
              status={r.status}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
