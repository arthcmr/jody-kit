import type { MouseEvent, ReactNode } from 'react';

/** What a custom link renderer receives. Render one element and spread `linkProps` on it. */
export interface NavLinkRenderProps {
  /** Target address. */
  href: string;
  /** Props for the rendered element: class, accessible name, click handler. */
  linkProps: {
    className?: string;
    'aria-label'?: string;
    onClick: (e: MouseEvent<HTMLElement>) => void;
  };
  /** Link content. */
  children: ReactNode;
}

/** How a component that navigates reports it. The kit has no router: the app decides what a click does. */
export interface NavigationProps {
  /** Address of the target. With it the element is a real `<a>` (open in a new tab works). */
  href?: string;
  /** Called when the user follows the link, with the address. Return nothing; call `preventDefault` yourself if needed. */
  onNavigate?: (href: string, event: MouseEvent<HTMLElement>) => void;
  /** Renders the link yourself (a router link). Receives the props to spread. */
  renderLink?: (props: NavLinkRenderProps) => ReactNode;
}

export interface NavLinkProps extends NavigationProps {
  /** Classes of the rendered element. */
  className?: string;
  /** Accessible name when the content has no text. */
  label?: string;
  /** Content. */
  children: ReactNode;
}

/**
 * A link that never navigates by itself. With `renderLink` the app draws it; with `href` it is an anchor whose plain left
 * click is handed to `onNavigate` (modifier clicks keep the browser default); with neither it is a button.
 */
export function NavLink({ href, onNavigate, renderLink, className, label, children }: NavLinkProps) {
  const onClick = (e: MouseEvent<HTMLElement>) => {
    if (!onNavigate || !href) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(href, e);
  };
  if (renderLink && href) {
    return <>{renderLink({ href, linkProps: { className, 'aria-label': label, onClick }, children })}</>;
  }
  if (href) {
    return (
      <a href={href} className={className} aria-label={label} onClick={onClick}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={className} aria-label={label} onClick={(e) => onNavigate?.('', e)}>
      {children}
    </button>
  );
}
