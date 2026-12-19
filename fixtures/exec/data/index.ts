// `execData(cardId, day)` and `execState(cardId, scenario)`: the data of any executive card on any day of the week, and
// its body state in each scenario. They dispatch to one file per persona; a persona worker touches only its own.
import { EXEC_CARDS, type ExecCardState, type ExecHost, type PersonaId, type Who } from 'jody-kit/exec';
import { MINUTE } from '../../clock';
import { hashSeed } from '../../helpers';
import { FIXED_TIME_ZONE } from '../../clock';
import { execSources } from '../connectors';
import { dayNow, type ExecDay } from '../week';
import { EXEC_SEED, execOf, whoOf } from '../world';
import { ceoData } from './ceo';
import { cfoData } from './cfo';
import { cmoData } from './cmo';
import { cpoData } from './cpo';
import { crossData } from './cross';
import { croData } from './cro';
import { ctoData } from './cto';
import { designData } from './design';
import { peopleData } from './people';
import type { PersonaData } from './types';

export type { PersonaData } from './types';

/** Each persona's data file. */
export const EXEC_DATA: Record<PersonaId, PersonaData> = {
  ceo: ceoData,
  cfo: cfoData,
  cro: croData,
  cto: ctoData,
  cpo: cpoData,
  cmo: cmoData,
  design: designData,
  people: peopleData,
};

/** A state a card can be in on a board. `edge` is ready, with hard data. */
export type ExecScenario = 'normal' | 'empty' | 'loading' | 'error' | 'edge';
/** Every scenario. */
export const EXEC_SCENARIOS: readonly ExecScenario[] = ['normal', 'empty', 'loading', 'error', 'edge'];

const personaOf = (cardId: string): PersonaId | undefined => EXEC_CARDS.find((s) => s.id === cardId)?.persona;
/** The data file of a card: the cross-area cards' own (JK-73), else its persona's. */
const fileOf = (cardId: string): PersonaData | undefined => {
  if (cardId in crossData.data) return crossData;
  const persona = personaOf(cardId);
  return persona ? EXEC_DATA[persona] : undefined;
};

/** The cross-area cards' data file. */
export const EXEC_CROSS_DATA: PersonaData = crossData;

/** The data of a card on a day, in the card's own schema, derived from the world and the week. Undefined for a card with no data file yet. */
export function execData(cardId: string, day: ExecDay = 'thu'): unknown {
  return fileOf(cardId)?.data[cardId]?.(day);
}

/** The edge cases of a card, by name: long names, zeros and negatives, one row, fifty rows. */
export function execEdges(cardId: string): Record<string, unknown> {
  return fileOf(cardId)?.edges[cardId]?.() || {};
}

/** A card's body state and data in a scenario. `edge` returns the card's first edge case (the heaviest). */
export function execState(cardId: string, scenario: ExecScenario = 'normal', day: ExecDay = 'thu'): ExecCardState {
  if (scenario === 'loading') return { state: 'loading' };
  if (scenario === 'error') return { state: 'error' };
  if (scenario === 'empty') return { state: 'empty' };
  const data = scenario === 'edge' ? Object.values(execEdges(cardId))[0] : execData(cardId, day);
  return data === undefined ? { state: 'empty' } : { state: 'ready', data };
}

/** Who is accountable for a card: the executive whose card it is. */
export function execOwner(cardId: string): Who | undefined {
  const persona = personaOf(cardId);
  return persona ? whoOf(execOf(persona).id) : undefined;
}

/** When a card's data was read on a day: a few minutes before that morning's board, the same every run. */
export function execAsOf(cardId: string, day: ExecDay = 'thu'): number {
  return dayNow(day) - (2 + (hashSeed(EXEC_SEED, cardId) % 14)) * MINUTE;
}

/**
 * A ready-made host for `ExecHostProvider`: every card answered from the fixtures for one day and one scenario. Stories,
 * the playground and a test environment mount it above a board of `exec` items.
 */
export function execHost(
  day: ExecDay = 'thu',
  scenario: ExecScenario = 'normal',
  over: Partial<ExecHost> = {},
): ExecHost {
  return {
    dataFor: (id) => execState(id, scenario, day).data,
    stateFor: (id) => execState(id, scenario, day).state,
    ownerOf: execOwner,
    sourcesOf: execSources,
    asOf: (id) => (scenario === 'normal' || scenario === 'edge' ? execAsOf(id, day) : undefined),
    now: () => dayNow(day),
    locale: 'en-US',
    timeZone: FIXED_TIME_ZONE,
    ...over,
  };
}
