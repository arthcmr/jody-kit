import type { ComponentType } from 'react';
import type { ExecFormatOptions } from '../format';
import type { ExecLabels } from '../labels';
import type { ExecView } from '../types';
import type { ExecDisplayProps } from './shared';

/** What a split needs to draw a part: the dispatcher itself, passed in so the two files do not import each other. */
export interface SplitDisplayProps extends ExecDisplayProps<'split'> {
  /** Draws one part. */
  Part: ComponentType<{ view: ExecView; title: string; now: number; labels: ExecLabels } & ExecFormatOptions>;
}

/** `split`: two small views side by side, stacked when the card is narrow. Each part is its own size container. */
export function SplitDisplay({ view, Part, ...rest }: SplitDisplayProps) {
  // at most two parts, and a split is never drawn inside a split
  const parts = view.parts.filter((p) => p.kind !== 'split').slice(0, 2);
  return (
    <div data-jk="exec-split" data-parts={parts.length} className="jk-exec-split">
      {parts.map((p, i) => (
        <Part key={i} view={p} {...rest} />
      ))}
    </div>
  );
}
