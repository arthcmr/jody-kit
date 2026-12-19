import { SECTION_FILLS, SECTION_STROKE_HEX, STICKY_COLORS, STICKY_ORDER } from '../tokens';
import type { SwatchColor } from './ColorSwatches';

/** The ten sticky colors in picker order (six, then four), with their edge colors. */
export function stickySwatches(): SwatchColor[] {
  return STICKY_ORDER.map((key) => ({
    key,
    value: STICKY_COLORS[key].bg,
    edge: STICKY_COLORS[key].edge,
    label: STICKY_COLORS[key].name,
  }));
}

/** The section stroke colors (grey, red, orange, ... ink). */
export function sectionStrokeSwatches(): SwatchColor[] {
  return (Object.keys(SECTION_STROKE_HEX) as (keyof typeof SECTION_STROKE_HEX)[]).map((key) => ({
    key,
    value: SECTION_STROKE_HEX[key],
    label: key.charAt(0).toUpperCase() + key.slice(1),
  }));
}

/** The section fill colors; the key is the hex. */
export function sectionFillSwatches(): SwatchColor[] {
  return SECTION_FILLS.map((hex) => ({ key: hex, value: hex, label: hex }));
}
