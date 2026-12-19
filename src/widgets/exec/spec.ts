import type { ExecCardSpec, ExecHeadline } from './types';

/**
 * Declares a card. It returns the spec unchanged: the call is where TypeScript infers the data type `D` from the
 * schema you name, so every take is checked against it.
 */
export function defineExecCard<D>(spec: ExecCardSpec<D>): ExecCardSpec<D> {
  return spec;
}

/**
 * Declares an executive's headline on one of their cards (JK-76): the persona and card id come from the spec, and the
 * data type `D` is the card's own, so `read` is checked against the card's schema.
 */
export function defineExecHeadline<D>(
  spec: ExecCardSpec<D>,
  headline: Omit<ExecHeadline<D>, 'persona' | 'cardId'>,
): ExecHeadline<D> {
  return { persona: spec.persona, cardId: spec.id, ...headline };
}
