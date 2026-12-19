import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../internal/cx';

/** `dark` is the `.jd-tag` label, `soft` the accent tint, `neutral` a quiet grey. */
export type TagTone = 'dark' | 'soft' | 'neutral';

export interface TagProps extends HTMLAttributes<HTMLSpanElement> {
  /** The label. */
  children: ReactNode;
  /** Color. Defaults to `dark`. */
  tone?: TagTone;
}

/** Small label tag (jody-app `.jd-tag`). */
export function Tag({ children, tone = 'dark', className, ...rest }: TagProps) {
  return (
    <span data-jk="tag" data-tone={tone} className={cx('jk-tag', className)} {...rest}>
      {children}
    </span>
  );
}
