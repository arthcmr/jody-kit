import { rich } from '../format';
import { ThumbGrid } from '../parts/ThumbGrid';
import { MAX_ROWS, type ExecDisplayProps } from './shared';

/** `thumbs`: thumbnails with a caption and a badge (an age, a word), in a grid or with the first one large (`hero`). */
export function ThumbsDisplay({ view, title, locale, timeZone }: ExecDisplayProps<'thumbs'>) {
  const o = { locale, timeZone };
  return (
    <ThumbGrid
      label={title}
      layout={view.layout ?? 'grid'}
      items={view.items.slice(0, MAX_ROWS).map((t) => ({
        id: t.id,
        title: t.title,
        src: t.src,
        meta: t.meta === undefined ? undefined : rich(t.meta, o),
        badge: t.badge ? rich(t.badge.label, o) : undefined,
        tone: t.badge?.tone,
      }))}
    />
  );
}
