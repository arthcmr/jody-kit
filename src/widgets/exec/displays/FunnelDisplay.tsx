import { Funnel } from '../../data/Funnel';
import type { ExecDisplayProps } from './shared';

/** `funnel`: stages with the share that continued and the change against the earlier period. */
export function FunnelDisplay({ view, title, locale, labels }: ExecDisplayProps<'funnel'>) {
  return <Funnel label={title} stages={view.stages} locale={locale} labels={labels.funnel} />;
}
