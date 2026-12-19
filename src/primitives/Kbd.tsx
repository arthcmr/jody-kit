import type { HTMLAttributes } from 'react';
import { cx } from '../internal/cx';

export type KbdProps = HTMLAttributes<HTMLElement>;

/** Keyboard key hint, for example `<Kbd>N</Kbd>`. Jody's `.kbd` look. */
export function Kbd({ children, className, ...rest }: KbdProps) {
  return (
    <kbd data-jk="kbd" className={cx('jk-kbd', className)} {...rest}>
      {children}
    </kbd>
  );
}
