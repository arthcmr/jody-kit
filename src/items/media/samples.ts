// Seeded synthetic data for each media item so a master board or a gallery can seed itself. Same seed, same item.
// Self-contained on purpose: src may not import fixtures/. Art is inline SVG data URLs; nothing is remote.
import { cardSize } from './kinds';
import { DESKTOPS, MOBILES, WEB_SIZE } from './devices';
import { PLAYER } from './player';
import type { DocItem, EdgeItem, MediaItem, PlayerItem, PromptItem, WebItem } from './types';

/** Seed for a sample: a number or any string. */
export type SampleSeed = number | string;

/** Small seeded random source (mulberry32 over an FNV hash of the seed). */
export function sampleRng(seed: SampleSeed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)] as T,
  };
}

const idOf = (type: string, seed: SampleSeed) =>
  `${type}-${
    String(seed)
      .replace(/[^a-z0-9]+/gi, '')
      .slice(0, 12) || '0'
  }`;

const SUBJECTS = [
  'Harbor',
  'Desert road',
  'Fern study',
  'Night market',
  'Salt flats',
  'Studio wall',
  'Rooftop garden',
  'Paper boats',
];
const WORDS = [
  'proposal',
  'budget',
  'moodboard',
  'interview',
  'storyboard',
  'roadmap',
  'brief',
  'survey',
  'walkthrough',
  'handoff',
];

/** A gradient picture as a data URL. */
export function sampleArt(hue: number, label: string, w = 1600, h = 1000): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,72%)"/><stop offset="1" stop-color="hsl(${hue + 40},70%,48%)"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${w * 0.72}" cy="${h * 0.3}" r="${h * 0.12}" fill="white" fill-opacity="0.55"/><path d="M0 ${h} L${w * 0.35} ${h * 0.55} L${w * 0.6} ${h * 0.8} L${w * 0.8} ${h * 0.6} L${w} ${h} Z" fill="black" fill-opacity="0.22"/><text x="${w * 0.05}" y="${h * 0.92}" font-family="sans-serif" font-size="${h * 0.09}" fill="white">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** 56 waveform peaks from the seed. */
export function samplePeaks(seed: SampleSeed): number[] {
  const r = sampleRng(`${seed}:peaks`);
  const p1 = 0.2 + r.next() * 0.4;
  const p2 = 0.9 + r.next() * 0.8;
  return Array.from({ length: 56 }, (_, i) =>
    Math.min(1, 0.15 + Math.abs(Math.sin(i * p1)) * 0.55 + Math.abs(Math.sin(i * p2)) * 0.25),
  );
}

/** A media item; `kind` defaults to one picked by the seed (image, video, audio, pdf or file). */
export function sampleMedia(seed: SampleSeed, kind?: MediaItem['data']['kind']): MediaItem {
  const r = sampleRng(`media:${seed}`);
  const k = kind ?? r.pick(['image', 'image', 'video', 'audio', 'pdf', 'file'] as const);
  const word = r.pick(WORDS);
  const hue = r.int(0, 330);
  const aw = r.pick([1600, 1200, 1000]);
  const ah = r.pick([1000, 900, 1200]);
  const size = cardSize(k, { aw, ah });
  const data: MediaItem['data'] =
    k === 'image'
      ? {
          kind: k,
          name: `${r.pick(SUBJECTS).toLowerCase().replace(/ /g, '-')}.png`,
          url: sampleArt(hue, r.pick(SUBJECTS), aw, ah),
          aw,
          ah,
          size: r.int(200, 4000) * 1024,
        }
      : k === 'video' || k === 'recording'
        ? {
            kind: k,
            name: `${word}.mp4`,
            thumb: sampleArt(hue, word),
            dur: r.int(20, 300),
            size: r.int(3, 90) * 1e6,
            url: 'data:video/mp4;base64,',
          }
        : k === 'audio'
          ? {
              kind: k,
              name: `${word}.m4a`,
              dur: r.int(8, 240),
              peaks: samplePeaks(seed),
              size: r.int(1, 8) * 1e6,
              url: 'data:audio/wav;base64,',
            }
          : k === 'pdf'
            ? { kind: k, name: `${word}.pdf`, size: r.int(80, 900) * 1024, url: null }
            : k === 'model'
              ? { kind: k, name: `${word}.glb`, size: r.int(40, 900) * 1024, url: null }
              : {
                  kind: 'file',
                  name: `${word}.${r.pick(['docx', 'xlsx', 'pptx', 'zip'])}`,
                  size: r.int(30, 5000) * 1024,
                };
  return { id: idOf('media', seed), type: 'media', x: 0, y: 0, w: size.w, h: size.h, data };
}

