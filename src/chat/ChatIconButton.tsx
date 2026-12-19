import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';

export interface ChatIconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  /** Accessible name and tooltip. */
  label: string;
  /** Icon element. */
  children: ReactNode;
  /** Pressed look (grey wash). */
  active?: boolean;
}

/** The 32 px plain icon button of the chat chrome (jody-app ChatPanel `IconBtn`). */
export const ChatIconButton = forwardRef<HTMLButtonElement, ChatIconButtonProps>(function ChatIconButton(
  { label, children, active, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      data-jk-part="icon-button"
      className={cx(
        'tap focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-ink-2 hover:bg-[color:var(--panel2)] hover:text-ink',
        active && 'bg-[color:var(--panel2)] text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
