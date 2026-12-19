// Cursor glyph choice and SVG building, ported from jody-app extension/src/newtab/cursors/engine.js (read-only source):
// RZ / BASE / HOT tables (63-72), buildGlyph (96-126), glyph() data-URL cache (132-147), zoneSpec (628-641).
// Pure: the SVG is a string; the data URL cache is an instance (createCursorCache), never module state.

import { CURSOR_GLYPHS, CURSOR_HOTSPOTS, type CursorGlyphName } from '../../../icons/cursorGlyphs';
import { CURSOR_GRAY } from '../../../icons/brandColors';
import { board } from '../../../tokens/palette';
import type { LookBag } from './geometry';

/** A glyph, its rotation (degrees) and whether it is mirrored. */
export type GlyphSpec = readonly [CursorGlyphName, number, 0 | 1];

/** Resize glyph per zone and arrow mode (engine RZ): 'both' two-way arrows, 'out' / 'in' one-way. */
export const RZ: Record<'both' | 'out' | 'in', Record<string, GlyphSpec>> = {
  both: {
    n: ['resizeNs', 0, 0],
    s: ['resizeNs', 0, 0],
    e: ['resizeEw', 0, 0],
    w: ['resizeEw', 0, 0],
    ne: ['resizeNesw', 0, 0],
    sw: ['resizeNesw', 0, 0],
    nw: ['resizeNesw', 0, 1],
    se: ['resizeNesw', 0, 1],
  },
  out: {
    n: ['resizeInW', -90, 0],
    s: ['resizeInW', 90, 0],
    e: ['resizeInW', 0, 0],
    w: ['resizeInE', 0, 0],
    nw: ['resizeInNw', 0, 0],
    ne: ['resizeInNe', 0, 0],
    sw: ['resizeInSw', 0, 0],
    se: ['resizeInSe', 0, 0],
  },
  in: {
    n: ['resizeInW', 90, 0],
    s: ['resizeInW', -90, 0],
    e: ['resizeInE', 0, 0],
    w: ['resizeInW', 0, 0],
    nw: ['resizeInSe', 0, 0],
    ne: ['resizeInSw', 0, 0],
    sw: ['resizeInNe', 0, 0],
    se: ['resizeInNw', 0, 0],
  },
};

/** Glyph colour group (engine GROUP): text cursors, the base set, resize arrows. */
export type GlyphGroup = 'text' | 'base' | 'arrow';
export function groupOf(name: CursorGlyphName): GlyphGroup {
  if (name.startsWith('text')) return 'text';
  if (name === 'arrow' || name === 'copy' || name === 'point' || name === 'open' || name === 'grab') return 'base';
  return 'arrow';
}

/** How a glyph group is coloured: black (the shipped default), blue, or a custom colour, plus its scale. */
export interface GlyphLook {
  col: 'black' | 'blue' | 'custom';
  /** Body colour when not black (a literal colour: data-URL cursors cannot read CSS variables). */
  hex: string;
  glow: string;
  size: number;
  /** Glow under non-black cursors, opacity 0..1 (0 off). */
  glowOp: number;
}

const isLiteral = (v: unknown): v is string => typeof v === 'string' && !v.startsWith('var(');

/**
 * The look of a glyph group from the look bag (`arrowCol`, `baseCol`, `textCol` ...). `accent` is the accent colour
 * the board resolves (`--acc`, a literal): 'blue' reads it so the cursors follow `data-accent` (owner decision C5);
 * without one (no DOM) 'blue' is the palette's cursor blue.
 */
