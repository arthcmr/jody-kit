// The design library's values (jody-app lib/designVars.js, D-86): corner radii, inner light, padding, the bottom fade on
// scrolling card content, text sizes, the drop shadow, what cards show at rest and on hover, and the size each component
// starts at. Pure: no storage and no listeners. Persisting the values (jody-app keeps them in localStorage under
// `jody.design.v1`) is the caller's job; `applyDesignVars` only writes CSS variables and data attributes on the element given.

/** Key jody-app stores the values under. Exported so an app can keep reading what is already saved. */
export const DESIGN_KEY = 'jody.design.v1';

/** A starting size for a component, board units. */
export interface ComponentSize {
  /** Width. */
  w: number;
  /** Height. */
  h: number;
}

/** The design library's values. Text sizes are % of each role's sizes. */
export interface DesignValues {
  /** Card corner radius, px (`--rad-card`). */ radCard: number;
  /** Small cards inside cards, px (`--rad-small`). */ radSmall: number;
  /** Templates, Links, calendar, sections, px (`--rad-zone`). */ radZone: number;
  /** Stickies, px (`--rad-sticky`). */ radSticky: number;
  /** Toolbars, top bar, side panels, px (`--rad-chrome`). */ radChrome: number;
  /** Menus, px (`--rad-pop`). */ radPop: number;
  /** Inner light strength, % (`--card-in-op`). */ cardIn: number;
  /** Card padding, px (`--card-pad`). */ cardPad: number;
  /** Fade the bottom of scrolling card content. */ fadeOn: boolean;
  /** Height of that fade, px (`--fade-h`). */ fadeH: number;
  /** Small text role, % (`--ts-small`). */ tsSmall: number;
  /** Body text role, % (`--ts-body`). */ tsBody: number;
  /** Title text role, % (`--ts-title`). */ tsTitle: number;
  /** Display text role, % (`--ts-display`). */ tsDisplay: number;
  /** Sticky text, % (`--ts-sticky`). */ tsSticky: number;
  /** Drop shadow offset y, px (`--sh-y`). */ shY: number;
  /** Drop shadow blur, px (`--sh-blur`). */ shBlur: number;
  /** Drop shadow alpha, % (`--sh-a`). */ shA: number;
  /** Cards show their stroke at rest. */ restStroke: boolean;
  /** Cards show the drop shadow at rest. */ restShadow: boolean;
  /** Cards show the inner light at rest. */ restInner: boolean;
  /** Cards show the stroke on hover. */ hovStroke: boolean;
  /** Cards show the drop shadow on hover. */ hovShadow: boolean;
  /** Cards show the inner light on hover. */ hovInner: boolean;
  /** Outline width of a card inside a card on hover, px (`--in-outline`). */ inOutline: number;
  /** Growth of a card inside a card on hover, % (`--in-scale` = 1 + n/100). */ inScale: number;
  /** Tilt of a card inside a card on hover, degrees (`--in-tilt`, may be negative). */ inTilt: number;
  /** Show the link hint. */ linkHint: boolean;
  /** Link hint size, % of the Figma frame (`--hint-k`). */ hintSize: number;
  /** Starting size per component key (see `BUILTIN_SIZES`). */ sizes: Record<string, ComponentSize>;
}

/** The built-in look (matches tokens.css). */
export const DESIGN_DEF: DesignValues = {
  radCard: 28,
  radSmall: 20,
  radZone: 32,
  radSticky: 16,
  radChrome: 20,
  radPop: 18,
  cardIn: 100,
  cardPad: 20,
  fadeOn: true,
  fadeH: 40,
  tsSmall: 100,
  tsBody: 100,
  tsTitle: 100,
  tsDisplay: 100,
  tsSticky: 100,
  shY: 12,
  shBlur: 32,
  shA: 6,
  restStroke: true,
  restShadow: false,
  restInner: false,
  hovStroke: false,
  hovShadow: true,
  hovInner: true,
  inOutline: 1.5,
  inScale: 2,
  inTilt: -0.5,
  linkHint: true,
  hintSize: 60,
  sizes: {},
};

/** Fields that may be below zero. */
const SIGNED: ReadonlySet<string> = new Set(['inTilt']);

/** A component's built-in starting size and display name. */
export interface BuiltinSize extends ComponentSize {
  /** Name shown in the Design area. */
  name: string;
}

/**
 * The size each component starts at when it is added, before you change it. A component added at exactly this size starts
 * at your size instead (Design area, Sizes); anything else (a pasted, imported or drawn one) keeps its own.
 */
export const BUILTIN_SIZES: Record<string, BuiltinSize> = {
  sticky: { name: 'Sticky', w: 160, h: 112 },
  prompt: { name: 'Text', w: 460, h: 360 },
  doc: { name: 'Document', w: 440, h: 560 },
  link: { name: 'Link card', w: 300, h: 330 },
  linkset: { name: 'Links', w: 988, h: 780 },
  area: { name: 'Section', w: 960, h: 640 },
  testcard: { name: '3 things need you', w: 340, h: 440 },
  conn: { name: 'Connector card', w: 380, h: 300 },
  slack: { name: 'Slack mentions', w: 360, h: 260 },
  widget: { name: 'Widget', w: 360, h: 300 },
};

