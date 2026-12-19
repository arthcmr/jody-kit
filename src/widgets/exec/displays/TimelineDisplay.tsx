import { StatusTimeline } from '../../data/StatusTimeline';
import { rich } from '../format';
import { MAX_ROWS, type ExecDisplayProps } from './shared';

/** `timeline`: bars and points on a date axis, one row per thing, with a today line. */
export function TimelineDisplay({ view, title, locale, timeZone, labels }: ExecDisplayProps<'timeline'>) {
  return (
    <StatusTimeline
      label={title}
      lanes={view.lanes.slice(0, MAX_ROWS).map((l) => ({
        ...l,
        sub: l.sub === undefined ? undefined : rich(l.sub, { locale, timeZone }),
      }))}
      start={view.start}
      end={view.end}
      today={view.today}
      locale={locale}
      timeZone={timeZone}
      labels={labels.timeline}
    />
  );
}
