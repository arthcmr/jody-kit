import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx';

export interface ImageCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Image URL or data URL. */
  src?: string;
  /** Caption under the image. Also the alt text. */
  label?: string;
  /** Loading state: a shimmering block instead of the image. */
  loading?: boolean;
  /** Error state: the message shown instead of the image. */
  error?: ReactNode;
  /** Slot under the caption. */
  footer?: ReactNode;
}

/** An image card (tasks/Cards.jsx ImageCard): the picture in an 8px frame with a small caption. */
export const ImageCard = forwardRef<HTMLDivElement, ImageCardProps>(function ImageCard(
  { src, label, loading, error, footer, className, ...rest },
  ref,
) {
  const failed = error !== undefined && error !== null && error !== false;
  return (
    <div ref={ref} data-jk="image-card" data-pad="image" className={cx('jk-task', className)} {...rest}>
      {loading ? (
        <div role="status" aria-label="Loading" className="jk-skeleton block aspect-[4/3] w-full rounded-[10px]" />
      ) : failed || !src ? (
        <div
          className="grid aspect-[4/3] w-full place-items-center rounded-[10px] bg-[color:var(--panel2)] px-4 text-center text-[12.5px] text-[color:var(--mute)]"
          role={failed ? 'alert' : undefined}
        >
          {failed ? error : 'No image'}
        </div>
      ) : (
        <img src={src} alt={label || ''} draggable={false} className="block w-full rounded-[10px]" />
      )}
      {label && <div className="truncate px-1 pt-1.5 text-[12px] font-semibold text-[color:var(--mute)]">{label}</div>}
      {footer}
    </div>
  );
});
