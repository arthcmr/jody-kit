// Seeded sample data for each container, so a board (stories, the playground, the master board) can seed one.
// src/ may not import fixtures/ (BUILD_GUIDE rule 6), so this keeps its own small synthetic tables in the same style:
// invented titles, example.org links. Same seed, same output.
import type { Item } from '../../board/core/types';
import { cellsLayoutOps, frameModelOf } from '../../board/core/layout/cells';
import { VIEW_H, VIEW_W, flowLayout, headOf, type LinkView } from '../../board/core/layout/flow';
import { archiveLayoutOps } from '../../board/core/layout/free';
import { calCellBox, daysOf, gridDays, calViewOf, ymOf, type CalShape } from '../../board/core/layout/calendar';
import { matrix as M } from '../../board/core/layout';
import { applyOps } from '../../board/core/model/store';

const CARDS = [
  'Draft the launch notes',
  'Review the onboarding copy',
  'Fix the export button',
  'Plan the team offsite',
  'Write the weekly update',
  'Sort the design feedback',
  'Book the venue',
  'Update the pricing page',
  'Clean up old tickets',
  'Interview two candidates',
];
const LINKS: Array<[string, string, string]> = [
  [
    'A field guide to calm planning',
    'How small teams keep a weekly rhythm without the meetings.',
    'field-notes.example.org',
  ],
  ['Notes on writing short', 'Cut the first paragraph, then cut it again.', 'the-margin.example.net'],
  ['The quarterly review template', 'Three questions that make reviews useful.', 'quarterly.example.org'],
  ['Shipping on Fridays', 'Why the team stopped fearing the weekend deploy.', 'workbench.example.net'],
  ['Color for dashboards', 'Fewer colors, clearer charts.', 'studio-journal.example.org'],
  ['Async by default', 'Writing it down beats another call.', 'field-notes.example.org'],
  ['A better standup', 'Yesterday, today and what is in the way, in five minutes.', 'workbench.example.net'],
  ['Naming things', 'The hardest problem, made a little easier.', 'the-margin.example.net'],
  ['Weekly review, the short version', 'Get clear, get current, get creative.', 'quarterly.example.org'],
  ['Roadmaps people read', 'One page, three horizons.', 'studio-journal.example.org'],
];

/** mulberry32 over a string or number seed. */
export function sampleRng(seed: number | string = 1): () => number {
  let a =
    typeof seed === 'number'
      ? seed >>> 0
      : [...String(seed)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 2166136261);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pickN = <T>(rnd: () => number, list: readonly T[], n: number): T[] => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a.slice(0, Math.min(n, a.length));
};

const settle = (items: Item[], ops: ReturnType<typeof cellsLayoutOps>): Item[] => {
  const st = applyOps({ items: Object.fromEntries(items.map((i) => [i.id, i])), order: items.map((i) => i.id) }, ops);
  return st.order.map((id) => st.items[id]!);
};

/** A Kanban (or any frame `base`) with `n` sticky cards laid out by the core cells layout. Container first. */
export function sampleFrame(base: Item, seed: number | string = 1, n = 5): Item[] {
  const rnd = sampleRng(seed);
  const m = frameModelOf(base);
  const cells = m.cols * m.rows;
  const kids: Item[] = pickN(rnd, CARDS, n).map((text, k) => ({
    id: `${base.id}-c${k + 1}`,
    type: 'sticky',
    x: base.x,
    y: base.y,
    w: 180,
    h: 112,
    parent: { id: base.id, slot: k % cells, order: Math.floor(k / cells) },
    data: { text, color: ['yellow', 'green', 'blue', 'pink'][k % 4] },
  }));
  return settle([base, ...kids], cellsLayoutOps(base, m, kids));
}

