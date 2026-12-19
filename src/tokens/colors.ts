// The app's hard-coded palettes, ported from jody-app lib/colors.js and board/areas.js. Every hex color of a palette lives here
// (rule 5 of docs/BUILD_GUIDE.md); one-off colors are in palette.ts. Pure: no flags, no storage.

/** One sticky note color: fill, a slightly deeper edge, and readable ink. */
export interface StickyColor {
  /** Paper fill. */
  bg: string;
  /** Border, a shade deeper than the fill. */
  edge: string;
  /** Text color on the fill. */
  ink: string;
  /** Name shown in the picker. */
  name: string;
}

/**
 * Sticky palettes. Stickies keep their paper colors in dark mode too (like paper on a dark desk). Keys stay as stored boards
 * have them (violet is "Ink", teal is "Orange"); the display names are in `name`.
 */
export const STICKY_COLORS = {
  violet: { bg: '#161616', edge: '#3A3A3A', ink: '#FFFFFF', name: 'Ink' },
  lilac: { bg: '#E9E7E1', edge: '#D3D0C7', ink: '#2B2A26', name: 'Stone' },
  pink: { bg: '#FFD9C7', edge: '#FFB896', ink: '#7A2A06', name: 'Coral' },
  peach: { bg: '#FBE6D2', edge: '#F2C9A2', ink: '#6E3A0F', name: 'Peach' },
  butter: { bg: '#FFE88C', edge: '#F2CF4A', ink: '#4D3A00', name: 'Yellow' },
  mint: { bg: '#D7EBDF', edge: '#A9D2B8', ink: '#0E4A32', name: 'Green' },
  teal: { bg: '#FF5B14', edge: '#E04A08', ink: '#FFFFFF', name: 'Orange' },
  sky: { bg: '#CFEBFF', edge: '#97D1FF', ink: '#063E66', name: 'Light blue' },
  lavender: { bg: '#E7E0FF', edge: '#C6B6FF', ink: '#3A1F8F', name: 'Lavender' },
  white: { bg: '#FFFFFF', edge: '#DCDAD4', ink: '#1F1E1B', name: 'White' },
} as const satisfies Record<string, StickyColor>;

/** A key of `STICKY_COLORS`. */
export type StickyColorKey = keyof typeof STICKY_COLORS;

/** Picker order: six on the first row, four and the custom color on the second (D-57). */
export const STICKY_ORDER: readonly StickyColorKey[] = [
  'butter',
  'pink',
  'peach',
  'mint',
  'sky',
  'lavender',
  'white',
  'lilac',
  'teal',
  'violet',
];

/** A color you mixed yourself is stored as `#rrggbb`. */
export const isHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

const mix = (hex: string, to: number, k: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * k));
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

const lum = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};

const customCache = new Map<string, StickyColor>();

/** The fill, edge and ink for a palette key or a custom `#rrggbb`; null for anything else. */
export function colorOf(key: string | null | undefined): StickyColor | null {
  if (key && Object.prototype.hasOwnProperty.call(STICKY_COLORS, key)) return STICKY_COLORS[key as StickyColorKey];
  if (!isHex(key)) return null;
  const k = key.toLowerCase();
  let c = customCache.get(k);
  if (!c) {
    const light = lum(k) > 0.36;
    c = { bg: k, edge: mix(k, 0, 0.16), ink: light ? mix(k, 0, 0.78) : '#FFFFFF', name: k.toUpperCase() };
    customCache.set(k, c);
  }
  return c;
}

/** The parts of a sticky item the color logic reads. */
export interface StickyLike {
  /** Palette key or `#rrggbb`. */
  color?: string;
  /** True when the person picked the color (a stored color then always wins). */
  colorSet?: boolean;
  /** Who wrote it; Jody's stickies default to light blue. */
  by?: string;
}

/** Options for `stickyKey`. */
export interface StickyKeyOptions {
  /** The app's `cards.stickyDefaults` flag (D-31): yellow for yours, light blue for Jody's. Default true. */
  stickyDefaults?: boolean;
}

/**
 * The color key a sticky shows (D-31): yellow for yours, light blue for Jody's, unless you picked a color (`colorSet`).
 * Source-based colors from older boards give way to these defaults.
 */
