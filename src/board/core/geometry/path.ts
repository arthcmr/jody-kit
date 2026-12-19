// SVG path for a freehand stroke: smoothed quadratic segments through the recorded points. Port of jody-app lib/path.js.

export function pathOf(pts: ReadonlyArray<readonly [number, number] | number[]> | null | undefined): string {
  if (!pts?.length) return '';
  const first = pts[0]!;
  let d = `M${first[0]} ${first[1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i] as [number, number];
    const [x1, y1] = pts[i + 1] as [number, number];
    d += ` Q${x0} ${y0} ${(x0 + x1) / 2} ${(y0 + y1) / 2}`;
  }
  const l = pts[pts.length - 1]!;
  return d + ` L${l[0]} ${l[1]}`;
}
