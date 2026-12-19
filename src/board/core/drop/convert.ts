/**
 * Conversions used by widgets that take drops: cards into file rows (widgets/files.js), and content from outside the
 * board (links, text, files) into new items. New items come from a `makeItem(type, data)` factory the app passes in.
 */
import type { DropTarget, ExternalPayload, Item, Op, Point } from '../types';
import { kindsTarget } from './protocol';

export type MakeItem = (type: string, data: Record<string, unknown>) => Item;

/** A Google Docs, Sheets or Slides link's kind, for its icon (files.js:28). */
export const docKind = (url: string): 'sheet' | 'slides' | 'doc' | 'pdf' | 'link' =>
  /docs\.google\.com\/spreadsheets/.test(url)
    ? 'sheet'
    : /docs\.google\.com\/presentation/.test(url)
      ? 'slides'
      : /docs\.google\.com\/document/.test(url)
        ? 'doc'
        : /\.pdf($|\?)/i.test(url)
          ? 'pdf'
          : 'link';

/** Host without `www.` ('' when not a URL). */
export function urlHost(u: string): string {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const BARE = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}(:\d+)?([/?#]\S*)?$/i;
/** The links in pasted text when it is only links (one per word or line), else null (links/urls.js). */
export function linksIn(raw: unknown): string[] | null {
  const words = String(raw ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length || words.length > 30) return null;
  const out: string[] = [];
  for (const w of words) {
    let u = w.replace(/^<|>$/g, '');
    if (!/^https?:\/\//i.test(u)) {
      if (!BARE.test(u)) return null;
      u = `https://${u}`;
    }
    try {
      const x = new URL(u);
      if (!/^https?:$/.test(x.protocol) || (!x.hostname.includes('.') && x.hostname !== 'localhost')) return null;
      out.push(x.href);
    } catch {
      return null;
    }
  }
  return out;
}

/** An entry in a files widget's list (files.js `added`). */
export interface FileEntry {
  id: string;
  src: 'link' | 'media' | 'drive';
  title: string;
  kind?: string;
  url?: string;
  og?: unknown;
  /** The card's own fields for a media file, to recreate it when dragged out. */
  media?: Record<string, unknown> & { type: string; w?: number; h?: number };
  at: number;
}

interface LinkData {
  url?: string;
  title?: string;
  titleSet?: boolean;
  og?: { title?: string } | null;
}
interface MediaData {
  fileId?: string;
  name?: string;
  kind?: string;
}

/**
 * A link or media card as a file row (files.js:31-46), or null when it does not convert. Link: its URL and best title.
 * Media with a stored file: its fields, so it can come back as the same card.
 */
export function toFileEntry(item: Item, id: string, now: number): FileEntry | null {
  if (item.type === 'link') {
    const d = item.data as LinkData;
    if (!d.url) return null;
    return {
      id,
      src: 'link',
      url: d.url,
      title: (d.titleSet ? d.title : d.og?.title || d.title || urlHost(d.url)) || '',
      kind: docKind(d.url),
      og: d.og || null,
      at: now,
    };
  }
  if (item.type === 'media') {
    const d = item.data as MediaData;
    if (!d.fileId) return null;
    return {
      id,
      src: 'media',
      title: d.name || '',
      ...(d.kind ? { kind: d.kind } : {}),
      media: { ...item.data, type: item.type, w: item.w, h: item.h },
      at: now,
    };
  }
  return null;
}

/** Link and file cards dropped on a files widget: they join its list (newest first) and leave the board. */
export function filesDropOps(widget: Item, dragged: Item[], newId: () => string, now: number): Op[] {
  const add: FileEntry[] = [];
  const gone: string[] = [];
  for (const o of dragged) {
    const e = toFileEntry(o, newId(), now);
    if (e) {
      add.push(e);
      gone.push(o.id);
    }
  }
  if (!add.length) return [];
  const have = ((widget.data as { added?: FileEntry[] }).added || []) as FileEntry[];
  return [
    { op: 'patch', id: widget.id, set: {}, data: { added: [...add, ...have] } },
    ...gone.map((id): Op => ({ op: 'remove', id })),
  ];
}

/**
 * Drags a row out onto the board at `at` (files.js:67-81): a card there; the row leaves the list unless `keep`
 * (Option). Drive rows are hidden instead of removed.
 */
export function takeOutOps(widget: Item, e: FileEntry, at: Point, makeItem: MakeItem, keep = false): Op[] {
  let item: Item;
  if (e.src === 'media' && e.media) {
    const { type, w = 320, h, ...data } = e.media;
    const base = makeItem(type, data);
    item = { ...base, x: Math.round(at.x - w / 2), y: Math.round(at.y - 30), w, ...(h ? { h } : {}) };
  } else {
    const base = makeItem('link', {
      url: e.url,
      title: e.title,
      ...(e.src === 'drive' || e.title ? { titleSet: true } : {}),
      ...(e.og ? { og: e.og } : {}),
      card: true,
    });
    item = { ...base, x: Math.round(at.x - 150), y: Math.round(at.y - 40), w: 300, h: 330 };
  }
  const ops: Op[] = [{ op: 'add', item }];
  if (!keep) {
    const d = widget.data as { added?: FileEntry[]; hidden?: string[] };
    if (e.src === 'drive')
      ops.push({ op: 'patch', id: widget.id, set: {}, data: { hidden: [...(d.hidden || []), e.id] } });
    else
      ops.push({ op: 'patch', id: widget.id, set: {}, data: { added: (d.added || []).filter((x) => x.id !== e.id) } });
  }
  return ops;
}

/** The files widget's drop target: link and file cards become rows (kinds 'link' and 'file'). */
export function filesDropTarget(newId: () => string, now: () => number, opts: { label?: string } = {}): DropTarget {
  const t = kindsTarget(
    ['link', 'file'],
    (dragged, _at, ctx) => filesDropOps(ctx.target, dragged, newId, now()),
    opts.label ? { label: opts.label } : {},
  );
  return {
    ...t,
    accepts: (dragged, ctx) => t.accepts(dragged, ctx) && dragged.every((d) => d.type === 'link' || d.type === 'media'),
  };
}

// ------------------------------------------------------------------------------ external content

/** An external payload with its kinds worked out: 'url' (and 'link') for links, 'text' for other text, 'file' for files. */
export function externalPayload(input: { text?: string; urls?: string[]; files?: unknown[] }): ExternalPayload {
  const urls = [...(input.urls || [])];
  const fromText = input.text ? linksIn(input.text) : null;
  if (fromText) urls.push(...fromText);
  const kinds: string[] = [];
  if (urls.length) kinds.push('url', 'link');
  if (input.text && !fromText) kinds.push('text');
  if (input.files?.length) kinds.push('file');
  return {
    kinds,
    ...(input.text && !fromText ? { text: input.text } : {}),
    ...(urls.length ? { urls } : {}),
    ...(input.files?.length ? { files: input.files } : {}),
  };
}

/** Where the i-th new item goes when several are dropped at once: a cascade down and right. */
export const cascadeAt = (at: Point, i: number, step = 24): Point => ({ x: at.x + i * step, y: at.y + i * step });

/**
 * New items for an external payload dropped on the open board at `at`: one link card per URL, one note for text,
 * one file item per file. Each is centred on its cascade point.
 */
export function externalToOps(
  payload: ExternalPayload,
  at: Point,
  makeItem: MakeItem,
  types: { link?: string; text?: string; file?: string } = {},
): Op[] {
  const out: Op[] = [];
  let i = 0;
  const place = (it: Item) => {
    const p = cascadeAt(at, i++);
    out.push({
      op: 'add',
      item: { ...it, x: Math.round(p.x - (it.w || 0) / 2), y: Math.round(p.y - (it.h || 0) / 2) },
    });
  };
  for (const url of payload.urls || []) place(makeItem(types.link || 'link', { url, title: urlHost(url) }));
  if (payload.text && payload.text.trim()) place(makeItem(types.text || 'sticky', { text: payload.text.trim() }));
  for (const f of payload.files || []) place(makeItem(types.file || 'media', { file: f }));
  return out;
}
