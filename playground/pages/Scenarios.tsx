// The scenario index: every scenario with its stable URL (#/s/<id>), kind and what it recreates. Open one full screen.
import { SCENARIOS } from '../scenarios/registry';
import { scenarioHref } from '../route';

export function Scenarios() {
  return (
    <section className="flex flex-col gap-4" data-pg="scenarios">
      <p className="max-w-prose text-[13px] text-ink-2">
        {SCENARIOS.length} scenarios, each a seeded fixture on its own URL. Add <code>?theme=dark</code>,{' '}
        <code>&amp;accent=orange</code> or <code>&amp;canvas=warm</code> after the id to change the look.
      </p>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
        {SCENARIOS.map((s) => (
          <li key={s.id} className="rounded-xl bg-paper p-3 ring-1 ring-[var(--pline)]">
            <a
              className="focus-ring text-[14px] font-semibold text-ink underline-offset-2 hover:underline"
              href={scenarioHref(s.id)}
              data-scenario={s.id}
            >
              {s.title}
            </a>
            <p className="mt-1 text-[12.5px] text-ink-2">{s.blurb}</p>
            <p className="mt-1 text-[11.5px] text-ink-3">
              {s.kind === 'board' ? 'Board' : 'Screen'} · recreates: {s.recreates} · <code>{scenarioHref(s.id)}</code>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
