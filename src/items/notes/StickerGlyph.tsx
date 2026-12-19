import { forwardRef, type HTMLAttributes } from 'react';
import { Check, Clock3, Eye, Flame, Heart, Star, ThumbsUp, type LucideIcon } from 'lucide-react';
import { STICKERS, type StickerKey } from '../../tokens/colors';
import { cx } from '../../internal/cx';

const ICON: Partial<Record<StickerKey, LucideIcon>> = {
  thumbs: ThumbsUp,
  star: Star,
  check: Check,
  clock: Clock3,
  flame: Flame,
  heart: Heart,
  eyes: Eye,
};

export interface StickerGlyphProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** STICKERS key; unknown kinds show the star. */
  kind?: string;
  /** Diameter in px (30). */
  size?: number;
}

/** The round sticker badge (port of Sticker.jsx StickerGlyph): palette fill, a paper ring, a white icon or "?". */
export const StickerGlyph = forwardRef<HTMLSpanElement, StickerGlyphProps>(function StickerGlyph(
  { kind = 'star', size = 30, className, style, ...rest },
  ref,
) {
  const key = (Object.prototype.hasOwnProperty.call(STICKERS, kind) ? kind : 'star') as StickerKey;
  const meta = STICKERS[key];
  const I = ICON[key];
  return (
    <span
      ref={ref}
      data-jk="sticker-glyph"
      role="img"
      aria-label={meta.label}
      className={cx('jk-sticker-glyph jk-q-glyph flex items-center justify-center rounded-full', className)}
      style={{ width: size, height: size, background: meta.bg, ...style }}
      {...rest}
    >
      {key === 'question' ? (
        <span className="font-sans text-[17px] font-bold leading-none">?</span>
      ) : (
        I && (
          <I
            size={size * 0.52}
            strokeWidth={2.6}
            color="currentColor"
            fill={key === 'star' || key === 'heart' ? 'currentColor' : 'none'}
            aria-hidden
          />
        )
      )}
    </span>
  );
});
