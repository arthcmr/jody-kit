// Path data of the pill icons (24 x 24, lucide strokes), as jody-app's lab/labState.js exports them (LINK_D, LINK_OFF_D,
// LOCK_D, LOCK_OPEN_D). The kit's React icons (IconLink, IconLinkOff in src/icons/board.tsx) draw the same paths; the overlay is
// imperative, so it needs the raw `d` strings.

/** Link: the join pill. */
export const LINK_D =
  'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71';
/** Broken link: Cmd over linked cards, the unlink preview. */
export const LINK_OFF_D = 'M9 17H7A5 5 0 0 1 7 7M15 7h2a5 5 0 0 1 4 5M8 12h3M2 2l20 20';
/**
 * Closed lock: the second card on a seam keeps its size. Since D-123 that is the default and the overlay draws nothing
 * for it, so the overlay no longer shows this icon; kept for hosts that show the default state themselves.
 */
export const LOCK_D =
  'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM7 11V7a5 5 0 0 1 10 0v4';
/** Open lock: Cmd on a seam (D-123): the second card gives way (one grows, the other shrinks). */
export const LOCK_OPEN_D =
  'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM7 11V7a5 5 0 0 1 9.9-1';
