import type { HTMLAttributes } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { cx } from '../../../internal/cx';
import { TONE_SOFT } from '../tone';
import type { Tone } from '../types';

/** A thumbnail. */
export interface ThumbGridItem {
  /** Stable id. */
  id: string;
  /** Caption. */
  title: string;
  /** Image URL. A neutral placeholder tile shows without it, or when it fails to load. */
  src?: string;
  /** Muted second line. */
  meta?: string;
  /** A short badge on the image ("4 d"). */
  badge?: string;
  /** Judgement of the badge. Default `neutral`. */
  tone?: Tone;
}

export interface ThumbGridProps extends Omit<HTMLAttributes<HTMLUListElement>, 'children'> {
  /** The thumbnails. */
  items: readonly ThumbGridItem[];
  /** Accessible name of the grid. */
  label: string;
  /** `grid` (default): equal tiles, as many columns as fit. `hero`: the first one large, the rest in a strip. */
  layout?: 'grid' | 'hero';
}

/**
 * Thumbnails with a caption and an optional age badge. Without a `src` a tile is a neutral placeholder with the same
 * shape: the slot a host fills with real previews. Images are decorative (`alt=""`); the caption names each tile.
 */
export function ThumbGrid({ items, label, layout = 'grid', className, ...rest }: ThumbGridProps) {
  return (
    <ul
      data-jk="thumb-grid"
      data-layout={layout}
      aria-label={label}
      className={cx('jk-exec-thumbs m-0 list-none p-0', className)}
      {...rest}
    >
      {items.map((t, i) => (
        <li key={t.id} data-jk-part="thumb" className={cx('min-w-0', layout === 'hero' && i === 0 && 'col-span-full')}>
          <div
            className={cx(
              'relative grid place-items-center overflow-hidden rounded-[10px] border border-[color:var(--pline)] bg-[color:var(--panel2)] text-ink-4',
              layout === 'hero' && i === 0 ? 'aspect-[16/7]' : 'aspect-[4/3]',
            )}
          >
            {t.src ? (
              <img src={t.src} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
            ) : (
              <ImageIcon size={18} aria-hidden data-jk-part="placeholder" />
            )}
            {t.badge && (
              <span
                data-jk-part="badge"
                className={cx(
                  'absolute right-1.5 top-1.5 rounded-full px-1.5 py-[3px] text-[11px] font-semibold leading-none',
                  TONE_SOFT[t.tone ?? 'neutral'],
                )}
              >
                {t.badge}
              </span>
            )}
          </div>
          <span className="mt-1.5 block truncate text-[12.5px] text-ink" title={t.title}>
            {t.title}
          </span>
          {t.meta && (
            <span className="block truncate text-[11.5px] text-[color:var(--mute)]" title={t.meta}>
              {t.meta}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
