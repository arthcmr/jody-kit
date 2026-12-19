// Link (glue) constants, from jody-app lab/glueBase.js, lab/labState.js TUNED and lab/LabLayers.jsx (JoinFigma,
// InsertSlot). The visual ones are exported for the React layer; the core only uses the geometric ones.

/** World units between linked cards (glueBase.js:4). */
export const JOIN_GAP = 8;
/** A folded card's height (glueBase.js:5). */
export const FOLD_H = 52;
/** The Jody card (testcard without a variant) folds to a taller bar (glueBase.js:16). */
export const FOLD_H_JODY = 72;
/** Smallest sizes while a seam shares room between two cards (glueBase.js:9-10). */
export const MIN_W = 160;
export const MIN_H = 72;
/** A detached card steps this far out of its group (glue.js:181, 190). Also the pull that unlinks. */
export const UNLINK_PULL = 40;

/**
 * Types that could link in jody-app (glueBase.js CONNECTABLE). The kit decides by `caps.link`; this list is only for
 * the `parity` profile.
 */
export const CONNECTABLE: ReadonlySet<string> = new Set([
  'widget',
  'note',
  'result',
  'link',
  'image',
  'voice',
  'slack',
  'conn',
  'pagethumb',
  'doc',
  'media',
  'table',
  'viz',
  'web',
  'player',
  'prompt',
  'testcard',
]);

// ------------------------------------------------------------------ visuals (React layer), TUNED values

/** The held card shrinks to this scale once a drop would link (TUNED joinScale). */
export const JOIN_SCALE = 0.85;
/** ...and turns this many degrees (TUNED joinTilt is -1.5). */
export const JOIN_TILT = -1.5;
/** Tilt transition, ms (TUNED joinTiltMs). */
export const JOIN_TILT_MS = 0;
/** The held card slides this % of the way onto its landing spot (TUNED joinSnap). */
export const JOIN_SNAP = 100;
/** Slot corner radius on the seam side and on the far side, world units (TUNED joinNear, joinFar). */
export const JOIN_NEAR = 12;
export const JOIN_FAR = 28;
/** Insert slot radius (TUNED slotRad). */
export const SLOT_RAD = 28;
/** Seam line thickness, screen px (JoinFigma `T = 4 / z`). */
export const SEAM_LINE = 4;
/** Link pill across the seam, screen px: 30 x 22 for an upright seam, 22 x 30 for a level one. */
export const JOIN_PILL = { long: 30, short: 22, radius: 10 } as const;
/** Insert slot pill, screen px (InsertSlot: 32 x 24, radius 10). */
export const INSERT_PILL = { w: 32, h: 24, radius: 10 } as const;
/** Glow inside the target card along the seam, world units (JoinFigma gw 66, gin 13, blur 37). */
export const JOIN_GLOW = { width: 66, inset: 13, blur: 37, radius: 60 } as const;
/** Drop settle animation, ms (TUNED settleMs; dragAssist.js uses at least 120). */
export const SETTLE_MS = 260;
/** Glide after a join or a relayout, ms (labState.js bumpAnim default). */
export const GLIDE_MS = 420;
/** Middle area of a card that would make tabs, % of the card (TUNED joinMid). */
export const JOIN_MID = 64;
/** Z layers used by the join preview (docs/research/06 C.10). */
export const JOIN_Z = { slot: 0, glow: 5440, pillUnder: 5450, pillOnTop: 99000, pressingGlow: 5702 } as const;
