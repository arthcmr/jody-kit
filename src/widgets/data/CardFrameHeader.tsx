import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { ChevronUp, MoreHorizontal, RefreshCw } from 'lucide-react';
import { cx } from '../../internal/cx';
import { InlineEdit } from '../../primitives/InlineEdit';
import { Menu, type MenuEntry } from '../../overlays';
import { CARD_FRAME_LOOK, headerIconButton, useCardFrame } from './cardFrameContext';

export { headerIconButton };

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

/** The one trailing action of a header (the `tile` look's "Back to the top bar"). */
export interface CardFrameAction {
  /** Icon of the button. */
  icon: ReactNode;
  /** Accessible name and tooltip. */
  label: string;
  /** Called when it is pressed. */
  onClick: () => void;
}

export interface CardFrameHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Title text. Also names the menu and fold buttons. */
  title: string;
  /** Logo or icon, drawn in the 26 px cell. */
  icon?: ReactNode;
  /** Draws `icon` on the 24 px accent tile (the Links and docked panel look). */
  iconTile?: boolean;
  /** One muted line under the title. */
  subtitle?: ReactNode;
  /** One trailing action button, after the menu and before the fold chevron. */
  action?: CardFrameAction;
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

/**
 * The card header (WidgetFrame.jsx:226-281, focus/ItemPanel.jsx:87-136, links/LinkSet.jsx): icon, title, count,
 * source, actions, menu, fold chevron. It is the card's drag region; its controls carry `data-jk-interactive`.
 */
export const CardFrameHeader = forwardRef<HTMLElement, CardFrameHeaderProps>(function CardFrameHeader(
  {
    title,
    icon,
    iconTile,
    subtitle,
    action,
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
  const look = CARD_FRAME_LOOK[variant];
  const connected = source?.connected !== false;
  const titleClass = look.title;
  const hasMenu = !!menu?.some(Boolean);
  const ruled = look.rule === 'always' || (look.rule === 'open' && !folded);
  const heading = (
    <h3
      data-jk-part="title"
      className={cx(
        subtitle == null ? 'm-0 flex min-w-0 flex-1 items-center gap-2' : 'm-0 flex min-w-0 items-center gap-2',
        titleClass,
      )}
    >
      {onRename ? (
        <span data-jk-interactive="" className="flex min-w-0">
          <InlineEdit
            value={title}
            onCommit={onRename}
            label={labels?.rename?.(title) ?? `Rename ${title}`}
            className={cx(titleClass, 'max-w-full !font-bold', look.rename)}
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
  );
  return (
    <header
      ref={ref}
      data-jk-part="header"
      data-pad={look.headerPad}
      title={meta || undefined}
      className={cx(look.header, ruled && 'border-b border-[color:var(--pline)]', className)}
      {...rest}
    >
      {children ?? (
        <>
          {icon != null && (
            <span data-jk-part="icon" aria-hidden={look.iconTile ? undefined : true} className={look.icon}>
              {iconTile && look.iconTile ? <span className={look.iconTile}>{icon}</span> : icon}
            </span>
          )}
          {subtitle == null ? (
            heading
          ) : (
            <div className="min-w-0 flex-1">
              {heading}
              <span data-jk-part="subtitle" className={look.subtitle}>
                {subtitle}
              </span>
            </div>
          )}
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
              className={look.button}
              aria-label={labels?.menu?.(title) ?? `${title} menu`}
            >
              <MoreHorizontal size={17} aria-hidden />
            </button>
          )}
        />
      )}
      {action && (
        <button
          type="button"
          data-jk-interactive=""
          data-nodrag=""
          data-jk-part="action"
          onClick={action.onClick}
          aria-label={action.label}
          title={action.label}
          className={look.button}
        >
          {action.icon}
        </button>
      )}
      {onToggleFold && (
        <button
          type="button"
          data-jk-interactive=""
          data-jk-part="fold"
          onClick={onToggleFold}
          className={look.button}
          aria-label={folded ? (labels?.open?.(title) ?? `Open ${title}`) : (labels?.collapse ?? 'Collapse')}
          aria-expanded={!folded}
        >
          <ChevronUp size={18} aria-hidden className={cx('jk-cf-chevron', folded && 'rotate-180')} />
        </button>
      )}
    </header>
  );
});
