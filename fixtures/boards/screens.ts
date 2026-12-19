// Board fixtures for the screen scenarios (docs/06 section 5): working board, planning, focus, templates, tables and
// charts, media and web, error states, heavy. Same rules as the master board: seeded, fixed coordinates, `born: 0`,
// synthetic data only, FIXED_NOW for every clock. Groups of items (a sticky with its sub-notes, a container with its
// children) are placed as one box with `flow`.
import type { Item } from 'jody-kit/board';
import {
  sampleDoc,
  sampleEdge,
  sampleLinks,
  sampleMedia,
  samplePlayer,
  samplePrompt,
  sampleWeb,
  templateItem,
  TEMPLATE_IDS,
} from 'jody-kit/items';
import { createSeed } from '../seed';
import { bounds, shift, type BoardFixture } from './build';
import { C, card, denseBoard, sticky, tidy, widget } from './scenarios';

/** The month every calendar on a scenario board shows (the fixed clock's month). */
export const FIXED_MONTH = '2026-01';

/** Places groups of items left to right, wrapping at `maxW`, `gap` apart; the first group's top left is `at`. */
export function flow(
  groups: readonly Item[][],
  opts: { at?: { x: number; y: number }; maxW?: number; gap?: number } = {},
): Item[] {
  const at = opts.at ?? { x: 0, y: 0 };
  const maxW = opts.maxW ?? 2200;
  const gap = opts.gap ?? 80;
  const out: Item[] = [];
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const g of groups) {
    const b = bounds(g);
    if (x > 0 && x + b.w > maxW) {
      x = 0;
      y += rowH + gap;
      rowH = 0;
    }
    out.push(...shift(g, at.x + x - b.x, at.y + y - b.y));
    x += b.w + gap;
    rowH = Math.max(rowH, b.h);
  }
  return out;
}

/** Calendars always show the fixed clock's month (samples read the real date when no month is set). */
const pinMonth = (items: Item[]): Item[] =>
  items.map((it) => (it.type === 'calendar' ? { ...it, data: { ...it.data, month: FIXED_MONTH } } : it));

/** The new-tab board: stickies with sub-notes, a Kanban, Links, a Section, linked brief and connector cards, data widgets. */
export function workingBoard(): BoardFixture {
  const texts = createSeed('working').stickyTexts(12);
  const notes = sticky.sample('wk-notes', { texts, at: { x: 0, y: 0 } });
  const kanban = C.frame!.sample('wk-kanban', { x: 0, y: 0 }, 'wk-kanban');
  const links = sampleLinks(
    {
      id: 'wk-links',
      type: 'linkset',
      x: 0,
      y: 0,
      w: 1004,
      h: 200,
      sized: { h: true },
      by: 'you',
      born: 0,
      data: { title: 'Reading list', view: 'summary' },
    },
    'wk-links',
    4,
  );
  const section = C.area!.sample('wk-section', { x: 0, y: 0 }, 'wk-section').map((it) =>
    it.id === 'wk-section' ? { ...it, data: { ...it.data, title: 'This week' } } : it,
  );
  const briefRow = [
    card('brief', 'wk-brief', 0, 0, { w: 340, h: 420, glue: { g: 'g-wk', ax: 'row' } }),
    card('conn', 'wk-conn', 348, 0, { w: 340, h: 420, glue: { g: 'g-wk', ax: 'row' } }),
  ];
  const data = [
    widget('widget-kpi', 'wk-kpi', 0, 0),
    widget('widget-timeline', 'wk-timeline', 0, 0),
    widget('widget-checklist', 'wk-check', 0, 0),
  ];
  const items = tidy(
    pinMonth(flow([notes, kanban, section, links, briefRow, ...data.map((d) => [d])], { maxW: 1700 })),
  );
  return {
    id: 'working',
    title: 'Working board',
    blurb: 'A used board: stickies with sub-notes, a Kanban, Links, a Section, linked cards and data widgets.',
    items,
    regions: [],
  };
}

