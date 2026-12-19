import type { ReactNode } from 'react';
import { cx } from '../../internal/cx';
import { IconDockToBar } from './icons';

export interface ChipCardShellProps {
  /** `timer` or `music`: carried as `data-kind`. */
  kind: string;
  /** Icon in the 36 px tile. */
  icon: ReactNode;
  /** Title. */
  title: string;
  /** One muted line under the title. */
  subtitle?: string;
  /** True while this is the only selected card: the body then scrolls. */
  selected?: boolean;
  /** Called by "Back to the top bar". The button is absent without it. */
  onBack?: () => void;
  /** Name and tooltip of the back button. */
  backLabel?: string;
  children: ReactNode;
}

/**
 * The shell of the timer and music cards (jody-app D-122): panel background, 22 px radius, the board card shadow, a
 * header that drags the card (36 px icon tile, title, subtitle, "Back to the top bar") and a body that does not drag and
 * scrolls only while the card is selected. CardFrame's header (24 px tile, 34 px buttons) and DocCard's (panel2 tile, badge)
 * do not match this look, so it has its own shell, shared by both cards.
 */
export function ChipCardShell({
  kind,
  icon,
  title,
  subtitle,
  selected,
  onBack,
  backLabel = 'Back to the top bar',
  children,
}: ChipCardShellProps) {
  return (
    <div
      data-jk="chip-card"
      data-kind={kind}
      className="flex h-full w-full flex-col overflow-hidden rounded-[22px] border border-pline bg-panel text-ink shadow-[var(--sh)]"
    >
      <div data-pad="x y" data-jk-part="head" className="flex flex-none items-center gap-3 px-4 pb-3 pt-3.5">
        <span
          aria-hidden="true"
          className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-acc-soft text-acc-ink"
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[15.5px] font-semibold">{title}</b>
          {subtitle && <span className="block truncate text-[12.5px] text-mute">{subtitle}</span>}
        </div>
        {onBack && (
          <button
            type="button"
            data-nodrag=""
            data-jk-interactive=""
            onClick={onBack}
            aria-label={backLabel}
            title={backLabel}
            className="tap focus-ring grid h-8 w-8 flex-none place-items-center rounded-[10px] text-mute transition hover:bg-panel2 hover:text-ink"
          >
            <IconDockToBar size={16} />
          </button>
        )}
      </div>
      <div
        data-nodrag=""
        data-pad="x"
        data-jk-part="body"
        data-scroll={selected ? '' : undefined}
        className={cx('min-h-0 flex-1 px-4 pb-4', selected ? 'overflow-y-auto' : 'overflow-hidden')}
      >
        {children}
      </div>
    </div>
  );
}
