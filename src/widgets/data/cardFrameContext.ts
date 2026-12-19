import { createContext, useContext } from 'react';

/** `card` is a board card, `docked` a window in a sidebar (56 px header, no drop shadow), `flat` a sidebar section. */
export type CardFrameVariant = 'card' | 'docked' | 'flat';
/** How a folded card looks: only its header (`header`), or a 72 px bar (`bar`). */
export type CardFrameFoldLook = 'header' | 'bar';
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
