import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../internal/cx';
import type { CardFrameAttention } from './cardFrameContext';

export interface AttentionPillProps extends HTMLAttributes<HTMLSpanElement> {
  /** The level it names. `calm` renders nothing: a calm card says nothing. */
  level: CardFrameAttention;
  /** The words, for example "Watch" or "Act". */
  children: ReactNode;
}

/**
 * The words for a card's attention level, on the state soft fill with a solid dot. It is what keeps `attention` from
 * being colour alone: `CardFrame` draws it in the header when `attentionLabel` is set.
 */
export function AttentionPill({ level, children, className, ...rest }: AttentionPillProps) {
  if (level === 'calm') return null;
  return (
    <span data-jk="attention-pill" data-level={level} className={cx('jk-attn-pill', className)} {...rest}>
      <i aria-hidden />
      {children}
    </span>
  );
}
