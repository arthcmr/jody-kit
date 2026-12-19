// Synthetic, seeded rows for the filters stories (invented people and companies, example.org domains).
import { company, createRng, DAY, FIXED_NOW, isoDate, people } from 'jody-kit/fixtures';
import type { FilterSchema } from 'jody-kit/filters';

export interface Project {
  id: string;
  name: string;
  owner: string;
  status: 'planning' | 'active' | 'review' | 'done';
  tags: string[];
  budget: number;
  due: string;
}

const STATUSES: Project['status'][] = ['planning', 'active', 'review', 'done'];
const TAGS = ['web', 'email', 'brand', 'data'];

function build(): Project[] {
  const rng = createRng(61);
  const owners = people(rng, 4).map((p) => p.firstName);
  return Array.from({ length: 18 }, (_, i) => {
    const c = company(rng);
    const tags = [rng.pick(TAGS)];
    if (rng.next() < 0.4) tags.push(rng.pick(TAGS));
    return {
      id: `p${i + 1}`,
      name: `${c.name} ${rng.pick(['site refresh', 'onboarding flow', 'launch plan', 'quarterly report', 'newsletter'])}`,
      owner: rng.pick(owners),
      status: rng.pick(STATUSES),
      tags: [...new Set(tags)],
      budget: rng.int(2, 60) * 100,
      due: isoDate(FIXED_NOW + rng.int(-20, 14) * DAY),
    };
  });
}

export const PROJECTS: Project[] = build();
/** The story clock: the fixtures' fixed day, so date presets are stable. */
export const TODAY = isoDate(FIXED_NOW);

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const owners = [...new Set(PROJECTS.map((p) => p.owner))].sort();

export const SCHEMA: FilterSchema<Project> = {
  search: ['name', 'owner', (p) => p.tags.join(' ')],
  facets: [
    { id: 'status', label: 'Status', options: STATUSES.map((s) => ({ value: s, label: cap(s) })) },
    { id: 'owner', label: 'Owner', options: owners.map((o) => ({ value: o, label: o })) },
  ],
  ranges: [
    { id: 'budget', label: 'Budget', min: 0, max: 6000, step: 100, format: (n) => `$${n.toLocaleString('en-US')}` },
  ],
  dates: [{ id: 'due', label: 'Due' }],
  sorts: [
    { id: 'name', label: 'Name' },
    { id: 'budget', label: 'Budget', defaultDir: 'desc' },
    { id: 'due', label: 'Due date' },
  ],
};
