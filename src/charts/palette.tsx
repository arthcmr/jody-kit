import type { ReactElement } from 'react';

/** Number of distinct series colours (--viz-1 to --viz-6). Series past this reuse colours with the next pattern. */
export const SERIES_COLORS = 6;

/** The colour of series `i`: `var(--viz-1)` first, so a single series looks exactly like the app. */
export function seriesColor(i: number, custom?: string): string {
  return custom ?? `var(--viz-${(i % SERIES_COLORS) + 1})`;
}

/** Pattern kind for series `i` (0 is solid). Cycles every 6 series; from the 7th series colours repeat with a new pattern. */
export function patternIndex(i: number): number {
  return i < SERIES_COLORS ? i : ((i % SERIES_COLORS) + Math.floor(i / SERIES_COLORS)) % SERIES_COLORS;
}

/** Dash arrays for lines by pattern index. */
export const DASHES = [undefined, '7 3', '2 3', '9 3 2 3', '1 4', '12 4'] as const;

export type MarkerShape = 'circle' | 'square' | 'triangle' | 'diamond' | 'cross' | 'plus';
const SHAPES: MarkerShape[] = ['circle', 'square', 'triangle', 'diamond', 'cross', 'plus'];

/** The marker shape for series `i`. */
export function markerShape(i: number): MarkerShape {
  return SHAPES[patternIndex(i)] as MarkerShape;
}

/** Path of a marker of radius `r` centred on `(x, y)`. */
export function markerPath(shape: MarkerShape, x: number, y: number, r: number): string {
  const p = (n: number): string => n.toFixed(1);
  switch (shape) {
    case 'square':
      return `M${p(x - r)},${p(y - r)} h${p(2 * r)} v${p(2 * r)} h${p(-2 * r)} Z`;
    case 'triangle':
      return `M${p(x)},${p(y - r * 1.1)} L${p(x + r * 1.05)},${p(y + r * 0.8)} L${p(x - r * 1.05)},${p(y + r * 0.8)} Z`;
    case 'diamond':
      return `M${p(x)},${p(y - r * 1.2)} L${p(x + r * 1.2)},${p(y)} L${p(x)},${p(y + r * 1.2)} L${p(x - r * 1.2)},${p(y)} Z`;
    case 'cross': {
      const k = r * 0.9;
      return `M${p(x - k)},${p(y - k)} L${p(x + k)},${p(y + k)} M${p(x + k)},${p(y - k)} L${p(x - k)},${p(y + k)}`;
    }
    case 'plus':
      return `M${p(x - r)},${p(y)} H${p(x + r)} M${p(x)},${p(y - r)} V${p(y + r)}`;
    default:
      return `M${p(x - r)},${p(y)} a${p(r)},${p(r)} 0 1 0 ${p(2 * r)},0 a${p(r)},${p(r)} 0 1 0 ${p(-2 * r)},0 Z`;
  }
}

/** Whether a marker shape is stroked only (no fill). */
export const strokeOnly = (s: MarkerShape): boolean => s === 'cross' || s === 'plus';

/** SVG `<pattern>` for one series. Index 0 is solid and needs none. */
export function Pattern({ id, color, kind }: { id: string; color: string; kind: number }): ReactElement | null {
  if (kind === 0) return null;
  const mark = 'var(--panel)';
  const body = (() => {
    switch (kind) {
      case 1:
        return <path d="M-1,7 L7,-1 M3,9 L9,3 M-3,5 L5,-3" stroke={mark} strokeWidth="1.6" opacity="0.75" />;
      case 2:
        return <circle cx="3" cy="3" r="1.3" fill={mark} opacity="0.8" />;
      case 3:
        return <path d="M0,3 H6 M3,0 V6" stroke={mark} strokeWidth="1.2" opacity="0.75" />;
      case 4:
        return <path d="M0,2 H6" stroke={mark} strokeWidth="1.6" opacity="0.75" />;
      default:
        return <path d="M2,0 V6" stroke={mark} strokeWidth="1.6" opacity="0.75" />;
    }
  })();
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse">
      <rect width="6" height="6" fill={color} />
      {body}
    </pattern>
  );
}

/** `<defs>` with one pattern per series, ids `${prefix}-p${i}`. */
export function PatternDefs({ prefix, colors }: { prefix: string; colors: string[] }): ReactElement {
  return (
    <defs>
      {colors.map((c, i) => (
        <Pattern key={i} id={`${prefix}-p${i}`} color={c} kind={patternIndex(i)} />
      ))}
    </defs>
  );
}

/** The fill for series `i`: its colour, or its pattern when `patterns` is on. */
export function seriesFill(prefix: string, i: number, color: string, patterns: boolean): string {
  return patterns && patternIndex(i) !== 0 ? `url(#${prefix}-p${i})` : color;
}
