// How a sticky's words look (port of items/stickyText.js, plus the automatic size and the author tag from
// items/Sticky.jsx). Plain fields on the card, no HTML. Pure.
import type { CSSProperties } from 'react';
import type { StickyAlign, StickyData, StickyFont } from './types';

/** Font choices (stickyText.js FONTS). */
export const FONTS: ReadonlyArray<{ v: StickyFont; name: string; css: string }> = [
  { v: 'sans', name: 'Sans', css: 'inherit' },
  { v: 'serif', name: 'Serif', css: 'Georgia, "Times New Roman", serif' },
  { v: 'mono', name: 'Mono', css: '"JetBrains Mono", ui-monospace, Menlo, monospace' },
  { v: 'hand', name: 'Handwritten', css: '"Marker Felt", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive' },
];

/** Named text sizes (stickyText.js SIZES). */
export const SIZES: ReadonlyArray<{ v: number; name: string }> = [
  { v: 14, name: 'Small' },
  { v: 18, name: 'Medium' },
  { v: 24, name: 'Large' },
  { v: 32, name: 'Extra large' },
  { v: 44, name: 'Huge' },
];

/** Custom size field limits (StickyBar.jsx). */
export const FS_MIN = 8;
export const FS_MAX = 96;

/** Standard height and width of a main sticky. D-95: sizing a sticky makes the box bigger, not its text (the face no longer scales, D-36 is gone). */
export const BASE_H = 112;

/** "Auto", a size name, or the number. */
export const sizeName = (fs: number | null | undefined, auto = 'Auto'): string =>
  fs ? (SIZES.find((s) => s.v === fs)?.name ?? `${fs}`) : auto;

/** CSS font-family for a font key. */
export const fontCss = (v: string | null | undefined): string => FONTS.find((f) => f.v === v)?.css ?? 'inherit';

/**
 * The automatic text size of a main sticky (Sticky.jsx:83-86), by text length only. Wide (width 140 or more):
 * over 70 chars 13, over 40 chars 14, else 15.5. Square: over 60 chars 12, over 34 chars 13, else 14. The height does
 * not matter (D-95: the text keeps its size when the card is sized up).
 */
export function stickyAutoSize(w: number | undefined, _h: number | undefined, len: number): number {
  const wide = (w || BASE_H) >= 140;
  return wide ? (len > 70 ? 13 : len > 40 ? 14 : 15.5) : len > 60 ? 12 : len > 34 ? 13 : 14;
}

/** Text size of a small sticky and a sub-note. */
export const SMALL_TEXT = 13.5;

/** The text's CSS from the card's fields and the automatic size (stickyText.js textStyle). */
export function textStyle(d: StickyData, auto: number, { align = 'center' as StickyAlign } = {}): CSSProperties {
  return {
    fontFamily: fontCss(d.font),
    // D-86: the automatic size follows the design library's sticky text scale
    fontSize: d.fs ? d.fs : `calc(${auto}px * var(--ts-sticky, 1))`,
    fontWeight: d.bold ? 700 : 500,
    textAlign: d.list ? 'left' : d.align || align,
    textDecoration: d.strike || d.faded || d.done ? 'line-through' : d.href ? 'underline' : 'none',
    textDecorationThickness: 1,
    textUnderlineOffset: 2,
  };
}

/** The lines of a bulleted sticky. */
export const bullets = (text: string | null | undefined): string[] =>
  String(text || '')
    .split('\n')
    .map((l) => l.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);

/** Only web addresses open from a sticky: an http(s) URL, or '' (a bare host gets https://). */
export function safeHref(v: string | null | undefined): string {
  const s = String(v || '').trim();
  if (!s) return '';
  const u = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const p = new URL(u);
    return p.protocol === 'https:' || p.protocol === 'http:' ? p.href : '';
  } catch {
    return '';
  }
}

/** CSS variables carrying a sticky's paper colors (fill, edge, ink) to sticky.css. */
export const paperVars = (c: { bg: string; edge: string; ink: string }): CSSProperties =>
  ({ '--jk-st-bg': c.bg, '--jk-st-edge': c.edge, '--jk-st-ink': c.ink }) as CSSProperties;

/** Words of the author tag. */
export interface StickyTagLabels {
  jody: string;
  someone: string;
}
export const STICKY_TAG_LABELS: StickyTagLabels = { jody: 'Jody', someone: 'Someone' };

/**
 * The little tag in the top-left corner (Sticky.jsx stickyTag): the source, a colleague's name on a shared page, or
 * who wrote it. `by` is the item's author ('you', 'user', 'jody' or a name). CSS shows it upper-case. D-95: the owner's
 * own notes carry no tag, so the result is '' for them (the Inspector still names the author, `itemRows`).
 */
export function stickyTag(
  by: string | undefined,
  d: Pick<StickyData, 'src' | 'remote' | 'who'>,
  opts: { meId?: string; labels?: Partial<StickyTagLabels> } = {},
): string {
  const l = { ...STICKY_TAG_LABELS, ...opts.labels };
  if (d.src) return String(d.src);
  // D-85: on a company page, who wrote it
  if (d.remote && d.who?.id && d.who.id !== opts.meId) return d.who.name || l.someone;
  if (by === 'jody') return l.jody;
  if (!by || by === 'you' || by === 'user') return '';
  return by;
}
