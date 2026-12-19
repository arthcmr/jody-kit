// Mock connectors: every source the brief names, as a neutral monogram tile. No logo is drawn or shipped: `logo` is
// the slot the owner fills with official artwork later. Product names are used only as integration names.
import { EXEC_CARDS, type ExecSource, type SourceCategory } from 'jody-kit/widgets';

/** A source a card can be filled from. */
export interface ExecConnector {
  /** Stable id. */
  id: string;
  /** Name of the integration. */
  name: string;
  /** What it fills. */
  category: SourceCategory;
  /** Two letters for the neutral tile. */
  monogram: string;
  /** `connected` in the test company, or `available` (an alternative it does not use). */
  status: 'connected' | 'available';
  /** URL of the official logo. Always undefined here: the slot stays empty. */
  logo?: string;
}

const row = (
  id: string,
  name: string,
  category: SourceCategory,
  monogram: string,
  status: ExecConnector['status'] = 'connected',
): ExecConnector => ({ id, name, category, monogram, status, logo: undefined });

/** Every source in the brief, grouped as the brief groups them. */
export const EXEC_CONNECTORS: readonly ExecConnector[] = [
  // money
  row('mercury', 'Mercury', 'bank', 'Mc'),
  row('bank', 'Bank account', 'bank', 'Bk', 'available'),
  row('ramp', 'Ramp', 'spend', 'Rm'),
  row('brex', 'Brex', 'spend', 'Bx', 'available'),
  row('stripe', 'Stripe', 'billing', 'St'),
  row('billing', 'Billing system', 'billing', 'Bl', 'available'),
  row('quickbooks', 'QuickBooks', 'accounting', 'Qb'),
  row('forecast', 'Forecast spreadsheet', 'forecast', 'Fs'),
  // sales
  row('hubspot', 'HubSpot', 'crm', 'Hs'),
  row('salesforce', 'Salesforce', 'crm', 'Sf', 'available'),
  // product, analytics, ads
  row('amplitude', 'Amplitude', 'analytics', 'Am'),
  row('mixpanel', 'Mixpanel', 'analytics', 'Mx', 'available'),
  row('posthog', 'PostHog', 'analytics', 'Ph', 'available'),
  row('google-analytics', 'Google Analytics', 'analytics', 'Ga'),
  row('product-usage', 'Product usage', 'analytics', 'Pu'),
  row('ads', 'Ad platforms', 'ads', 'Ad'),
  // support and voice
  row('intercom', 'Intercom', 'support', 'In'),
  row('zendesk', 'Zendesk', 'support', 'Zd', 'available'),
  row('meeting-notes', 'Meeting notes', 'notes', 'Mn'),
  // engineering
  row('github', 'GitHub', 'code', 'Gh'),
  row('linear', 'Linear', 'tracker', 'Ln'),
  row('jira', 'Jira', 'tracker', 'Jr', 'available'),
  row('pagerduty', 'PagerDuty', 'incidents', 'Pd'),
  row('sentry', 'Sentry', 'incidents', 'Sy'),
  row('aws', 'AWS', 'cloud', 'Aw'),
  // people
  row('ashby', 'Ashby', 'hiring', 'Ab'),
  row('greenhouse', 'Greenhouse', 'hiring', 'Gn', 'available'),
  row('rippling', 'Rippling', 'hr', 'Rp'),
  row('deel', 'Deel', 'hr', 'Dl', 'available'),
  // design
  row('figma', 'Figma', 'design', 'Fg'),
  // work tools
  row('slack', 'Slack', 'chat', 'Sk'),
  row('calendar', 'Calendar', 'calendar', 'Cl'),
  row('notion', 'Notion', 'docs', 'Nt'),
  // inside Jody
  row('promise-tracker', 'Promise tracker', 'promises', 'Pt'),
  row('decision-log', 'Decision log', 'decisions', 'Dc'),
  row('exec-cards', 'Other execs’ cards', 'cards', 'Ex'),
];

/** The connectors of a category, the connected ones first. */
export function connectorsFor(category: SourceCategory): ExecConnector[] {
  return EXEC_CONNECTORS.filter((c) => c.category === category).sort(
    (a, b) => Number(b.status === 'connected') - Number(a.status === 'connected'),
  );
}

/** The ids of the cards a connector unlocks: every card that reads its category. */
export function cardsUnlockedBy(connectorId: string): string[] {
  const c = EXEC_CONNECTORS.find((x) => x.id === connectorId);
  return c ? EXEC_CARDS.filter((s) => s.sources.includes(c.category)).map((s) => s.id) : [];
}

/** A connector as a card's provenance row shows it. */
export const asSource = (c: ExecConnector): ExecSource => ({
  id: c.id,
  name: c.name,
  category: c.category,
  monogram: c.monogram,
  logo: c.logo,
  connected: c.status === 'connected',
});

/** The sources a card was filled from: the connected connector of each category it reads (the first, when two are). */
export function execSources(cardId: string): ExecSource[] {
  const spec = EXEC_CARDS.find((s) => s.id === cardId);
  if (!spec) return [];
  return spec.sources.flatMap((cat) => {
    const c = connectorsFor(cat).find((x) => x.status === 'connected');
    return c ? [asSource(c)] : [];
  });
}
