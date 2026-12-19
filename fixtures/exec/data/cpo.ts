// Card data for the cpo persona's cards. Empty until its worker fills it in: see docs/exec-cards.md and data/cfo.ts.
import type { PersonaData } from './types';

// TODO(cpo worker): derive each card's data from the world and the week through ../selectors, and add its edge cases.
export const cpoData: PersonaData = { data: {}, edges: {} };
