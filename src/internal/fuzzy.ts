// Small fuzzy scoring for command lists: every word of the query must match somewhere in the label, keywords, sub
// text or group. Exact beats prefix beats word start beats substring beats letters in order.

/** The fields fuzzyScore looks at. */
export interface Searchable {
  /** Main text (weight 1). */
  label: string;
  /** Extra words that find the item (weight 0.85). */
  keywords?: string[];
  /** Muted secondary text (weight 0.6). */
  sub?: string;
  /** Group heading (weight 0.5). */
  group?: string;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

function scoreToken(token: string, text: string): number | null {
  if (!text) return null;
  const t = norm(text);
  if (t === token) return 120;
  if (t.startsWith(token)) return 100;
  const words = t.split(/[^a-z0-9]+/);
  if (words.some((w) => w.startsWith(token))) return 80;
  const i = t.indexOf(token);
  if (i >= 0) return 60 - Math.min(i, 30);
  if (token.length < 2) return null;
  // letters in order, with a penalty for gaps ("ntr" finds "New transaction")
  let pos = 0;
  let gaps = 0;
  for (const ch of token) {
    const j = t.indexOf(ch, pos);
    if (j < 0) return null;
    gaps += j - pos;
    pos = j + 1;
  }
  return Math.max(5, 30 - gaps);
}

/** Score of `query` for an item, or null when it does not match. Higher is better; an empty query scores 0. */
export function fuzzyScore(query: string, item: Searchable): number | null {
  const tokens = norm(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return 0;
  let total = 0;
  for (const tok of tokens) {
    const fields: Array<[string | undefined, number]> = [
      [item.label, 1],
      ...(item.keywords ?? []).map((k): [string, number] => [k, 0.85]),
      [item.sub, 0.6],
      [item.group, 0.5],
    ];
    let best: number | null = null;
    for (const [text, w] of fields) {
      const s = text ? scoreToken(tok, text) : null;
      if (s != null && (best == null || s * w > best)) best = s * w;
    }
    if (best == null) return null;
    total += best;
  }
  return total;
}
