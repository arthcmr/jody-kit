// Page "Widgets": every executive card of a person, generated from the registry so no card can be missed. Per card:
// its variants on Thursday (four takes by two treatments), each drawn as `ExecCard` exactly as the board draws it
// (owner, sources, as-of, the size `execViewSize` gives the view, no variant switcher), then the loading, empty and
// error states of take 1 A.
import {
  EXEC_CARDS,
  EXEC_KIND_SIZE,
  EXEC_CROSS_CARDS,
  ExecCard,
  execCardsOf,
  execViewSize,
  type AnyExecCardSpec,
  type ExecView,
  type PersonaId,
  type TakeIndex,
  type TreatmentId,
} from 'jody-kit/exec';
import { SOURCE_CATEGORY_LABELS, dayNow, execAsOf, execData, execOf, execOwner, execSources } from 'jody-kit/fixtures/exec';
import { TZ } from '../exec/_shared';
import { FigGroup, FigSet, figValue, type FigVariant } from './_fig';

const PAGE = 'Widgets' as const;
const DAY = 'thu' as const;
const NOW = dayNow(DAY);
const STATES = ['loading', 'empty', 'error'] as const;

/** Whose page: a persona, or the cross-area cards. */
export type FigOwner = PersonaId | 'cross';

/** The cards on a person's page, in registry order. */
export function cardsOf(who: FigOwner): AnyExecCardSpec[] {
  return who === 'cross' ? [...EXEC_CROSS_CARDS] : execCardsOf(who);
}

/** Marked elements a person's page must hold: per card, two per take and three states (11 for a four-take card). */
export function expectedCount(who: FigOwner): number {
  return cardsOf(who).reduce((n, s) => n + s.takes.length * 2 + STATES.length, 0);
}

/** The card's set name: its title, prefixed with its owner's role when another person's card has the same title. */
function setName(spec: AnyExecCardSpec): string {
  const shared = EXEC_CARDS.some((o) => o !== spec && o.title === spec.title && o.persona !== spec.persona);
  return shared ? `${execOf(spec.persona).role} ${spec.title}` : spec.title;
}

/** One or two plain sentences: the question, the owner's role, the source categories, and per take its two kinds. */
function describe(spec: AnyExecCardSpec): string {
  const owner = execOf(spec.persona);
  const cats = spec.sources.map((c) => SOURCE_CATEGORY_LABELS[c]).join(', ');
  const takes = spec.takes
    .map((t, i) => `take ${i + 1} ${t.label.replace(/[,=]/g, '')} (A ${t.kinds.a}, B ${t.kinds.b})`)
    .join('; ');
  return `${spec.question} Owner: ${owner.title} (${owner.role}); sources: ${cats}; ${takes}.`;
}

/** The size the board gives a variant: the view's own size with data, else the default size of its kind. */
function sizeOf(spec: AnyExecCardSpec, take: TakeIndex, display: TreatmentId, data: unknown) {
  const base = EXEC_KIND_SIZE[spec.takes[take]!.kinds[display]];
  if (data === undefined || data === null) return { w: base.w, h: base.h };
  try {
    return execViewSize(spec.takes[take]![display](data) as ExecView);
  } catch {
    return { w: base.w, h: base.h };
  }
}

function card(
  spec: AnyExecCardSpec,
  take: TakeIndex,
  display: TreatmentId,
  state: 'ready' | (typeof STATES)[number],
  data: unknown,
  label: string,
) {
  return (
    <ExecCard
      spec={spec}
      label={label}
      data={state === 'ready' ? data : undefined}
      state={state}
      take={take}
      display={display}
      owner={execOwner(spec.id)}
      sources={execSources(spec.id)}
      asOf={state === 'ready' ? execAsOf(spec.id, DAY) : undefined}
      now={NOW}
      timeZone={TZ}
      onRetry={state === 'error' ? () => {} : undefined}
    />
  );
}

function CardSets({ spec, group }: { spec: AnyExecCardSpec; group: string }) {
  const name = setName(spec);
  const data = execData(spec.id, DAY);
  const variants: FigVariant[] = spec.takes.flatMap((t, i) =>
    (['a', 'b'] as const).map((d) => {
      const take = i as TakeIndex;
      const size = sizeOf(spec, take, d, data);
      return {
        props: { Take: `${i + 1} ${figValue(t.label)}`, Display: d.toUpperCase() },
        width: size.w,
        height: size.h,
        node: card(spec, take, d, 'ready', data, `${name}, take ${i + 1}, ${d.toUpperCase()}`),
      };
    }),
  );
  const base = EXEC_KIND_SIZE[spec.takes[0]!.kinds.a];
  const states: FigVariant[] = STATES.map((s) => ({
    props: { State: s[0]!.toUpperCase() + s.slice(1) },
    width: base.w,
    height: base.h,
    node: card(spec, 0, 'a', s, undefined, `${name}, ${s}`),
  }));
  return (
    <>
      <FigSet name={name} page={PAGE} group={group} desc={describe(spec)} variants={variants} gap={24} />
      <FigSet
        name={`${name} states`}
        page={PAGE}
        group={group}
        desc={`${name}, take 1 A, while it loads, with no data from its sources, and when reading them failed.`}
        variants={states}
        gap={24}
      />
    </>
  );
}

/** The group heading of a person: "<Role> · <name>". The cross-area cards sit under the person they are shown to. */
export function groupOf(who: FigOwner): string {
  if (who === 'cross') {
    const to = EXEC_CROSS_CARDS[0]?.persona ?? 'ceo';
    return `Cross-area · ${execOf(to).name}`;
  }
  const p = execOf(who);
  return `${p.role} · ${p.name}`;
}

/** A person's page: every card, in registry order. */
export function PersonPage({ who }: { who: FigOwner }) {
  const group = groupOf(who);
  return (
    <FigGroup title={group}>
      {cardsOf(who).map((spec) => (
        <CardSets key={spec.id} spec={spec} group={group} />
      ))}
    </FigGroup>
  );
}
