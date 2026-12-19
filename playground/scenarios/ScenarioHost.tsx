import { useEffect } from 'react';
import { scenarioById } from './registry';

/** One scenario, full screen. An unknown id shows a plain message with a link back to the list. */
export function ScenarioHost({ id }: { id: string }) {
  const s = scenarioById(id);
  useEffect(() => {
    document.title = s ? `${s.title} · jody-kit playground` : 'jody-kit playground';
  }, [s]);
  if (!s)
    return (
      <p className="p-6 text-ink-2" data-pg="unknown-scenario">
        No scenario named {id}.{' '}
        <a className="underline" href="#/scenarios">
          See the list
        </a>
        .
      </p>
    );
  const { Component } = s;
  return (
    <div className="h-full" data-pg="scenario-host" data-pg-scenario-id={s.id} data-pg-kind={s.kind}>
      <Component />
    </div>
  );
}