/** A music or video player item (no embed address: the app supplies `src`). */
export function samplePlayer(seed: SampleSeed): PlayerItem {
  const r = sampleRng(`player:${seed}`);
  const spotify = r.next() < 0.5;
  return {
    id: idOf('player', seed),
    type: 'player',
    x: 0,
    y: 0,
    w: PLAYER.w,
    h: PLAYER.h,
    data: spotify
      ? { kind: 'spotify', uri: `playlist/${'a1B2c3D4e5F6g7H8'.slice(0, 12)}${r.int(10, 99)}` }
      : { kind: 'youtube', video: `vid${r.int(100000, 999999)}` },
  };
}

const PROMPTS = [
  'Summarize the main risks in this plan in three bullets.',
  'Write a friendly reply that confirms the date and asks one question.',
  'List the open decisions and who owns each one.',
  'Turn these notes into a short brief for the team.',
];
const ANSWERS = [
  'Three risks stand out: the schedule has no slack, the budget assumes one review round, and the handoff depends on a single person.',
  'Thanks for the update. Thursday works for us. Could you confirm which version of the file to review?',
];

/** A Text box item with a prompt, and an answer for odd seeds. */
export function samplePrompt(seed: SampleSeed): PromptItem {
  const r = sampleRng(`prompt:${seed}`);
  const answered = r.next() < 0.5;
  return {
    id: idOf('prompt', seed),
    type: 'prompt',
    x: 0,
    y: 0,
    w: 460,
    h: 360,
    data: { text: r.pick(PROMPTS), ...(answered ? { answer: r.pick(ANSWERS) } : {}) },
  };
}

/** A web window item with an example.org address and a device preset. */
export function sampleWeb(seed: SampleSeed): WebItem {
  const r = sampleRng(`web:${seed}`);
  const phone = r.next() < 0.3;
  const dev = phone ? r.pick(MOBILES) : r.pick(DESKTOPS);
  const host = r.pick(['studio', 'atlas', 'harbor', 'notes']);
  const url = `https://${host}.example.org/${r.pick(WORDS)}`;
  return {
    id: idOf('web', seed),
    type: 'web',
    x: 0,
    y: 0,
    ...WEB_SIZE,
    data: { url, title: `${host}.example.org`, device: dev.id },
  };
}

/** A Markdown doc or skill item. */
export function sampleDoc(seed: SampleSeed): DocItem {
  const r = sampleRng(`doc:${seed}`);
  const word = r.pick(WORDS);
  const skill = r.next() < 0.3;
  return {
    id: idOf('doc', seed),
    type: 'doc',
    x: 0,
    y: 0,
    w: 360,
    h: 420,
    data: {
      kind: skill ? 'skill' : 'markdown',
      title: `${word[0]?.toUpperCase()}${word.slice(1)} notes`,
      name: `${word}.md`,
      ...(skill ? { desc: 'Tidies a draft and keeps the tone plain.', files: ['examples.md', 'style.md'] } : {}),
      text: `# ${word}\n\nA short **working draft** for the next review.\n\n- Confirm scope\n- Share with ${r.pick(['Ada', 'Ben', 'Chen'])} Example\n- Decide by Friday\n\n> Keep it small and ship it.`,
    },
  };
}

/** A line between two cards (ids `a` and `b` by default). */
export function sampleEdge(seed: SampleSeed, from = 'a', to = 'b'): EdgeItem {
  const r = sampleRng(`edge:${seed}`);
  const arrow = r.next() < 0.5;
  return {
    id: idOf('edge', seed),
    type: 'edge',
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    data: arrow ? { from, to, fs: 'e', ts: 'w' } : { from, to },
  };
}
