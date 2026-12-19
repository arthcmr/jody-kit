// The master board: every registered item and widget type at least once, in labelled regions, in several states.
// Deterministic: built from the units' seeded `sample()` factories and fixtures' seeded generators, at fixed
// coordinates, with `born: 0` everywhere. Synthetic names only, example.org links, inline SVG art.
//
// Regions (each an `area` item with a title): Notes, Containers, Media, Data widgets, Cards, States.
// Six items are docked (three on each side, in one column per side); they sit outside the regions.
import type { Item } from 'jody-kit/board';
import {
  containerItems,
  mediaItems,
  noteItems,
  sampleDoc,
  sampleEdge,
  sampleLinks,
  sampleMedia,
  samplePlayer,
  samplePrompt,
  sampleWeb,
  templateItem,
} from 'jody-kit/items';
import { cardWidgets, chipWidgets, dataWidgets, inboxAccountsSample } from 'jody-kit/widgets';
import { createSeed } from '../seed';
import { FIXED_NOW } from '../clock';
import { bounds, region, rounded, shift, unborn, type BoardFixture, type RegionInfo } from './build';

/** Every item type the kit registers (notes, containers, media, data widgets, cards, chips), in registry order. */
export function registeredTypes(): string[] {
  return [...noteItems, ...containerItems, ...mediaItems, ...dataWidgets, ...cardWidgets, ...chipWidgets].map(
    (d) => d.type,
  );
}

const SEED = 'master';
const fx = createSeed(SEED);

const note = noteItems.find((d) => d.type === 'sticky')!;
const textDef = noteItems.find((d) => d.type === 'text')!;
const strokeDef = noteItems.find((d) => d.type === 'stroke')!;
const stickerDef = noteItems.find((d) => d.type === 'sticker')!;
const C = Object.fromEntries(containerItems.map((d) => [d.type, d]));
const D = Object.fromEntries(dataWidgets.map((d) => [d.type, d]));
const K = Object.fromEntries(cardWidgets.map((d) => [d.type, d]));
const CH = Object.fromEntries(chipWidgets.map((d) => [d.type, d]));

const at = (x: number, y: number) => ({ x, y });

/** A data widget item from its declaration's sample: filled, at its default size, unless `over` changes it. */
function widget(type: string, id: string, x: number, y: number, over: Partial<Item> = {}, seed: string = id): Item {
  const s = D[type]!.sample(seed, FIXED_NOW);
  const base: Item = { id, type, x, y, w: s.w, h: s.h, by: 'jody', born: 0, data: { ...s.data } };
  return { ...base, ...over, data: { ...base.data, ...(over.data ?? {}) } };
}

/** A card item with its sample data (filled) or its `create` data (empty). */
function card(
  type: string,
  id: string,
  x: number,
  y: number,
  mode: 'filled' | 'empty',
  over: Partial<Item> = {},
): Item {
  const def = K[type]!;
  const made = (def.create?.(at(x, y)) ?? {}) as Partial<Item>;
  const data = mode === 'filled' ? def.sample(id, FIXED_NOW) : { ...(made.data ?? {}) };
  const base: Item = { id, type, x, y, w: made.w ?? 320, h: made.h ?? 240, by: 'jody', born: 0, data };
  return { ...base, ...over, data: { ...base.data, ...(over.data ?? {}) } };
}

/** A timer or music card: its declared size, seeded sample data, `over` on top. */
function chip(type: 'timer' | 'music', id: string, x: number, y: number, over: Partial<Item> = {}): Item {
  const def = CH[type]!;
  const made = def.create!(at(x, y)) as Partial<Item>;
  const base: Item = { id, type, x, y, w: made.w ?? 340, h: made.h ?? 256, by: 'you', born: 0, data: def.sample(id) };
  return { ...base, ...over, data: { ...base.data, ...(over.data ?? {}) } };
}

// ---------------------------------------------------------------------------------------------- Notes