/** A Links card with `n` link members flowed by the core flow layout. */
export function sampleLinks(base: Item, seed: number | string = 1, n = 6): Item[] {
  const rnd = sampleRng(seed);
  const view = ((base.data as { view?: LinkView }).view || 'gallery') as LinkView;
  const kids: Item[] = pickN(rnd, LINKS, n).map(([title, desc, site], k) => ({
    id: `${base.id}-l${k + 1}`,
    type: 'link',
    x: 0,
    y: 0,
    w: VIEW_W[view],
    h: VIEW_H[view],
    parent: { id: base.id, order: k },
    data: {
      url: `https://${site}/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title,
      og: { title, desc, site },
    },
  }));
  const lay = flowLayout(base, kids, { gap: view === 'compact' ? 12 : 20, head: headOf(base) });
  return [{ ...base, h: lay.h }, ...kids.map((k) => ({ ...k, ...lay.at[k.id]! }))];
}

/** Room kept free at the top of a sampled section for its title chip, world units. */
const SECTION_TOP = 96;

/** A section with a few notes inside (membership is geometric). */
export function sampleSection(base: Item, seed: number | string = 1, n = 3): Item[] {
  const rnd = sampleRng(seed);
  const kids: Item[] = pickN(rnd, CARDS, n).map((text, k) => ({
    id: `${base.id}-s${k + 1}`,
    type: 'sticky',
    x: base.x + 48 + k * 204,
    // below the title chip, which sits inside the top-left corner when the section is small on screen
    y: base.y + SECTION_TOP + (k % 2) * 40,
    w: 180,
    h: 112,
    data: { text, color: 'yellow' },
  }));
  return [base, ...kids];
}

/**
 * A calendar with `n` notes on days of what it shows: the month grid, the week, the day. In the Year view the notes
 * keep their dates but wait off the board (`calAway`), like the app's.
 */
export function sampleCalendar(base: Item, seed: number | string = 1, n = 5): Item[] {
  const rnd = sampleRng(seed);
  const shape = base.data as CalShape;
  const view = calViewOf(shape);
  const month = shape.month || ymOf(new Date());
  // synthetic data: today is only read when a calendar stores neither `day` nor `month`
  const shown = daysOf(shape, shape.day || `${month}-01`);
  const days = shown.length ? shown : gridDays(month);
  const cell = shown.length ? view : 'month';
  const lo = cell === 'month' ? 7 : 0;
  const span = cell === 'month' ? 28 : days.length;
  const kids: Item[] = pickN(rnd, CARDS, n).map((text, k) => {
    const i = lo + Math.floor(rnd() * span);
    const b = calCellBox(base, i, cell);
    return {
      id: `${base.id}-n${k + 1}`,
      type: 'sticky',
      x: Math.round(base.x + b.x + 8),
      y: Math.round(base.y + b.y + 30 + (cell === 'month' ? 0 : k * 96)),
      w: Math.min(150, Math.round(b.w - 16)),
      h: 84,
      data: {
        text,
        color: 'yellow',
        size: 'small',
        cal: { id: base.id, date: days[i]!, dx: 8, dy: 30 + (cell === 'month' ? 0 : k * 96) },
        ...(shown.length ? {} : { calAway: true }),
      },
    };
  });
  return [base, ...kids];
}

/** The planning matrix with a sticky in some zones. */
export function sampleMatrix(base: Item, seed: number | string = 1, n = 4): Item[] {
  const rnd = sampleRng(seed);
  const box = M.matrixBoxOf(base);
  const keys: M.ZoneKey[] = ['now', 'later', 'delegate', 'eliminate', 'inbox', 'jody'];
  const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
  const kids: Item[] = pickN(rnd, CARDS, n).map((text, k) => {
    const key = keys[k % keys.length]!;
    const p = M.freeSlot(box, key, placed);
    placed.push({ ...p, w: M.STICKY.w, h: M.STICKY.h });
    return {
      id: `${base.id}-p${k + 1}`,
      type: 'sticky',
      ...p,
      w: M.STICKY.w,
      h: M.STICKY.h,
      data: { text, color: 'yellow', q: key },
    };
  });
  return [base, ...kids];
}

/** The Archive with `n` faded cards in it. */
export function sampleArchive(base: Item, seed: number | string = 1, n = 3): Item[] {
  const rnd = sampleRng(seed);
  const kids: Item[] = pickN(rnd, CARDS, n).map((text, k) => ({
    id: `${base.id}-a${k + 1}`,
    type: 'sticky',
    x: base.x,
    y: base.y,
    w: 180,
    h: 112,
    parent: { id: base.id, order: k },
    data: { text, color: 'yellow', archived: true },
  }));
  return settle([base, ...kids], archiveLayoutOps(base, kids));
}
