import { ThumbGrid } from '../parts/ThumbGrid';
import { MAX_ROWS, type ExecDisplayProps } from './shared';

/** `thumbs`: thumbnails with a caption and an age badge. */
export function ThumbsDisplay({ view, title }: ExecDisplayProps<'thumbs'>) {
  return <ThumbGrid label={title} items={view.items.slice(0, MAX_ROWS)} />;
}