function notesRegion(): Item[] {
  const texts = fx.stickyTexts(12);
  // a sticky with three sub-notes (one done), a plain one and a small one
  const a = note.sample('notes-a', { texts, at: at(0, 0) });
  // the same, folded: sub-notes hidden, the rollup stays
  const b = note
    .sample('notes-b', { texts: texts.slice(4), at: at(520, 0) })
    .map((it) => (it.id.endsWith('-task') ? { ...it, fold: true } : it));
  const big: Item = {
    id: 'notes-big',
    type: 'sticky',
    x: 1040,
    y: 0,
    w: 320,
    h: 224,
    sized: { w: true, h: true },
    by: 'you',
    born: 0,
    data: { text: texts[8], color: 'pink', colorSet: true },
  };
  const empty: Item = {
    id: 'notes-empty',
    type: 'sticky',
    x: 1420,
    y: 0,
    w: 160,
    h: 112,
    by: 'you',
    born: 0,
    data: { text: '', color: 'butter' },
  };
  const mint: Item = {
    id: 'notes-mint',
    type: 'sticky',
    x: 1420,
    y: 170,
    w: 160,
    h: 112,
    by: 'you',
    born: 0,
    data: { text: texts[9], color: 'mint', colorSet: true },
  };
  const text = textDef.sample('notes-text', {
    texts: ['Notes: stickies, sub-notes, text, ink and stickers'],
    at: at(0, 470),
  });
  const stroke = strokeDef.sample('notes-ink', { at: at(560, 460) });
  // a sticker needs a card: the sample brings a sticky to sit on
  const sticker = stickerDef.sample('notes-sticker', { texts: texts.slice(6), at: at(820, 420) });
  return [...a, ...b, big, empty, mint, ...text, ...stroke, ...sticker];
}

// ---------------------------------------------------------------------------------------------- Containers

function linksOf(
  id: string,
  view: 'gallery' | 'summary' | 'compact',
  x: number,
  y: number,
  n: number,
  extra: Partial<Item> = {},
): Item[] {
  const w = view === 'compact' ? 600 : 1004;
  const base: Item = {
    id,
    type: 'linkset',
    x,
    y,
    w,
    h: 200,
    sized: { h: true },
    by: 'you',
    born: 0,
    data: { title: `Links, ${view}`, view },
    ...extra,
  };
  return n ? sampleLinks(base, id, n) : [{ ...base, data: { ...base.data, title: 'Links, empty' } }];
}

function containersRegion(): Item[] {
  const kanban = C.frame!.sample('kanban', at(0, 0), 'kanban');
  const kb = bounds(kanban.slice(0, 1));
  const swot = { ...(templateItem('swot', at(kb.w + 120, 0)) as Omit<Item, 'id'>), id: 'swot-empty', born: 0 } as Item;
  const top = Math.max(kb.h, swot.h) + 160;

  const gallery = linksOf('links-gallery', 'gallery', 0, top, 6);
  const gb = bounds(gallery.slice(0, 1));
  const summary = linksOf('links-summary', 'summary', gb.w + 120, top, 4);
  const sb = bounds(summary.slice(0, 1));
  const compact = linksOf('links-compact', 'compact', gb.w + 120, top + sb.h + 80, 5);
  const cb = bounds(compact.slice(0, 1));
  const emptyLinks = linksOf('links-empty', 'compact', gb.w + 120, top + sb.h + cb.h + 160, 0);
  const folded = linksOf('links-folded', 'summary', gb.w + 120 + 680, top + sb.h + 80, 3, { fold: true, w: 600 });

  // second column: sections, then the calendar and the matrix, then the archive
  const X = Math.max(kb.w + 120 + swot.w, gb.w + 120 + 680 + 600) + 240;
  const section = C.area!.sample('section', at(X, 0), 'section-filled').map((it) =>
    it.id === 'section-filled' ? { ...it, data: { ...it.data, title: 'Section with notes' } } : it,
  );
  const emptySection: Item = {
    id: 'section-empty',
    type: 'area',
    x: X + 1040,
    y: 0,
    w: 480,
    h: 320,
    by: 'you',
    born: 0,
    data: { title: 'Empty section', stroke: 'blue' },
  };
  // sections with a fill: a colour and plain white, for the corner grip (it darkens on a colour)
  const fillBlue: Item = {
    id: 'section-fill-blue',
    type: 'area',
    x: X + 1040,
    y: 380,
    w: 480,
    h: 280,
    by: 'you',
    born: 0,
    data: { title: 'Section, blue fill', stroke: 'blue', fill: '#C9E4FD' },
  };
  const fillWhite: Item = {
    id: 'section-fill-white',
    type: 'area',
    x: X + 2640,
    y: 0,
    w: 480,
    h: 280,
    by: 'you',
    born: 0,
    data: { title: 'Section, white fill', stroke: 'grey', fill: '#FFFFFF' },
  };
  const task = C.section!.sample('task', at(X + 1600, 0), 'task-section');
  const row3 = 760;
  // samples read the real date: pin the calendar to the fixed clock's month
  const calendar = C.calendar!.sample('calendar', at(X, row3), 'calendar').map((it) =>
    it.type === 'calendar' ? { ...it, data: { ...it.data, month: '2026-01' } } : it,
  );
  // the same calendar in its week view (D-121): the day picks the week, the month is the one the board stands on
  const calendarWeek = C.calendar!.sample('calendar-week', at(X + 1400 + 520 + 1300, row3), 'calendar-week').map(
    (it) =>
      it.type === 'calendar' ? { ...it, data: { ...it.data, view: 'week', day: '2026-01-15', month: '2026-01' } } : it,
  );
  // the matrix draws its inbox and Jody lanes outside its box: leave room on both sides
  const matrix = C.matrix!.sample('matrix', at(X + 1400 + 520, row3), 'matrix');
  const row4 = row3 + 1040 + 160;
  const archive = C.archive!.sample('archive', at(X, row4), 'archive');
  return [
    ...kanban,
    swot,
    ...gallery,
    ...summary,
    ...compact,
    ...emptyLinks,
    ...folded,
    ...section,
    emptySection,
    fillBlue,
    fillWhite,
    ...task,
    ...calendar,
    ...calendarWeek,
    ...matrix,
    ...archive,
  ];
}

