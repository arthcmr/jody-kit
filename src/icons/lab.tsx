// Icons for the lab dial panel's groups (lab/labHints.js:412-421) and their siblings. Drawn on 24 px, stroke 2.
import { createIcon } from './createIcon';

const S = { strokeWidth: 2 } as const;

/** Cursors group: a pointing hand (lab/labHints.js:413). */
export const IconHandPoint = createIcon(
  'IconHandPoint',
  '0 0 24 24',
  <path d="M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.8-2.4L3.6 14a1.5 1.5 0 0 1 2.3-1.9L8 14" />,
  S,
);

/** Selecting group: a dashed selection frame (lab/labHints.js:414). */
export const IconSelectFrame = createIcon(
  'IconSelectFrame',
  '0 0 24 24',
  <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M11 4h2M11 20h2M4 11v2M20 11v2" />,
  S,
);

/** Handles group: two corner arcs around a box (lab/labHints.js:415). */
export const IconHandles = createIcon(
  'IconHandles',
  '0 0 24 24',
  <path d="M4 11a7 7 0 0 1 7-7M20 13a7 7 0 0 1-7 7M8 9h8v6H8z" />,
  S,
);

/** Arranging group: four squares (lab/labHints.js:416). */
export const IconArrange = createIcon(
  'IconArrange',
  '0 0 24 24',
  <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  S,
);

/** Guides group: crossing lines with an x (lab/labHints.js:418). */
export const IconGuides = createIcon('IconGuides', '0 0 24 24', <path d="M8 3v18M3 8h18M14 14l4 4M18 14l-4 4" />, S);

/** Moving group: four arrows (lab/labHints.js:420). */
export const IconMove = createIcon(
  'IconMove',
  '0 0 24 24',
  <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />,
  S,
);

/** Test group: a flask (lab/labHints.js:421). */
export const IconFlask = createIcon(
  'IconFlask',
  '0 0 24 24',
  <path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3" />,
  S,
);
