// The legacy codec (docs/04 section 5.3): jody-app's flat item records <-> the kit's Item. Pure and lossless except
// for `rot`: toLegacyItem(fromLegacyItem(x)) deep-equals x without its `rot` for every jody-app item type.
//
// Relations become first-class fields:
//   parent  <- stepOf + order (steps), inSet + setAt (Links members), archivedIn + archivedAt (archive), sticker
//              `parent`, and on a whole board, the template frame cell a card's middle is in (+ cellFree -> free)
//   glue    <- glue { g, ax: 'x' | 'y', cross?: side } (ax becomes 'row' | 'col', cross becomes true)
//   dock    <- pdock { side, col, row } + dockW + dockH (+ viewBeforeDock -> prevView)
//   fold    <- collapsed (widgets) or labFold (cards)
//   tab     <- inTab (members), tabs + tab (hosts; their list stays in data, `fromLegacyBoard` fills member indices)
//   sized   <- hSet, wSet (numbers stay in data too, as the set size)
//   x y w h locked born by (user <-> you) as is
//   rot     is dropped: nothing rotates (owner decision C1, jody-app D-94); it is neither read nor written
// Everything else, and any of the above whose value does not fit the kit field, stays in `data` under its own name.
// What cannot be rebuilt from the kit fields (a missing w, which fold key, a cross side) is kept in `data.__compat`.

import type { Item, ParentRef } from '../core/types';

/** A jody-app item record: flat fields, as stored. */
export type LegacyItem = { id: string; type: string } & Record<string, unknown>;

/** Every item type jody-app stores (research 03 section 2). */
export const LEGACY_TYPES = [
  'sticky',
  'text',
  'matrix',
  'archive',
  'stroke',
  'sticker',
  'frame',
  'linkset',
  'area',
  'edge',
  'section',
  'table',
  'viz',
  'calendar',
  'doc',
  'media',
  'prompt',
  'player',
  'web',
  'testcard',
  'widget',
  'note',
  'result',
  'link',
  'image',
  'voice',
  'slack',
  'conn',
  'pagethumb',
] as const;
export type LegacyType = (typeof LEGACY_TYPES)[number];

/** The `data` key holding what the codec needs to write an item back exactly. */
export const COMPAT_KEY = '__compat';

type ParentKey = 'parent' | 'stepOf' | 'inSet' | 'archivedIn' | 'cell';
interface CompatMeta {
  /** Keys the legacy record did not have (x, y, w, h, pdock.col, pdock.row, glue.ax). */
  absent?: string[];
  /** The dock width used when the record had no numeric dockW (not written back while unchanged). */
  dockWDefault?: number;
  parentKey?: ParentKey;
  foldKey?: 'collapsed' | 'labFold';
  glueAx?: unknown;
  glueCross?: unknown;
  by?: string;
}

const ORDER_KEY: Record<Exclude<ParentKey, 'parent' | 'cell'>, string> = {
  stepOf: 'order',
  inSet: 'setAt',
  archivedIn: 'archivedAt',
};
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

const defaultFoldKey = (type: string): 'collapsed' | 'labFold' => (type === 'widget' ? 'collapsed' : 'labFold');
const otherFoldKey = (k: 'collapsed' | 'labFold') => (k === 'collapsed' ? 'labFold' : 'collapsed');

function defaultParentKey(item: Pick<Item, 'type' | 'parent' | 'data'>): ParentKey {
  if (item.type === 'sticker') return 'parent';
  if (typeof item.parent?.slot === 'number') return 'cell';
  if (item.type === 'sticky') return 'stepOf';
  if (item.data?.archived) return 'archivedIn';
  return 'inSet';
}

export interface FromLegacyCtx {
  /** All legacy records by id: lets members of a tab group get their index and active flag from the host. */
  items?: Record<string, LegacyItem>;
}