export function stickyKey(it: StickyLike | null | undefined, opts: StickyKeyOptions = {}): string {
  const defaults = opts.stickyDefaults ?? true;
  const c = it?.color;
  const known = !!c && (Object.prototype.hasOwnProperty.call(STICKY_COLORS, c) || (!!it?.colorSet && isHex(c)));
  if ((it?.colorSet || !defaults) && known) return c as string;
  return it?.by === 'jody' ? 'sky' : 'butter';
}

/** The full color (fill, edge, ink) of a sticky. */
export const stickyColor = (it: StickyLike | null | undefined, opts?: StickyKeyOptions): StickyColor =>
  colorOf(stickyKey(it, opts)) ?? STICKY_COLORS.butter;

/** A sticker: a round badge color and its label. */
export interface Sticker {
  /** Badge fill. */
  bg: string;
  /** Accessible name. */
  label: string;
}

/** The sticker palette (reactions you stick on cards). Question is Jody orange and pulses (`q-attn`). */
export const STICKERS = {
  thumbs: { bg: '#22A06B', label: 'Thumbs up' },
  star: { bg: '#F5B400', label: 'Star' },
  question: { bg: '#FF5B14', label: 'Question' },
  check: { bg: '#141414', label: 'Done' },
  clock: { bg: '#2343FF', label: 'On it' },
  flame: { bg: '#EF4444', label: 'Hot' },
  heart: { bg: '#EC4899', label: 'Love' },
  eyes: { bg: '#171717', label: 'Watching' },
} as const satisfies Record<string, Sticker>;

/** A key of `STICKERS`. */
export type StickerKey = keyof typeof STICKERS;

/** Section stroke colors (D-63; D-62 called them tints). Grey follows the theme's lines, ink follows the theme's ink. Source: board/areas.js `STROKES`. */
export const SECTION_STROKES = {
  grey: 'var(--pline)',
  red: '#F24822',
  orange: '#FF8A00',
  yellow: '#FFC700',
  green: '#14AE5C',
  blue: '#0D99FF',
  purple: '#9747FF',
  pink: '#FF24BD',
  ink: 'rgb(var(--ink, 30 30 30))',
} as const;

/** A key of `SECTION_STROKES`. */
export type SectionStrokeKey = keyof typeof SECTION_STROKES;

/** Same table as `SECTION_STROKES`; the old name was `TINTS`. */
export const SECTION_TINTS = SECTION_STROKES;

/** The plain hex of each stroke, for swatches (a CSS variable cannot be shown in a color input). Source: overlays/OnDemand.jsx `STROKE_HEX`. */
export const SECTION_STROKE_HEX = {
  grey: '#B3B3B3',
  red: '#F24822',
  orange: '#FF8A00',
  yellow: '#FFC700',
  green: '#14AE5C',
  blue: '#0D99FF',
  purple: '#9747FF',
  pink: '#FF24BD',
  ink: '#1E1E1E',
} as const satisfies Record<SectionStrokeKey, string>;

/** Section fill swatches (D-65): white by default, or any `#rrggbb` from the custom picker. Source: board/areas.js `FILLS`. */
export const SECTION_FILLS: readonly string[] = [
  '#FFFFFF',
  '#1E1E1E',
  '#F24822',
  '#14AE5C',
  '#B3B3B3',
  '#D9D9D9',
  '#F7C9C4',
  '#FAE1C6',
  '#FCEDC2',
  '#D5F3D6',
  '#D1F9F6',
  '#C9E4FD',
  '#DACDFB',
  '#F6C5EA',
];

/** The stroke color of a section: a `#rrggbb`, a named stroke, or grey. Source: board/areas.js `strokeOf`. */
export function strokeOf(it: { stroke?: string; tint?: string } | null | undefined): string {
  if (isHex(it?.stroke)) return it!.stroke!;
  const k = (it?.stroke || it?.tint || 'grey') as SectionStrokeKey;
  return Object.prototype.hasOwnProperty.call(SECTION_STROKES, k) ? SECTION_STROKES[k] : SECTION_STROKES.grey;
}

/** Rainbow ring behind the "custom color" swatch. Source: overlays/ColorPicker.jsx. */
export const RAINBOW_GRADIENT =
  'conic-gradient(from 90deg, #ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d92, #ff3b30)';
