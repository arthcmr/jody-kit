// Smaller focused boards for the playground's Scenarios page. Same rules as the master board: seeded, fixed
// coordinates, `born: 0`, synthetic data only.
import type { Item } from 'jody-kit/board';
import { containerItems, noteItems, sampleLinks } from 'jody-kit/items';
import { cardWidgets, dataWidgets } from 'jody-kit/widgets';
import { createSeed } from '../seed';
import { FIXED_NOW } from '../clock';
import { createRng } from '../rng';
import { region, rounded, unborn, type BoardFixture } from './build';

export const C = Object.fromEntries(containerItems.map((d) => [d.type, d]));
const D = Object.fromEntries(dataWidgets.map((d) => [d.type, d]));
const K = Object.fromEntries(cardWidgets.map((d) => [d.type, d]));
export const sticky = noteItems.find((d) => d.type === 'sticky')!;

export const widget = (type: string, id: string, x: number, y: number, over: Partial<Item> = {}): Item => {
  const s = D[type]!.sample(id, FIXED_NOW);
  return { id, type, x, y, w: s.w, h: s.h, by: 'jody', born: 0, ...over, data: { ...s.data, ...(over.data ?? {}) } };
};
export const card = (type: string, id: string, x: number, y: number, over: Partial<Item> = {}): Item => {
  const made = (K[type]!.create?.({ x, y }) ?? {}) as Partial<Item>;
  return {
    id,
    type,
    x,
    y,
    w: made.w ?? 320,
    h: made.h ?? 240,
    by: 'jody',
    born: 0,
    ...over,
    data: { ...K[type]!.sample(id, FIXED_NOW), ...(over.data ?? {}) },
  };
};
export const tidy = (items: Item[]) => rounded(unborn(items));

/** First run: nothing on the board. */
export function emptyBoard(): BoardFixture {
  return {
    id: 'empty',
    title: 'Empty board',
    blurb: 'A board with no items: pan, zoom and create with the tools.',
    items: [],
    regions: [],
  };
}

/** Stickies with sub-notes: open, folded, done, a small one, and loose stickies to drag in. */
export function notesBoard(): BoardFixture {
  const texts = createSeed('notes').stickyTexts(12);
  const items = tidy([
    ...sticky.sample('n1', { texts, at: { x: 0, y: 0 } }),
    ...sticky
      .sample('n2', { texts: texts.slice(3), at: { x: 520, y: 0 } })
      .map((it) => (it.id.endsWith('-task') ? { ...it, fold: true } : it)),
    ...['butter', 'pink', 'mint'].map((color, i): Item => ({
      id: `loose-${i}`,
      type: 'sticky',
      x: i * 200,
      y: 520,
      w: 160,
      h: 112,
      by: 'you',
      born: 0,
      data: { text: texts[6 + i], color, colorSet: true },
    })),
  ]);
  return {
    id: 'notes',
    title: 'Notes and sub-notes',
    blurb: 'Drag a loose sticky under a note to make it a sub-note; fold, check and reorder steps.',
    items,
    regions: [],
  };
}

/** A Kanban, a Links card and a Section, with loose stickies and link cards to drop in. */
export function dropInBoard(): BoardFixture {
  const kanban = C.frame!.sample('drop-kanban', { x: 0, y: 0 }, 'kanban');
  const links = sampleLinks(
    {
      id: 'links',
      type: 'linkset',
      x: 0,
      y: 700,
      w: 1004,
      h: 200,
      sized: { h: true },
      by: 'you',
      born: 0,
      data: { title: 'Reading list', view: 'summary' },
    },
    'drop-links',
    3,
  );
  const section = C.area!.sample('drop-section', { x: 1200, y: 700 }, 'section');
  const texts = createSeed('drop').stickyTexts(4);
  const loose: Item[] = [
    ...texts.map((text, i): Item => ({
      id: `drop-note-${i}`,
      type: 'sticky',
      x: 1400 + (i % 2) * 200,
      y: (i >> 1) * 150,
      w: 160,
      h: 112,
      by: 'you',
      born: 0,
      data: { text, color: 'butter' },
    })),
    card('link', 'drop-link-a', 1400, 320, { w: 320, h: 120, data: { view: 'compact' } }),
    card('note', 'drop-card', 1760, 320, { w: 280, h: 120 }),
  ];
  return {
    id: 'drop-in',
    title: 'Kanban, Links and Section drop-in',
    blurb: 'Drop stickies into Kanban columns, link cards into Links, anything into the Section; drag them back out.',
    items: tidy([...kanban, ...links, ...section, ...loose]),
    regions: [],
  };
}

