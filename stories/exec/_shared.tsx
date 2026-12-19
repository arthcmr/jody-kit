// Story helpers for the executive cards: one card from the fixtures, and the eight variants of a card in a 4 by 2 grid
// with a caption on each. A persona's story file is a few lines on top of these (docs/exec-cards.md).
import type { ReactNode } from 'react';
import { ClockProvider } from 'jody-kit/primitives';
import {
  EXEC_CARDS,
  EXEC_KIND_SIZE,
  ExecCard,
  execViewSize,
  type AnyExecCardSpec,
  type ExecVariant,
  type ExecView,
  type ExecViewKind,
  type TakeIndex,
  type TreatmentId,
} from 'jody-kit/exec';
import { FIXED_TIME_ZONE } from 'jody-kit/fixtures';
import {
  dayNow,
  execAsOf,
  execOwner,
  execSources,
  execState,
  variantsOf,
  type ExecDay,
  type ExecScenario,
} from 'jody-kit/fixtures/exec';

export const TZ = FIXED_TIME_ZONE;

/** The registered card with an id. Throws when it is missing, so a typo fails the story. */
export function specOf(cardId: string): AnyExecCardSpec {
  const spec = EXEC_CARDS.find((s) => s.id === cardId);
  if (!spec) throw new Error(`No executive card "${cardId}" is registered.`);
  return spec;
}

export interface FixtureCardProps {
  /** Card id, `<persona>.<card>`. */
  cardId: string;
  /** Which take, 0 to 3. */
  take?: TakeIndex;
  /** Which treatment. */
  display?: TreatmentId;
  /** Day of the fixture week. Default Thursday (the kit's fixed day). */
  day?: ExecDay;
  /** Body state. Default `normal`. */
  scenario?: ExecScenario;
  /** Card size. Default: the width of the kind of view the variant draws, and a height that fits its content. */
  width?: number;
  height?: number;
  /** Shows the take and treatment switch. */
  onVariantChange?: (next: ExecVariant) => void;
  /** Called by the retry button of the error state. */
  onRetry?: () => void;
  /** Accessible name, when a story shows the same card and take more than once. */
  label?: string;
}

/** One card, filled from the fixtures for a day and a scenario, at the size of its kind of view. */
export function FixtureCard({
  cardId,
  take = 0,
  display = 'a',
  day = 'thu',
  scenario = 'normal',
  width,
  height,
  onVariantChange,
  onRetry,
  label,
}: FixtureCardProps) {
  const size = fixtureCardSize(cardId, take, display, day, scenario);
  const spec = specOf(cardId);
  const s = execState(cardId, scenario, day);
  return (
    <div style={{ width: width ?? size.w, height: height ?? size.h }}>
      <ExecCard
        spec={spec}
        label={label}
        data={s.data}
        state={s.state}
        take={take}
        display={display}
        owner={execOwner(cardId)}
        sources={execSources(cardId)}
        asOf={scenario === 'normal' || scenario === 'edge' ? execAsOf(cardId, day) : undefined}
        now={dayNow(day)}
        timeZone={TZ}
        onVariantChange={onVariantChange}
        onRetry={onRetry ?? (scenario === 'error' ? () => {} : undefined)}
      />
    </div>
  );
}

/**
 * The size a fixture card is drawn at: with data, the size that fits the view (`execViewSize`), so nothing is cut off;
 * in the loading, empty and error states, the default size of the kind.
 */
export function fixtureCardSize(
  cardId: string,
  take: TakeIndex,
  display: TreatmentId,
  day: ExecDay = 'thu',
  scenario: ExecScenario = 'normal',
) {
  const spec = specOf(cardId);
  const s = execState(cardId, scenario, day);
  const base = EXEC_KIND_SIZE[spec.takes[take]!.kinds[display]];
  if (s.state !== 'ready' || s.data === undefined) return { w: base.w, h: base.h };
  return execViewSize(spec.takes[take]![display](s.data) as ExecView);
}

/** True for content kept for assistive tech only (a chart's data table, a spoken word): clipped to a pixel on purpose. */
function srOnly(el: Element, stop: Element): boolean {
  for (let n: Element | null = el; n && n !== stop; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.position === 'absolute' && (cs.clip !== 'auto' || cs.clipPath !== 'none')) return true;
  }
  return false;
}

/**
 * Everything inside a card body that is cut off by its card: a body with more content than room (it would scroll),
 * and any element whose box leaves the card's box. An empty list means nothing is clipped. Story tests assert on it,
 * so a legend under the footer or a row past the bottom edge fails a test.
 */
