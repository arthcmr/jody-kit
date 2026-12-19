import type { ReactNode } from 'react';
import { Wordmark } from '../icons';
import { cx } from '../internal/cx';
import { NavLink, type NavigationProps } from './NavLink';

export interface TopBarBrandProps extends NavigationProps {
  /** Image URL of the wordmark. Without it the word is set in the logo font. */
  src?: string;
  /** Replaces the wordmark with anything. */
  children?: ReactNode;
  /** Accessible name of the link. */
  label?: string;
  /** Height of the wordmark in px (default 28). */
  size?: number;
  /** Classes for the link. */
  className?: string;
}

/** The brand at the top left. A link when `href` or `onNavigate` is given, plain otherwise. */
export function TopBarBrand({
  src,
  children,
  label = 'jody',
  size = 28,
  className,
  href,
  onNavigate,
  renderLink,
}: TopBarBrandProps) {
  const mark = children ?? <Wordmark src={src} size={size} alt={label} className="opacity-80" />;
  if (!href && !onNavigate) {
    return (
      <span data-jk="top-bar-brand" className={cx('inline-flex items-center', className)}>
        {mark}
      </span>
    );
  }
  return (
    <NavLink
      href={href}
      onNavigate={onNavigate}
      renderLink={renderLink}
      label={label}
      className={cx('focus-ring inline-flex items-center rounded-md', className)}
    >
      {mark}
    </NavLink>
  );
}
