// Small internal parts of the sticky (Sticky.jsx FoldButton, LinkOut, Face). Not exported from the barrel.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx';

/** The fold chevron of the steps footer (Sticky.jsx FoldButton). */
export function FoldButton({
  folded,
  label,
  title,
  onToggle,
}: {
  folded: boolean;
  label: string;
  title: string;
  onToggle(): void;
}) {
  return (
    <button
      type="button"
      data-nodrag
      data-jk-part="fold"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className="jk-sticky-mini focus-ring grid h-[18px] w-[18px] shrink-0 place-items-center"
      aria-label={label}
      aria-expanded={!folded}
      title={title}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-[13px] w-[13px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ transform: folded ? 'rotate(-90deg)' : 'none', transition: 'transform 150ms' }}
        aria-hidden
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  );
}

/** A sticky with a link opens it from this little button; the card itself still drags (Sticky.jsx LinkOut). */
export function LinkOut({ href, small, label }: { href: string; small?: boolean; label: string }) {
  return (
    <a
      data-nodrag
      data-jk-part="link-out"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={cx(
        small ? 'relative' : 'absolute right-2 top-[4px]',
        'jk-sticky-mini focus-ring grid h-[18px] w-[18px] shrink-0 place-items-center',
      )}
      title={href}
      aria-label={`${label} ${href}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-[12px] w-[12px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
      </svg>
    </a>
  );
}

/** The sticky's face at its standard size, scaled up to the card (D-36). At k = 1 it is the card itself. */
export function Face({ k, w, h, children }: { k: number; w: number; h: number; children: ReactNode }) {
  if (k === 1) return <>{children}</>;
  return (
    <div
      data-jk-part="face"
      className="absolute left-0 top-0"
      style={{ width: w / k, height: h / k, transform: `scale(${k})`, transformOrigin: '0 0' }}
    >
      {children}
    </div>
  );
}

/** The check glyph of a done sub-note. */
export function CheckGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[12px] w-[12px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}
