// Every visible string of the executive cards, in one object, with English defaults. A host passes `labels` to ExecCard
// (or through ExecHostProvider) to localise; treatments never write interface copy, only data.
import type { FunnelLabels } from '../data/Funnel';
import type { HeatStripLabels } from '../data/HeatStrip';
import type { StatusTimelineLabels } from '../data/StatusTimeline';
import type { PromiseRowLabels } from './parts/PromiseRow';
import type { ProvenanceRowLabels } from './parts/ProvenanceRow';
import type { TreatmentId } from './types';

export interface ExecLabels {
  /** Attention words, shown as the header pill. */
  attention: { watch: string; act: string };
  /** Loading status for assistive tech. */
  loading: string;
  /** Retry button of the error state. */
  retry: string;
  /** Error message when the spec gives none, given the card title. */
  error: (title: string) => string;
  /** Empty message for a card id the registry does not know. */
  unknownCard: (id: string) => string;
  /** Name of the take switch. */
  takes: string;
  /** Name of the treatment switch. */
  treatments: string;
  /** Text of a treatment option. */
  treatment: (id: TreatmentId) => string;
  /** Name of a target when the view gives none. */
  target: string;
  /** Name of a total when the view gives none. */
  total: string;
  /** "{value} of {target}" for a target bar. */
  ofTarget: (value: string, target: string, name: string) => string;
  /** An age, given a formatted duration: "{age} ago". */
  ago: (age: string) => string;
  /** Last contact was today. */
  today: string;
  /** A block of an agenda with nothing in it. */
  nothing: string;
  /** Words for a person's dot, by tone. */
  tone: { good: string; warn: string; crit: string };
  /** Promise rows. */
  promise: PromiseRowLabels;
  /** Funnel. */
  funnel: FunnelLabels;
  /** Heat strip. */
  heat: HeatStripLabels;
  /** Timeline. */
  timeline: StatusTimelineLabels;
  /** Provenance row. */
  provenance: ProvenanceRowLabels;
}

/** English defaults. */
export const EXEC_LABELS: ExecLabels = {
  attention: { watch: 'Watch', act: 'Act' },
  loading: 'Loading',
  retry: 'Try again',
  error: (title) => `Couldn’t refresh ${title.toLowerCase()}.`,
  unknownCard: (id) => `This board holds a card this version does not know (${id}).`,
  takes: 'What it shows',
  treatments: 'How it shows it',
  treatment: (id) => id.toUpperCase(),
  target: 'Target',
  total: 'Total',
  ofTarget: (value, target, name) => `${value} of ${target} ${name.toLowerCase()}`,
  ago: (age) => `${age} ago`,
  today: 'today',
  nothing: 'Nothing here',
  tone: { good: 'On track', warn: 'Needs a look', crit: 'Off track' },
  promise: {},
  funnel: {},
  heat: {},
  timeline: {},
  provenance: {},
};

/** Defaults with a host's overrides on top (one level deep for the grouped strings). */
export function resolveExecLabels(over?: Partial<ExecLabels>): ExecLabels {
  if (!over) return EXEC_LABELS;
  return {
    ...EXEC_LABELS,
    ...over,
    attention: { ...EXEC_LABELS.attention, ...over.attention },
    tone: { ...EXEC_LABELS.tone, ...over.tone },
    promise: { ...EXEC_LABELS.promise, ...over.promise },
    funnel: { ...EXEC_LABELS.funnel, ...over.funnel },
    heat: { ...EXEC_LABELS.heat, ...over.heat },
    timeline: { ...EXEC_LABELS.timeline, ...over.timeline },
    provenance: { ...EXEC_LABELS.provenance, ...over.provenance },
  };
}
