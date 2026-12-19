import type { ExecFormatOptions } from '../format';
import type { ExecLabels } from '../labels';
import type { ExecViewKind, ExecViewOf } from '../types';

/** What every display receives. */
export interface ExecDisplayProps<K extends ExecViewKind> extends ExecFormatOptions {
  /** The view to draw. */
  view: ExecViewOf<K>;
  /** Name of the card, used to name charts and lists for assistive tech. */
  title: string;
  /** Current time, epoch ms (ages, the today line). */
  now: number;
  /** Visible strings. */
  labels: ExecLabels;
}

/** Rows drawn before a list stops (a card scrolls; fifty rows is the most a card is asked to hold). */
export const MAX_ROWS = 50;
