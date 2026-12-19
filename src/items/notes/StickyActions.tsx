import { forwardRef, type HTMLAttributes } from 'react';
import { Check } from 'lucide-react';
import { cx } from '../../internal/cx';
import type { StickyAction, StickyActionKey } from './stickyActionList';

export interface StickyActionsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onClick'> {
  /** The actions to show, from `stickyActions(item, quadrant)`. */
  actions: StickyAction[];
  /** Called with the action's key. */
  onAction(key: StickyActionKey): void;
  /** Always visible (stories, touch). By default it shows while the board item or the sticky is hovered or focused. */
  show?: boolean;
}

/**
 * The small floating bar above a sticky with its hover actions (port of items/StickyActions.jsx, Dec 15). Sits at the
 * bottom of the space above its positioned parent, centred.
 */
export const StickyActions = forwardRef<HTMLDivElement, StickyActionsProps>(function StickyActions(
  { actions, onAction, show, className, ...rest },
  ref,
) {
  if (!actions.length) return null;
  return (
    <div
      ref={ref}
      data-jk="sticky-actions"
      data-nodrag
      data-show={show ? '' : undefined}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      className={cx('jk-sticky-actions absolute bottom-full left-1/2 z-[70] flex -translate-x-1/2 pb-2', className)}
      {...rest}
    >
      <div
        data-jk-part="pill"
        className="flex items-center gap-0.5 rounded-[11px] border border-line bg-[color:var(--panel)] p-1 shadow-pop"
      >
        {actions.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAction(a.key);
            }}
            aria-label={a.aria || a.label}
            title={a.aria}
            className={cx(
              'focus-ring h-[26px] min-w-[26px] shrink-0 whitespace-nowrap rounded-[8px] px-2 text-[12px] font-medium leading-none transition',
              a.main ? 'font-semibold text-ink hover:bg-paper-3' : 'text-ink-3 hover:bg-paper-3 hover:text-ink',
            )}
          >
            {a.key === 'done' ? <Check size={12} strokeWidth={2.6} className="mx-auto" aria-hidden /> : a.label}
          </button>
        ))}
      </div>
    </div>
  );
});