// ---------------------------------------------------------------------------------------------- Media

function mediaRegion(): Item[] {
  const m = (kind: Parameters<typeof sampleMedia>[1], id: string, x: number, y: number, scale = 1): Item => {
    const s = sampleMedia(id, kind);
    return {
      ...s,
      id,
      x,
      y,
      w: Math.round(s.w * scale),
      h: Math.round(s.h * scale),
      born: 0,
      ...(scale !== 1 ? { sized: { w: true, h: true } } : {}),
    };
  };
  const image = m('image', 'media-image', 0, 0);
  const imageBig = m('image', 'media-image-big', image.w + 60, 0, 1.6);
  const row1 = Math.max(image.h, imageBig.h) + 100;
  const video = m('video', 'media-video', 0, row1);
  const audio = m('audio', 'media-audio', video.w + 60, row1);
  const pdf = m('pdf', 'media-pdf', video.w + audio.w + 120, row1);
  const file = m('file', 'media-file', video.w + audio.w + pdf.w + 180, row1);
  const model = m('model', 'media-model', video.w + audio.w + pdf.w + file.w + 240, row1);
  const row2 = row1 + Math.max(video.h, audio.h, pdf.h, file.h, model.h) + 100;
  const player = { ...samplePlayer('media-player'), id: 'media-player', x: 0, y: row2, born: 0 };
  const promptA = { ...samplePrompt('prompt-a'), id: 'prompt-a', x: player.w + 200, y: row2, born: 0 };
  const promptB = {
    ...samplePrompt('prompt-b'),
    id: 'prompt-b',
    x: player.w + 200 + 460 + 200,
    y: row2,
    data: { text: '' },
    born: 0,
  };
  const row3 = row2 + 460;
  const web = { ...sampleWeb('media-web'), id: 'media-web', x: 0, y: row3, born: 0 };
  const docA = { ...sampleDoc('doc-a'), id: 'doc-a', x: web.w + 100, y: row3, born: 0 };
  const docB = {
    ...sampleDoc('doc-b'),
    id: 'doc-b',
    x: web.w + 100 + 360 + 160,
    y: row3,
    born: 0,
    data: {
      ...sampleDoc('doc-b').data,
      kind: 'skill',
      desc: 'Tidies a draft and keeps the tone plain.',
      files: ['examples.md', 'style.md'],
    },
  };
  // an arrow from the image into a prompt, and a plain line between the two docs
  const arrow = {
    ...sampleEdge('edge-arrow', 'media-image', 'prompt-a'),
    id: 'edge-arrow',
    data: { from: 'media-image', to: 'prompt-a', fs: 'e', ts: 'w' },
    born: 0,
  };
  const line = {
    ...sampleEdge('edge-line', 'doc-a', 'doc-b'),
    id: 'edge-line',
    data: { from: 'doc-a', to: 'doc-b' },
    born: 0,
  };
  return [
    image,
    imageBig,
    video,
    audio,
    pdf,
    file,
    model,
    player,
    promptA,
    promptB,
    web,
    docA,
    docB,
    arrow,
    line,
  ] as Item[];
}

