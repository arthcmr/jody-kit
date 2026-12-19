import { fmt, fmtValue, rich } from '../format';
import { PersonPulseRow } from '../parts/PersonPulseRow';
import { MAX_ROWS, type ExecDisplayProps } from './shared';

const DAY = 86_400_000;

/** `people`: one row per person with chips, a last-contact age and an optional value. */
export function PeopleDisplay({ view, title, now, locale, timeZone, labels }: ExecDisplayProps<'people'>) {
  const o = { locale, timeZone };
  const age = (t: number | null | undefined): string | undefined => {
    if (t === null || t === undefined || !Number.isFinite(t)) return undefined;
    const d = Math.floor(Math.max(0, now - t) / DAY);
    return d < 1 ? labels.today : labels.ago(fmtValue(d, 'days', null, o));
  };
  return (
    <ul data-jk="exec-people" aria-label={title} className="m-0 min-w-0 list-none p-0">
      {view.rows.slice(0, MAX_ROWS).map((r) => (
        <PersonPulseRow
          key={r.who.id}
          who={r.who}
          chips={r.chips.map((c) => ({ label: rich(c.label, o), tone: c.tone }))}
          value={r.value ? fmt(r.value, o) : undefined}
          last={age(r.lastAt)}
          note={r.note === undefined ? undefined : rich(r.note, o)}
          tone={r.tone}
          toneLabel={r.tone && r.tone !== 'neutral' ? labels.tone[r.tone] : undefined}
        />
      ))}
    </ul>
  );
}
