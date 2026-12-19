import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { IconDots } from '../icons';
import { cx } from '../internal/cx';
import { Menu, type MenuEntry } from '../overlays';
import { IconButton } from '../primitives';
import { useBreakpoint, type Breakpoint } from './breakpoint';

/** One icon button of the top bar (history, settings, updates, chat). */
export interface TopBarAction {
  /** Stable id. */
  id: string;
  /** Accessible name and tooltip. Also the row text in the overflow menu. */
  label: string;
  /** The icon element. */
  icon: ReactNode;
  /** Called on click. */
  onSelect: () => void;
  /** Pressed state (a drawer it opens is showing). */
  active?: boolean;
  /** Count bubble (unseen history entries). */
  badge?: number | string;
  /** `secondary` actions move into the overflow menu on a tablet. All do on a phone. Default `primary`. */
  priority?: 'primary' | 'secondary';
}

export interface TopBarProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** The brand at the far left (use TopBarBrand). */
  brand?: ReactNode;
  /** Left cluster after the brand: sidebar toggle, page switcher. */
  start?: ReactNode;
  /** Centre: the mode switch. Wraps onto its own row on a phone. */
  center?: ReactNode;
  /** Icon buttons at the right. */
  actions?: TopBarAction[];
  /** Right cluster before the actions: view switch, timer chip. */
  end?: ReactNode;
  /** The account control at the far right (AvatarMenu). */
  account?: ReactNode;
  /** Page title shown between the two sides on a phone. */
  title?: ReactNode;
  /** Force a layout class instead of the shell's. */
  breakpoint?: Breakpoint;
  /** Visible strings. */
  labels?: { more?: string; topBar?: string };
}

/**
 * The top chrome: brand and page switcher at the left, the mode switch in the middle, view switch, actions and account at
 * the right. Transparent, so the board shows through. A tablet moves `secondary` actions into a More menu; a phone keeps one
 * compact row (start, title, More, account) with the centre control below it.
 */
export const TopBar = forwardRef<HTMLElement, TopBarProps>(function TopBar(
  { brand, start, center, actions = [], end, account, title, breakpoint, labels, className, ...rest },
  ref,
) {
  const bp = useBreakpoint(breakpoint);
  const moreLabel = labels?.more ?? 'More';
  const phone = bp === 'phone';
  const inline = actions.filter((a) => (phone ? false : bp === 'desktop' ? true : a.priority !== 'secondary'));
  const folded = actions.filter((a) => !inline.includes(a));
  const entries: MenuEntry[] = folded.map((a) =>
    a.active === undefined
      ? { id: a.id, label: a.label, icon: a.icon, onSelect: a.onSelect }
      : {
          id: a.id,
          type: 'checkbox',
          label: a.label,
          icon: a.icon,
          checked: !!a.active,
          onCheckedChange: () => a.onSelect(),
          closeOnSelect: true,
        },
  );
  const badge = folded.reduce((n, a) => n + (typeof a.badge === 'number' ? a.badge : 0), 0);
  const more = entries.length > 0 && (
    <Menu
      items={entries}
      placement="bottom-end"
      title={moreLabel}
      aria-label={moreLabel}
      trigger={({ open: _open, ...p }) => (
        <IconButton {...p} label={moreLabel} variant="outline" badge={badge || undefined}>
          <IconDots size={18} />
        </IconButton>
      )}
    />
  );
  return (
    <nav
      aria-label={labels?.topBar ?? 'Top bar'}
      ref={ref}
      data-jk="top-bar"
      data-breakpoint={bp}
      className={cx(
        'pointer-events-none relative flex flex-wrap items-start gap-x-2 px-3 pt-3',
        phone ? 'safe-pt' : 'min-h-[64px]',
        className,
      )}
      {...rest}
    >
      <div data-jk-part="start" className="pointer-events-auto flex min-w-0 items-center gap-2">
        {brand}
        {start}
      </div>
      {phone && title != null && (
        <div
          data-jk-part="title"
          className="pointer-events-none min-w-0 flex-1 truncate pt-2.5 text-[15px] font-semibold text-ink"
        >
          {title}
        </div>
      )}
      {center != null && center !== false && (
        <div
          data-jk-part="center"
          className={cx(
            'pointer-events-auto flex justify-center',
            // phone: its own row; tablet: in the row between the clusters (centred on the bar it would run into the
            // view switch at 820 px); desktop: centred on the bar
            phone
              ? 'order-last mt-1 w-full'
              : bp === 'tablet'
                ? 'mx-auto min-w-0 pt-0.5'
                : 'absolute left-1/2 top-[14px] -translate-x-1/2',
          )}
        >
          {center}
        </div>
      )}
      <div data-jk-part="end" className="pointer-events-auto ml-auto flex shrink-0 items-center gap-2 pt-0.5">
        {!phone && end}
        {inline.map((a) => (
          <IconButton
            key={a.id}
            label={a.label}
            variant="outline"
            active={a.active}
            badge={a.badge}
            title={a.label}
            onClick={a.onSelect}
          >
            {a.icon}
          </IconButton>
        ))}
        {more}
        {account}
      </div>
    </nav>
  );
});