/** A legacy record as a kit Item. */
export function fromLegacyItem(x: LegacyItem, ctx: FromLegacyCtx = {}): Item {
  const data: Record<string, unknown> = { ...x };
  delete data.id;
  delete data.type;
  const meta: CompatMeta = {};
  const absent = (k: string) => (meta.absent = [...(meta.absent || []), k]);
  const item: Item = { id: x.id, type: x.type, x: 0, y: 0, w: 0, h: 0, data };

  for (const k of ['x', 'y', 'w', 'h'] as const) {
    if (isNum(x[k])) {
      item[k] = x[k];
      delete data[k];
    } else if (!(k in x)) absent(k);
  }
  delete data.rot; // C1: a stored rotation is ignored
  if (typeof x.locked === 'boolean') {
    item.locked = x.locked;
    delete data.locked;
  }
  if (isNum(x.born)) {
    item.born = x.born;
    delete data.born;
  }
  if (typeof x.by === 'string') {
    item.by = x.by === 'user' ? 'you' : x.by;
    if (x.by === 'you') meta.by = 'you';
    delete data.by;
  }

  // parent
  let parentKey: ParentKey | null = null;
  if (x.type === 'sticker' && isStr(x.parent)) parentKey = 'parent';
  else if (isStr(x.stepOf)) parentKey = 'stepOf';
  else if (isStr(x.inSet)) parentKey = 'inSet';
  else if (isStr(x.archivedIn)) parentKey = 'archivedIn';
  if (parentKey) {
    const parent: ParentRef = { id: x[parentKey] as string };
    delete data[parentKey];
    if (parentKey !== 'parent') {
      const ok = ORDER_KEY[parentKey];
      if (isNum(x[ok])) {
        parent.order = x[ok];
        delete data[ok];
      }
    }
    item.parent = parent;
    if (defaultParentKey(item) !== parentKey) meta.parentKey = parentKey;
  }

  // glue
  const g = x.glue;
  if (isObj(g) && isStr(g.g) && Object.keys(g).every((k) => k === 'g' || k === 'ax' || k === 'cross')) {
    const ax = g.ax === 'y' || g.ax === 'col' ? 'col' : 'row';
    if (!('ax' in g)) absent('glue.ax');
    else if (g.ax !== (ax === 'row' ? 'x' : 'y')) meta.glueAx = g.ax;
    item.glue = { g: g.g, ax };
    if ('cross' in g) {
      if (g.cross) item.glue.cross = true;
      if (g.cross !== true) meta.glueCross = g.cross;
    }
    delete data.glue;
  }

  // dock
  const pd = x.pdock;
  if (
    isObj(pd) &&
    (pd.side === 'left' || pd.side === 'right') &&
    Object.keys(pd).every((k) => k === 'side' || k === 'col' || k === 'row') &&
    (pd.col === undefined || isNum(pd.col)) &&
    (pd.row === undefined || isNum(pd.row))
  ) {
    if (pd.col === undefined) absent('pdock.col');
    if (pd.row === undefined) absent('pdock.row');
    item.dock = { side: pd.side, col: (pd.col as number) ?? 0, row: (pd.row as number) ?? 0, w: 0 };
    if (isNum(x.dockW)) {
      item.dock.w = x.dockW;
      delete data.dockW;
    } else {
      item.dock.w = isNum(x.w) ? x.w : 360;
      meta.dockWDefault = item.dock.w;
    }
    if (isNum(x.dockH)) {
      item.dock.h = x.dockH;
      delete data.dockH;
    }
    if (isStr(x.viewBeforeDock)) {
      item.dock.prevView = x.viewBeforeDock;
      delete data.viewBeforeDock;
    }
    delete data.pdock;
  }

  // fold
  const fk = defaultFoldKey(x.type);
  if (typeof x[fk] === 'boolean') {
    item.fold = x[fk] as boolean;
    delete data[fk];
  } else if (typeof x[otherFoldKey(fk)] === 'boolean') {
    item.fold = x[otherFoldKey(fk)] as boolean;
    delete data[otherFoldKey(fk)];
    meta.foldKey = otherFoldKey(fk);
  }

  // tabs
  if (isStr(x.inTab) && x.inTab !== x.id) {
    const host = ctx.items?.[x.inTab];
    const list = Array.isArray(host?.tabs) ? (host!.tabs as unknown[]) : [];
    const index = list.indexOf(x.id);
    item.tab = { host: x.inTab, index: index < 0 ? 0 : index };
    if (host && host.tab === x.id) item.tab.active = true;
    delete data.inTab;
  } else if (Array.isArray(x.tabs) && x.tabs.length > 1) {
    const index = x.tabs.indexOf(x.id);
    item.tab = { host: x.id, index: index < 0 ? 0 : index, active: (isStr(x.tab) ? x.tab : x.id) === x.id };
  }

  // sized by hand
  for (const [key, axis] of [
    ['wSet', 'w'],
    ['hSet', 'h'],
  ] as const) {
    const v = x[key];
    if (typeof v === 'boolean' || isNum(v)) {
      item.sized = { ...item.sized, [axis]: !!v };
      if (typeof v === 'boolean') delete data[key];
    }
  }

  if (Object.keys(meta).length) data[COMPAT_KEY] = meta;
  return item;
}

