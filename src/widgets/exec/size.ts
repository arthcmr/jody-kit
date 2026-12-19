// How much room a view needs. A card on a board has a fixed size, so whoever places it (a board builder, a story, the
// gallery) asks here first: the default width of the kind, and a height that fits the content, so that nothing is cut
// off by the card. Pure arithmetic over the view's rows and sentences; `fits.test` and the story tests hold it to the
// real layout. Past `MAX_H` a card stops growing and its body scrolls.
import { fmt, rich, type ExecFormatOptions } from './format';
import type { Cell, ExecView, ExecViewKind, ExecViewOf, Rich } from './types';

/** Default and smallest size of a card, by the kind of view it draws. The default height is for typical content. */
export const EXEC_KIND_SIZE: Record<ExecViewKind, { w: number; h: number; min: { w: number; h: number } }> = {
  stat: { w: 320, h: 280, min: { w: 240, h: 200 } },
  target: { w: 340, h: 256, min: { w: 260, h: 220 } },
  ranked: { w: 340, h: 380, min: { w: 260, h: 220 } },
  promises: { w: 380, h: 400, min: { w: 280, h: 220 } },
  people: { w: 380, h: 360, min: { w: 280, h: 220 } },
  timeline: { w: 420, h: 310, min: { w: 300, h: 220 } },
  funnel: { w: 340, h: 360, min: { w: 240, h: 240 } },
  stacked: { w: 360, h: 330, min: { w: 260, h: 220 } },
  heat: { w: 380, h: 270, min: { w: 260, h: 200 } },
  series: { w: 400, h: 306, min: { w: 300, h: 280 } },
  table: { w: 420, h: 340, min: { w: 300, h: 220 } },
  thumbs: { w: 380, h: 360, min: { w: 260, h: 240 } },
  agenda: { w: 340, h: 420, min: { w: 260, h: 240 } },
  split: { w: 440, h: 264, min: { w: 280, h: 220 } },
};

/** Tallest a card is sized to fit its content. Past this its body scrolls. */
export const MAX_H = 640;

/** Height of the card around the body: the tile header (title over subtitle) and the body's bottom padding. */
const HEADER = 66;
const BODY_PAD = 16;
/** Height of the provenance footer. */
const FOOTER = 38;
/** Left and right padding of the body. */
const SIDE = 32;
/** Average width of a character of small text, in px (12 to 13 px Libre Franklin). */
const CHAR = 6.4;

/** Lines a sentence takes at a width. */
function lines(text: Rich | undefined, width: number, max = 6): number {
  const n = rich(text).length;
  if (!n) return 0;
  return Math.min(max, Math.max(1, Math.ceil((n * CHAR) / Math.max(60, width))));
}
/** Lines a wrapping row of short labels takes (a legend), given each label's text. */
function wrapRows(labels: string[], width: number, extra = 22, gap = 14): number {
  let rows = 1;
  let x = 0;
  for (const l of labels) {
    const w = Math.min(width, l.length * CHAR + extra);
    if (x > 0 && x + w > width) {
      rows += 1;
      x = 0;
    }
    x += w + gap;
  }
  return labels.length ? rows : 0;
}

/** Width of a character of table text (12 px), the padding after a cell, and the widest a text cell is drawn (15em). */
const TABLE_CHAR = 6.6;
const TABLE_PAD = 8;
const TABLE_TEXT_MAX = 180;

const cellText = (c: Cell | undefined, o: ExecFormatOptions): string =>
  c === undefined
    ? ''
    : typeof c === 'string'
      ? c
      : 'unit' in c
        ? fmt(c, o)
        : c.value
          ? fmt(c.value, o)
          : rich(c.text, o);

/**
 * Which columns of a table fit a width, as indices in order. Each column needs room for its widest cell or heading (a
 * text column at most 15em: past that it truncates). While they do not fit, the column with the lowest priority (3,
 * then 2; the right-most first) is left out. Priority 1 columns always stay.
 */
export function execTableColumns(view: ExecViewOf<'table'>, width: number, o: ExecFormatOptions = {}): number[] {
  const need = view.columns.map((c, i) => {
    const chars = Math.max(c.label.length, ...view.rows.slice(0, 50).map((r) => cellText(r[i], o).length));
    const px = chars * TABLE_CHAR;
    return (c.align === 'end' ? px : Math.min(TABLE_TEXT_MAX, px)) + TABLE_PAD;
  });
  const keep = view.columns.map((_, i) => i);
  let total = need.reduce((a, n) => a + n, 0);
  while (total > width) {
    let drop = -1;
    for (const i of keep) {
      const p = view.columns[i]!.priority ?? 1;
      if (p > 1 && (drop < 0 || p >= (view.columns[drop]!.priority ?? 1))) drop = i;
    }
    if (drop < 0) break;
    keep.splice(keep.indexOf(drop), 1);
    total -= need[drop]!;
  }
  return keep;
}

