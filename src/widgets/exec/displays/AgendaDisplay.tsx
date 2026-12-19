import { formatDate } from '../../../charts';
import { Avatar } from '../../../primitives/Avatar';
import { fmt, fmtFull, rich } from '../format';
import { TONE_SOLID } from '../tone';
import { MAX_ROWS, type ExecDisplayProps } from './shared';

/** `agenda`: items grouped under headings, usually days. Today's block is marked; an empty block says so. */
export function AgendaDisplay({ view, title, locale, timeZone, labels }: ExecDisplayProps<'agenda'>) {
  const o = { locale, timeZone };
  return (
    <ol data-jk="exec-agenda" aria-label={title} className="m-0 flex min-w-0 list-none flex-col gap-2.5 p-0">
      {view.blocks.slice(0, MAX_ROWS).map((b) => (
        <li key={b.id} data-jk-part="block" data-today={b.today ? '' : undefined} className="min-w-0">
          <div className="mb-1 flex items-center gap-2 text-[12px]">
            <span className={b.today ? 'font-semibold text-ink' : 'font-medium text-[color:var(--mute)]'}>
              {b.label ?? formatDate(b.at, 'weekday', o)}
            </span>
            {b.today && (
              <span className="rounded-full bg-acc-soft px-1.5 py-[2px] text-[11px] font-semibold capitalize leading-none text-acc-ink">
                {labels.today}
              </span>
            )}
          </div>
          {b.items.length === 0 ? (
            <p className="m-0 text-[12.5px] text-[color:var(--mute)]">{labels.nothing}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {b.items.map((it) => (
                <li
                  key={it.id}
                  className="flex min-w-0 items-center gap-2 rounded-[9px] bg-[color:var(--panel2)] px-2.5 py-1.5"
                >
                  {it.who ? (
                    <Avatar name={it.who.name} src={it.who.avatar} size="xs" className="!h-5 !w-5 !text-[9px]" />
                  ) : (
                    <i
                      aria-hidden
                      className="block h-[7px] w-[7px] flex-none rounded-full"
                      style={{ background: TONE_SOLID[it.tone ?? 'neutral'] }}
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-ink" title={it.title}>
                      {it.title}
                    </span>
                    {it.sub !== undefined && (
                      <span className="block truncate text-[11.5px] text-[color:var(--mute)]" title={rich(it.sub, o)}>
                        {rich(it.sub, o)}
                      </span>
                    )}
                  </span>
                  {it.value && (
                    <b
                      className="flex-none text-[13px] font-semibold tabular-nums text-ink"
                      title={fmtFull(it.value, o)}
                    >
                      {fmt(it.value, o)}
                    </b>
                  )}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