// ---------------------------------------------------------------------------------------------- Data widgets

function dataRegion(): Item[] {
  const out: Item[] = [];
  // every declaration, filled, in a grid (the generic `widget` type reads its renderer from data.kind)
  const types = dataWidgets.map((d) => d.type);
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const t of types) {
    const it = widget(t, t.startsWith('widget') ? `w-${t.replace(/^widget-?/, '') || 'generic'}` : `w-card-${t}`, x, y);
    if (x > 0 && x + it.w > 1900) {
      x = 0;
      y += rowH + 60;
      rowH = 0;
      it.x = x;
      it.y = y;
    }
    out.push(it);
    x = it.x + it.w + 60;
    rowH = Math.max(rowH, it.h);
  }
  y += rowH + 140;
  // sizes: a wide table and a minimum-size number
  out.push(widget('widget-table', 'w-table-wide', 0, y, { w: 620, h: 400, sized: { w: true, h: true } }));
  out.push(widget('widget-kpi', 'w-kpi-min', 680, y, { w: 220, h: 140, sized: { w: true, h: true } }));
  // states: loading (no record yet), error (no data), empty, not connected, folded
  out.push(
    widget('widget-inbox', 'w-loading', 960, y, { data: { data: null, status: undefined, title: 'Inbox, loading' } }),
  );
  out.push(
    widget('widget-meetings', 'w-error', 1400, y, { data: { data: null, status: 'error', title: 'Meetings, error' } }),
  );
  const y2 = y + 460;
  out.push(
    widget('widget-checklist', 'w-empty', 0, y2, { data: { data: null, status: 'empty', title: 'Checklist, empty' } }),
  );
  out.push(
    widget('widget-files', 'w-connect', 380, y2, {
      data: { data: null, status: 'disconnected', title: 'Files, not connected' },
    }),
  );
  // two connected mailboxes, the second signed out (tab strip, "+", reconnect)
  out.push(
    widget('widget-inbox', 'w-inbox-accounts', 1840, y2, {
      data: { title: 'Inbox, two accounts', data: { view: inboxAccountsSample('master', FIXED_NOW) } },
    }),
  );
  out.push(widget('widget-progress', 'w-folded', 820, y2, { fold: true, data: { title: 'Progress, folded' } }));
  // tabs: three widgets in one window, the timeline open
  const host = widget('widget-timeline', 'w-tabs-a', 1200, y2, {
    tab: { host: 'w-tabs-a', index: 0, active: true },
    data: { title: 'Timeline' },
  });
  out.push(host);
  out.push(
    widget('widget-list', 'w-tabs-b', 1200, y2, {
      w: host.w,
      h: host.h,
      tab: { host: 'w-tabs-a', index: 1 },
      data: { title: 'List' },
    }),
  );
  out.push(
    widget('widget-note', 'w-tabs-c', 1200, y2, {
      w: host.w,
      h: host.h,
      tab: { host: 'w-tabs-a', index: 2 },
      data: { title: 'Note' },
    }),
  );
  // linked: three numbers in a row, and a checklist over a list in a column
  const y3 = y2 + 420;
  const kpi = (id: string, i: number) =>
    widget(
      'widget-kpi',
      id,
      i * (260 + 8),
      y3,
      { w: 260, h: 200, glue: { g: 'g-kpis', ax: 'row' }, data: { title: `Linked number ${i + 1}` } },
      `${id}-s`,
    );
  out.push(kpi('w-link-1', 0), kpi('w-link-2', 1), kpi('w-link-3', 2));
  out.push(
    widget('widget-checklist', 'w-col-1', 900, y3, {
      w: 320,
      h: 260,
      glue: { g: 'g-col', ax: 'col' },
      data: { title: 'Linked checklist' },
    }),
  );
  out.push(
    widget('widget-list', 'w-col-2', 900, y3 + 260 + 8, {
      w: 320,
      h: 260,
      glue: { g: 'g-col', ax: 'col' },
      data: { title: 'Linked list' },
    }),
  );
  return out;
}