/** The planning matrix with its inbox and Jody lanes, a calendar and a plan progress list. */
export function planningBoard(): BoardFixture {
  const matrix = C.matrix!.sample('pl-matrix', { x: 0, y: 0 }, 'pl-matrix');
  const calendar = C.calendar!.sample('pl-calendar', { x: 0, y: 0 }, 'pl-calendar');
  const plan = [
    widget('widget-checklist', 'pl-plan', 0, 0, { data: { title: 'Plan progress' } }),
    widget('widget-progress', 'pl-progress', 0, 0),
  ];
  // the matrix draws its inbox and Jody lanes outside its box: it starts 700 in and the gaps leave room for them
  const items = tidy(
    pinMonth(flow([matrix, calendar, [plan[0]!], [plan[1]!]], { at: { x: 700, y: 0 }, maxW: 5200, gap: 600 })),
  );
  return {
    id: 'planning',
    title: 'Planning',
    blurb: 'The priority matrix with its inbox and Jody lanes, a calendar to drop notes on, and plan progress.',
    items,
    regions: [],
  };
}

/** Item ids that stay at full strength in Focus; the playground page fades the rest. */
export const FOCUS_IDS = ['fc-note', 'fc-check'] as const;

/** Focus mode: a few items in focus and many faded around them. */
export function focusBoard(): BoardFixture {
  const texts = createSeed('focus').stickyTexts(8);
  const groups: Item[][] = [
    [
      {
        id: 'fc-note',
        type: 'sticky',
        x: 0,
        y: 0,
        w: 320,
        h: 224,
        sized: { w: true, h: true },
        by: 'you',
        born: 0,
        data: { text: texts[0], color: 'butter', colorSet: true },
      },
    ],
    [widget('widget-checklist', 'fc-check', 0, 0, { data: { title: 'Today' } })],
    [widget('widget-kpi', 'fc-kpi', 0, 0)],
    [widget('widget-timeline', 'fc-timeline', 0, 0)],
    sticky.sample('fc-other', { texts: texts.slice(1), at: { x: 0, y: 0 } }),
    [widget('widget-list', 'fc-list', 0, 0)],
  ];
  return {
    id: 'focus',
    title: 'Focus',
    blurb: 'Two items in focus, the rest faded; the timer panel is open.',
    items: tidy(flow(groups, { maxW: 1300 })),
    regions: [],
  };
}

/** Every template frame from the gallery (Kanban, SWOT, calendar, Eisenhower...), empty. */
export function templatesBoard(): BoardFixture {
  const groups = TEMPLATE_IDS.map((id): Item[] => {
    const t = templateItem(id, { x: 0, y: 0 });
    if (!t) return [];
    const it = { ...t, id: `tpl-${id}` } as Item;
    return [it.type === 'calendar' ? { ...it, data: { ...it.data, month: FIXED_MONTH } } : it];
  }).filter((g) => g.length);
  return {
    id: 'templates',
    title: 'Templates',
    blurb: `Every template frame from the gallery (${groups.length}).`,
    items: tidy(flow(groups, { maxW: 2400, gap: 120 })),
    regions: [],
  };
}

/** A table card with formulas, its chart card, each chart type. */
export function tablesChartsBoard(): BoardFixture {
  const D = (type: string, id: string, over: Partial<Item> = {}) => widget(type, id, 0, 0, over);
  const groups: Item[][] = [
    [D('table', 'tc-table')],
    [D('viz', 'tc-viz-auto', { data: { chart: 'auto' } })],
    [D('viz', 'tc-viz-line', { data: { chart: 'line', title: 'Line' } })],
    [D('viz', 'tc-viz-bar', { data: { chart: 'bar', title: 'Bars' } })],
    [D('widget-table', 'tc-widget-table')],
    [D('widget-kpi', 'tc-kpi'), D('widget-progress', 'tc-progress')].map((it, i) => ({ ...it, x: i * 340 })),
  ];
  return {
    id: 'tables-charts',
    title: 'Tables and charts',
    blurb: 'A table card with a formula column, chart cards that follow the rules or are forced to line and bar.',
    items: tidy(flow(groups, { maxW: 1500 })),
    regions: [],
  };
}