/** Linked groups (a row, a column) and loose cards to link, ungroup and seam-resize. */
export function linkingBoard(): BoardFixture {
  const row = ['widget-kpi', 'widget-kpi', 'widget-progress'].map((t, i) =>
    widget(t, `row-${i}`, i * (300 + 8), 0, { w: 300, h: 220, glue: { g: 'g-row', ax: 'row' } }),
  );
  const col = ['widget-checklist', 'widget-list'].map((t, i) =>
    widget(t, `col-${i}`, 1100, i * (260 + 8), { w: 340, h: 260, glue: { g: 'g-col', ax: 'col' } }),
  );
  const loose = [
    widget('widget-note', 'loose-a', 0, 420),
    widget('widget-meetings', 'loose-b', 420, 420),
    card('image', 'loose-c', 840, 640),
  ];
  return {
    id: 'linking',
    title: 'Linking and grouping',
    blurb: 'Drag a card next to another to link it; pull it out to ungroup; drag a seam to resize both.',
    items: tidy([...row, ...col, ...loose]),
    regions: [],
  };
}

/** Docked windows on both sides (one folded) and cards to dock. */
export function dockingBoard(): BoardFixture {
  const items: Item[] = [
    widget('widget-links', 'dk-links', 0, 0, { w: 360, dock: { side: 'left', col: 0, row: 0, w: 360 } }),
    widget('widget-inbox', 'dk-inbox', 0, 0, { w: 360, fold: true, dock: { side: 'left', col: 0, row: 1, w: 360 } }),
    card('slack', 'dk-slack', 0, 0, { w: 360, dock: { side: 'right', col: 0, row: 0, w: 360 } }),
    widget('widget-timeline', 'float-a', 0, 0),
    widget('widget-kpi', 'float-b', 420, 0),
    card('conn', 'float-c', 0, 380),
  ];
  return {
    id: 'docking',
    title: 'Docking',
    blurb: 'Drag a card to a screen edge to dock it; drag a docked window out, or use its menu, to float it.',
    items: tidy(items),
    regions: [],
  };
}

/** About 300 items in labelled blocks, for pan, zoom and drag performance. */
export function denseBoard(n = 300): BoardFixture {
  const rng = createRng(4242);
  const texts = createSeed('dense').stickyTexts(40);
  const kinds = ['widget-kpi', 'widget-note', 'widget-checklist', 'widget-list'];
  const items: Item[] = [];
  const blocks: Item[][] = [[], [], [], []];
  for (let i = 0; i < n; i++) {
    const b = i % 4;
    const k = Math.floor(i / 4);
    const x = (k % 9) * 360 + (b % 2) * 3600;
    const y = Math.floor(k / 9) * 300 + (b >> 1) * 2700;
    const it: Item =
      i % 3 === 0
        ? widget(kinds[rng.int(0, kinds.length - 1)]!, `d-${i}`, x, y, { w: 320, h: 240 })
        : {
            id: `d-${i}`,
            type: 'sticky',
            x,
            y,
            w: 160 + rng.int(0, 2) * 40,
            h: 112 + rng.int(0, 2) * 28,
            by: 'you',
            born: 0,
            data: { text: texts[i % texts.length], color: ['butter', 'pink', 'mint', 'sky', 'lavender'][i % 5] },
          };
    blocks[b]!.push(it);
  }
  const zones = blocks.map((list, b) => region(`dense-${b}`, `Block ${b + 1}`, list, { pad: 60 }));
  items.push(...zones.map((z) => z.area), ...blocks.flat());
  return {
    id: 'dense',
    title: 'Dense board',
    blurb: `${items.length} items: pan, zoom and drag should stay smooth (only items near the view render).`,
    items: tidy(items),
    regions: zones.map((z) => z.info),
  };
}

