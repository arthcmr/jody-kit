import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';

/** Visual style. `primary` is the Jody accent; `ink` the black pill; `link` a text button. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle' | 'ink' | 'outline' | 'link';
/** Height: sm 28px, md 36px, lg 40px (taller on touch layouts). */
export type ButtonSize = 'sm' | 'md' | 'lg';
/** Corner shape. */
export type ButtonShape = 'rounded' | 'pill';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style. Defaults to `secondary`. */
  variant?: ButtonVariant;
  /** Height and padding. Defaults to `md`. */
  size?: ButtonSize;
  /** Corner shape. Defaults to `rounded`. */
  shape?: ButtonShape;
  /** Leading icon element. */
  icon?: ReactNode;
  /** Keyboard shortcut hint, hidden on touch layouts. */
  kbd?: ReactNode;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'jk-btn-primary',
  ink: 'jk-btn-ink',
  secondary: 'bg-paper text-ink border-line hover:border-ink-4 hover:bg-paper-2',
  outline: 'bg-paper text-ink border-line hover:border-ink-3',
  ghost: 'bg-transparent border-transparent text-ink-2 hover:bg-paper-3 hover:text-ink',
  danger: 'bg-paper text-loss border-line hover:border-loss hover:bg-losssoft',
  subtle: 'bg-paper-3 text-ink-2 border-transparent hover:bg-line hover:text-ink',
  link: 'bg-transparent border-transparent text-jody-ink hover:underline underline-offset-2 !px-0.5 !h-auto',
};
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-7 touch:h-10 px-2.5 text-xs gap-1.5',
  md: 'h-9 touch:h-10 px-3.5 text-sm gap-2',
  lg: 'h-10 touch:h-11 px-4 text-sm gap-2',
};
const SHAPES: Record<ButtonShape, string> = { rounded: 'rounded-control', pill: 'rounded-full' };
const DARK_FILL: ReadonlySet<ButtonVariant> = new Set(['primary', 'ink']);

/** Button with the alvo-compatible API plus the Jody variants and shapes. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', shape = 'rounded', className, icon, children, kbd, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      data-jk="button"
      data-variant={variant}
      className={cx(
        'tap focus-ring inline-flex items-center justify-center whitespace-nowrap border font-medium transition-colors disabled:pointer-events-none disabled:opacity-40',
        VARIANTS[variant],
        SIZES[size],
        SHAPES[shape],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
      {kbd != null && kbd !== false && (
        <kbd
          data-jk-part="kbd"
          className={cx('kbd touch:hidden', DARK_FILL.has(variant) && 'border-paper/20 bg-paper/15 text-paper')}
        >
          {kbd}
        </kbd>
      )}
    </button>
  );
});