/** Image, video, audio, 3D model, a prompt node with arrows, a web window with device presets. */
export function mediaWebBoard(): BoardFixture {
  const m = (kind: Parameters<typeof sampleMedia>[1], id: string): Item =>
    ({ ...sampleMedia(id, kind), id, x: 0, y: 0, born: 0 }) as Item;
  const player = { ...samplePlayer('mw-player'), id: 'mw-player', x: 0, y: 0, born: 0 } as Item;
  const promptA = { ...samplePrompt('mw-prompt'), id: 'mw-prompt', x: 0, y: 0, born: 0 } as Item;
  const web = { ...sampleWeb('mw-web'), id: 'mw-web', x: 0, y: 0, born: 0 } as Item;
  const doc = { ...sampleDoc('mw-doc'), id: 'mw-doc', x: 0, y: 0, born: 0 } as Item;
  const image = m('image', 'mw-image');
  const laid = flow(
    [
      [image],
      [m('video', 'mw-video')],
      [m('audio', 'mw-audio')],
      [m('model', 'mw-model')],
      [player],
      [promptA],
      [web],
      [doc],
    ],
    { maxW: 1500 },
  );
  const edge = {
    ...sampleEdge('mw-edge', 'mw-image', 'mw-prompt'),
    id: 'mw-edge',
    data: { from: 'mw-image', to: 'mw-prompt', fs: 'e', ts: 'w' },
    born: 0,
  } as Item;
  return {
    id: 'media-web',
    title: 'Media and web',
    blurb:
      'Image, video, audio, a 3D model, a player, a prompt node with an arrow from the image, a web window and a document.',
    items: tidy([...laid, edge]),
    regions: [],
  };
}

/** Item type the error scenario registers: it throws while drawing, so the board shows its dashed placeholder. */
export const CRASH_TYPE = 'crash';

/** A crashed item, a connector that failed, a widget loading, an empty widget, not connected. */
export function errorsBoard(): BoardFixture {
  const groups: Item[][] = [
    [{ id: 'er-crash', type: CRASH_TYPE, x: 0, y: 0, w: 320, h: 200, by: 'jody', born: 0, data: {} }],
    [
      widget('widget-meetings', 'er-error', 0, 0, {
        data: { data: null, status: 'error', title: 'Meetings, failed to load' },
      }),
    ],
    [widget('widget-inbox', 'er-loading', 0, 0, { data: { data: null, status: undefined, title: 'Inbox, loading' } })],
    [
      widget('widget-checklist', 'er-empty', 0, 0, {
        data: { data: null, status: 'empty', title: 'Checklist, empty' },
      }),
    ],
    [
      widget('widget-files', 'er-connect', 0, 0, {
        data: { data: null, status: 'disconnected', title: 'Files, not connected' },
      }),
    ],
    [card('brief', 'er-brief', 0, 0, { data: { error: 'Could not load the brief.' } })],
    [card('link', 'er-link', 0, 0, { h: 120, data: { url: 'https://example.org/loading', loading: true } })],
  ];
  return {
    id: 'errors',
    title: 'Error states',
    blurb: 'A crashed item (dashed placeholder), a connector that failed, widgets loading, empty and not connected.',
    items: tidy(flow(groups, { maxW: 1500, gap: 60 })),
    regions: [],
  };
}

/** 500 items for performance checks. */
export function heavyBoard(): BoardFixture {
  const b = denseBoard(500);
  return {
    ...b,
    id: 'heavy',
    title: 'Heavy board',
    blurb: `${b.items.length} items: pan and drag should stay at 60 fps.`,
  };
}
