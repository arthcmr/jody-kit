// Variables in Text boxes (media/vars.js, ported as pure helpers). A line from another card into a Text box gives it a
// variable; in the stored text a chip is a token, `{{var:<line id>}}`. The number is the line's place among the lines
// into the box. Running the box replaces each chip with the text of the card at the other end.
import type { VarDisplay } from './types';

/** Matches one chip token. Use `new RegExp(TOKEN)` or `matchAll`; the source is global. */
export const TOKEN = /\{\{var:([A-Za-z0-9_-]+)\}\}/g;

/** A record in the map `varsOf` and `resolve` read. Only the fields they use are listed. */
export interface VarCard {
  id?: string;
  type?: string;
  from?: string;
  to?: string | null;
  born?: number;
  text?: string;
  title?: string;
  name?: string;
  notes?: string;
}
export type VarItems = Record<string, VarCard>;

/** One variable of a box. */
export interface PromptVarRef {
  /** 1-based place among the lines into the box. */
  n: number;
  /** Id of the line (the id in the token). */
  edge: string;
  /** Id of the card the line starts at. */
  from: string;
}

/** A variable with its current value, as the box shows and sends it. */
export interface PromptVar {
  n: number;
  edge: string;
  value: string;
}

/** The lines into a box, oldest first: its variables, numbered from 1. */
export function varsOf(items: VarItems, id: string): PromptVarRef[] {
  return Object.values(items)
    .filter((e) => e.type === 'edge' && e.to === id && e.from && items[e.from])
    .sort((a, b) => (a.born || 0) - (b.born || 0))
    .map((e, i) => ({ n: i + 1, edge: e.id as string, from: e.from as string }));
}

/** The text a card gives as a variable's value. `seen` stops loops between boxes. */
export function valueOf(items: VarItems, id: string, seen: Set<string> = new Set()): string {
  const it = items[id];
  if (!it || seen.has(id)) return '';
  if (it.type === 'prompt') return resolve(items, id, seen);
  if (it.type === 'media') return it.notes ? `${it.name}\n${it.notes}` : it.name || '';
  return String(it.text || it.title || it.name || '');
}

/** A box's text with every chip replaced by its value. */
export function resolve(items: VarItems, id: string, seen: Set<string> = new Set()): string {
  const it = items[id];
  if (!it) return '';
  const next = new Set(seen).add(id);
  const byEdge = Object.fromEntries(varsOf(items, id).map((v) => [v.edge, v]));
  return String(it.text || '').replace(new RegExp(TOKEN), (_, eid: string) => {
    const v = byEdge[eid];
    return v ? valueOf(items, v.from, next) : '';
  });
}

/** Stored text with each chip replaced by the value from `vars` (a missing variable becomes empty). */
export function fill(text: string, vars: readonly PromptVar[]): string {
  const byEdge = new Map(vars.map((v) => [v.edge, v.value]));
  return String(text || '').replace(new RegExp(TOKEN), (_, eid: string) => byEdge.get(eid) ?? '');
}

/** A piece of stored text for the editor. */
export type PromptPart = { t: 'text'; v: string } | { t: 'var'; edge: string };

/** Splits stored text into text and chip parts. */
export function parts(text: string | null | undefined): PromptPart[] {
  const src = String(text || '');
  const out: PromptPart[] = [];
  let last = 0;
  for (const m of src.matchAll(new RegExp(TOKEN))) {
    const at = m.index ?? 0;
    if (at > last) out.push({ t: 'text', v: src.slice(last, at) });
    out.push({ t: 'var', edge: m[1] as string });
    last = at + m[0].length;
  }
  if (last < src.length) out.push({ t: 'text', v: src.slice(last) });
  return out;
}

/** Chip label for a display mode: `both` (Variable 1: value), `source` (Variable 1) or `value`. */
export function chipLabel(
  v: { n: number } | null | undefined,
  value: string | null | undefined,
  mode: VarDisplay = 'both',
): string {
  const src = v ? `Variable ${v.n}` : 'Not connected';
  const val = String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
  const short = val.length > 48 ? `${val.slice(0, 46)}…` : val || 'empty';
  if (!v) return src;
  return mode === 'source' ? src : mode === 'value' ? short : `${src}: ${short}`;
}

/** Token for a chip. */
export const tokenOf = (edge: string): string => `{{var:${edge}}}`;
