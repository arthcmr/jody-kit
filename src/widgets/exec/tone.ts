// Tone to class and colour, in one place. Colours are the state tokens (tokens.css Part 7); no display picks its own.
import type { ProgressTone } from '../../primitives/Progress';
import type { SegmentTone, Tone } from './types';

/** Text colour of a judged value. `neutral` is the body ink. */
export const TONE_TEXT: Record<Tone, string> = {
  good: 'text-state-good-ink',
  warn: 'text-state-warn-ink',
  crit: 'text-state-crit-ink',
  neutral: 'text-ink',
};

/** Soft pill: tinted fill with its ink. */
export const TONE_SOFT: Record<Tone, string> = {
  good: 'bg-state-good-soft text-state-good-ink',
  warn: 'bg-state-warn-soft text-state-warn-ink',
  crit: 'bg-state-crit-soft text-state-crit-ink',
  neutral: 'bg-state-neutral-soft text-state-neutral-ink',
};

/** Solid colour (a dot, a bar) as a CSS value. */
export const TONE_SOLID: Record<Tone, string> = {
  good: 'var(--state-good)',
  warn: 'var(--state-warn)',
  crit: 'var(--state-crit)',
  neutral: 'var(--state-neutral)',
};

/** Solid colour of a segment as a CSS value. */
export const SEGMENT_COLOR: Record<SegmentTone, string> = {
  ...TONE_SOLID,
  accent: 'var(--viz-1)',
  muted: 'var(--viz-muted)',
};

/** The Progress tone that draws a judgement. */
export const TONE_PROGRESS: Record<Tone, ProgressTone> = { good: 'ok', warn: 'warn', crit: 'loss', neutral: 'viz' };
