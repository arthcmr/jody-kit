import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cx } from '../internal/cx';
import { GlyphX } from './_glyphs';

/** Size: sm 28px, md 32px. */
export type CloseButtonSize = 'sm' | 'md';

export interface CloseButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'> {
  /** Accessible name. Defaults to "Close". */
  label?: string;
  /** Size. Defaults to `md`. */
  size?: CloseButtonSize;
}

/** The one close button for panels, dialogs, toasts and bubbles. */
export const CloseButton = forwardRef<HTMLButtonElement, CloseButtonProps>(function CloseButton(
  { label = 'Close', size = 'md', className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      data-jk="close-button"
      data-size={size === 'sm' ? 28 : 32}
      data-shape="round"
      data-variant="ghost"
      aria-label={label}
      className={cx('jk-ib tap focus-ring', className)}
      {...rest}
    >
      <GlyphX size={size === 'sm' ? 14 : 17} />
    </button>
  );
});
