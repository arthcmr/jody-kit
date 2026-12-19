/** Color maths for the picker. Pure and tested. Hue is 0 to 360, saturation and value 0 to 1. */

/** A color in HSV. */
export interface Hsv {
  /** Hue in degrees, 0 up to 360. */
  h: number;
  /** Saturation, 0 to 1. */
  s: number;
  /** Brightness (value), 0 to 1. */
  v: number;
}

/** `#rrggbb` as HSV. Expects a valid 6-digit hex (use `readHex` first for user text). */
export function hexToHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

/** HSV as upper-case `#RRGGBB`. */
export function hsvToHex({ h, s, v }: Hsv): string {
  const f = (k: number) => {
    const x = (k + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(x, 4 - x, 1))) * 255);
  };
  return `#${[f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** Three or six hex digits, with or without a leading hash, as upper-case `#RRGGBB`; null for anything else. */
export function readHex(text: unknown): string | null {
  let x = String(text ?? '')
    .trim()
    .replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(x)) x = x.replace(/./g, (c) => c + c);
  return /^[0-9a-f]{6}$/i.test(x) ? `#${x.toUpperCase()}` : null;
}