export function overflowOffenders(root: HTMLElement): string[] {
  const out: string[] = [];
  const name = (el: Element) =>
    `${el.tagName.toLowerCase()}${el.getAttribute('data-jk-part') ? `[${el.getAttribute('data-jk-part')}]` : ''} "${(el.textContent ?? '').trim().slice(0, 40)}"`;
  for (const card of root.querySelectorAll<HTMLElement>('[data-jk="card-frame"]')) {
    const body = card.querySelector<HTMLElement>('[data-jk-part="body"]');
    if (!body) continue;
    const label = card.getAttribute('aria-label') ?? 'card';
    if (body.scrollHeight > body.clientHeight + 1)
      out.push(`${label}: the body holds ${body.scrollHeight}px of content in ${body.clientHeight}px`);
    if (body.scrollWidth > body.clientWidth + 1)
      out.push(`${label}: the body holds ${body.scrollWidth}px of content across ${body.clientWidth}px`);
    const box = card.getBoundingClientRect();
    for (const el of body.querySelectorAll('*')) {
      if (srOnly(el, body)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5)
        out.push(`${label}: ${name(el)} leaves the card`);
    }
  }
  return out;
}

/** A caption over a cell of a comparison grid. */
export function Caption({ children }: { children: ReactNode }) {
  return <p className="m-0 mb-2 text-[12px] font-medium text-[color:var(--mute)]">{children}</p>;
}

/** The canvas a comparison sits on: the board's own background, so cards read as they do on a board. */
export function Canvas({ children, day = 'thu' }: { children: ReactNode; day?: ExecDay }) {
  return (
    <ClockProvider now={() => dayNow(day)}>
      <div className="rounded-[20px] bg-canvas p-6">{children}</div>
    </ClockProvider>
  );
}

export interface VariantGridProps {
  /** Card id. */
  cardId: string;
  /** Day of the fixture week. */
  day?: ExecDay;
  /** Body state of every cell. */
  scenario?: ExecScenario;
}

/**
 * The eight variants of a card side by side: columns are takes 1 to 4, the top row treatment A and the bottom row
 * treatment B, each captioned ("Take 2 · B: ranked"). Every card is at the default size of its kind of view.
 */
export function VariantGrid({ cardId, day = 'thu', scenario = 'normal' }: VariantGridProps) {
  const spec = specOf(cardId);
  const all = variantsOf(spec);
  const rowH = (d: TreatmentId) =>
    Math.max(
      ...all.filter((v) => v.display === d).map((v) => fixtureCardSize(cardId, v.take, v.display, day, scenario).h),
    );
  return (
    <Canvas day={day}>
      <h2 className="m-0 text-[17px] font-semibold text-ink">{spec.title}</h2>
      <p className="m-0 mb-5 mt-0.5 text-[13px] text-[color:var(--mute)]">{spec.question}</p>
      <div
        data-testid="variant-grid"
        className="grid gap-x-6 gap-y-7"
        style={{ gridTemplateColumns: 'repeat(4, 440px)', width: 'max-content' }}
      >
        {(['a', 'b'] as const).flatMap((d) =>
          all
            .filter((v) => v.display === d)
            .map((v) => (
              <div
                key={`${v.take}${v.display}`}
                data-testid={`variant-${v.take}${v.display}`}
                style={{ minHeight: rowH(d) + 26 }}
              >
                <Caption>
                  {v.caption} · {spec.takes[v.take]!.label}
                </Caption>
                <FixtureCard
                  cardId={cardId}
                  take={v.take}
                  display={v.display}
                  day={day}
                  scenario={scenario}
                  label={`${spec.title}, ${v.caption}`}
                />
              </div>
            )),
        )}
      </div>
    </Canvas>
  );
}

/** A spec whose only job is to draw a given view, for the display stories: its data is the view itself. */
export function viewSpec(kind: ExecViewKind, title: string): AnyExecCardSpec {
  const other: ExecViewKind = kind === 'stat' ? 'ranked' : 'stat';
  const take = (id: string) => ({
    id,
    label: `The ${kind} display`,
    kinds: { a: kind, b: other },
    a: (d: ExecView) => d,
    b: (): ExecView => ({ kind: other, value: { value: null, unit: 'count' }, label: 'Unused', rows: [] }) as ExecView,
  });
  return {
    id: `ceo.story-${kind}`,
    persona: 'ceo',
    title,
    question: `What does the ${kind} display look like?`,
    sources: ['cards'],
    emptyText: 'What this display shows will appear here once its source is connected.',
    attention: () => 'calm',
    takes: [take('one'), take('two'), take('three'), take('four')],
  };
}
