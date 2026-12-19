// The marking contract of the Figma specimens (see /home/claude/figma/specimens-brief.md): every specimen sits in one
// wrapper `div` that carries `data-fig` (the component set), `data-fig-props` (this variant), `data-fig-page`,
// `data-fig-group` and, on the first variant of a set, `data-fig-desc`. The wrapper has exactly one element child, the
// specimen, and no padding, border or background. A script walks these wrappers and rebuilds each specimen in Figma.
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { ClockProvider } from 'jody-kit/primitives';
import { dayNow } from 'jody-kit/fixtures/exec';

export type FigPage = 'Tokens' | 'Primitives' | 'Components' | 'Widgets';

/** A value of `data-fig-props`: short and human, with no commas or equals signs. */
export function figValue(v: string): string {
  return v.replace(/[,=]/g, '').replace(/\s+/g, ' ').trim();
}

/** `{ Level: 'Watch' }` to `Level=Watch`, in the order given. */
export function figProps(props: Record<string, string>): string {
  return Object.entries(props)
    .map(([k, v]) => `${figValue(k)}=${figValue(v)}`)
    .join(', ');
}

export interface FigVariant {
  /** Stable React key. Default the props string. */
  key?: string;
  /** This variant's properties. Every variant of a set has the same names. */
  props: Record<string, string>;
  /** The specimen: one element. */
  node: ReactElement;
  /** Explicit width (cards, rows, bars that fill their parent). */
  width?: number;
  /** Explicit height (cards). */
  height?: number;
  /** Extra attributes on the wrapper that the specimen's styles depend on (a parent selector such as `data-off`). */
  attrs?: Record<string, string>;
}

/** One wrapper: the unit the Figma script reads. */
export function Fig({
  name,
  page,
  group,
  desc,
  variant,
}: {
  name: string;
  page: FigPage;
  group: string;
  desc?: string;
  variant: FigVariant;
}) {
  const style: CSSProperties = {
    display: 'inline-block',
    verticalAlign: 'top',
    // a row specimen is an `li`: no list marker (an inherited property, not padding, border or background)
    listStyle: 'none',
    ...(variant.width !== undefined ? { width: variant.width } : {}),
    ...(variant.height !== undefined ? { height: variant.height } : {}),
  };
  return (
    <div
      data-fig={name}
      data-fig-props={figProps(variant.props)}
      data-fig-page={page}
      data-fig-group={group}
      data-fig-desc={desc}
      style={style}
      {...variant.attrs}
    >
      {variant.node}
    </div>
  );
}

/** A component set: its variants side by side, the description on the first one, under a small unmarked heading. */
export function FigSet({
  name,
  page,
  group,
  desc,
  variants,
  gap = 16,
}: {
  name: string;
  page: FigPage;
  group: string;
  desc: string;
  variants: readonly FigVariant[];
  gap?: number;
}) {
  return (
    <section className="mb-8">
      <h3 className="m-0 mb-3 text-[13px] font-semibold text-[color:var(--mute)]">{name}</h3>
      <div className="flex flex-wrap items-start" style={{ gap }}>
        {variants.map((v, i) => (
          <Fig
            key={v.key ?? figProps(v.props)}
            name={name}
            page={page}
            group={group}
            desc={i === 0 ? desc : undefined}
            variant={v}
          />
        ))}
      </div>
    </section>
  );
}

/** A group heading (unmarked), as the Figma page will group the sets. */
export function FigGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-10">
      <h2 className="m-0 mb-4 text-[17px] font-semibold text-ink">{title}</h2>
      {children}
    </div>
  );
}

/** Stops every animation and transition inside a specimen, so the DOM is read in its resting state. */
const STILL = `[data-fig], [data-fig] *, [data-fig] *::before, [data-fig] *::after {
  animation: none !important;
  transition: none !important;
}`;

/** The page the specimens sit on: the board's canvas, the fixed Thursday clock, no animation. */
export function FigCanvas({ children }: { children: ReactNode }) {
  return (
    <ClockProvider now={() => dayNow('thu')}>
      <style>{STILL}</style>
      <div className="bg-canvas p-8" style={{ width: 'max-content', minWidth: '100%' }}>
        {children}
      </div>
    </ClockProvider>
  );
}

/** Problems with the marked wrappers under `root`; an empty list means the contract holds. */
export function figProblems(root: Element): string[] {
  const out: string[] = [];
  const names = new Map<string, string>();
  const seen = new Set<string>();
  for (const el of root.querySelectorAll<HTMLElement>('[data-fig]')) {
    const name = el.dataset.fig ?? '';
    const props = el.dataset.figProps ?? '';
    if (el.children.length !== 1) out.push(`${name} [${props}]: ${el.children.length} element children`);
    const keys = props
      .split(', ')
      .map((p) => p.split('=')[0])
      .join('|');
    const known = names.get(name);
    if (known === undefined) {
      names.set(name, keys);
      if (!el.dataset.figDesc) out.push(`${name}: the first variant has no description`);
    } else if (known !== keys) out.push(`${name} [${props}]: property names ${keys} differ from ${known}`);
    const id = `${name}::${props}`;
    if (seen.has(id)) out.push(`${name} [${props}]: duplicate`);
    seen.add(id);
    for (const a of ['figPage', 'figGroup'] as const) if (!el.dataset[a]) out.push(`${name} [${props}]: no ${a}`);
  }
  return out;
}
