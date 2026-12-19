import { fileTints } from '../../tokens';
import type { MediaData, MediaKind, MediaStatus } from './types';

/** Kinds a media card can have. */
export const MEDIA_KINDS: readonly MediaKind[] = ['image', 'video', 'audio', 'pdf', 'model', 'file', 'recording'];

/** Footer label per kind (MediaCard.jsx LABEL). */
export const KIND_LABEL: Record<MediaKind, string> = {
  image: 'Image',
  video: 'Video',
  audio: 'Audio',
  model: '3D model',
  pdf: 'PDF',
  file: 'File',
  recording: 'Recording',
};

const MODEL = /\.(glb|gltf|obj|stl|fbx|usdz|ply)$/i;

/** What kind of card a file makes (media.js `kindOf`): from the MIME type first, then the extension. */
export function kindOf(f: { name?: string; type?: string }): Exclude<MediaKind, 'recording'> {
  const t = f.type || '';
  const n = f.name || '';
  if (MODEL.test(n) || /model\//.test(t)) return 'model';
  if (t.startsWith('image/')) return 'image';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('audio/')) return 'audio';
  if (t === 'application/pdf' || /\.pdf$/i.test(n)) return 'pdf';
  return 'file';
}

/** Size in bytes as text: `812 B`, `46 KB`, `3.2 MB`, `1.1 GB`. */
export const fmtSize = (b: number): string =>
  b >= 1e9
    ? `${(b / 1e9).toFixed(1)} GB`
    : b >= 1e6
      ? `${(b / 1e6).toFixed(1)} MB`
      : b >= 1e3
        ? `${Math.round(b / 1e3)} KB`
        : `${b} B`;

/** Seconds as `m:ss`. */
export const fmtDur = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Default card size for a new file (media.js `cardSize`); images and videos follow their aspect. */
export function cardSize(kind: MediaKind, info: { aw?: number; ah?: number } = {}): { w: number; h: number } {
  const foot = 52;
  if (kind === 'image' || kind === 'video' || kind === 'recording') {
    const w = 380;
    const a = info.aw && info.ah ? info.ah / info.aw : 9 / 16;
    return { w, h: Math.round(Math.min(560, Math.max(160, (w - 16) * a)) + 16 + foot) };
  }
  if (kind === 'audio') return { w: 380, h: 150 };
  if (kind === 'pdf') return { w: 380, h: 500 };
  if (kind === 'model') return { w: 380, h: 380 };
  return { w: 320, h: 120 };
}

/** The footer meta line: `Label · m:ss · size · N marks`. */
export function mediaMeta(d: Pick<MediaData, 'kind' | 'dur' | 'size' | 'marks'>): string {
  return [
    KIND_LABEL[d.kind] || 'File',
    d.dur ? fmtDur(d.dur) : null,
    d.size ? fmtSize(d.size) : null,
    d.marks ? `${d.marks} marks` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Load state: an explicit `status`, else `null` url means missing, no url on a viewable kind means loading. */
export function mediaStatus(d: Pick<MediaData, 'kind' | 'url' | 'status'>): MediaStatus {
  if (d.status) return d.status;
  if (d.url === null) return 'missing';
  if (d.url === undefined) return d.kind === 'file' ? 'ready' : 'loading';
  return 'ready';
}

/** Key into `fileTints` for a file tile, from its name and MIME type, or `null` for an untinted file. */
export function fileTintKey(f: { name?: string; mime?: string }): keyof typeof fileTints | null {
  const n = (f.name || '').toLowerCase();
  const t = f.mime || '';
  if (/\.(docx?|rtf|odt|md|txt|pages)$/.test(n) || /wordprocessing|msword/.test(t)) return 'doc';
  if (/\.(xlsx?|csv|tsv|ods|numbers)$/.test(n) || /spreadsheet|excel|csv/.test(t)) return 'sheet';
  if (/\.(pptx?|key|odp)$/.test(n) || /presentation|powerpoint/.test(t)) return 'deck';
  if (/\.pdf$/.test(n) || t === 'application/pdf') return 'pdf';
  if (MODEL.test(n)) return 'model';
  if (t.startsWith('image/')) return 'image';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('audio/')) return 'audio';
  return null;
}

/** The tint color for a file tile (a hex from the token palette), or `null`. */
export const fileTint = (f: { name?: string; mime?: string }): string | null => {
  const k = fileTintKey(f);
  return k ? fileTints[k] : null;
};
