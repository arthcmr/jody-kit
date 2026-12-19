import { forwardRef, type HTMLAttributes } from 'react';
import { cx } from '../internal/cx';

export type StreamingCaretProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'>;

/** Blinking accent block shown at the end of text that is still streaming in (jody-app chat). Decorative. */
export const StreamingCaret = forwardRef<HTMLSpanElement, StreamingCaretProps>(function StreamingCaret(
  { className, ...rest },
  ref,
) {
  return (
    <span ref={ref} data-jk="streaming-caret" aria-hidden="true" className={cx('jk-caret', className)} {...rest} />
  );
});
