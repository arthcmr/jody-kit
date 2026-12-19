import { createContext, useContext } from 'react';

/**
 * `card` is a board card, `docked` a window in a sidebar (56 px header, no drop shadow), `flat` a sidebar section,
 * `tile` the board card with a large icon tile, a title over a subtitle and one trailing action (the timer and music
 * cards, jody-app D-122: 22 px radius, 36 px tile, 15.5 px title, 12.5 px subtitle, 32 px button, no header rule).
 */
export type CardFrameVariant = 'card' | 'docked' | 'flat' | 'tile';
/** How a folded card looks: only its header (`header`), or a 72 px bar (`bar`). */
export type CardFrameFoldLook = 'header' | 'bar';
/**
 * How loudly a card asks for attention. `calm` (the default) draws nothing; `watch` and `act` add a state rail and a
 * faint tint from the attention tokens. Colour is never the only cue: pair it with `attentionLabel` or an icon.
 */
export type CardFrameAttention = 'calm' | 'watch' | 'act';
/** What the body shows: the content, or one of the built-in states. */
export type CardFrameState = 'ready' | 'loading' | 'empty' | 'error' | 'connect';

export interface CardFrameCtx {
  variant: CardFrameVariant;
  /** False when open, else the fold look. */
  folded: false | CardFrameFoldLook;
}

export const CardFrameContext = createContext<CardFrameCtx>({ variant: 'card', folded: false });

/** The frame a part sits in (defaults to an open card when used alone). */
export const useCardFrame = (): CardFrameCtx => useContext(CardFrameContext);

/** Icon button of the header (WidgetFrame.jsx:263-281): 34 px, 10 px radius, muted. */
export const headerIconButton =
  'jk-cf-ib focus-ring grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] text-[color:var(--mute)] transition hover:bg-[color:var(--panel2)] hover:text-ink';

/** What differs per variant, as class names. */
export interface CardFrameLook {
  /** The root section. */
  shell: string;
  /** The header row (layout and height). */
  header: string;
  /** `data-pad` of the header. */
  headerPad: string;
  /** Header rule: `always`, only while `open`, or `never`. */
  rule: 'always' | 'open' | 'never';
  /** The icon cell. */
  icon: string;
  /** The inner tile when `iconTile` is set (empty: the cell is the tile). */
  iconTile: string;
  /** The title text. */
  title: string;
  /** The size of the rename field. */
  rename: string;
  /** The subtitle under the title. */
  subtitle: string;
  /** Header icon buttons (menu, fold, action). */
  button: string;
  /** Body overflow while it scrolls. */
  scroll: string;
  /** Body rounding. */
  round: string;
  /** Body padding that the variant always adds, and its `data-pad` (overrides `pad`). */
  bodyPad?: { cls: string; attr: string };
}

const BOARD_HEADER = 'flex shrink-0 items-center gap-2 pl-4 pr-2';
const TITLE = 'min-w-0 truncate font-sans font-bold leading-tight tracking-[-0.01em] text-ink';
const SUBTITLE = 'block truncate text-[12.5px] font-normal text-[color:var(--mute)]';
const ICON = 'grid h-[26px] w-[26px] flex-none place-items-center';
const ICON_TILE = 'grid h-[24px] w-[24px] place-items-center rounded-[7px] bg-[color:var(--acc)] text-white';

/** The variant table of CardFrame and its parts. */
export const CARD_FRAME_LOOK: Record<CardFrameVariant, CardFrameLook> = {
  card: {
    shell:
      'relative flex w-full flex-col rounded-[24px] border border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[var(--sh)]',
    header: `${BOARD_HEADER} h-[56px]`,
    headerPad: 'x',
    rule: 'open',
    icon: ICON,
    iconTile: ICON_TILE,
    title: `${TITLE} text-[15px]`,
    rename: '!text-[15px]',
    subtitle: SUBTITLE,
    button: headerIconButton,
    scroll: 'overflow-auto',
    round: 'rounded-b-[23px]',
  },
  docked: {
    shell: 'relative flex w-full flex-col rounded-[24px] border border-[color:var(--pline)] bg-[color:var(--panel)]',
    header: `${BOARD_HEADER} h-[56px]`,
    headerPad: 'x',
    rule: 'open',
    icon: ICON,
    iconTile: ICON_TILE,
    title: `${TITLE} text-[15px]`,
    rename: '!text-[15px]',
    subtitle: SUBTITLE,
    button: headerIconButton,
    scroll: 'overflow-auto',
    round: 'rounded-b-[23px]',
  },
  flat: {
    shell: 'relative flex w-full flex-col border-b border-[color:var(--pline)] bg-[color:var(--panel)]',
    header: `${BOARD_HEADER} h-[48px]`,
    headerPad: 'x',
    rule: 'always',
    icon: ICON,
    iconTile: ICON_TILE,
    title: `${TITLE} text-[14px]`,
    rename: '!text-[14px]',
    subtitle: SUBTITLE,
    button: headerIconButton,
    scroll: 'overflow-auto',
    round: '',
  },
  tile: {
    shell:
      'relative flex w-full flex-col overflow-hidden rounded-[22px] border border-[color:var(--pline)] bg-[color:var(--panel)] text-ink shadow-[var(--sh)]',
    header: 'flex shrink-0 items-center gap-3 px-4 pb-3 pt-3.5',
    headerPad: 'x y',
    rule: 'never',
    icon: 'grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-acc-soft text-acc-ink',
    iconTile: '',
    title: 'min-w-0 truncate font-sans text-[15.5px] font-semibold text-ink',
    rename: '!text-[15.5px]',
    subtitle: SUBTITLE,
    button:
      'jk-cf-ib tap focus-ring grid h-8 w-8 flex-none place-items-center rounded-[10px] text-[color:var(--mute)] transition hover:bg-[color:var(--panel2)] hover:text-ink',
    scroll: 'overflow-y-auto',
    round: '',
    bodyPad: { cls: 'px-4 pb-4', attr: 'x' },
  },
};
