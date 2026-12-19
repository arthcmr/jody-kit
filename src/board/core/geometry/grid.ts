// Dot grid in the style of FigJam (D-31). Port of jody-app lib/grid.js.
// - zoomed out (below 100%), dots stay tiny and their spacing on screen stays between 10 and 20 px (the grid steps to
//   the next level when they get too dense);
// - from 100% up, spacing and dot size grow with the zoom.
// `figmaGrid` is jody-app's `canvas.figmaGrid` flag as a parameter (default on, as shipped).

import type { Camera } from '../types';

export const GRID = 16; // world units between dots at 100% and above
const OLD_DOT = 22; // the grid before D-31

export interface GridStyle {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
}

/** CSS background for the board root at camera `c`. Dots sit on world multiples of the grid. */
export function gridStyle(c: Camera, figmaGrid = true): GridStyle {
  const z = c.z;
  if (!figmaGrid)
    return {
      backgroundImage: 'radial-gradient(circle, var(--dot) 1.1px, transparent 1.2px)',
      backgroundSize: `${OLD_DOT * z}px ${OLD_DOT * z}px`,
      backgroundPosition: `${c.x}px ${c.y}px`,
    };
  if (z >= 1) {
    const s = GRID * z;
    const r = Math.min(0.6 * Math.pow(z, 1.15), 4);
    const p = `${c.x - s / 2}px ${c.y - s / 2}px`;
    return {
      backgroundImage: `radial-gradient(circle, var(--dot-near) ${r.toFixed(2)}px, transparent ${(r + 0.6).toFixed(2)}px)`,
      backgroundSize: `${s}px ${s}px`,
      backgroundPosition: p,
    };
  }
  const { s } = gridLevel(z);
  return {
    backgroundImage: 'radial-gradient(circle, var(--dot) 0.55px, transparent 1.05px)',
    backgroundSize: `${s}px ${s}px`,
    backgroundPosition: `${c.x - s / 2}px ${c.y - s / 2}px`,
  };
}

/** Below 100%: screen spacing `s` in (10, 20], doubling the world spacing as the dots crowd. */
export function gridLevel(z: number): { s: number } {
  let s = GRID * Math.max(z, 1e-4);
  while (s <= 10) s *= 2;
  return { s };
}
