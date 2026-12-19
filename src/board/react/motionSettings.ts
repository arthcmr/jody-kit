// The pan inertia (D-109, D-112, D-116) and edge pan (D-117, A5) settings as the core's glide math wants them, read
// from the flat `settings.look` bag (same key names as the app's lab store; easings are flattened to CSS strings).
import type { EdgePanSettings, GlideSettings } from '../core/geometry';
import { DEFAULT_LOOK } from '../core/model/settings';

type Look = Readonly<Record<string, number | string | boolean>>;

const num = (look: Look, k: string): number => {
  const v = Number(look[k]);
  return Number.isFinite(v) ? v : Number(DEFAULT_LOOK[k]);
};
const str = (look: Look, k: string): string => String(look[k] ?? DEFAULT_LOOK[k] ?? '');
const on = (look: Look, k: string): boolean => (look[k] ?? DEFAULT_LOOK[k]) !== false;

/** The four control points of `cubic-bezier(a, b, c, d)` (or '0.1, 0.2, 0.3, 1'), or null. */
export function parseBezier(v: unknown): number[] | null {
  if (Array.isArray(v)) return v.length === 4 && v.every((n) => Number.isFinite(+n)) ? v.map(Number) : null;
  if (typeof v !== 'string') return null;
  const m = /([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)/.exec(v);
  if (!m) return null;
  const out = m.slice(1, 5).map(Number);
  return out.every(Number.isFinite) ? out : null;
}

/** Glide settings from `settings.look`. */
export function glideSettingsOf(look: Look): GlideSettings {
  return {
    panInertia: on(look, 'panInertia'),
    panGlide: num(look, 'panGlide'),
    panInertiaMax: num(look, 'panInertiaMax'),
    panInertiaMin: num(look, 'panInertiaMin'),
    piCurve: str(look, 'piCurve'),
    piBoost: num(look, 'piBoost'),
    piDur: num(look, 'piDur'),
    piEase: parseBezier(look.piEase) ?? parseBezier(DEFAULT_LOOK.piEase) ?? [0.15, 0.85, 0.25, 1],
    piWindow: num(look, 'piWindow'),
    piHold: num(look, 'piHold'),
    piStop: num(look, 'piStop'),
    piAxis: num(look, 'piAxis'),
    piEdge: str(look, 'piEdge'),
  };
}

/** Edge pan settings from `settings.look`. */
export function edgePanSettingsOf(look: Look): EdgePanSettings {
  return {
    dragEdge: on(look, 'dragEdge'),
    deZone: num(look, 'deZone'),
    deMin: num(look, 'deMin'),
    deMax: num(look, 'deMax'),
    deRamp: num(look, 'deRamp'),
    deCurve: num(look, 'deCurve'),
  };
}
