// Widget recipe types and a pure validator for jody-app shared/schema/recipe.schema.json (no schema library).

/** The 12 renderer names a recipe can ask for (recipe.schema.json:11). */
export const RENDERER_NAMES = [
  'list',
  'timeline',
  'meetings',
  'inbox',
  'files',
  'brief',
  'checklist',
  'kpi',
  'progress',
  'note',
  'links',
  'table',
] as const;
export type RendererName = (typeof RENDERER_NAMES)[number];

export const AI_TIERS = ['planner', 'workhorse', 'classifier', 'judge'] as const;
export type AiTier = (typeof AI_TIERS)[number];

export const RECIPE_NEEDS = ['gdrive', 'gcal', 'gmail', 'page'] as const;
export type RecipeNeed = (typeof RECIPE_NEEDS)[number];

/**
 * The words a recipe can be tagged with so Jody's mind can match it to a moment (jody-mind `WIDGET_TAGS`): kinds of
 * matter, then rhythms, then kinds of content.
 */
export const RECIPE_TAGS = [
  'customer',
  'deal',
  'hiring',
  'board_meeting',
  'fundraise',
  'launch',
  'incident',
  'people',
  'daily',
  'weekly',
  'meeting_prep',
  'follow_up',
  'first_week',
  'calendar',
  'mail',
  'files',
  'tasks',
  'goals',
  'metrics',
  'links',
] as const;
export type RecipeTag = (typeof RECIPE_TAGS)[number];

/** A tool call the recipe reads from. */
export interface RecipeSource {
  tool: string;
  args?: Record<string, unknown>;
}

/** When the widget refreshes. */
export interface RecipeRefresh {
  /** Refresh on open when the data is older than this many minutes (at least 1). */
  on_open_after_min?: number;
  cron?: string;
  on_events?: string[];
}

/** The optional model step. */
export interface RecipeAi {
  tier: AiTier;
  /** Up to 2000 characters. */
  instructions: string;
  contract_key?: string;
}

/** A widget recipe (BUILD_CONTRACTS §8). */
export interface WidgetRecipe {
  /** `^[a-z0-9_]{1,40}$`. */
  key: string;
  /** Up to 60 characters; the widget's title. */
  name: string;
  /** Up to 240 characters. */
  description?: string;
  renderer: RendererName;
  /** Up to 6. */
  sources: RecipeSource[];
  refresh: RecipeRefresh;
  ai?: RecipeAi;
  /** Copy for the disconnected and empty states. */
  empty: { disconnected: string; empty: string };
  default_size: { w: number; h: number } & Record<string, unknown>;
  needs?: RecipeNeed[];
  /** When the widget earns its place, in plain words. Up to 160 characters. Read by Jody's mind. */
  use_when?: string;
  /** What it shows, in a few words. Up to 100 characters. */
  shows?: string;
  /** Up to 8 of `RECIPE_TAGS`. */
  tags?: RecipeTag[];
  /** At most one of these on a board. Absent means true. */
  singleton?: boolean;
  /** A JSON Schema for the data Jody's mind may set on a refresh. Absent means it may not. */
  accepts?: Record<string, unknown>;
  /** A JSON Schema for the parameters an add may pass. Absent means none. */
  params?: Record<string, unknown>;
}

/** One validation problem, with a JSON-pointer-like path ("/sources/0/tool"). */
export interface RecipeError {
  path: string;
  message: string;
}

export type RecipeResult =
  { ok: true; recipe: WidgetRecipe; errors: [] } | { ok: false; recipe?: undefined; errors: RecipeError[] };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const TOP = [
  'key',
  'name',
  'description',
  'renderer',
  'sources',
  'refresh',
  'ai',
  'empty',
  'default_size',
  'needs',
  'use_when',
  'shows',
  'tags',
  'singleton',
  'accepts',
  'params',
];
const REQUIRED = ['key', 'name', 'renderer', 'sources', 'refresh', 'empty', 'default_size'];

/**
 * Checks a value against the recipe schema: required fields, types, enums, lengths, the key pattern, the source and
 * need limits, and no extra fields where the schema forbids them. Pure; returns the typed recipe or every error.
 */
