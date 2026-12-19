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
} from 'jody-kit/exec';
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
 * Words that would name something private about a person: pay, health, leave, family, beliefs, a performance case.
 * Cards hold roles, stages, dates, counts and money that belongs to the company; never these (brief rule on people
 * data). Checked over every view a card draws on every day, and over its raw data.
 */
export const SENSITIVE_WORDS =
  /\b(salar(y|ies)|pay ?(rise|raise|cut|band|grade)s?|compensation|bonus(es)?|equity grant|health (issue|condition|problem)s?|sick|illness|medical|diagnos\w*|therap\w*|disabilit\w*|pregnan\w*|maternity|paternity|parental leave|bereave\w*|divorce\w*|religio\w*|immigration|visa|performance (plan|improvement)|disciplinary|fired|dismiss(ed|al))\b/i;

/** The sensitive words found in any text of a value (a view, a card's data), as readable lines. */
export function sensitiveText(value: unknown, at: string): string[] {
  const out: string[] = [];
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'string') {
      const m = SENSITIVE_WORDS.exec(v);
      if (m) out.push(`${path}: names something private ("${m[0]}")`);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(value, at);
  return out;
}

/**
 * Every problem of a persona's cards and data, as readable lines (empty: all good). It checks that each card has data
 * for every day and at least one edge case, that no data or edge names a card that does not exist, runs `checkSpec`
 * on each card with each day's data and each edge case, and that no day's data names anything private about a person
 * (`SENSITIVE_WORDS`).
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
      out.push(...sensitiveText(data, `${day}: ${spec.id}.data`));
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
