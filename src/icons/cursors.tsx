// Cursor art: Jody's arrow cursor. The Figma glyph set is in CursorGlyph.tsx so the arrow does not pull its 84 paths.
import { createIcon } from './createIcon';
import { CONTENT_ARROW_ORANGE } from './brandColors';

const ARROW_D =
  'M10.3137 0.684049C18.2486 -1.00526 19.8311 0.559268 26.9771 4.00333L36.1106 8.38132L68.7994 24.0495L98.2632 38.1681L107.623 42.6552C111.271 44.4172 114.714 45.5651 117.128 49.0102C119.17 51.9256 119.95 55.5419 119.293 59.04C118.631 62.6536 116.44 65.8048 113.281 67.6801C110.873 69.128 107.068 69.8565 104.258 70.5491L89.2803 74.2577C86.286 75.0012 82.2801 75.8722 79.4614 76.9495C77.5668 77.6865 75.7609 78.636 74.0794 79.78C73.6934 79.9892 73.0537 80.5666 72.6806 80.8486C67.1567 85.0217 65.0944 90.7015 62.4935 96.806C60.4404 101.672 58.36 106.527 56.2521 111.369C55.4465 113.224 54.7324 115.173 53.8572 116.991C52.3272 120.125 49.6131 122.521 46.3128 123.651C38.9395 126.216 31.6781 122.189 29.3498 114.92C28.4371 112.071 27.6558 109.224 26.7911 106.365L21.4743 88.684L9.61545 49.2052L3.39433 28.4918C2.45206 25.3672 0.607566 20.0194 0.149121 16.885C-0.282517 13.8425 0.227929 10.7409 1.61151 7.99702C3.33091 4.61053 6.7329 1.87457 10.3137 0.684049Z';

/**
 * Jody's arrow cursor with its white outline (overlays/Overlays.jsx:116-118). The fill follows `--jody`; pass `fill` to recolor.
 * Drawn on a 136 by 141 box with an 8 unit margin, so the outline is not clipped.
 */
export const JodyCursorArrow = createIcon('JodyCursorArrow', '-8 -8 136 141', <path d={ARROW_D} />, {
  fill: 'rgb(var(--jody))',
  stroke: 'white',
  strokeWidth: 11,
  strokeLinecap: undefined,
  strokeLinejoin: 'round',
});

/** The same arrow in the orange the content script draws on host pages (content/index.js:49). */
export const JodyCursorArrowOrange = createIcon('JodyCursorArrowOrange', '-8 -8 136 141', <path d={ARROW_D} />, {
  fill: CONTENT_ARROW_ORANGE,
  stroke: 'white',
  strokeWidth: 11,
  strokeLinecap: undefined,
  strokeLinejoin: 'round',
});
