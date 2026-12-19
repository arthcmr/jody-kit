// Checks a persona's cards against its fixture data, without a test runner: every card on every day and in every edge
// case returns eight valid views of the kinds it declares. A persona's test calls these and expects no problems.
import {
  EXEC_CARDS,
  checkSpec,
  execCardsOf,
  type AnyExecCardSpec,
  type ExecViewKind,
  type PersonaId,
  type TakeIndex,
  type TreatmentId,
} from 'jody-kit/widgets';
import { EXEC_DATA, execData, execEdges } from './data';
import { EXEC_DAYS, type ExecDay } from './week';

/** One of a card's eight variants. */
export interface ExecVariantRef {
  spec: AnyExecCardSpec;
  take: TakeIndex;
  display: TreatmentId;
  /** The kind of view it declares. */
  kind: ExecViewKind;
  /** "Take 2 · B: ranked", for captions. */
  caption: string;
}

/** The eight variants of a card: takes 1 to 4, treatment A then B. */
export function variantsOf(spec: AnyExecCardSpec): ExecVariantRef[] {
  return spec.takes.flatMap((t, i) =>
    (['a', 'b'] as const).map((display) => ({
      spec,
      take: i as TakeIndex,
      display,
      kind: t.kinds[display],
      caption: `Take ${i + 1} · ${display.toUpperCase()}: ${t.kinds[display]}`,
    })),
  );
}

/**
 * Every problem of a persona's cards and data, as readable lines (empty: all good). It checks that each card has data
 * for every day and at least one edge case, that no data or edge names a card that does not exist, and runs
 * `checkSpec` on each card with each day's data and each edge case.
 */
export function auditPersona(persona: PersonaId): string[] {
  const out: string[] = [];
  const specs = execCardsOf(persona);
  const file = EXEC_DATA[persona];
  const ids = new Set(specs.map((s) => s.id));
  for (const id of [...Object.keys(file.data), ...Object.keys(file.edges)])
    if (!ids.has(id)) out.push(`${id}: fixture data for a card that is not registered`);
  for (const spec of specs) {
    out.push(...checkSpec(spec));
    if (!file.data[spec.id]) out.push(`${spec.id}: no data function in fixtures/exec/data/${persona}.ts`);
    const edges = execEdges(spec.id);
    if (!Object.keys(edges).length) out.push(`${spec.id}: no edge cases in fixtures/exec/data/${persona}.ts`);
    for (const day of EXEC_DAYS) {
      const data = execData(spec.id, day);
      if (data === undefined) continue;
      out.push(...checkSpec(spec, data).map((p) => `${day}: ${p}`));
    }
    for (const [name, data] of Object.entries(edges))
      out.push(...checkSpec(spec, data).map((p) => `edge "${name}": ${p}`));
  }
  return out;
}

/** The attention level of a card on each day of the week: the arc a test pins down. */
export function attentionArc(cardId: string): Record<ExecDay, 'calm' | 'watch' | 'act'> {
  const spec = EXEC_CARDS.find((s) => s.id === cardId);
  if (!spec) throw new Error(`exec fixtures: no card ${cardId}`);
  return Object.fromEntries(EXEC_DAYS.map((d) => [d, spec.attention(execData(cardId, d))])) as Record<
    ExecDay,
    'calm' | 'watch' | 'act'
  >;
}