export function validateRecipe(input: unknown): RecipeResult {
  const errors: RecipeError[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });
  if (!isObj(input)) return { ok: false, errors: [{ path: '', message: 'must be an object' }] };
  const r = input;
  const extra = (o: Record<string, unknown>, allowed: string[], path: string) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) err(`${path}/${k}`, 'is not allowed');
  };
  const str = (v: unknown, path: string, max?: number) => {
    if (typeof v !== 'string') return void err(path, 'must be a string');
    if (max !== undefined && v.length > max) err(path, `must be at most ${max} characters`);
  };

  extra(r, TOP, '');
  for (const k of REQUIRED) if (!(k in r)) err(`/${k}`, 'is required');

  if ('key' in r) {
    str(r.key, '/key');
    if (typeof r.key === 'string' && !/^[a-z0-9_]{1,40}$/.test(r.key)) err('/key', 'must match ^[a-z0-9_]{1,40}$');
  }
  if ('name' in r) str(r.name, '/name', 60);
  if ('description' in r) str(r.description, '/description', 240);
  if ('renderer' in r && !(RENDERER_NAMES as readonly unknown[]).includes(r.renderer))
    err('/renderer', `must be one of ${RENDERER_NAMES.join(', ')}`);

  if ('sources' in r) {
    if (!Array.isArray(r.sources)) err('/sources', 'must be an array');
    else {
      if (r.sources.length > 6) err('/sources', 'must have at most 6 items');
      r.sources.forEach((s, i) => {
        const p = `/sources/${i}`;
        if (!isObj(s)) return void err(p, 'must be an object');
        extra(s, ['tool', 'args'], p);
        if (!('tool' in s)) err(`${p}/tool`, 'is required');
        else str(s.tool, `${p}/tool`);
        if ('args' in s && !isObj(s.args)) err(`${p}/args`, 'must be an object');
      });
    }
  }

  if ('refresh' in r) {
    const f = r.refresh;
    if (!isObj(f)) err('/refresh', 'must be an object');
    else {
      extra(f, ['on_open_after_min', 'cron', 'on_events'], '/refresh');
      if ('on_open_after_min' in f) {
        if (!isNum(f.on_open_after_min)) err('/refresh/on_open_after_min', 'must be a number');
        else if (f.on_open_after_min < 1) err('/refresh/on_open_after_min', 'must be at least 1');
      }
      if ('cron' in f) str(f.cron, '/refresh/cron');
      if ('on_events' in f) {
        if (!Array.isArray(f.on_events)) err('/refresh/on_events', 'must be an array');
        else f.on_events.forEach((e, i) => str(e, `/refresh/on_events/${i}`));
      }
    }
  }

  if ('ai' in r) {
    const a = r.ai;
    if (!isObj(a)) err('/ai', 'must be an object');
    else {
      extra(a, ['tier', 'instructions', 'contract_key'], '/ai');
      if (!('tier' in a)) err('/ai/tier', 'is required');
      else if (!(AI_TIERS as readonly unknown[]).includes(a.tier))
        err('/ai/tier', `must be one of ${AI_TIERS.join(', ')}`);
      if (!('instructions' in a)) err('/ai/instructions', 'is required');
      else str(a.instructions, '/ai/instructions', 2000);
      if ('contract_key' in a) str(a.contract_key, '/ai/contract_key');
    }
  }

  if ('empty' in r) {
    const e = r.empty;
    if (!isObj(e)) err('/empty', 'must be an object');
    else {
      extra(e, ['disconnected', 'empty'], '/empty');
      for (const k of ['disconnected', 'empty']) {
        if (!(k in e)) err(`/empty/${k}`, 'is required');
        else str(e[k], `/empty/${k}`);
      }
    }
  }

  if ('default_size' in r) {
    const d = r.default_size;
    if (!isObj(d)) err('/default_size', 'must be an object');
    else
      for (const k of ['w', 'h']) {
        if (!(k in d)) err(`/default_size/${k}`, 'is required');
        else if (!isNum(d[k])) err(`/default_size/${k}`, 'must be a number');
      }
  }

  if ('needs' in r) {
    if (!Array.isArray(r.needs)) err('/needs', 'must be an array');
    else
      r.needs.forEach((n, i) => {
        if (!(RECIPE_NEEDS as readonly unknown[]).includes(n))
          err(`/needs/${i}`, `must be one of ${RECIPE_NEEDS.join(', ')}`);
      });
  }

  if ('use_when' in r) str(r.use_when, '/use_when', 160);
  if ('shows' in r) str(r.shows, '/shows', 100);
  if ('tags' in r) {
    if (!Array.isArray(r.tags)) err('/tags', 'must be an array');
    else {
      if (r.tags.length > 8) err('/tags', 'must have at most 8 items');
      r.tags.forEach((t, i) => {
        if (!(RECIPE_TAGS as readonly unknown[]).includes(t))
          err(`/tags/${i}`, `must be one of ${RECIPE_TAGS.join(', ')}`);
      });
    }
  }
  if ('singleton' in r && typeof r.singleton !== 'boolean') err('/singleton', 'must be a boolean');
  for (const k of ['accepts', 'params']) if (k in r && !isObj(r[k])) err(`/${k}`, 'must be an object');

  return errors.length ? { ok: false, errors } : { ok: true, recipe: r as unknown as WidgetRecipe, errors: [] };
}

/** True for a known renderer name. */
export const isRendererName = (name: unknown): name is RendererName =>
  (RENDERER_NAMES as readonly unknown[]).includes(name);
