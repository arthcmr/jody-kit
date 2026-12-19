import type { ExecDay } from '../week';

/**
 * What a persona's data file exports: for each of its cards, the data on a day (derived from the world and the week),
 * and a few named edge cases (long names, zeros and negatives, one row, fifty rows). The keys are card ids.
 */
export interface PersonaData {
  /** Card data on a day, in the card's own schema. */
  data: Record<string, (day: ExecDay) => unknown>;
  /** Edge cases of a card's data, by name. The first one listed is what `execState(card, 'edge')` returns. */
  edges: Record<string, () => Record<string, unknown>>;
}