export interface ToLegacyCtx {
  /** All kit items by id: lets hosts of a tab group rebuild their `tabs` list from the members. */
  items?: Record<string, Item>;
}

/** A kit Item as a legacy record. */
export function toLegacyItem(item: Item, ctx: ToLegacyCtx = {}): LegacyItem {
  const { [COMPAT_KEY]: rawMeta, ...rest } = item.data || {};
  const meta = (isObj(rawMeta) ? rawMeta : {}) as CompatMeta;
  const absent = new Set(meta.absent || []);
  const out: LegacyItem = { ...rest, id: item.id, type: item.type };

  for (const k of ['x', 'y', 'w', 'h'] as const) {
    const v = item[k];
    if (v === 0 && (absent.has(k) || k in rest)) continue; // keep what the record had (nothing, or a non-number)
    out[k] = v;
  }
  if (item.locked !== undefined) out.locked = item.locked;
  if (item.born !== undefined) out.born = item.born;
  if (item.by !== undefined) out.by = item.by === 'you' && meta.by !== 'you' ? 'user' : item.by;

  // parent
  if (item.parent) {
    const key = meta.parentKey || defaultParentKey(item);
    if (key === 'cell') {
      if (item.parent.free !== undefined) out.cellFree = item.parent.free;
    } else {
      out[key] = item.parent.id;
      if (key !== 'parent' && item.parent.order !== undefined) out[ORDER_KEY[key]] = item.parent.order;
    }
  }

  // glue
  if (item.glue) {
    const g: Record<string, unknown> = { g: item.glue.g };
    if (!absent.has('glue.ax')) g.ax = 'glueAx' in meta ? meta.glueAx : item.glue.ax === 'row' ? 'x' : 'y';
    if ('glueCross' in meta) g.cross = meta.glueCross;
    else if (item.glue.cross) g.cross = true;
    out.glue = g;
  }

  // dock
  if (item.dock) {
    const pd: Record<string, unknown> = { side: item.dock.side };
    if (!(absent.has('pdock.col') && item.dock.col === 0)) pd.col = item.dock.col;
    if (!(absent.has('pdock.row') && item.dock.row === 0)) pd.row = item.dock.row;
    out.pdock = pd;
    if (meta.dockWDefault === undefined || item.dock.w !== meta.dockWDefault) out.dockW = item.dock.w;
    if (item.dock.h !== undefined) out.dockH = item.dock.h;
    if (item.dock.prevView !== undefined) out.viewBeforeDock = item.dock.prevView;
  }

  // fold
  if (item.fold !== undefined) out[meta.foldKey || defaultFoldKey(item.type)] = item.fold;

  // tabs
  if (item.tab) {
    if (item.tab.host !== item.id) out.inTab = item.tab.host;
    else if (ctx.items) {
      const members = Object.values(ctx.items)
        .filter((o) => o.tab?.host === item.id)
        .sort((a, b) => a.tab!.index - b.tab!.index)
        .map((o) => o.id);
      if (!members.includes(item.id)) members.unshift(item.id);
      const active = members.find((id) => ctx.items![id]?.tab?.active) ?? item.id;
      const had = Array.isArray(rest.tabs)
        ? (rest.tabs as unknown[]).filter(
            (id) => typeof id === 'string' && (id === item.id || ctx.items![id]?.tab?.host === item.id),
          )
        : null;
      if (!had || had.join('\u0000') !== members.join('\u0000')) out.tabs = members;
      if ((isStr(rest.tab) ? rest.tab : item.id) !== active) out.tab = active;
    }
  }

  // sized by hand
  for (const [key, axis] of [
    ['wSet', 'w'],
    ['hSet', 'h'],
  ] as const) {
    const on = item.sized?.[axis];
    const was = rest[key];
    if (isNum(was)) {
      if (!!was !== !!on) {
        if (on) out[key] = item[axis];
        else delete out[key];
      }
    } else if (on !== undefined) out[key] = on;
  }
  return out;
}

