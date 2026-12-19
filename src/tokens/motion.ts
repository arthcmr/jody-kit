// Motion constants for JS. The same numbers as the CSS tokens in tokens.css (--dur-*, --ease-*) and as the durations in
// base/animations.css. Durations are milliseconds. Source: jody-app newtab/styles.css and lab/labState.js (TUNED).

/** Core durations, mirrored by `--dur-fast`, `--dur`, `--dur-slow`, `--dur-mode`. */
export const DUR = { fast: 120, base: 160, slow: 200, mode: 380 } as const;

/** Durations of the named animations (`anim-*` classes) and board transitions. */
export const DURATION = {
  ...DUR,
  /** anim-pop */ pop: 420,
  /** anim-sticker */ sticker: 520,
  /** anim-fade-up */ fadeUp: 260,
  /** anim-fade-down */ fadeDown: 320,
  /** anim-slide-in */ slideIn: 220,
  /** anim-row-in */ rowIn: 520,
  /** anim-grow-x */ growX: 900,
  /** anim-poof */ poof: 240,
  /** anim-fade-out */ fadeOut: 280,
  /** Planning to Focus: card rise */ modeRise: 440,
  /** Items moved by Jody glide (item-anim) */ itemGlide: 820,
  /** Connect and fold glide (lab-anim) */ labGlide: 340,
  /** Cards sliding apart when one drops between them (lab-part) */ part: 260,
  /** A window settling into its dock slot (anim-dockin) */ dockIn: 260,
  /** Focus card zoom (lab-zoom) */ focusZoom: 260,
  /** Join preview, ghost and seam fade (lab-in) */ labIn: 160,
  /** Join wash fade (lab-wash-in) */ washIn: 200,
  /** Hover: scale in and out of a hovered card */ hoverIn: 160,
  /** Hover: the filter (shadow) */ hoverFilter: 120,
  /** Hold: a held card scales up */ holdIn: 160,
  /** Hold: and settles back */ holdOut: 220,
  /** Join tilt and shrink transform of a held card */ join: 180,
  /** Timer shake */ shake: 220,
  /** Agent click ripple */ ripple: 560,
  /** Agent arrow press */ cursorPress: 140,
  /** Spinning shimmer loop */ shimmer: 1200,
  /** Pulse rings */ pulse: 1800,
  /** Mic live ring */ micLive: 1400,
  /** Caret blink */ caret: 1000,
  /** Question sticker breathing */ qAttn: 1800,
} as const;

/** Easing curves as CSS strings; the same values as `--ease-*` in tokens.css. */
export const EASING = {
  out: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  pop: 'cubic-bezier(0.2, 0.9, 0.25, 1.2)',
  sticker: 'cubic-bezier(0.2, 0.9, 0.25, 1.25)',
  glide: 'cubic-bezier(0.45, 0.05, 0.2, 1)',
  settle: 'cubic-bezier(0.26, 1.17, 0.42, 1.08)',
  cursor: 'cubic-bezier(0.3, 0.7, 0.4, 1.4)',
} as const;

/** A cubic bezier as the four numbers `[x1, y1, x2, y2]`, for the Web Animations API or a JS tween. */
export type Bezier = readonly [number, number, number, number];

/** The same curves as number tuples, plus the curves the cursor engine ships (lab/labState.js TUNED). */
export const BEZIER = {
  out: [0.2, 0.8, 0.2, 1],
  pop: [0.2, 0.9, 0.25, 1.2],
  sticker: [0.2, 0.9, 0.25, 1.25],
  glide: [0.45, 0.05, 0.2, 1],
  settle: [0.26, 1.17, 0.42, 1.08],
  cursor: [0.3, 0.7, 0.4, 1.4],
  /** Connect preview (joinEase), 0.66 s. */
  join: [0.26, 1.17, 0.42, 1.08],
  /** Hold in (holdEaseIn), 0.1 s. */
  holdIn: [0.52, 0.12, 0.46, 0.94],
  /** Hold out (holdEaseOut), 0.22 s. */
  holdOut: [0.2, 0.8, 0.2, 1],
  /** Hover (hovEase), 0.05 s. */
  hover: [0.09, 0.85, 0.33, 1.01],
  /** Draw of the corner arcs (drawEase), 0.34 s. */
  draw: [0.35, 0, 0.2, 1],
  /** Corner squeeze (sqEase), 0.2 s. */
  squeeze: [0.55, -0.35, 0.3, 1.35],
} as const satisfies Record<string, Bezier>;

/** An easing tuple with a duration, the shape the cursor engine stores (seconds). */
export interface TimedEase {
  /** Control points. */
  ease: Bezier;
  /** Seconds. */
  duration: number;
}

/** The shipped (TUNED) timed curves of the board's hand feel, in seconds. */
export const SPRING = {
  join: { ease: BEZIER.join, duration: 0.66 },
  holdIn: { ease: BEZIER.holdIn, duration: 0.1 },
  holdOut: { ease: BEZIER.holdOut, duration: 0.22 },
  hover: { ease: BEZIER.hover, duration: 0.05 },
  draw: { ease: BEZIER.draw, duration: 0.34 },
  squeeze: { ease: BEZIER.squeeze, duration: 0.2 },
} as const satisfies Record<string, TimedEase>;

/** Scale and tilt of a held or joining card (lab/labState.js TUNED, styles.css defaults). */
export const HAND = {
  /** `joinScale`: the card you hold shrinks to this over a connect area. */ joinScale: 0.85,
  /** `joinTilt`: and turns this many degrees. */ joinTiltDeg: -1.5,
  /** Over a dock slot, same defaults (--jd-dock-s, --jd-dock-r). */ dockScale: 0.85,
  /** Dock tilt in degrees. */ dockTiltDeg: -1.5,
  /** The dock card enters at this scale (jd-dockin from). */ dockInFrom: 0.94,
  /** Held-card lift of the drop shadow (holdUp), px. */ holdUp: 1.8,
  /** Cards inside cards: scale on hover (in-scale 1.02). */ insetScale: 1.02,
  /** Cards inside cards: tilt on hover, degrees. */ insetTiltDeg: -0.5,
} as const;

/** Converts a `Bezier` to the CSS function string. */
export const toCssEasing = (b: Bezier): string => `cubic-bezier(${b.join(', ')})`;