// ---------------------------------------------------------------------------------------------- Cards

function cardsRegion(): Item[] {
  const out: Item[] = [];
  const col = (i: number) => i * 420;
  // filled, one of each, top row
  const filled = ['brief', 'testcard', 'conn', 'slack', 'note'];
  filled.forEach((t, i) => out.push(card(t, `c-${t}`, col(i), 0, 'filled')));
  const row2 = 520;
  ['result', 'link', 'image', 'voice', 'pagethumb'].forEach((t, i) =>
    out.push(card(t, `c-${t}`, col(i), row2, 'filled')),
  );
  // empty and state versions, bottom rows
  const row3 = row2 + 520;
  out.push(card('brief', 'c-brief-loading', col(0), row3, 'filled', { data: { loading: true } }));
  out.push(card('brief', 'c-brief-error', col(1), row3, 'empty', { data: { error: 'Could not load the brief.' } }));
  out.push(card('conn', 'c-conn-empty', col(2), row3, 'empty'));
  out.push(card('slack', 'c-slack-empty', col(3), row3, 'empty'));
  out.push(card('note', 'c-note-empty', col(4), row3, 'empty'));
  const row4 = row3 + 520;
  out.push(card('result', 'c-result-loading', col(0), row4, 'empty'));
  out.push(card('link', 'c-link-empty', col(1), row4, 'empty', { h: 120 }));
  out.push(
    card('link', 'c-link-loading', col(5), row4, 'empty', {
      h: 120,
      data: { url: 'https://example.org/loading', loading: true },
    }),
  );
  out.push(card('image', 'c-image-empty', col(2), row4, 'empty'));
  out.push(card('voice', 'c-voice-empty', col(3), row4, 'empty'));
  out.push(card('pagethumb', 'c-pagethumb-loading', col(4), row4, 'empty'));
  out.push(card('testcard', 'c-testcard-folded', col(5), 0, 'empty', { fold: true, w: 340 }));
  out.push(card('conn', 'c-conn-github', col(5), 140, 'filled', { data: { source: 'github' } }));
  // a Slack card whose list holds a direct message (its thread has no # and no channel name)
  const dm = card('slack', 'c-slack-dm', col(6), 0, 'filled');
  const dmRows = ((dm.data as { rows?: Array<Record<string, unknown>> }).rows ?? []).map((r, i) =>
    i === 0 ? { ...r, where: 'DM', isDm: true } : r,
  );
  out.push({ ...dm, data: { ...dm.data, rows: dmRows } });
  // the timer and the music card (D-122): one running, one playing; one at rest
  const row5 = row4 + 520;
  out.push(chip('timer', 'c-timer', col(0), row5, { data: { seconds: 1500, running: true } }));
  out.push(chip('timer', 'c-timer-idle', col(1), row5, { data: { seconds: 0, running: false } }));
  out.push(chip('music', 'c-music', col(2), row5, { data: { playing: true } }));
  out.push(chip('music', 'c-music-idle', col(3), row5, { data: { station: '', playing: false } }));
  return out;
}

// ---------------------------------------------------------------------------------------------- States

function statesRegion(): Item[] {
  const t = fx.stickyTexts(4);
  return [
    {
      id: 'state-locked-note',
      type: 'sticky',
      x: 0,
      y: 0,
      w: 200,
      h: 140,
      locked: true,
      by: 'you',
      born: 0,
      data: { text: `Locked: ${t[0]}`, color: 'sky', colorSet: true },
    },
    card('note', 'state-locked-card', 260, 0, 'filled', { locked: true, data: { title: 'Locked card' } }),
    {
      id: 'state-peach',
      type: 'sticky',
      x: 640,
      y: 0,
      w: 180,
      h: 126,
      by: 'you',
      born: 0,
      data: { text: t[1], color: 'peach', colorSet: true },
    },
    { ...sampleDoc('state-doc'), id: 'state-doc-2', x: 900, y: 0, born: 0 } as Item,
    {
      id: 'state-docked-hint',
      type: 'text',
      x: 0,
      y: 480,
      w: 760,
      h: 32,
      by: 'you',
      born: 0,
      data: { text: 'Docked: Links, Inbox and a doc on the left, Slack, Meetings and a table on the right' },
    },
  ];
}

