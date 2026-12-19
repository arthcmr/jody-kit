// Item and data shapes of the notes unit. Field names are jody-app's flat sticky fields (items/Sticky.jsx,
// items/stickyText.js, overlays/StickyBar.jsx), so `board/compat` maps stored records into `data` unchanged.
import type { Item } from '../../board/core/types';

/** Text alignment on a sticky. Unset: centre on a main sticky, left on a small one or a sub-note. */
export type StickyAlign = 'left' | 'center' | 'right';
/** Font family key (stickyText.js FONTS). Unset is sans. */
export type StickyFont = 'sans' | 'serif' | 'mono' | 'hand';

/**
 * `data` of a `sticky` item. A sub-note is a `sticky` with `item.parent = { id, order }` (legacy `stepOf` + `order`),
 * `size: 'small'`, and `done` for its checkbox.
 */
export type StickyData = {
  /** Plain text. Line breaks are kept; no HTML. */
  text?: string;
  /** Palette key (`butter`, `sky`...) or a custom `#rrggbb`. */
  color?: string;
  /** True once the person picked the color: it then wins over the yellow / light blue defaults. */
  colorSet?: boolean;
  /** 'small' for the one-line card; unset (or null) for Main. */
  size?: 'small' | null;
  font?: StickyFont | null;
  /** Explicit text size in px (8-96). Unset: the automatic length-based size. */
  fs?: number | null;
  bold?: boolean;
  strike?: boolean;
  /** Bullets: one per line. */
  list?: boolean;
  align?: StickyAlign | null;
  /** Web link; only http(s) opens. */
  href?: string | null;
  /** Sub-note checkbox. */
  done?: boolean;
  /** Done look on a main sticky (and archived ones). */
  faded?: boolean;
  /** Hidden ("shy") state. */
  shy?: boolean;
  /** Source tag shown instead of the author ("Slack", "Gmail"). */
  src?: string;
  /** On a shared page: the person who wrote it. */
  who?: { id?: string; name?: string };
  /** True when the sticky came from someone else on a shared page. */
  remote?: boolean;
  /** Id of Jody's task card it belongs to (such a sticky holds no steps). */
  task?: string;
  /** Legacy fold flag (the kit field is `item.fold`). Read as a fallback. */
  fold?: boolean;
};
export type StickyItem = Item<StickyData>;

/** `data` of a `text` item (items/Text.jsx). */
export type TextData = { text?: string };
export type TextItemModel = Item<TextData>;

/** `data` of a `stroke` item (items/Stroke.jsx). Points are relative to the item's x, y. */
export type StrokeData = {
  points?: ReadonlyArray<readonly [number, number]>;
  /** Any CSS color. Unset: the theme ink, so a drawing stays readable in dark mode. */
  color?: string;
  /** Stroke width in px (default 3). */
  width?: number;
};
export type StrokeItem = Item<StrokeData>;

/** An open question a sticker carries (Jody asks, you pick an option). */
export type StickerQuestion = { text: string; options: string[]; answered?: boolean };
/** `data` of a `sticker` item (items/Sticker.jsx). The parent is `item.parent.id`; the board places it at parent + dx, dy. */
export type StickerData = {
  /** STICKERS key. */
  kind?: string;
  /** Offset from the parent's top-left (legacy fields, kept for the codec). */
  dx?: number;
  dy?: number;
  /** Note bubble text. */
  note?: string;
  noteMode?: 'always' | 'hover';
  /** Show the note until this time (ms), then on hover only. */
  noteUntil?: number;
  noteSide?: 'right' | 'left' | 'bottom';
  question?: StickerQuestion;
  /** Pulse while the question is open. */
  pulse?: boolean;
};
export type StickerItem = Item<StickerData>;

/**
 * Optional members a board may add to the ItemApi of a child (runtime.ts allows optional additions). With them a
 * sub-note can add the next one, remove itself and close the gap, and move the editor; without them it falls back to
 * what its own box tells (see noteOps.ts).
 */
export interface NoteApiExtras {
  /** The parent item of this child. */
  parentItem?: Item;
  /** All children of the parent, in order (this item included). */
  siblings?: Item[];
  /** Start editing another item (the new sub-note after Enter, the previous after Backspace). */
  editItem?(id: string): void;
  /** Id for a new item. */
  newId?(): string;
}

/** Format state the StickyBar shows and edits. */
export interface StickyFormat {
  /** Color key or `#rrggbb` as shown (after the defaults). */
  color: string;
  font: StickyFont;
  /** Null: automatic. */
  fs: number | null;
  bold: boolean;
  strike: boolean;
  href: string;
  list: boolean;
  /** Effective alignment. */
  align: StickyAlign;
  size: 'main' | 'small';
}
