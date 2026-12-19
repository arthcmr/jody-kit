import type { Rng } from './rng';
import { initialsOf, slugify } from './helpers';

/** About sixty invented first names, mixed across cultures. */
export const FIRST_NAMES: readonly string[] = [
  'Maya', 'Tomas', 'Noor', 'Elias', 'Wen', 'Ines', 'Kofi', 'Saoirse', 'Mateus', 'Leila',
  'Dmitri', 'Amara', 'Hiro', 'Lucia', 'Omar', 'Freya', 'Ravi', 'Yara', 'Callum', 'Zainab',
  'Jonas', 'Mei', 'Rafael', 'Ada', 'Idris', 'Sonia', 'Anders', 'Nia', 'Tariq', 'Camille',
  'Bashir', 'Hana', 'Lorenzo', 'Imani', 'Stefan', 'Anika', 'Diego', 'Thandi', 'Pavel', 'Rosa',
  'Kenji', 'Odalys', 'Malik', 'Greta', 'Joaquin', 'Sunita', 'Emeka', 'Linnea', 'Cyrus', 'Paloma',
  'Niall', 'Farah', 'Mikael', 'Dalia', 'Ewan', 'Chiara', 'Soren', 'Mireille', 'Tunde', 'Aiko',
];

/** About sixty invented surnames, mixed across cultures. */
export const LAST_NAMES: readonly string[] = [
  'Okoye', 'Lindqvist', 'Banerjee', 'Moreau', 'Castellanos', 'Tanaka', 'Whitcombe', 'Adeyemi', 'Kowalski', 'Haddad',
  'Nakamura', 'Fitzgerald', 'Oyelaran', 'Petrenko', 'Alvarenga', 'Brennan', 'Szabo', 'Mbeki', 'Larsen', 'Quintero',
  'Hollis', 'Varga', 'Nwosu', 'Ferreira', 'Yamada', 'Delacroix', 'Rahman', 'Sandoval', 'Eriksen', 'Mehrotra',
  "O'Connell", 'Bianchi', 'Achterberg', 'Paik', 'Zielinski', 'Mwangi', 'Duarte', 'Ashworth', 'Kapoor', 'Lemaire',
  'Rinaldi', 'Osei', 'Halvorsen', 'Tavares', 'Chowdhury', 'Bellamy', 'Ishikawa', 'Vasquez', 'Thorne', 'Abara',
  'Montague', 'Soto', 'Grenier', 'Pillay', 'Kruger', 'Lazarus', 'Wojcik', 'Nakashima', 'Rowntree', 'Teixeira',
];

export const ROLES: readonly string[] = [
  'Product designer', 'Engineering manager', 'Finance lead', 'Operations manager', 'Account executive',
  'Research analyst', 'Frontend engineer', 'Customer success lead', 'Program manager', 'Brand strategist',
  'Data analyst', 'Legal counsel', 'People partner', 'Support specialist', 'Marketing manager',
];

export const TEAMS: readonly string[] = ['Design', 'Engineering', 'Finance', 'Operations', 'Sales', 'Research', 'Support', 'Marketing', 'People'];

export type AvatarTone = 'jody' | 'blue' | 'green' | 'amber' | 'rose' | 'violet' | 'slate';
export const AVATAR_TONES: readonly AvatarTone[] = ['jody', 'blue', 'green', 'amber', 'rose', 'violet', 'slate'];

/** One synthetic person. Emails always use example.com. */
export interface PersonFixture {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  initials: string;
  email: string;
  role: string;
  team: string;
  avatarTone: AvatarTone;
}

function build(first: string, last: string, role: string, team: string, tone: AvatarTone): PersonFixture {
  const name = `${first} ${last}`;
  const slug = slugify(name);
  return {
    id: `person-${slug}`,
    name,
    firstName: first,
    lastName: last,
    initials: initialsOf(name),
    email: `${slug.replace(/-/g, '.')}@example.com`,
    role,
    team,
    avatarTone: tone,
  };
}

/** A random person from the seeded stream. */
export function person(rng: Rng): PersonFixture {
  return build(rng.pick(FIRST_NAMES), rng.pick(LAST_NAMES), rng.pick(ROLES), rng.pick(TEAMS), rng.pick(AVATAR_TONES));
}

/** A fixed cast of 24 people shared by every generator, so names recur consistently across a board. */
export const CAST: readonly PersonFixture[] = Array.from({ length: 24 }, (_, i) =>
  build(
    FIRST_NAMES[(i * 7 + 3) % FIRST_NAMES.length] as string,
    LAST_NAMES[(i * 11 + 5) % LAST_NAMES.length] as string,
    ROLES[(i * 4 + 1) % ROLES.length] as string,
    TEAMS[(i * 2 + 1) % TEAMS.length] as string,
    AVATAR_TONES[i % AVATAR_TONES.length] as AvatarTone,
  ),
);

/** One member of the shared cast. */
export function castMember(rng: Rng): PersonFixture {
  return rng.pick(CAST);
}

/** `n` distinct people (random, not from the cast). */
export function people(rng: Rng, n = 6): PersonFixture[] {
  const out: PersonFixture[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (out.length < n && guard < n * 20) {
    guard += 1;
    const p = person(rng);
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out;
}
