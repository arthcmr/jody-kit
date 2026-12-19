import { forwardRef, type ReactNode } from 'react';
import { useIsPhone } from '../internal/media';
import { cx } from '../internal/cx';
import { MenuList, Popover, type MenuEntry } from '../overlays';
import { IconButton, initialsOf } from '../primitives';

/** Who is signed in. */
export interface AvatarMenuUser {
  /** Display name. */
  name?: string;
  /** Email address, used when there is no name. */
  email?: string;
}

/** Visible strings of the avatar menu. */
export interface AvatarMenuLabels {
  /** Name of the trigger button. */
  account: string;
  /** Second line when signed in. */
  signedIn: string;
  /** Second line when not signed in. */
  signedOut: string;
  /** Name shown when there is no user. */
  anonymous: string;
}

const DEFAULT_LABELS: AvatarMenuLabels = {
  account: 'Account menu',
  signedIn: 'Jody is on',
  signedOut: 'Not signed in yet',
  anonymous: 'Jody',
};

export interface AvatarMenuProps {
  /** The signed in person, or none. */
  user?: AvatarMenuUser | null;
  /** Rows of the menu (settings, updates, shortcuts, fit board, hide cursor ...). */
  items: MenuEntry[];
  /** Extra content between the identity header and the rows. */
  header?: ReactNode;
  /** Controlled open state. */
  open?: boolean;
  /** Called with every requested change. */
  onOpenChange?: (open: boolean) => void;
  /** Visible strings. */
  labels?: Partial<AvatarMenuLabels>;
  /** Classes for the trigger. */
  className?: string;
}

/** The account button at the top right (the initials) and its menu: who you are, then the app rows. A sheet on phones. */
export const AvatarMenu = forwardRef<HTMLButtonElement, AvatarMenuProps>(function AvatarMenu(
  { user, items, header, open, onOpenChange, labels, className },
  ref,
) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const phone = useIsPhone();
  const who = user?.name || user?.email || '';
  const initial = who ? (user?.name ? initialsOf(user.name) : who.charAt(0).toUpperCase()) : 'J';
  return (
    <Popover
      open={open}
      onOpenChange={onOpenChange}
      placement="bottom-end"
      sheetOnPhone
      title={L.account}
      aria-label={L.account}
      role="presentation"
      trapFocus={false}
      closeOnScroll
      className="jk-pop-menu w-[268px]"
      trigger={(p, state) => (
        <IconButton
          {...p}
          ref={(el) => {
            p.ref(el);
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
          }}
          label={L.account}
          variant="outline"
          aria-haspopup="menu"
          aria-expanded={state.open}
          data-initials={initial}
          className={cx('text-[15px] font-semibold after:content-[attr(data-initials)]', className)}
        >
          {null}
        </IconButton>
      )}
    >
      {({ close }) => (
        <div data-jk="avatar-menu">
          <div role="presentation" className="flex items-center gap-2.5 px-2.5 pb-2.5 pt-2">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-paper"
            >
              {initial}
            </span>
            <div className="min-w-0">
              <div className="truncate text-[13.5px] font-semibold text-ink">{who || L.anonymous}</div>
              <div className="text-[12px] text-ink-3">{who ? L.signedIn : L.signedOut}</div>
            </div>
          </div>
          {header}
          <div role="presentation" className="my-1 h-px bg-line-2" />
          <MenuList items={items} onCloseAll={close} sheet={phone} aria-label={L.account} />
        </div>
      )}
    </Popover>
  );
});
