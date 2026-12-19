// The state, attention and heat tokens as names for TypeScript (the values are CSS variables in tokens.css, Part 7).
// Components pass these strings to `style` or `data-tone`; nothing here holds a colour value.

/** A semantic state. `good` on track, `warn` at risk, `crit` off track, `neutral` no judgement. */
export type StateTone = 'good' | 'warn' | 'crit' | 'neutral';
/** Every state, mildest judgement last. */
export const STATE_TONES: readonly StateTone[] = ['good', 'warn', 'crit', 'neutral'];

/** The three roles of a state colour: the solid, the soft background, the ink (text). */
export type StatePart = 'solid' | 'soft' | 'ink';

/** `var(--state-<tone>)`, `var(--state-<tone>-soft)` or `var(--state-<tone>-ink)`. */
export function stateVar(tone: StateTone, part: StatePart = 'solid'): string {
  return `var(--state-${tone}${part === 'solid' ? '' : `-${part}`})`;
}

/** How loudly a card asks for attention. `calm` shows nothing. */
export type AttentionLevel = 'calm' | 'watch' | 'act';
/** Every level, quiet to loud. */
export const ATTENTION_LEVELS: readonly AttentionLevel[] = ['calm', 'watch', 'act'];

/** The colour of an attention level, or undefined for `calm`. */
export function attentionVar(level: AttentionLevel): string | undefined {
  return level === 'calm' ? undefined : `var(--attention-${level})`;
}

/** The louder of two levels (a board rolls its cards up with this). */
export function maxAttention(a: AttentionLevel, b: AttentionLevel): AttentionLevel {
  return ATTENTION_LEVELS.indexOf(a) >= ATTENTION_LEVELS.indexOf(b) ? a : b;
}

/** Steps of the sequential heat ramp, `--heat-1` (least) to `--heat-5` (most). */
export const HEAT_STEPS = 5;

/** `var(--heat-n)` for a share between 0 and 1 (0 and below is step 1, 1 and above step 5). */
export function heatVar(share: number): string {
  const s = Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
  return `var(--heat-${Math.min(HEAT_STEPS, Math.floor(s * HEAT_STEPS) + 1)})`;
}

/** `var(--heat-ink-n)`: the text colour for a value written on the step `heatVar(share)` gives. */
export function heatInkVar(share: number): string {
  return heatVar(share).replace('--heat-', '--heat-ink-');
}

/** The plan, target or reference line of a chart. */
export const VIZ_PLAN = 'var(--viz-plan)';