/** jody-app's flat records, as stored today. Decoded through `jody-kit/board/compat` by the page. */
export function legacyRecords(): Array<{ id: string; type: string } & Record<string, unknown>> {
  const by = 'user';
  return [
    {
      id: 'lg-frame',
      type: 'frame',
      x: 0,
      y: 0,
      w: 1242,
      h: 540,
      tpl: 'kanban',
      title: 'Sprint',
      cols: 3,
      rows: 1,
      colW: [1, 1, 1],
      cells: [{ label: 'To do' }, { label: 'Doing' }, { label: 'Done' }],
      by,
      born: 0,
    },
    // stickies whose middle is in a cell become the frame's children
    {
      id: 'lg-k1',
      type: 'sticky',
      x: 60,
      y: 140,
      w: 180,
      h: 112,
      text: 'Write the release notes',
      color: 'butter',
      by,
      born: 0,
    },
    {
      id: 'lg-k2',
      type: 'sticky',
      x: 480,
      y: 140,
      w: 180,
      h: 112,
      text: 'Review the pricing copy',
      color: 'pink',
      by,
      born: 0,
    },
    {
      id: 'lg-s1',
      type: 'sticky',
      x: 0,
      y: 700,
      w: 160,
      h: 112,
      text: 'Plan the offsite',
      color: 'mint',
      fold: false,
      by,
      born: 0,
    },
    {
      id: 'lg-s2',
      type: 'sticky',
      x: 0,
      y: 820,
      w: 160,
      h: 44,
      text: 'Book the room',
      color: 'mint',
      size: 'small',
      stepOf: 'lg-s1',
      order: 0,
      done: true,
      by,
      born: 0,
    },
    {
      id: 'lg-s3',
      type: 'sticky',
      x: 0,
      y: 870,
      w: 160,
      h: 44,
      text: 'Send the invites',
      color: 'mint',
      size: 'small',
      stepOf: 'lg-s1',
      order: 1,
      by,
      born: 0,
    },
    {
      id: 'lg-ls',
      type: 'linkset',
      x: 400,
      y: 700,
      w: 680,
      h: 300,
      title: 'Links',
      view: 'compact',
      hSet: 300,
      collapsed: false,
      by,
      born: 0,
    },
    {
      id: 'lg-l1',
      type: 'link',
      x: 424,
      y: 780,
      w: 260,
      h: 46,
      url: 'https://field-notes.example.org/calm-planning',
      title: 'A field guide to calm planning',
      inSet: 'lg-ls',
      setAt: 1,
      by,
      born: 0,
    },
    {
      id: 'lg-l2',
      type: 'link',
      x: 704,
      y: 780,
      w: 260,
      h: 46,
      url: 'https://quarterly.example.org/review',
      title: 'The quarterly review template',
      inSet: 'lg-ls',
      setAt: 2,
      by,
      born: 0,
    },
    {
      id: 'lg-w1',
      type: 'widget',
      x: 1400,
      y: 0,
      w: 320,
      h: 220,
      kind: 'note',
      title: 'Legacy widget',
      collapsed: false,
      by: 'jody',
      born: 0,
    },
    {
      id: 'lg-n1',
      type: 'note',
      x: 1400,
      y: 300,
      w: 280,
      h: 120,
      title: 'Note',
      text: 'Decoded from a legacy record.',
      glue: { g: 'lg-g', ax: 'x' },
      by: 'jody',
      born: 0,
    },
    {
      id: 'lg-n2',
      type: 'note',
      x: 1688,
      y: 300,
      w: 280,
      h: 120,
      title: 'Note',
      text: 'Linked to the one on its left.',
      glue: { g: 'lg-g', ax: 'x' },
      by: 'jody',
      born: 0,
    },
  ];
}
