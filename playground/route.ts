// The playground's tiny hash router (the kit has none). Every page and every scenario has a stable URL:
//   #/master  #/scenarios  #/gallery  #/two-boards       the playground's own pages
//   #/exec/<person>/<day>/<scenario>                       the executive cards' persona boards (pages/ExecCards.tsx)
//   #/s/<scenario-id>                                      one scenario, full screen, no playground chrome
// Appearance can ride along as a query inside the hash: #/s/working?theme=dark&accent=orange&canvas=warm&motion=reduced
import { useEffect, useState } from 'react';
import type { Accent, Canvas, Theme } from 'jody-kit/tokens';

export type PageId = 'master' | 'scenarios' | 'gallery' | 'two-boards' | 'exec';
export const PAGE_IDS: readonly PageId[] = ['master', 'scenarios', 'gallery', 'two-boards', 'exec'];

export type Route = { kind: 'page'; page: PageId } | { kind: 'scenario'; id: string };

export interface Look {
  theme?: Theme;
  accent?: Accent;
  canvas?: Canvas;
  reduced?: boolean;
}

export interface Parsed {
  route: Route;
  look: Look;
}

/** Parses `#/s/working?theme=dark` (a leading `#` is optional). Unknown hashes open the master board. */
export function parseHash(hash: string): Parsed {
  const raw = hash.replace(/^#/, '');
  const [path = '', query = ''] = raw.split('?');
  const q = new URLSearchParams(query);
  const look: Look = {};
  const theme = q.get('theme');
  if (theme === 'light' || theme === 'dark') look.theme = theme;
  const accent = q.get('accent');
  if (accent === 'blue' || accent === 'orange') look.accent = accent;
  const canvas = q.get('canvas');
  if (canvas === 'default' || canvas === 'warm') look.canvas = canvas;
  if (q.get('motion') === 'reduced') look.reduced = true;
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 's' && parts[1]) return { route: { kind: 'scenario', id: parts[1] }, look };
  const page = PAGE_IDS.find((p) => p === parts[0]);
  return { route: { kind: 'page', page: page ?? 'master' }, look };
}

/** The hash for a scenario, with an optional look. */
export function scenarioHref(id: string, look: Look = {}): string {
  const q = new URLSearchParams();
  if (look.theme) q.set('theme', look.theme);
  if (look.accent) q.set('accent', look.accent);
  if (look.canvas) q.set('canvas', look.canvas);
  if (look.reduced) q.set('motion', 'reduced');
  const s = q.toString();
  return `#/s/${id}${s ? `?${s}` : ''}`;
}

export const pageHref = (page: PageId): string => `#/${page}`;

/** The current route, following hash changes. */
export function useRoute(): Parsed {
  const [parsed, setParsed] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => setParsed(parseHash(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parsed;
}
