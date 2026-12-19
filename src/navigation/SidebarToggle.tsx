import { IconSidebarLeft, IconSidebarRight } from '../icons';
import { cx } from '../internal/cx';

export interface SidebarToggleProps {
  /** Which sidebar it folds. */
  side: 'left' | 'right';
  /** Whether the sidebar is open now. */
  open: boolean;
  /** Called with the requested state. */
  onOpenChange: (open: boolean) => void;
  /** Visible strings (`hide` and `show` get the side name appended). */
  labels?: { hide?: string; show?: string };
  /** Classes for the button. */
  className?: string;
}

/** The button that folds or opens a sidebar. A panel look when the sidebar is folded, a quiet one when it is open. */
export function SidebarToggle({ side, open, onOpenChange, labels, className }: SidebarToggleProps) {
  const hide = labels?.hide ?? `Hide the ${side} sidebar`;
  const show = labels?.show ?? `Show the ${side} sidebar`;
  const label = open ? hide : show;
  const Icon = side === 'left' ? IconSidebarLeft : IconSidebarRight;
  return (
    <button
      type="button"
      data-jk="sidebar-toggle"
      onClick={() => onOpenChange(!open)}
      aria-label={label}
      aria-expanded={open}
      title={`${label}  ${side === 'left' ? '[' : ']'}`}
      className={cx(
        'tap focus-ring grid h-8 w-8 place-items-center rounded-[9px] text-mute hover:bg-panel2 hover:text-ink',
        !open && 'jk-panel',
        className,
      )}
    >
      <Icon size={18} />
    </button>
  );
}
