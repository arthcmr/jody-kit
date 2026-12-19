import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { Count } from './Count';

/** Square size in px. */
export type IconButtonSize = 28 | 32 | 40 | 44;
/** Corner shape: a circle or a squircle. */
export type IconButtonShape = 'round' | 'squircle';
/** Look: quiet, bordered with a shadow, or ink fill. */
export type IconButtonVariant = 'ghost' | 'outline' | 'solid';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  /** Accessible name. Required because the button has no visible text. */
  label: string;
  /** The icon element. */
  children: ReactNode;
  /** Square size in px. Defaults to 40. */
  size?: IconButtonSize;
  /** Corner shape. Defaults to `round`. */
  shape?: IconButtonShape;
  /** Look. Defaults to `ghost`. */
  variant?: IconButtonVariant;
  /** Pressed state: ink fill, and `aria-pressed` is set. */
  active?: boolean;
  /** Optional count bubble at the top right corner. Hidden when 0 or empty. */
  badge?: number | string;
}

/** Icon-only button. Unifies `.jd-ib` and the close, chevron and toolbar buttons of jody-app. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    children,
    size = 40,
    shape = 'round',
    variant = 'ghost',
    active,
    badge,
    className,
    type = 'button',
    ...rest
  },
  ref,
) {
  const showBadge = badge !== undefined && badge !== 0 && badge !== '';
  return (
    <button
      ref={ref}
      type={type}
      data-jk="icon-button"
      data-size={size}
      data-shape={shape}
      data-variant={variant}
      data-on={active ? 'true' : undefined}
      aria-label={showBadge ? `${label}, ${badge}` : label}
      aria-pressed={active === undefined ? undefined : active}
      className={cx('jk-ib tap focus-ring', className)}
      {...rest}
    >
      {children}
      {showBadge && (
        <Count floating aria-hidden="true">
          {badge}
        </Count>
      )}
    </button>
  );
});
