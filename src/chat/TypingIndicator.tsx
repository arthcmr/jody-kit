import { forwardRef, type HTMLAttributes } from 'react';
import { cx } from '../internal/cx';
import { DEFAULT_CHAT_LABELS } from './labels';

export interface TypingIndicatorProps extends HTMLAttributes<HTMLSpanElement> {
  /** Accessible text. Defaults to "Jody is replying". */
  label?: string;
}

/** Three pulsing dots shown while Jody has not produced any text yet. Static with reduced motion. */
export const TypingIndicator = forwardRef<HTMLSpanElement, TypingIndicatorProps>(function TypingIndicator(
  { label = DEFAULT_CHAT_LABELS.jodyReplying, className, ...rest },
  ref,
) {
  return (
    <span ref={ref} role="status" data-jk="typing-indicator" className={cx('jk-typing', className)} {...rest}>
      <span className="sr-only">{label}</span>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <i aria-hidden="true" />
    </span>
  );
});
