/** Template frame constants (templates/frameOps.js:9-13). */
export const FRAME = { head: 64, pad: 12, gap: 12, label: 76, cardGap: 14 } as const;
/** Smallest frame (items/ZoneHandles.jsx:16) and smallest cell fraction when sizing sections (:117-125). */
export const FRAME_MIN = { w: 320, h: 220 } as const;
export const FRAME_SPLIT_MIN = 0.06;
/** Size assumed for a card that has none (frameOps.js layoutCell). */
export const DEFAULT_CARD = { w: 160, h: 112 } as const;
