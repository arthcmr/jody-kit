import type { Rng } from './rng';
import { slugify } from './helpers';

export interface CompanyFixture {
  id: string;
  name: string;
  /** Invented domain at example.org. */
  domain: string;
  industry: string;
  size: string;
}

const RAW: readonly [string, string, string][] = [
  ['Brightloom', 'Textiles', '51-200'],
  ['Quillstone Labs', 'Software', '11-50'],
  ['Harborline Freight', 'Logistics', '201-500'],
  ['Tessera Health', 'Healthcare', '51-200'],
  ['Copperfield Studio', 'Design', '1-10'],
  ['Lumen and Pike', 'Law', '11-50'],
  ['Marrowby Foods', 'Food and beverage', '201-500'],
  ['Fernhill Analytics', 'Data', '11-50'],
  ['Saltmarsh Capital', 'Finance', '11-50'],
  ['Orchard Row', 'Retail', '51-200'],
  ['Kestrel Works', 'Manufacturing', '201-500'],
  ['Pinecrest Logistics', 'Logistics', '51-200'],
  ['Vantablue', 'Software', '51-200'],
  ['Alder and Finch', 'Architecture', '1-10'],
  ['Moonrake Games', 'Games', '11-50'],
  ['Tidewater Collective', 'Nonprofit', '11-50'],
  ['Ostrander Partners', 'Consulting', '11-50'],
  ['Zephyra Systems', 'Hardware', '201-500'],
  ['Birchwood Mutual', 'Insurance', '501-1000'],
  ['Halcyon Press', 'Publishing', '11-50'],
];

export const COMPANIES: readonly CompanyFixture[] = RAW.map(([name, industry, size]) => {
  const slug = slugify(name);
  return { id: `co-${slug}`, name, domain: `${slug}.example.org`, industry, size };
});

export function company(rng: Rng): CompanyFixture {
  return rng.pick(COMPANIES);
}
