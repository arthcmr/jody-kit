import { formatDate } from '../../../charts';
import { fmt, rich } from '../format';
import { PromiseRow } from '../parts/PromiseRow';
import { MAX_ROWS, type ExecDisplayProps } from './shared';

/** `promises`: who promised what, by when, where it stands and what it moves. */
export function PromisesDisplay({ view, title, locale, timeZone, labels }: ExecDisplayProps<'promises'>) {
  const o = { locale, timeZone };
  return (
    <div data-jk="exec-promises" className="flex min-w-0 flex-col gap-2">
      {view.summary && (
        <p data-jk-part="summary" className="m-0 text-[12.5px] leading-snug text-[color:var(--mute)]">
          {rich(view.summary, o)}
        </p>
      )}
      <ul aria-label={title} className="m-0 list-none p-0">
        {view.rows.slice(0, MAX_ROWS).map((r) => (
          <PromiseRow
            key={r.id}
            text={r.text}
            owner={r.owner}
            due={r.due === null ? null : formatDate(r.due, 'weekday', o)}
            status={r.status}
            stake={r.stake ? fmt(r.stake, o) : undefined}
            stakeLabel={r.stakeLabel === undefined ? undefined : rich(r.stakeLabel, o)}
            to={r.to}
            labels={labels.promise}
          />
        ))}
      </ul>
    </div>
  );
}