export function glyphLook(g: GlyphGroup, look: LookBag, accent?: string | null): GlyphLook {
  const rawCol = g === 'arrow' ? (look['cursor:arrowCol'] ?? look.arrowCol) : look[g + 'Col'];
  const col = rawCol === 'blue' ? 'blue' : rawCol === 'black' || rawCol === undefined ? 'black' : 'custom';
  const custom = look[g + 'Hex'];
  // a custom colour given as a CSS variable cannot reach a data URL: fall back to black
  const okCustom = col === 'custom' && isLiteral(custom);
  const acc = isLiteral(accent) && accent ? accent : null;
  const hex = col === 'blue' ? (acc ?? board.cursorBlue) : okCustom ? custom : 'black';
  const glow = col === 'blue' ? (acc ?? board.handleBlue) : hex;
  const glowOn = look.cGlow !== false && (col === 'blue' || okCustom);
  return {
    col: col === 'custom' && !okCustom ? 'black' : col,
    hex,
    glow,
    size: +(look[g + 'Size'] ?? 1) || 1,
    glowOp: glowOn ? Math.max(0, +(look.cGlowOp ?? 100) / 100) : 0,
  };
}

/** Mixes a #rrggbb colour toward white by t. Non-hex colours are returned unchanged. */
function mixWhite(hex: string, t: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  return (
    '#' +
    [n >> 16, (n >> 8) & 255, n & 255]
      .map((v) =>
        Math.round(v + (255 - v) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

function fillOf(name: CursorGlyphName, i: number, f: 'k' | 'w' | 'g', L: GlyphLook): string {
  if (L.col === 'black') return f === 'k' ? 'black' : f === 'w' ? 'white' : CURSOR_GRAY;
  const body = name === 'copy' ? [5] : [2];
  if (body.includes(i)) return L.hex;
  if (name === 'copy' && i === 1) return mixWhite(L.hex, 0.7);
  return 'white';
}

export interface BuiltGlyph {
  svg: string;
  /** Hot spot in the SVG's pixels. */
  hx: number;
  hy: number;
}

/**
 * SVG for a cursor glyph turned by `rot` degrees (mirrored with `flip`), scaled by `s`. `native` keeps it inside
 * Chrome's 128 px cursor limit. `uid` names the glow filter (unique per document).
 */
export function buildGlyph(
  name: CursorGlyphName,
  L: GlyphLook,
  rot = 0,
  flip: 0 | 1 = 0,
  s = 1,
  o: { native?: boolean; pad?: number | null; uid?: string } = {},
): BuiltGlyph {
  const c = CURSOR_GLYPHS[name] as { vb: string; sc?: number; p: ReadonlyArray<readonly ['k' | 'w' | 'g', string]> };
  const v = c.vb.split(' ').map(Number);
  const sc = c.sc || 1;
  const w = v[2]! * sc;
  const h = v[3]! * sc;
  const right = Math.abs(rot) % 90 === 0;
  const sw = Math.abs(rot) % 180 === 90;
  const W = right ? (sw ? h : w) : Math.ceil(Math.hypot(w, h));
  const H = right ? (sw ? w : h) : W;
  const glow = L.col !== 'black' && L.glowOp > 0;
  const gA = L.glowOp;
  const padOverride = o.pad ?? null;
  let pad = padOverride != null ? padOverride : glow ? 26 : 1;
  if (padOverride == null && glow && o.native) pad = Math.max(2, Math.min(26, (126 / s - Math.max(W, H)) / 2));
  const fid = 'jkcg' + (o.uid || '0');
  const TW = W + 2 * pad;
  const TH = H + 2 * pad;
  const paths = c.p.map(([f, d], i) => `<path d="${d}" fill="${fillOf(name, i, f, L)}"/>`).join('');
  const g = `<g transform="translate(${W / 2} ${H / 2}) rotate(${rot}) scale(${flip ? -1 : 1} 1) translate(${-w / 2} ${-h / 2}) scale(${sc})">${paths}</g>`;
  const blur = o.native && padOverride == null ? Math.max(1, Math.min(12.9, (pad - 3) / 3)) : 12.9;
  const blur2 = Math.min(4, blur / 2);
  const filt = glow
    ? `<defs><filter id="${fid}" x="-80" y="-80" width="${W + 160}" height="${H + 160}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${blur}"/><feOffset dy="3" result="o1"/><feFlood flood-color="${L.glow}" flood-opacity="${gA}"/><feComposite in2="o1" operator="in" result="s1"/><feGaussianBlur in="SourceAlpha" stdDeviation="${blur2}"/><feOffset dy="3" result="o2"/><feFlood flood-color="${L.glow}" flood-opacity="${gA * 0.5}"/><feComposite in2="o2" operator="in" result="s2"/><feMerge><feMergeNode in="s1"/><feMergeNode in="s2"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`
    : '';
  const hs = CURSOR_HOTSPOTS[name];
  const hot = hs && !rot && !flip ? hs : [W / 2, H / 2];
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${+(TW * s).toFixed(2)}" height="${+(TH * s).toFixed(2)}" viewBox="${-pad} ${-pad} ${TW} ${TH}">${filt}<g${glow ? ` filter="url(#${fid})"` : ''}>${g}</g></svg>`,
    hx: (hot[0]! + pad) * s,
    hy: (hot[1]! + pad) * s,
  };
}

/** Normalises a rotation to -180..179 whole degrees, in `bucket`-degree steps (the cache key). */
export function rotBucket(rot: number, bucket = 1): number {
  const r = Math.round(rot / bucket) * bucket;
  return (((Math.round(r) % 360) + 540) % 360) - 180;
}

/** CSS `cursor` value for an SVG glyph: `url("data:...") hx hy, fallback`. */
export function cursorUrl(g: BuiltGlyph, fallback = 'auto'): string {
  return `url("data:image/svg+xml,${encodeURIComponent(g.svg)}") ${Math.round(g.hx)} ${Math.round(g.hy)}, ${fallback}`;
}

/** Native keyword fallbacks, used after the data URL and when SVG cursors are unavailable. */
export const FALLBACK: Partial<Record<CursorGlyphName, string>> = {
  arrow: 'default',
  point: 'pointer',
  open: 'grab',
  grab: 'grabbing',
  copy: 'copy',
  resizeNs: 'ns-resize',
  resizeEw: 'ew-resize',
  resizeNesw: 'nesw-resize',
  text1: 'text',
  text2: 'text',
  text3: 'text',
};

export interface CursorCache {
  /** The CSS cursor value for a glyph spec (cached per glyph, angle bucket, flip, look and accent). */
  css(spec: GlyphSpec, look: LookBag, accent?: string | null): string;
  /** The built glyph (for the overlay-drawn mode and tests). */
  glyph(spec: GlyphSpec, look: LookBag, accent?: string | null): BuiltGlyph & { key: string };
  size(): number;
  clear(): void;
}

/** A per-instance cache of data-URL cursors, keyed by glyph + angle bucket (`bucket` degrees, default 2). */
export function createCursorCache(bucket = 2, max = 400): CursorCache {
  const map = new Map<string, BuiltGlyph & { key: string; url: string }>();
  let uid = 0;
  const get = (spec: GlyphSpec, look: LookBag, accent?: string | null) => {
    const [name, r, flip] = spec;
    const rot = rotBucket(r, bucket);
    const L = glyphLook(groupOf(name), look, accent);
    const k = [name, rot, flip, L.col, L.hex, L.size, L.glowOp].join('|');
    let g = map.get(k);
    if (!g) {
      if (map.size >= max) map.clear();
      const b = buildGlyph(name, L, rot, flip, L.size, { native: true, uid: String(++uid) });
      const f = (rot === 0 && !flip ? FALLBACK[name] : undefined) ?? (name.startsWith('resize') ? 'move' : 'auto');
      g = { ...b, key: k, url: cursorUrl(b, f) };
      map.set(k, g);
    }
    return g;
  };
  return {
    css: (spec, look, accent) => get(spec, look, accent).url,
    glyph: (spec, look, accent) => get(spec, look, accent),
    size: () => map.size,
    clear: () => map.clear(),
  };
}
