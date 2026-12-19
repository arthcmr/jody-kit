import type { Item } from '../../board/core/types';
import type { Tone } from '../../board/core/layout/templates';
import type { LinkView } from '../../board/core/layout/flow';

/** `data` of a `frame` item (Kanban and the other templates). Per-cell arrays run row by row. */
export interface FrameData {
  /** Template id it was made from ('kanban', 'swot'...). */
  tpl?: string;
  /** Title in the bar. */
  title?: string;
  cols: number;
  rows: number;
  /** Cell labels ("To do", "Doing", "Done"). */
  labels: string[];
  /** Hint after each label ("Everything waiting"). */
  hints?: string[];
  /** Tone of each cell. */
  tones?: Tone[];
  /** The Done cell(s) (JK-34): cards dropped there fade. */
  done?: boolean[];
  /** Column and row fractions. */
  colW?: number[];
  rowH?: number[];
  [k: string]: unknown;
}
export type FrameItem = Item<FrameData>;

/** Open Graph preview of a link page (links/og.js). Strings only; nothing is rendered as HTML. */
export interface LinkPreview {
  image?: string;
  title?: string;
  desc?: string;
  icon?: string;
  site?: string;
}

/** `data` of a `link` item. */
export interface LinkData {
  url: string;
  /** Title (the page title or the user's own when `titleSet`). */
  title?: string;
  titleSet?: boolean;
  desc?: string;
  descSet?: boolean;
  /** A note under the card (gallery view). */
  note?: string;
  og?: LinkPreview;
  /** True while the preview is being fetched. */
  ogLoading?: boolean;
  [k: string]: unknown;
}
export type LinkItem = Item<LinkData>;

/** `data` of a `linkset` item (the Links card). */
export interface LinkSetData {
  title?: string;
  view?: LinkView;
  /** The header takes two rows (written by the card when it gets narrow). */
  narrowHead?: boolean;
  [k: string]: unknown;
}
export type LinkSetItem = Item<LinkSetData>;

/** `data` of an `area` item (Section). */
export interface SectionData {
  title?: string;
  /** Stroke key from SECTION_STROKES or a '#rrggbb'. Default 'grey'. */
  stroke?: string;
  /** Fill '#rrggbb'. Default white in every theme. */
  fill?: string;
  /** Jody reads what is inside when asked. */
  brain?: boolean;
  /**
   * Where the title chips sit. 'auto' (default, as the app): above the top left corner, inside it when the section is
   * small on screen. 'outside' keeps them above at every zoom (large sections seen from far, where inside they would
   * sit under the cards).
   */
  chips?: 'auto' | 'outside';
  /** 'task' draws the Jody task section look. Default: 'task' for `section` items with a `stage`, else 'board'. */
  variant?: 'board' | 'task';
  /** Task section: stage and autonomy. */
  stage?: 'working' | 'needs' | 'review' | 'done';
  aut?: 'auto' | 'ask' | 'suggest';
  [k: string]: unknown;
}
export type SectionItem = Item<SectionData>;

/** `data` of a `calendar` item. */
export interface CalendarData {
  title?: string;
  /** Month shown, 'YYYY-MM'. */
  month: string;
  [k: string]: unknown;
}
export type CalendarItem = Item<CalendarData>;

/** `data` of a `matrix` item. Zones are sized with `inboxW` and `jodyW`. */
export interface MatrixData {
  inboxW?: number;
  jodyW?: number;
  /** Show the "To sort" and "Jody" zones (default true). */
  zones?: boolean;
  [k: string]: unknown;
}
export type MatrixItem = Item<MatrixData>;

/** `data` of an `archive` item. */
export interface ArchiveData {
  title?: string;
  [k: string]: unknown;
}
export type ArchiveItem = Item<ArchiveData>;
