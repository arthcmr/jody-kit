// Pure helpers for the JSON viewer: turn any value into a tree of nodes, safe for cycles, huge arrays and odd values.

export type JsonKind =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'undefined'
  | 'function'
  | 'bigint'
  | 'symbol'
  | 'circular';

export interface JsonNode {
  /** Path from the root, joined with dots (used as a stable key and for expansion state). */
  path: string;
  /** Property name or array index; empty for the root. */
  key: string;
  kind: JsonKind;
  /** Display text for leaf values. */
  text: string;
  /** Child nodes of an object or array (capped by `limit`). */
  children: JsonNode[];
  /** Number of children that were left out by the cap. */
  hidden: number;
  /** Total child count before the cap. */
  size: number;
}

export interface BuildOptions {
  /** Most children shown per object or array. Default 100. */
  limit?: number;
  /** Strings longer than this are cut. Default 240. */
  maxString?: number;
  /** Deepest level built. Deeper values show as a count. Default 12. */
  maxDepth?: number;
}

/** Builds the node tree for a value. Never throws: getters that throw show as an error text. */
export function buildJsonTree(value: unknown, opts: BuildOptions = {}): JsonNode {
  const limit = opts.limit ?? 100;
  const maxString = opts.maxString ?? 240;
  const maxDepth = opts.maxDepth ?? 12;
  const seen = new WeakSet<object>();
  const walk = (v: unknown, key: string, path: string, depth: number): JsonNode => {
    const leaf = (kind: JsonKind, text: string): JsonNode => ({
      path,
      key,
      kind,
      text,
      children: [],
      hidden: 0,
      size: 0,
    });
    if (v === null) return leaf('null', 'null');
    switch (typeof v) {
      case 'undefined':
        return leaf('undefined', 'undefined');
      case 'string':
        return leaf(
          'string',
          v.length > maxString
            ? `${JSON.stringify(v.slice(0, maxString))} (${v.length} characters)`
            : JSON.stringify(v),
        );
      case 'number':
        return leaf('number', Object.is(v, -0) ? '-0' : String(v));
      case 'boolean':
        return leaf('boolean', String(v));
      case 'bigint':
        return leaf('bigint', `${v}n`);
      case 'symbol':
        return leaf('symbol', v.toString());
      case 'function':
        return leaf('function', `ƒ ${v.name || 'anonymous'}()`);
    }
    const obj = v as object;
    if (seen.has(obj)) return leaf('circular', '[Circular]');
    seen.add(obj);
    const isArr = Array.isArray(obj);
    let entries: Array<[string, unknown]>;
    if (obj instanceof Date) {
      seen.delete(obj);
      return leaf('string', Number.isNaN(obj.getTime()) ? 'Invalid Date' : obj.toISOString());
    }
    if (obj instanceof Map) entries = Array.from(obj.entries()).map(([k, val]) => [String(k), val]);
    else if (obj instanceof Set) entries = Array.from(obj.values()).map((val, i) => [String(i), val]);
    else if (isArr) entries = (obj as unknown[]).map((val, i) => [String(i), val]);
    else
      entries = Object.keys(obj).map((k) => {
        try {
          return [k, (obj as Record<string, unknown>)[k]] as [string, unknown];
        } catch (e) {
          return [k, `[error: ${(e as Error).message}]`] as [string, unknown];
        }
      });
    const node: JsonNode = {
      path,
      key,
      kind: isArr || obj instanceof Set ? 'array' : 'object',
      text: '',
      children: [],
      hidden: 0,
      size: entries.length,
    };
    if (depth >= maxDepth) {
      node.hidden = entries.length;
    } else {
      node.children = entries.slice(0, limit).map(([k, val]) => walk(val, k, path ? `${path}.${k}` : k, depth + 1));
      node.hidden = Math.max(0, entries.length - limit);
    }
    seen.delete(obj);
    return node;
  };
  return walk(value, '', '', 0);
}

/** One-line summary of a container: `{3}` for objects, `[5]` for arrays. */
export const summarize = (n: JsonNode): string => (n.kind === 'array' ? `[${n.size}]` : `{${n.size}}`);

/** Paths of every container down to `depth` levels (the root is level 0). */
export function pathsToDepth(root: JsonNode, depth: number): string[] {
  const out: string[] = [];
  const go = (n: JsonNode, d: number) => {
    if (n.kind !== 'object' && n.kind !== 'array') return;
    if (d < depth) out.push(n.path);
    n.children.forEach((c) => go(c, d + 1));
  };
  go(root, 0);
  return out;
}

/** Plain JSON text for copying: cycles and functions are replaced the same way the viewer shows them. */
export function toJsonText(value: unknown): string {
  const seen = new WeakSet<object>();
  return JSON.stringify(
    value,
    (_k, v: unknown) => {
      if (typeof v === 'bigint') return `${v}n`;
      if (typeof v === 'function') return `ƒ ${v.name || 'anonymous'}()`;
      if (typeof v === 'symbol') return v.toString();
      if (v instanceof Map) return Object.fromEntries(v);
      if (v instanceof Set) return Array.from(v);
      if (v && typeof v === 'object') {
        if (seen.has(v)) return '[Circular]';
        seen.add(v);
      }
      return v;
    },
    2,
  );
}