/** Height of a view's content at a body width, in px. */
function contentHeight(view: ExecView, w: number): number {
  switch (view.kind) {
    case 'stat': {
      const note = lines(view.note, w) * 18;
      return (
        18 + // label
        44 + // figure
        (view.delta && view.delta.value !== null ? 28 : 0) +
        (view.spark && view.spark.length > 1 && !view.target ? 50 : 0) +
        (view.target ? 46 : 0) +
        (note ? note + 10 : 0)
      );
    }
    case 'target': {
      const legend = wrapRows(
        [...view.segments.map((s) => `${s.label} 0000000`), `${view.targetLabel ?? 'Target'} 0000000`],
        w,
        14,
        16,
      );
      return 30 + 12 + 14 + 12 + legend * 22 + (view.caption ? lines(view.caption, w) * 18 + 12 : 0);
    }
    case 'ranked':
      return (
        (view.summary ? lines(view.summary, w) * 18 + 8 : 0) +
        (view.total ? 40 : 0) +
        view.rows.reduce((a, r) => a + 15 + 19 + (r.sub !== undefined ? 17 : 0) + (r.share !== undefined ? 10 : 0), 0)
      );
    case 'promises':
      return (
        (view.summary ? lines(view.summary, w) * 18 + 8 : 0) +
        view.rows.reduce((a, r) => a + 21 + Math.max(lines(r.text, w - 150, 2) * 19 + 19, r.stake ? 58 : 24), 0)
      );
    case 'people':
      return (view.summary ? lines(view.summary, w) * 18 + 8 : 0) + view.rows.length * 55;
    case 'timeline':
      return 24 + view.lanes.reduce((a, l) => a + 6 + Math.max(22, 16 + (l.sub !== undefined ? 15 : 0)), 0);
    case 'funnel':
      return view.stages.length * 36 + Math.max(0, view.stages.length - 1) * 26;
    case 'stacked':
      return (
        view.bars.length * 48 +
        12 +
        wrapRows(
          view.legend.map((l) => l.label),
          w,
        ) *
          22
      );
    case 'heat': {
      const cols = Math.max(1, view.columns ?? view.cols?.length ?? view.cells.length);
      const grid = !!view.rows?.length || cols < view.cells.length;
      return (
        Math.ceil(view.cells.length / cols) * (grid ? 29 : 31) +
        (view.cols?.length ? 30 : 0) +
        (view.scale === 'sequential' ? 24 : 0) +
        (view.caption ? lines(view.caption, w) * 18 + 10 : 0)
      );
    }
    case 'series':
      return 180 + (view.series.length + (view.plan ? 1 : 0) > 1 ? 24 : 0);
    case 'table':
      return 28 + view.rows.length * 27;
    case 'thumbs': {
      const cols = Math.max(2, Math.floor((w + 10) / 106));
      const tile = (w - (cols - 1) * 10) / cols;
      if (view.layout === 'hero' && view.items.length > 0)
        return (w * 7) / 16 + 52 + Math.ceil((view.items.length - 1) / cols) * (tile * 0.75 + 52);
      return Math.ceil(view.items.length / cols) * (tile * 0.75 + 52);
    }
    case 'agenda':
      return view.blocks.reduce(
        // a block: the gap above it (10) after the first, its heading (22), then its items 4 apart: 32 each, or 49 with a
        // second line (row padding, a 13 px title, an 11.5 px line); an empty block says so in one line (19)
        (a, b, i) =>
          a +
          (i ? 10 : 0) +
          22 +
          (b.items.length
            ? b.items.reduce((x, it) => x + (it.sub !== undefined ? 49 : 32), 0) + (b.items.length - 1) * 4
            : 19),
        0,
      );
    case 'split': {
      const parts = view.parts.filter((p) => p.kind !== 'split').slice(0, 2);
      const side = w >= 380 && parts.length === 2;
      const hs = parts.map((p) => contentHeight(p, side ? (w - 41) / 2 : w));
      return side ? Math.max(0, ...hs) : hs.reduce((a, h) => a + h, 0) + (hs.length - 1) * 14;
    }
  }
}

export interface ExecViewSizeOptions {
  /** Card width in px. Default: the default width of the view's kind. */
  width?: number;
  /** The card has a provenance footer. Default true. */
  footer?: boolean;
  /** The card shows the take and treatment switch. Default false. */
  switcher?: boolean;
  /** Tallest size returned. Default `MAX_H`, past which a card's body scrolls. Tests pass Infinity to check the estimate. */
  maxHeight?: number;
}

/**
 * The size at which a card shows a view without cutting anything off: the default width of its kind and a height
 * that fits its rows, legend and sentences, between the kind's smallest height and `MAX_H`.
 */
export function execViewSize(view: ExecView, opts: ExecViewSizeOptions = {}): { w: number; h: number } {
  const base = EXEC_KIND_SIZE[view.kind];
  const w = opts.width ?? base.w;
  const chrome = HEADER + BODY_PAD + (opts.footer === false ? 0 : FOOTER) + (opts.switcher ? 40 : 0);
  const h = Math.ceil(contentHeight(view, w - SIDE) + chrome + 8);
  return { w, h: Math.min(opts.maxHeight ?? MAX_H, Math.max(base.min.h, h)) };
}

/** Width of a source card on a board. */
export const EXEC_SOURCE_W = 280;

/**
 * The size of a source card (`SourceCard`) that lists `feeds` card titles: its width and a height that fits the list
 * at that width, so nothing is cut off.
 */
export function execSourceSize(feeds: readonly string[], width = EXEC_SOURCE_W): { w: number; h: number } {
  const text = `Feeds ${feeds.length ? feeds.join(', ') : 'No card reads it yet.'}`;
  const n = Math.max(1, Math.ceil((text.length * CHAR) / Math.max(60, width - SIDE)));
  return { w: width, h: Math.ceil(HEADER + 6 + n * 18 + BODY_PAD + 8) };
}
