import { useEffect, useState, type ReactNode } from 'react';
import { applyTheme, type Accent, type Canvas, type Theme } from 'jody-kit/tokens';
import { MasterBoard } from './pages/MasterBoard';
import { Scenarios } from './pages/Scenarios';
import { Gallery } from './pages/Gallery';
import { TwoBoards } from './pages/TwoBoards';
import { ExecCards } from './pages/ExecCards';
import { ScenarioHost } from './scenarios/ScenarioHost';
import { pageHref, useRoute, type PageId } from './route';

// The playground's own view switch: the URL hash (see route.ts); the kit has no router.
export type { PageId } from './route';
type Device = 'desktop' | 'tablet' | 'phone';

/** What the full-bleed master board gets from the shell: the page switch, theme and accent. */
export interface ShellControls {
  pages: readonly { id: PageId; label: string }[];
  setPage: (id: PageId) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  accent: Accent;
  setAccent: (a: Accent) => void;
}

const PAGES: { id: PageId; label: string; render: () => ReactNode }[] = [
  { id: 'master', label: 'Master board', render: () => null },
  { id: 'scenarios', label: 'Scenarios', render: () => <Scenarios /> },
  { id: 'gallery', label: 'Gallery', render: () => <Gallery /> },
  { id: 'two-boards', label: 'Two boards', render: () => <TwoBoards /> },
  { id: 'exec', label: 'Exec cards', render: () => <ExecCards /> },
];
const DEVICES: Record<Device, { w: number; h: number } | null> = {
  desktop: null,
  tablet: { w: 834, h: 1194 },
  phone: { w: 390, h: 844 },
};

function Switch<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-ink-2">
      <span>{label}</span>
      <select
        aria-label={label}
        data-pg-switch={label.toLowerCase().replace(/\s+/g, '-')}
        className="focus-ring h-7 rounded-md border border-line bg-paper px-1.5 text-xs text-ink"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Shell() {
  const { route, look } = useRoute();
  const page: PageId = route.kind === 'page' ? route.page : 'scenarios';
  const setPage = (id: PageId) => {
    window.location.hash = pageHref(id);
  };
  const [theme, setTheme] = useState<Theme>(look.theme ?? 'light');
  const [accent, setAccent] = useState<Accent>(look.accent ?? 'blue');
  const [canvas, setCanvas] = useState<Canvas>(look.canvas ?? 'default');
  const [device, setDevice] = useState<Device>('desktop');
  const [motion, setMotion] = useState<'full' | 'reduced'>(look.reduced ? 'reduced' : 'full');

  // a link that carries a look (#/s/working?theme=dark) wins over the switches when the hash changes
  useEffect(() => {
    if (look.theme) setTheme(look.theme);
    if (look.accent) setAccent(look.accent);
    if (look.canvas) setCanvas(look.canvas);
    if (look.reduced) setMotion('reduced');
  }, [look]);

  useEffect(() => {
    applyTheme(theme, { accent, canvas });
    document.documentElement.dataset.reducedMotion = motion === 'reduced' ? 'true' : 'false';
  }, [theme, accent, canvas, motion]);

  // one scenario, full screen, nothing of the playground around it
  if (route.kind === 'scenario') return <ScenarioHost id={route.id} />;

  const current = PAGES.find((p) => p.id === page) ?? PAGES[0]!;
  const frame = DEVICES[device];

  // the master board is full-bleed with its own chrome (it collapses on small screens)
  if (page === 'master')
    return (
      <div className="h-full" data-pg="shell" data-pg-page="master">
        <MasterBoard shell={{ pages: PAGES, setPage, theme, setTheme, accent, setAccent }} />
      </div>
    );

  return (
    <div className="flex h-full" data-pg="shell">
      <nav aria-label="Playground" className="flex w-48 shrink-0 flex-col gap-1 border-r border-line bg-paper p-3">
        <div className="mb-3 px-2 text-[15px] font-semibold text-ink">jody-kit</div>
        {PAGES.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-current={p.id === page ? 'page' : undefined}
            onClick={() => setPage(p.id)}
            className={`focus-ring rounded-md px-2 py-1.5 text-left text-sm ${p.id === page ? 'bg-paper-3 font-semibold text-ink' : 'text-ink-2 hover:bg-paper-2'}`}
          >
            {p.label}
          </button>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-4 border-b border-line bg-paper px-4 py-2" data-pg="topbar">
          <h1 className="mr-auto text-sm font-semibold text-ink">{current.label}</h1>
          <Switch label="Theme" value={theme} options={['light', 'dark'] as const} onChange={setTheme} />
          <Switch label="Accent" value={accent} options={['blue', 'orange'] as const} onChange={setAccent} />
          <Switch label="Canvas" value={canvas} options={['default', 'warm'] as const} onChange={setCanvas} />
          <Switch
            label="Device"
            value={device}
            options={['desktop', 'tablet', 'phone'] as const}
            onChange={setDevice}
          />
          <Switch label="Motion" value={motion} options={['full', 'reduced'] as const} onChange={setMotion} />
        </header>
        <main className="min-h-0 flex-1 overflow-auto p-4" data-pg-page={page}>
          {frame ? (
            <div
              data-pg="device-frame"
              className="mx-auto overflow-auto rounded-[28px] border border-line bg-paper-2 shadow-pop"
              style={{ width: frame.w, height: frame.h }}
            >
              {current.render()}
            </div>
          ) : (
            current.render()
          )}
        </main>
      </div>
    </div>
  );
}
