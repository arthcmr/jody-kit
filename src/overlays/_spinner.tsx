import { cx } from '../internal/cx';

/** Private spinner for overlay buttons: decorative unless labelled, follows `currentColor`. */
export function OverlaySpinner({ className, label }: { className?: string; label?: string }) {
  return (
    <svg
      data-jk-part="spinner"
      className={cx('h-4 w-4 shrink-0 animate-spin', className)}
      viewBox="0 0 24 24"
      fill="none"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
