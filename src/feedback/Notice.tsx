import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { cx } from '../internal/cx';

/** Tone of a notice: `info` is the neutral one, `warn` the amber one, `danger` uses the danger token. */
export type NoticeTone = 'info' | 'success' | 'warn' | 'danger';

/** An inline action (Retry, Undo, Learn more). */
export interface NoticeAction {
  /** Button text. */
  label: string;
  /** Called when pressed. */
  onClick: () => void;
}

export interface NoticeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Tone. Defaults to `info`. */
  tone?: NoticeTone;
  /** Optional semibold first line. */
  title?: ReactNode;
  /** Show the tone glyph. Pass a node to use your own. Off by default (jody-app's Notice has none). */
  icon?: boolean | ReactNode;
  /** Optional action button on the right. */
  action?: NoticeAction;
  /** When given, a dismiss button is shown and calls this. */
  onDismiss?: () => void;
  /** Accessible name of the dismiss button. Defaults to "Dismiss". */
  dismissLabel?: string;
  /** Message. */
  children?: ReactNode;
  /** @internal `banner` is set by `Banner`: full width, no side borders or radius. */
  layout?: 'inline' | 'banner';
}

const GLYPHS = { info: Info, success: CircleCheck, warn: TriangleAlert, danger: CircleAlert } as const;

/**
 * Inline message box (jody-app settings Notice, unified). Danger and warn are announced as alerts, info and success
 * politely. Override with the `role` attribute.
 */
export const Notice = forwardRef<HTMLDivElement, NoticeProps>(function Notice(
  {
    tone = 'info',
    title,
    icon = false,
    action,
    onDismiss,
    dismissLabel = 'Dismiss',
    children,
    layout = 'inline',
    className,
    role,
    ...rest
  },
  ref,
) {
  const Glyph = GLYPHS[tone];
  const lead = icon === true ? <Glyph size={16} aria-hidden="true" /> : icon || null;
  return (
    <div
      ref={ref}
      data-jk="notice"
      data-tone={tone}
      data-layout={layout}
      role={role ?? (tone === 'danger' || tone === 'warn' ? 'alert' : 'status')}
      className={cx('jk-fb-notice', className)}
      {...rest}
    >
      {lead && (
        <span className="jk-fb-notice-icon" data-jk-part="icon">
          {lead}
        </span>
      )}
      <div className="jk-fb-notice-body" data-jk-part="body">
        {title != null && title !== false && <div className="jk-fb-notice-title">{title}</div>}
        {children}
      </div>
      {action && (
        <button
          type="button"
          className="jk-fb-notice-action tap focus-ring"
          data-jk-part="action"
          onClick={action.onClick}
        >
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          className="jk-fb-notice-close tap focus-ring"
          data-jk-part="close"
          aria-label={dismissLabel}
          onClick={onDismiss}
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
});

export type BannerProps = Omit<NoticeProps, 'layout'>;

/** A full-width Notice for the top of a page or panel: no radius, no side borders, glyph on by default. */
export const Banner = forwardRef<HTMLDivElement, BannerProps>(function Banner({ icon = true, ...rest }, ref) {
  return <Notice ref={ref} layout="banner" icon={icon} {...rest} />;
});
