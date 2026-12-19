// The card registry: every executive card the kit ships, one file per persona plus the cross-area cards (JK-73). A
// persona worker touches only its own file; this file changes only when a persona or a cross-area card is added.
import type { AnyExecCardSpec, AnyExecHeadline, PersonaId } from '../types';
import { CEO_CARDS } from './ceo';
import { CFO_CARDS, CFO_HEADLINE } from './cfo';
import { CMO_CARDS, CMO_HEADLINE } from './cmo';
import { CPO_CARDS, CPO_HEADLINE } from './cpo';
import { CROSS_CARDS } from './cross';
import { CRO_CARDS, CRO_HEADLINE } from './cro';
import { CTO_CARDS, CTO_HEADLINE } from './cto';
import { DESIGN_CARDS, DESIGN_HEADLINE } from './design';
import { PEOPLE_CARDS, PEOPLE_HEADLINE } from './people';

/** Cards by persona, in the order of the brief. */
export const EXEC_CARDS_BY_PERSONA: Record<PersonaId, readonly AnyExecCardSpec[]> = {
  ceo: CEO_CARDS,
  cfo: CFO_CARDS,
  cro: CRO_CARDS,
  cto: CTO_CARDS,
  cpo: CPO_CARDS,
  cmo: CMO_CARDS,
  design: DESIGN_CARDS,
  people: PEOPLE_CARDS,
};

/** The cross-area cards (`scope: 'cross'`): built once, shown to the persona they name. */
export const EXEC_CROSS_CARDS: readonly AnyExecCardSpec[] = CROSS_CARDS;

/** Every card, persona by persona, then the cross-area cards. */
export const EXEC_CARDS: readonly AnyExecCardSpec[] = [...Object.values(EXEC_CARDS_BY_PERSONA).flat(), ...CROSS_CARDS];

/**
 * Each executive's headline (JK-76), in the order of the brief: the number the chief executive's company panel shows
 * for them, read from one of their own cards with that card's thresholds. The chief executive has none.
 */
export const EXEC_HEADLINES: readonly AnyExecHeadline[] = [
  CFO_HEADLINE,
  CRO_HEADLINE,
  CTO_HEADLINE,
  CPO_HEADLINE,
  CMO_HEADLINE,
  DESIGN_HEADLINE,
  PEOPLE_HEADLINE,
];

/** A persona's headline, or undefined (the chief executive). */
export const execHeadlineOf = (persona: PersonaId): AnyExecHeadline | undefined =>
  EXEC_HEADLINES.find((h) => h.persona === persona);

/** The card with an id, from `specs` (default: the kit's registry), or undefined. */
export function execCard(id: string, specs: readonly AnyExecCardSpec[] = EXEC_CARDS): AnyExecCardSpec | undefined {
  return specs.find((s) => s.id === id);
}

/** The cards of a persona: its own, without the cross-area cards shown to it (see `execCrossCards`). */
export function execCardsOf(persona: PersonaId, specs: readonly AnyExecCardSpec[] = EXEC_CARDS): AnyExecCardSpec[] {
  return specs.filter((s) => s.persona === persona && s.scope !== 'cross');
}

/** The cross-area cards shown to a persona. */
export function execCrossCards(persona: PersonaId, specs: readonly AnyExecCardSpec[] = EXEC_CARDS): AnyExecCardSpec[] {
  return specs.filter((s) => s.persona === persona && s.scope === 'cross');
}

// Each persona's schemas, helpers and specs under one name, so two personas can never collide on an export:
// `execCfo.RunwayData`, `execCfo.runway`, `execCfo.runwayMonths`.
export * as execCeo from './ceo';
export * as execCfo from './cfo';
export * as execCro from './cro';
export * as execCto from './cto';
export * as execCross from './cross';
export * as execCpo from './cpo';
export * as execCmo from './cmo';
export * as execDesign from './design';
export * as execPeople from './people';
