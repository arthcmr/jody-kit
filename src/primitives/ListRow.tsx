import { forwardRef, type ElementType, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { cx } from '../internal/cx';

/** `filled` is the brief card row (grey fill), `plain` a transparent menu-style row, `divided` a widget list row with a top rule. */
export type ListRowVariant = 'filled' | 'plain' | 'divided';
/** Vertical size of the row. */
export type ListRowDensity = 'compact' | 'default';

export interface ListRowProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'onClick'> {
  /** Main text. */
  title: ReactNode;
  /** Second line, muted. */
  subtitle?: ReactNode;
  /** Element before the text: avatar, icon, dot. */
  leading?: ReactNode;
  /** Slot after the text, usually a button. Kept outside the clickable area. */
  trailing?: ReactNode;
  /** Makes the text area a button. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Highlights the row as the current one (accent soft fill) and sets `aria-current`. */
  selected?: boolean;
  /** Row height. Defaults to `default`. */
  density?: ListRowDensity;
  /** Row look. Defaults to `filled`. */
  variant?: ListRowVariant;
  /** Fades the row, for finished items (opacity .45). */
  dimmed?: boolean;
  /** Keeps title and subtitle on one line with an ellipsis. Wraps by default, as the brief card does. */
  truncate?: boolean;
  /** Disables the row and its click. */
  disabled?: boolean;
  /** Element to render. Use `li` inside a `ul`. Defaults to `div`. */
  as?: 'div' | 'li';
}

/** List row: leading, title and subtitle, trailing action. Reference is the brief card row in jody-app. */
export const ListRow = forwardRef<HTMLElement, ListRowProps>(function ListRow(
  {
    title,
    subtitle,
    leading,
    trailing,
    onClick,
    selected,
    density = 'default',
    variant = 'filled',
    dimmed,
    truncate,
    disabled,
    as = 'div',
    className,
    ...rest
  },
  ref,
) {
  const Tag = as as ElementType;
  const inner = (
    <>
      {leading != null && (
        <span data-jk-part="leading" className="jk-row-lead">
          {leading}
        </span>
      )}
      <span className="jk-row-text" data-truncate={truncate ? '' : undefined}>
        <span data-jk-part="title" className="jk-row-title">
          {title}
        </span>
        {subtitle != null && (
          <span data-jk-part="subtitle" className="jk-row-sub">
            {subtitle}
          </span>
        )}
      </span>
    </>
  );
  return (
    <Tag
      ref={ref}
      data-jk="list-row"
      data-variant={variant}
      data-density={density}
      data-clickable={onClick && !disabled ? '' : undefined}
      data-selected={selected ? '' : undefined}
      data-dimmed={dimmed ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      aria-current={selected ? 'true' : undefined}
      className={cx('jk-row', className)}
      {...rest}
    >
      {onClick ? (
        <button type="button" disabled={disabled} onClick={onClick} className="jk-row-body focus-ring">
          {inner}
        </button>
      ) : (
        <div className="jk-row-body">{inner}</div>
      )}
      {trailing != null && (
        <div data-jk-part="trailing" className="jk-row-trail">
          {trailing}
        </div>
      )}
    </Tag>
  );
});
