// Rule-based chart choice. Port of jody-app tables/profile.js `ruleSpec` / `cleanSpec` and the card's `find()` fallback,
// plus the card height math of tables/viz.js. The model call that proposes a spec stays in the app: pass its answer as `spec`.
import { candidates as makeCandidates } from './profile';
import type { Candidates, ChartCandidate, ChartSpec, KpiCandidate, TableProfile } from './types';

/** Card layout constants from viz.js (px). `chart` is the height of one chart block including its caption. */
export const VIZ = { w: 600, head: 52, insight: 46, kpis: 112, chart: 232, foot: 44, pad: 16 } as const;

/** Height of a visual card for a choice (header, optional insight line, key numbers, charts, footer). Pure. */
export function vizHeight(
  spec: { kpis?: unknown[]; charts?: unknown[]; insight?: string | null } | null | undefined,
): number {
  const k = spec?.kpis?.length ? VIZ.kpis : 0;
  const c = (spec?.charts?.length || 0) * VIZ.chart;
  return VIZ.head + (spec?.insight ? VIZ.insight : 0) + k + c + VIZ.foot + VIZ.pad;
}

/**
 * A choice by simple rules: up to 3 key numbers (one per measure) and 2 charts (a line over time first, then ranked bars,
 * preferring a bar with a measure). Returns candidate ids, as the app stores them.
 */
export function pickChart(profile: TableProfile, cands: Candidates = makeCandidates(profile)): ChartSpec {
  const ks: string[] = [];
  const used = new Set<string>();
  for (const k of cands.kpis) {
    if (ks.length >= 3) break;
    if (k.kind === 'rows' && ks.length) continue;
    // per measure: the last period when there is time, else the total
    if (k.measure && used.has(k.measure)) continue;
    ks.push(k.id);
    if (k.measure) used.add(k.measure);
  }
  const line = cands.charts.find((c) => c.type === 'line');
  const bar = cands.charts.find((c) => c.type === 'bar' && c.y) || cands.charts.find((c) => c.type === 'bar');
  const charts = [line, bar].filter((c): c is ChartCandidate => !!c).map((c) => c.id);
  return { title: profile.title, insight: null, kpis: ks, charts, by: 'rules' };
}

/** Keeps only ids that exist, at most 4 key numbers and 2 charts. Pure. */
export function cleanSpec(spec: ChartSpec, cands: Candidates): ChartSpec {
  const kids = new Set(cands.kpis.map((k) => k.id));
  const cids = new Set(cands.charts.map((c) => c.id));
  const uniq = (xs: string[]): string[] => [...new Set(xs)];
  return {
    ...spec,
    kpis: uniq((spec.kpis || []).filter((id) => kids.has(id))).slice(0, 4),
    charts: uniq((spec.charts || []).filter((id) => cids.has(id))).slice(0, 2),
  };
}

export interface ResolvedChoice {
  spec: ChartSpec;
  kpis: KpiCandidate[];
  charts: ChartCandidate[];
}

/**
 * Turns a spec (ids) into candidates. Ids that no longer exist (columns changed) are dropped; when nothing is left the
 * rules choose, exactly as the app's visual card does.
 */
export function resolveChoice(
  profile: TableProfile,
  spec?: ChartSpec | null,
  cands: Candidates = makeCandidates(profile),
): ResolvedChoice {
  const find = <T extends { id: string }>(ids: string[] | undefined, list: T[]): T[] =>
    (ids || []).map((id) => list.find((x) => x.id === id)).filter((x): x is T => !!x);
  let s: ChartSpec = spec || { kpis: [], charts: [] };
  let kpis = find(s.kpis, cands.kpis);
  let charts = find(s.charts, cands.charts);
  if (!kpis.length && !charts.length) {
    s = { ...pickChart(profile, cands), insight: null };
    kpis = find(s.kpis, cands.kpis);
    charts = find(s.charts, cands.charts);
  }
  return { spec: s, kpis, charts };
}
