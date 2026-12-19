// Generated placeholder media for the media item stories: inline SVG data URLs, a synthetic WAV and an OBJ built in code.
// No remote URLs anywhere.
import type { CSSProperties, ReactNode } from 'react';
import type { MediaData, MediaItem } from 'jody-kit/items';

/** A gradient picture as a data URL. */
export const art = (hue: number, label: string, w = 1600, h = 1000): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,72%)"/><stop offset="1" stop-color="hsl(${hue + 40},70%,48%)"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${w * 0.72}" cy="${h * 0.3}" r="${h * 0.12}" fill="rgba(255,255,255,0.55)"/><path d="M0 ${h} L${w * 0.35} ${h * 0.55} L${w * 0.6} ${h * 0.8} L${w * 0.8} ${h * 0.6} L${w} ${h} Z" fill="rgba(0,0,0,0.22)"/><text x="${w * 0.05}" y="${h * 0.92}" font-family="sans-serif" font-size="${h * 0.09}" fill="white">${label}</text></svg>`,
  )}`;

/** A page-like placeholder for a web frame. */
export const pageArt = (hue: number): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="white"/><rect width="1200" height="90" fill="hsl(${hue},60%,45%)"/><rect x="60" y="150" width="520" height="40" rx="8" fill="#222"/><rect x="60" y="215" width="420" height="18" rx="9" fill="#999"/><rect x="60" y="250" width="460" height="18" rx="9" fill="#999"/><rect x="60" y="330" width="340" height="340" rx="18" fill="hsl(${hue},70%,86%)"/><rect x="430" y="330" width="340" height="340" rx="18" fill="hsl(${hue + 30},70%,86%)"/><rect x="800" y="330" width="340" height="340" rx="18" fill="hsl(${hue + 60},70%,86%)"/></svg>`,
  )}`;

/** One second of a quiet sine as a WAV data URL. */
export function wavUrl(seconds = 3): string {
  const rate = 8000;
  const n = rate * seconds;
  const buf = new Uint8Array(44 + n);
  const dv = new DataView(buf.buffer);
  const tag = (o: number, s: string) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  tag(0, 'RIFF');
  dv.setUint32(4, 36 + n, true);
  tag(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true);
  dv.setUint32(28, rate, true);
  dv.setUint16(32, 1, true);
  dv.setUint16(34, 8, true);
  tag(36, 'data');
  dv.setUint32(40, n, true);
  for (let i = 0; i < n; i++) dv.setUint8(44 + i, 128 + Math.round(Math.sin(i / 14) * 18));
  let s = '';
  buf.forEach((b) => (s += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(s)}`;
}

/** 56 peaks with a speech-like envelope (fixed, no randomness). */
export const PEAKS = Array.from({ length: 56 }, (_, i) =>
  Math.min(1, 0.15 + Math.abs(Math.sin(i * 0.37)) * 0.55 + Math.abs(Math.sin(i * 1.3)) * 0.25),
);

/** An eight-sided gem as OBJ text with flat normals, so a model preview has something real to load. */
export function gemObj(): string {
  const top = [0, 1, 0];
  const bot = [0, -1, 0];
  const ring = Array.from({ length: 8 }, (_, i) => [
    Math.cos((i / 8) * Math.PI * 2) * 0.8,
    0,
    Math.sin((i / 8) * Math.PI * 2) * 0.8,
  ]);
  const v: number[][] = [top, bot, ...ring];
  const tris: number[][] = [];
  for (let i = 0; i < 8; i++) {
    const a = 3 + i;
    const b = 3 + ((i + 1) % 8);
    tris.push([1, b, a]); // top, ring
    tris.push([2, a, b]); // bottom
  }
  const lines = v.map((p) => `v ${p.join(' ')}`);
  const norms: string[] = [];
  const faces = tris.map((t, k) => {
    const [p, q, r] = t.map((i) => v[i - 1]!) as [number[], number[], number[]];
    const u = [q[0]! - p[0]!, q[1]! - p[1]!, q[2]! - p[2]!];
    const w = [r[0]! - p[0]!, r[1]! - p[1]!, r[2]! - p[2]!];
    const n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    const len = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
    norms.push(`vn ${n.map((x) => x / len).join(' ')}`);
    return `f ${t.map((i) => `${i}//${k + 1}`).join(' ')}`;
  });
  return [...lines, ...norms, ...faces].join('\n');
}

/** A blob URL for the gem (created in the story, never in the kit). */
export const gemUrl = (): string => URL.createObjectURL(new Blob([gemObj()], { type: 'text/plain' }));

const base = { x: 0, y: 0, w: 380, h: 320 };
/** A media board item. */
export const mediaItem = (data: MediaData, o: Partial<Omit<MediaItem, 'data'>> = {}): MediaItem => ({
  id: 'm1',
  type: 'media',
  ...base,
  ...o,
  data,
});

/** A fixed-size box for a card, on the board's canvas color. */
export function Box({ w, h, children, style }: { w: number; h: number; children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ width: w, height: h, position: 'relative', ...style }} data-story-box>
      {children}
    </div>
  );
}
