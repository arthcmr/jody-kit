// "Exec cards": a persona board of the executive cards (JK-71) on the kit's FullBoard, with the `exec` item type passed
// in through `widgetOptions.extra` (it is not in the default registry, JK-70) and the cards' data from the fixtures
// through ExecHostProvider. Along the bottom: the person (eight executives and "Briefing"), the day (Monday to Friday)
// and the scenario (normal, empty, loading, error, edge). The choice lives in the URL hash, so a link opens a given
// person and day: #/exec/<person>/<day>/<scenario>. State lives here, never in the kit.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BoardRuntime } from 'jody-kit/board';
import { FullBoard } from 'jody-kit/board/full';
import { ExecHostProvider, PERSONA_IDS, execWidgets, type PersonaId } from 'jody-kit/exec';
import {
  EXEC_DAYS,
  EXEC_SCENARIOS,
  dayNow,
  execBoard,
  execBriefingBoard,
  execHost,
  execOf,
  type ExecDay,
  type ExecScenario,
} from 'jody-kit/fixtures/exec';
import { FIXED_TIME_ZONE } from 'jody-kit/fixtures';
import { Segmented } from 'jody-kit/primitives';

/** Who the board is for: one of the eight executives, or the chief executive's morning briefing. */
export type ExecView = PersonaId | 'briefing';
const VIEWS: readonly ExecView[] = ['briefing', ...PERSONA_IDS];

export interface ExecRoute {
  view: ExecView;
  day: ExecDay;
  scenario: ExecScenario;
}
const DEFAULT: ExecRoute = { view: 'cfo', day: 'thu', scenario: 'normal' };

/** Reads `#/exec/<person>/<day>/<scenario>` (each part optional; unknown parts fall back to the defaults). */
export function parseExecHash(hash: string): ExecRoute {
  const [path = ''] = hash.replace(/^#/, '').split('?');
  const [, view, day, scenario] = path.split('/').filter(Boolean);
  return {
    view: VIEWS.find((v) => v === view) ?? DEFAULT.view,
    day: EXEC_DAYS.find((d) => d === day) ?? DEFAULT.day,
    scenario: EXEC_SCENARIOS.find((s) => s === scenario) ?? DEFAULT.scenario,
  };
}

/** The hash for a person, day and scenario; keeps the look query (`?theme=dark`) of the current hash. */
export function execHref(r: ExecRoute, current = ''): string {
  const q = current.includes('?') ? `?${current.split('?')[1]}` : '';
  return `#/exec/${r.view}/${r.day}/${r.scenario}${q}`;
}

function useExecRoute(): [ExecRoute, (next: Partial<ExecRoute>) => void] {
  const [route, setRoute] = useState(() => parseExecHash(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parseExecHash(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((next: Partial<ExecRoute>) => {
    window.location.hash = execHref({ ...parseExecHash(window.location.hash), ...next }, window.location.hash);
  }, []);
  return [route, go];
}

const DAY_SHORT: Record<ExecDay, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri' };
const viewLabel = (v: ExecView) => (v === 'briefing' ? 'Briefing' : (execOf(v).role ?? v));

/** Fits a world box in the board's view, with a margin, at most at 100%. */
function fitBox(rt: BoardRuntime, b: { x: number; y: number; w: number; h: number }) {
  const v = rt.camera.viewport();
  const m = 32;
  const z = Math.max(rt.settings.minZoom, Math.min(1, (v.w - 2 * m) / b.w, (v.h - 2 * m) / b.h));
  rt.camera.set({ z, x: m + (v.w - 2 * m - b.w * z) / 2 - b.x * z, y: m - b.y * z });
}

export function ExecCards() {
  const [route, go] = useExecRoute();
  const { view, day, scenario } = route;
  const board = useMemo(
    () => (view === 'briefing' ? execBriefingBoard(day) : execBoard(view, day, { scenario })),
    [view, day, scenario],
  );
  const host = useMemo(() => execHost(day, scenario), [day, scenario]);
  const clock = useMemo(() => () => dayNow(day), [day]);
  const widgetOptions = useMemo(() => ({ extra: execWidgets }), []);
  const [rt, setRt] = useState<BoardRuntime | null>(null);
  const [section, setSection] = useState('');
  // the first card section (or the whole board) in view when the board opens
  const fitFirst = useCallback(
    (r: BoardRuntime) => {
      const target = board.regions[1] ?? board.regions[0];
      const all = board.items.filter((i) => i.type !== 'area');
      const box = target?.box ?? {
        x: Math.min(...all.map((i) => i.x)),
        y: Math.min(...all.map((i) => i.y)),
        w: Math.max(...all.map((i) => i.x + i.w)) - Math.min(...all.map((i) => i.x)),
        h: Math.max(...all.map((i) => i.y + i.h)) - Math.min(...all.map((i) => i.y)),
      };
      if (all.some((i) => i.type === 'exec')) fitBox(r, box);
      setSection(target?.id ?? '');
    },
    [board],
  );
  const onReady = useCallback(
    (r: BoardRuntime) => {
      setRt(r);
      requestAnimationFrame(() => fitFirst(r));
    },
    [fitFirst],
  );
  const jump = (id: string) => {
    setSection(id);
    const r = board.regions.find((x) => x.id === id);
    if (rt && r) fitBox(rt, r.box);
  };

  return (
    <section
      className="flex h-full min-h-[560px] flex-col gap-3"
      data-pg="exec"
      data-pg-exec-view={view}
      data-pg-exec-day={day}
    >
      <div className="flex items-baseline gap-3 text-[12.5px] text-ink-2">
        <strong className="text-[14px] text-ink" data-pg="exec-title">
          {board.title}
        </strong>
        <span>{board.blurb}</span>
        {board.regions.length > 1 && (
          <label className="ml-auto flex items-center gap-1.5">
            <span>Jump to</span>
            <select
              aria-label="Jump to section"
              data-pg-switch="exec-section"
              className="focus-ring h-7 rounded-md border border-line bg-paper px-1.5 text-xs text-ink"
              value={section}
              onChange={(e) => jump(e.target.value)}
            >
              {board.regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-[var(--canvas)] ring-1 ring-[var(--pline)]">
        <ExecHostProvider value={host}>
          <FullBoard
            key={`${view}-${day}-${scenario}`}
            items={board.items}
            widgetOptions={widgetOptions}
            now={clock}
            timeZone={FIXED_TIME_ZONE}
            locale="en-US"
            zoom
            onReady={onReady}
            aria-label={`${board.title}, ${day}`}
            style={{ position: 'absolute', inset: 0 }}
          />
        </ExecHostProvider>
      </div>
      <nav
        aria-label="Exec board"
        data-pg="exec-bar"
        className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-paper px-3 py-2 ring-1 ring-[var(--pline)]"
      >
        <Segmented
          aria-label="Person"
          size="sm"
          value={view}
          options={VIEWS.map((v) => ({ value: v, label: viewLabel(v) }))}
          onChange={(v) => go({ view: v })}
        />
        <Segmented
          aria-label="Day"
          size="sm"
          value={day}
          options={EXEC_DAYS.map((d) => ({ value: d, label: DAY_SHORT[d] }))}
          onChange={(d) => go({ day: d })}
        />
        <Segmented
          aria-label="Scenario"
          size="sm"
          value={scenario}
          options={EXEC_SCENARIOS.map((s) => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) }))}
          onChange={(s) => go({ scenario: s })}
        />
      </nav>
    </section>
  );
}