// ---------------------------------------------------------------------------------------------- Docked

function docked(): Item[] {
  return [
    widget('widget-links', 'dock-links', 0, 0, {
      w: 360,
      dock: { side: 'left', col: 0, row: 0, w: 360 },
      data: { title: 'Links, docked' },
    }),
    widget('widget-inbox', 'dock-inbox', 0, 0, {
      w: 360,
      fold: true,
      dock: { side: 'left', col: 0, row: 1, w: 360 },
      data: { title: 'Inbox, docked and folded' },
    }),
    card('slack', 'dock-slack', 0, 0, 'filled', { w: 360, dock: { side: 'right', col: 0, row: 0, w: 360 } }),
    widget('widget-meetings', 'dock-meetings', 0, 0, {
      w: 360,
      dock: { side: 'right', col: 0, row: 1, w: 360 },
      data: { title: 'Meetings, docked' },
    }),
    // types that could not dock before D-98: a doc card on the left, a table card on the right
    {
      ...(sampleDoc('dock-doc') as Item),
      id: 'dock-doc',
      born: 0,
      w: 360,
      dock: { side: 'left', col: 0, row: 2, w: 360 },
    },
    widget('table', 'dock-table', 0, 0, {
      w: 360,
      dock: { side: 'right', col: 0, row: 2, w: 360 },
    }),
  ];
}

// ---------------------------------------------------------------------------------------------- assembly

/** Region ids, in "jump to region" order. */
export const MASTER_REGION_IDS = [
  'region-notes',
  'region-containers',
  'region-media',
  'region-data',
  'region-cards',
  'region-states',
] as const;

const GAP = 320;
/** Between rows: room for the region title chips above each region, which keep their screen size at the fit zoom. */
const ROW_GAP = 720;

/** Builds the master board. Pure: same output every call. */
export function masterBoard(): BoardFixture {
  const specs: Array<[string, string, () => Item[], string]> = [
    ['region-notes', 'Notes', notesRegion, 'yellow'],
    ['region-media', 'Media', mediaRegion, 'purple'],
    ['region-containers', 'Containers', containersRegion, 'blue'],
    ['region-data', 'Data widgets', dataRegion, 'green'],
    ['region-cards', 'Cards', cardsRegion, 'orange'],
    ['region-states', 'States', statesRegion, 'grey'],
  ];
  // rows of regions: [Notes, Media, Cards, States], [Containers, Data widgets]
  const rows = [
    [0, 1, 4, 5],
    [2, 3],
  ];
  const zones: Item[] = [];
  const content: Item[] = [];
  const infos: Record<string, RegionInfo> = {};
  let y = 0;
  for (const row of rows) {
    let x = 0;
    let rowH = 0;
    for (const i of row) {
      const [id, title, build, stroke] = specs[i]!;
      const raw = rounded(unborn(build()));
      // the planning matrix draws its Jody lane outside its box
      const r = region(id, title, raw, { stroke, padRight: id === 'region-containers' ? 420 : 0 });
      // put the region's top-left at (x, y)
      const dx = x - r.info.box.x;
      const dy = y - r.info.box.y;
      zones.push({ ...r.area, x: r.area.x + dx, y: r.area.y + dy });
      content.push(...shift(raw, dx, dy));
      infos[id] = { ...r.info, box: { ...r.info.box, x, y } };
      x += r.info.box.w + GAP;
      rowH = Math.max(rowH, r.info.box.h);
    }
    y += rowH + ROW_GAP;
  }
  const items = [...zones, ...content, ...docked()];
  return {
    id: 'master',
    title: 'Master board',
    blurb: 'Every registered item and widget type, in labelled regions, in several states.',
    items,
    regions: MASTER_REGION_IDS.map((id) => infos[id]!),
    start: { x: 0, y: 0, z: 0.2 },
  };
}