const num = (v: unknown, d: number): number => (typeof v === 'number' && isFinite(v) ? v : d);

/** A full, safe set of values from anything (a file, a preset, storage). Unknown keys are dropped, bad values fall back to the default. Pure. */
export function cleanDesign(raw?: unknown): DesignValues {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, d] of Object.entries(DESIGN_DEF)) {
    if (k === 'sizes') continue;
    out[k] =
      typeof d === 'boolean'
        ? typeof r[k] === 'boolean'
          ? r[k]
          : d
        : SIGNED.has(k)
          ? num(r[k], d as number)
          : Math.max(0, num(r[k], d as number));
  }
  const sizes: Record<string, ComponentSize> = {};
  if (r.sizes && typeof r.sizes === 'object') {
    for (const [k, v] of Object.entries(r.sizes as Record<string, unknown>)) {
      if (!/^[a-z][a-z0-9:-]{0,40}$/i.test(k) || !v || typeof v !== 'object') continue;
      const w = Math.round(num((v as ComponentSize).w, 0));
      const h = Math.round(num((v as ComponentSize).h, 0));
      if (w >= 24 && h >= 24 && w <= 4000 && h <= 4000) sizes[k] = { w, h };
    }
  }
  out.sizes = sizes;
  return out as unknown as DesignValues;
}

/** Name `clean` had in jody-app. */
export const clean = cleanDesign;

/**
 * Sets the CSS variables and data attributes the looks read (`--rad-*`, `--card-*`, `--ts-*`, `--sh-*`, `--in-*`, `--fade-h`,
 * `--hint-k`, `data-fade`, `data-rest`, `data-hover`, `data-linkhint`) on `target`, normally `document.documentElement`.
 * Does not read or write storage.
 */
export function applyDesignVars(target: HTMLElement, values: DesignValues = DESIGN_DEF): void {
  const d = values;
  const s = target.style;
  const px = (k: string, v: number) => s.setProperty(k, `${v}px`);
  px('--rad-card', d.radCard);
  px('--rad-small', d.radSmall);
  px('--rad-zone', d.radZone);
  px('--rad-sticky', d.radSticky);
  px('--rad-chrome', d.radChrome);
  px('--rad-pop', d.radPop);
  px('--card-pad', d.cardPad);
  px('--fade-h', d.fadeOn ? d.fadeH : 0);
  s.setProperty('--card-in-op', String(d.cardIn / 100));
  const scales: Array<[string, number]> = [
    ['--ts-small', d.tsSmall],
    ['--ts-body', d.tsBody],
    ['--ts-title', d.tsTitle],
    ['--ts-display', d.tsDisplay],
    ['--ts-sticky', d.tsSticky],
  ];
  for (const [k, v] of scales) s.setProperty(k, String(v / 100));
  target.dataset.fade = d.fadeOn ? 'on' : 'off';
  px('--sh-y', d.shY);
  px('--sh-blur', d.shBlur);
  s.setProperty('--sh-a', String(d.shA / 100));
  px('--in-outline', d.inOutline);
  s.setProperty('--in-scale', String(1 + d.inScale / 100));
  s.setProperty('--in-tilt', `${d.inTilt}deg`);
  target.dataset.rest = [d.restStroke && 'stroke', d.restShadow && 'shadow', d.restInner && 'inner']
    .filter(Boolean)
    .join(' ');
  target.dataset.hover = [d.hovStroke && 'stroke', d.hovShadow && 'shadow', d.hovInner && 'inner']
    .filter(Boolean)
    .join(' ');
  target.dataset.linkhint = d.linkHint ? 'on' : 'off';
  s.setProperty('--hint-k', String(d.hintSize / 100));
}

/** The size a component of `key` starts at: yours (from `values.sizes`), or the built-in one, or null. */
export function sizeOf(
  key: string,
  values: Pick<DesignValues, 'sizes'> = DESIGN_DEF,
  fallback: ComponentSize | undefined = BUILTIN_SIZES[key],
): ComponentSize | null {
  return values.sizes[key] ?? (fallback ? { w: fallback.w, h: fallback.h } : null);
}

/** The parts of a board item `sizeHook` reads. */
export interface SizedItem {
  /** Component type key. */ type: string;
  /** Width. */ w?: number;
  /** Height. */ h?: number;
  /** Set for a step of a task (keeps its size). */ stepOf?: string;
  /** Set for a member of a set (keeps its size). */ inSet?: string;
  /** `'small'` for small stickies. */ size?: string;
  /** Link cards only; a link that is not a card keeps its size. */ card?: boolean;
}

/**
 * For the board store: a new item added at exactly its built-in size takes your size. Returns the new size or null.
 * Steps, linked copies, set members and links that are not cards keep theirs.
 */
export function sizeHook(
  it: SizedItem | null | undefined,
  values: Pick<DesignValues, 'sizes'> = DESIGN_DEF,
): ComponentSize | null {
  if (!it || it.stepOf || it.inSet || it.size === 'small') return null;
  if (it.type === 'link' && !it.card) return null;
  const b = BUILTIN_SIZES[it.type];
  const mine = values.sizes[it.type];
  if (!b || !mine || it.w !== b.w || it.h !== b.h) return null;
  return mine.w === b.w && mine.h === b.h ? null : { w: mine.w, h: mine.h };
}
