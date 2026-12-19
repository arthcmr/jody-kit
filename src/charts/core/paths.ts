// SVG path builders. Pure. Straight segments only: jody-app draws straight lines (no curve), so the kit does too.

export type Pt = readonly [number, number];

const f = (n: number): string => n.toFixed(1);

/** A line through points, `M x,y L x,y ...` with one decimal, as VizCard writes it. A `null` y breaks the line. */
export function linePath(points: readonly (Pt | null)[]): string {
  let d = '';
  let pen = false;
  for (const p of points) {
    if (!p) {
      pen = false;
      continue;
    }
    d += `${pen ? ' L' : d ? ' M' : 'M'}${f(p[0])},${f(p[1])}`;
    pen = true;
  }
  return d;
}

/**
 * A filled area down to a flat baseline. VizCard closes the line to the baseline: `{line} L X(last),Y(min) L X(0),Y(min) Z`.
 * Gaps (`null`) split the area into separate shapes.
 */
export function areaPath(points: readonly (Pt | null)[], baseline: number): string {
  const runs: Pt[][] = [];
  let cur: Pt[] = [];
  for (const p of points) {
    if (p) cur.push(p);
    else if (cur.length) (runs.push(cur), (cur = []));
  }
  if (cur.length) runs.push(cur);
  return runs
    .map((r) => {
      const first = r[0] as Pt;
      const last = r[r.length - 1] as Pt;
      return `${linePath(r)} L${f(last[0])},${f(baseline)} L${f(first[0])},${f(baseline)} Z`;
    })
    .join(' ');
}

/** An area between a top line and a bottom line (stacked areas). Both have the same x values. */
export function bandPath(top: readonly Pt[], bottom: readonly Pt[]): string {
  if (!top.length) return '';
  const back = [...bottom].reverse();
  return `${linePath(top)} ${back.map((p) => `L${f(p[0])},${f(p[1])}`).join(' ')} Z`;
}

export type BarSide = 'top' | 'bottom' | 'left' | 'right' | 'none';

/**
 * A bar as a path with the outer end rounded (`r`) and the end on the baseline square, like the app's `0 4px 4px 0`
 * ranking bars. `side` is the end that is rounded. Degenerate sizes are clamped.
 */
export function barPath(x: number, y: number, w: number, h: number, r: number, side: BarSide): string {
  const ww = Math.max(0, w);
  const hh = Math.max(0, h);
  const rr = side === 'none' ? 0 : Math.max(0, Math.min(r, ww / 2, hh));
  const x2 = x + ww;
  const y2 = y + hh;
  const p = (n: number): string => n.toFixed(2);
  switch (side) {
    case 'top':
      return `M${p(x)},${p(y2)} V${p(y + rr)} Q${p(x)},${p(y)} ${p(x + rr)},${p(y)} H${p(x2 - rr)} Q${p(x2)},${p(y)} ${p(x2)},${p(y + rr)} V${p(y2)} Z`;
    case 'bottom':
      return `M${p(x)},${p(y)} V${p(y2 - rr)} Q${p(x)},${p(y2)} ${p(x + rr)},${p(y2)} H${p(x2 - rr)} Q${p(x2)},${p(y2)} ${p(x2)},${p(y2 - rr)} V${p(y)} Z`;
    case 'right':
      return `M${p(x)},${p(y)} H${p(x2 - rr)} Q${p(x2)},${p(y)} ${p(x2)},${p(y + rr)} V${p(y2 - rr)} Q${p(x2)},${p(y2)} ${p(x2 - rr)},${p(y2)} H${p(x)} Z`;
    case 'left':
      return `M${p(x2)},${p(y)} H${p(x + rr)} Q${p(x)},${p(y)} ${p(x)},${p(y + rr)} V${p(y2 - rr)} Q${p(x)},${p(y2)} ${p(x + rr)},${p(y2)} H${p(x2)} Z`;
    default:
      return `M${p(x)},${p(y)} H${p(x2)} V${p(y2)} H${p(x)} Z`;
  }
}