// ---------------------------------------------------------------------------------- whole boards

const HEAD = 64; // templates/frameOps.js
const PAD = 12;
const GAP = 12;
/** templates/frameOps.js `isCard`: what lines up in a template frame's cells. */
const CELL_CARDS = new Set(['sticky', 'note', 'link', 'image', 'voice', 'media', 'prompt', 'result']);

const fr = (arr: unknown, n: number) => {
  const a = Array.isArray(arr) && arr.length === n ? arr.map((x) => Math.max(0.05, +x || 1)) : Array<number>(n).fill(1);
  const s = a.reduce((x, y) => x + y, 0);
  return a.map((x) => x / s);
};

/** A template frame's cells in board space, row by row (templates/frameOps.js `cellRects`). */
export function legacyCellRects(f: LegacyItem): { x: number; y: number; w: number; h: number }[] {
  const cols = fr(f.colW, Math.max(1, (f.cols as number) || 1));
  const rows = fr(f.rowH, Math.max(1, (f.rows as number) || 1));
  const fw = (f.w as number) || 0;
  const fh = (f.h as number) || 0;
  const W = fw - PAD * 2 - GAP * (cols.length - 1);
  const H = fh - HEAD - PAD * 2 - GAP * (rows.length - 1);
  const out: { x: number; y: number; w: number; h: number }[] = [];
  let y = ((f.y as number) || 0) + HEAD + PAD;
  for (const rh of rows) {
    let x = ((f.x as number) || 0) + PAD;
    const h = rh * H;
    for (const cw of cols) {
      const w = cw * W;
      out.push({ x, y, w, h });
      x += w + GAP;
    }
    y += h + GAP;
  }
  return out;
}

export interface FromLegacyBoardOpts {
  /** Whether a card and a frame share a board and page (default: same `board` and `page` fields). */
  sameSpace?: (card: LegacyItem, frame: LegacyItem) => boolean;
  /** Resolve template frame cell membership into `parent` (default true). */
  cells?: boolean;
}

/** A whole board: tab members get their index from the host, cards in template frame cells get the frame as parent. */
export function fromLegacyBoard(
  list: LegacyItem[],
  {
    sameSpace = (a, b) => (a.board ?? null) === (b.board ?? null) && (a.page ?? null) === (b.page ?? null),
    cells = true,
  }: FromLegacyBoardOpts = {},
): Item[] {
  const byId = Object.fromEntries(list.map((x) => [x.id, x]));
  const frames = cells ? list.filter((f) => f.type === 'frame' && !f.dying) : [];
  return list.map((x) => {
    const it = fromLegacyItem(x, { items: byId });
    if (it.parent || !CELL_CARDS.has(x.type) || x.dying || x.archived || !frames.length) return it;
    const c = { x: it.x + it.w / 2, y: it.y + it.h / 2 };
    for (const f of [...frames].reverse()) {
      if (!sameSpace(x, f)) continue;
      const i = legacyCellRects(f).findIndex((r) => c.x >= r.x && c.x <= r.x + r.w && c.y >= r.y && c.y <= r.y + r.h);
      if (i < 0) continue;
      it.parent = { id: f.id, slot: i };
      if (typeof x.cellFree === 'boolean') {
        it.parent.free = x.cellFree;
        delete it.data.cellFree;
      }
      break;
    }
    return it;
  });
}

/** A whole board back: hosts rebuild their `tabs` list and open tab from the members. */
export function toLegacyBoard(items: Item[]): LegacyItem[] {
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  return items.map((i) => toLegacyItem(i, { items: byId }));
}
