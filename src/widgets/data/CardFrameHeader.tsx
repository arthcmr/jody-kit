import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { ChevronUp, MoreHorizontal, RefreshCw } from 'lucide-react';
import { cx } from '../../internal/cx';
import { InlineEdit } from '../../primitives/InlineEdit';
import { Menu, type MenuEntry } from '../../overlays';
import { useCardFrame } from './cardFrameContext';

/** Where the card's data comes from, for the status dot and name (WidgetFrame.jsx:259-262). */
export interface CardFrameSource {
  /** Source name, for example "Gmail". */
  name: string;
  /** False shows the grey dot and "Not connected". Defaults to true. */
  connected?: boolean;
}

export interface CardFrameHeaderLabels {
  /** Menu button name. Default "{title} menu". */
  menu?: (title: string) => string;
  /** Chevron name when folded. Default "Open {title}". */
  open?: (title: string) => string;
  /** Chevron name when open. Default "Collapse". */
  collapse?: string;
  /** Spinner name. Default "Refreshing". */
  refreshing?: string;
  /** Source text when not connected. Default "Not connected". */
  notConnected?: string;
  /** Rename field name. Default "Rename {title}". */
  rename?: (title: string) => string;
}

export interface CardFrameHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Title text. Also names the menu and fold buttons. */
  title: string;
  /** Logo or icon, drawn in the 26 px cell. */
  icon?: ReactNode;
  /** Draws `icon` on the 24 px accent tile (the Links and docked panel look). */
  iconTile?: boolean;
  /** When set, the title is an inline rename field that calls this with the new text. */
  onRename?: (title: string) => void;
  /** Count after the title, for example the number of links. */
  count?: ReactNode;
  /** Source dot and name. */
  source?: CardFrameSource;
  /** Shows the refresh spinner. */
  busy?: boolean;
  /** Tooltip on the header, for example "updated 3m ago". */
  meta?: string;
  /** Extra controls before the menu button (view switch, add). Mark them `data-jk-interactive`. */
  actions?: ReactNode;
  /** Menu entries; a menu button shows when there are any. */
  menu?: MenuEntry[];
  /** Called when the menu opens or closes. */
  onMenuOpenChange?: (open: boolean) => void;
  /** Shows the fold chevron, always last, and is called when it is pressed. */
  onToggleFold?: () => void;
  /** Replaces the icon and title, for example with `CardFrame.Tabs`. */
  children?: ReactNode;
  /** Visible and accessible strings. */
  labels?: CardFrameHeaderLabels;
}

/** Icon button of the header (WidgetFrame.jsx:263-281): 34 px, 10 px radius, muted. */
export const headerIconButton =
  'jk-cf-ib focus-ring grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] text-[color:var(--mute)] transition hover:bg-[color:var(--panel2)] hover:text-ink';

/**
 * The card header (WidgetFrame.jsx:226-281, focus/ItemPanel.jsx:87-136, links/LinkSet.jsx): icon, title, count,
 * source, actions, menu, fold chevron. It is the card's drag region; its controls carry `data-jk-interactive`.
 */
export const CardFrameHeader = forwardRef<HTMLElement, CardFrameHeaderProps>(function CardFrameHeader(
  {
    title,
    icon,
    iconTile,
    onRename,
    count,
    source,
    busy,
    meta,
    actions,
    menu,
    onMenuOpenChange,
    onToggleFold,
    children,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const { variant, folded } = useCardFrame();
  const flat = variant === 'flat';
  const connected = source?.connected !== false;
  const titleClass = cx(
    'min-w-0 truncate font-sans font-bold leading-tight tracking-[-0.01em] text-ink',
    flat ? 'text-[14px]' : 'text-[15px]',
  );
  const hasMenu = !!menu?.some(Boolean);
  return (
    <header
      ref={ref}
      data-jk-part="header"
      data-pad="x"
      title={meta || undefined}
      className={cx(
        'flex shrink-0 items-center gap-2 pl-4 pr-2',
        flat ? 'h-[48px]' : 'h-[56px]',
        !(folded && !flat) && 'border-b border-[color:var(--pline)]',
        className,
      )}
      {...rest}
    >
      {children ?? (
        <>
          {icon != null && (
            <span data-jk-part="icon" className="grid h-[26px] w-[26px] flex-none place-items-center">
              {iconTile ? (
                <span className="grid h-[24px] w-[24px] place-items-center rounded-[7px] bg-[color:var(--acc)] text-white">
                  {icon}
                </span>
              ) : (
                icon
              )}
            </span>
          )}
          <h3 data-jk-part="title" className={cx('m-0 flex min-w-0 flex-1 items-center gap-2', titleClass)}>
            {onRename ? (
              <span data-jk-interactive="" className="flex min-w-0">
                <InlineEdit
                  value={title}
                  onCommit={onRename}
                  label={labels?.rename?.(title) ?? `Rename ${title}`}
                  className={cx(titleClass, 'max-w-full !font-bold', flat ? '!text-[14px]' : '!text-[15px]')}
                  inputClassName="w-full font-bold"
                />
              </span>
            ) : (
              <span className="min-w-0 truncate">{title}</span>
            )}
            {count != null && count !== false && (
              <span
                data-jk-part="count"
                className="shrink-0 whitespace-nowrap text-[13.5px] font-normal tracking-normal text-[color:var(--mute)]"
              >
                {count}
              </span>
            )}
          </h3>
        </>
      )}
      {busy && (
        <RefreshCw
          size={13}
          className="flex-none animate-spin text-ink-4 motion-reduce:animate-none"
          aria-label={labels?.refreshing ?? 'Refreshing'}
          role="img"
        />
      )}
      {source && (
        <small
          data-jk-part="source"
          className="flex flex-none items-center gap-1.5 text-[12px] font-medium text-[color:var(--mute)]"
        >
          <i
            aria-hidden
            className="jk-status-dot block h-[7px] w-[7px] rounded-full"
            data-off={connected ? undefined : ''}
          />
          {children ? null : connected ? source.name : (labels?.notConnected ?? 'Not connected')}
        </small>
      )}
      {actions}
      {hasMenu && (
        <Menu
          items={menu}
          onOpenChange={onMenuOpenChange}
          placement="bottom-end"
          aria-label={labels?.menu?.(title) ?? `${title} menu`}
          menuClassName="w-[184px]"
          trigger={({ open, ...p }) => (
            <button
              {...p}
              type="button"
              data-jk-interactive=""
              data-open={open ? '' : undefined}
              className={headerIconButton}
              aria-label={labels?.menu?.(title) ?? `${title} menu`}
            >
              <MoreHorizontal size={17} aria-hidden />
            </button>
          )}
        />
      )}
      {onToggleFold && (
        <button
          type="button"
          data-jk-interactive=""
          data-jk-part="fold"
          onClick={onToggleFold}
          className={headerIconButton}
          aria-label={folded ? (labels?.open?.(title) ?? `Open ${title}`) : (labels?.collapse ?? 'Collapse')}
          aria-expanded={!folded}
        >
          <ChevronUp size={18} aria-hidden className={cx('jk-cf-chevron', folded && 'rotate-180')} />
        </button>
      )}
    </header>
  );
});
