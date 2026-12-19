// Card data for the ceo persona's cards. Empty until its worker fills it in: see docs/exec-cards.md and data/cfo.ts.
import type { PersonaData } from './types';

// TODO(ceo worker): derive each card's data from the world and the week through ../selectors, and add its edge cases.
export const ceoData: PersonaData = { data: {}, edges: {} };
