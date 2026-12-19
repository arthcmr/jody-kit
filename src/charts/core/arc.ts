// Arc and donut geometry. Pure. Angles are in radians, 0 at 12 o'clock, clockwise.

export interface ArcSlice {
  /** Start angle. */
  a0: number;
  /** End angle. */
  a1: number;
  /** Share of the whole, 0 to 1. */
  share: number;
  value: number;
  index: number;
}

const TAU = Math.PI * 2;
const f = (n: number): string => n.toFixed(2);
const pt = (cx: number, cy: number, r: number, a: number): [number, number] => [
  cx + r * Math.sin(a),
  cy - r * Math.cos(a),
];

/**
 * Splits values into slices around a circle. Negative, zero and non-finite values get no angle. `gap` (radians) is left
 * between slices when there is more than one. Returns one entry per input value, in order.
 */
export function layoutArcs(values: readonly number[], gap = 0): ArcSlice[] {
  const safe = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const total = safe.reduce((a, b) => a + b, 0);
  const visible = safe.filter((v) => v > 0).length;
  const g = visible > 1 ? gap : 0;
  let acc = 0;
  return safe.map((v, index) => {
    const share = total > 0 ? v / total : 0;
    const a0 = acc * TAU + g / 2;
    acc += share;
    const a1 = acc * TAU - g / 2;
    return { a0, a1: Math.max(a0, a1), share, value: values[index] as number, index };
  });
}

/** Path of a ring segment between radii `r0` (inner) and `r1` (outer). A full circle is drawn as two halves. */
export function arcPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const sweep = a1 - a0;
  if (!(sweep > 0)) return '';
  if (sweep >= TAU - 1e-6) {
    const top = pt(cx, cy, r1, 0);
    const bot = pt(cx, cy, r1, Math.PI);
    const itop = pt(cx, cy, r0, 0);
    const ibot = pt(cx, cy, r0, Math.PI);
    return (
      `M${f(top[0])},${f(top[1])} A${f(r1)},${f(r1)} 0 1 1 ${f(bot[0])},${f(bot[1])} A${f(r1)},${f(r1)} 0 1 1 ${f(top[0])},${f(top[1])} Z ` +
      `M${f(itop[0])},${f(itop[1])} A${f(r0)},${f(r0)} 0 1 0 ${f(ibot[0])},${f(ibot[1])} A${f(r0)},${f(r0)} 0 1 0 ${f(itop[0])},${f(itop[1])} Z`
    );
  }
  const large = sweep > Math.PI ? 1 : 0;
  const p0 = pt(cx, cy, r1, a0);
  const p1 = pt(cx, cy, r1, a1);
  const p2 = pt(cx, cy, r0, a1);
  const p3 = pt(cx, cy, r0, a0);
  return (
    `M${f(p0[0])},${f(p0[1])} A${f(r1)},${f(r1)} 0 ${large} 1 ${f(p1[0])},${f(p1[1])} L${f(p2[0])},${f(p2[1])} ` +
    `A${f(r0)},${f(r0)} 0 ${large} 0 ${f(p3[0])},${f(p3[1])} Z`
  );
}

/** The point at the middle of a slice, at radius `r` (for labels and tooltip anchors). */
export function arcCentroid(cx: number, cy: number, r: number, a0: number, a1: number): [number, number] {
  return pt(cx, cy, r, (a0 + a1) / 2);
}
