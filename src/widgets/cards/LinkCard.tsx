import { forwardRef, useEffect, useRef, useState, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { cx } from '../../internal/cx';

/** Page details a link preview shows. */
export interface LinkPreview {
  /** Page title. */
  title?: string;
  /** Short description. */
  description?: string;
  /** Preview picture URL. */
  image?: string;
  /** Site icon URL. */
  icon?: string;
  /** Site name. Defaults to the host of the URL. */
  site?: string;
}

/** How a link with a preview is drawn. */
export type LinkView = 'gallery' | 'compact';

export interface LinkCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'onChange'> {
  /** The link. */
  url?: string;
  /** Title for the pill. */
  title?: string;
  /** Preview details. With them (or `loading`) the card is the gallery card; without, the pill. */
  preview?: LinkPreview;
  /** Fetching the preview: a spinner in the picture area. */
  loading?: boolean;
  /** Draw as the gallery card or a compact row. Defaults to `gallery`. */
  view?: LinkView;
  /** Pill only: the user is typing the link. */
  editing?: boolean;
  /** Pill: a link was typed and confirmed (Enter, or leaving the field with text). */
  onCommit?: (url: string) => void;
  /** The link was opened (title or site pressed). */
  onOpen?: (url: string, e: MouseEvent) => void;
  /** "Show preview" pressed. The button shows only when this is set and there is no preview. */
  onShowPreview?: () => void;
  /** Slot under the card. */
  footer?: ReactNode;
}

/** Host of a URL without `www.`, or ''. */
export function hostOf(url: string | undefined): string {
  try {
    return new URL(url || '').hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function Favicon({ preview, url, size }: { preview?: LinkPreview; url?: string; size: number }) {
  const [ok, setOk] = useState(true);
  if (preview?.icon && ok) {
    return (
      <img
        src={preview.icon}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => setOk(false)}
        className="flex-none rounded-[6px] object-contain"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="grid flex-none place-items-center rounded-[7px] bg-[color:var(--acc)] font-bold text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.5) }}
    >
      {(hostOf(url)[0] || '?').toUpperCase()}
    </span>
  );
}

function PillLink({
  url,
  title,
  editing,
  onCommit,
  onOpen,
}: Pick<LinkCardProps, 'url' | 'title' | 'editing' | 'onCommit' | 'onOpen'>) {
  const ref = useRef<HTMLInputElement>(null);
  const [v, setV] = useState('');
  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);
  return (
    <div className="jk-task-pill" data-jk-part="card" data-view="pill">
      <span className="jk-task-badge">URL</span>
      {editing ? (
        <input
          ref={ref}
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter' && v.trim()) onCommit?.(v.trim());
          }}
          onBlur={() => v.trim() && onCommit?.(v.trim())}
          placeholder="Paste a link, then Enter"
          aria-label="Link"
          className="min-w-0 flex-1 border-0 bg-transparent text-[15px] outline-none"
        />
      ) : (
        <div className="min-w-0">
          <b className="block truncate text-[15px]">{title || hostOf(url) || url}</b>
          {url ? (
            <button
              type="button"
              data-nodrag
              className="block max-w-full truncate text-left text-[12.5px] text-[color:var(--mute)] hover:underline"
              onClick={(e) => url && onOpen?.(url, e)}
            >
              {url}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

/**
 * A link card (tasks/Cards.jsx LinkCard): the pill with a URL badge while it is typed or has no preview, the gallery card
 * (picture, title, description, site) when it has one. The compact view is a one-line row.
 */
export const LinkCard = forwardRef<HTMLDivElement, LinkCardProps>(function LinkCard(
  {
    url,
    title,
    preview,
    loading,
    view = 'gallery',
    editing,
    onCommit,
    onOpen,
    onShowPreview,
    footer,
    className,
    ...rest
  },
  ref,
) {
  const [imgOk, setImgOk] = useState(true);
  const hasPreview = !!preview || !!loading;
  const heading = preview?.title || title || hostOf(url) || url;
  const open = (e: MouseEvent) => url && onOpen?.(url, e);
  let card: ReactNode;
  if (editing || !hasPreview) {
    card = <PillLink url={url} title={title} editing={editing} onCommit={onCommit} onOpen={onOpen} />;
  } else if (view === 'compact') {
    card = (
      <div
        data-jk-part="card"
        data-view="compact"
        className="flex h-10 w-full items-center gap-2.5 rounded-[12px] border border-[color:var(--pline)] bg-[color:var(--panel)] px-3 shadow-[var(--sh)]"
      >
        <Favicon preview={preview} url={url} size={18} />
        <button
          type="button"
          data-nodrag
          onClick={open}
          className="min-w-0 flex-1 truncate text-left text-[13.5px] font-medium text-ink hover:underline"
        >
          {heading}
        </button>
        <span className="flex-none truncate text-[12px] text-[color:var(--mute)]">{preview?.site || hostOf(url)}</span>
      </div>
    );
  } else {
    card = (
      <div
        data-jk-part="card"
        data-view="gallery"
        className="group/link w-full overflow-hidden rounded-[18px] border border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[var(--sh)]"
      >
        <div className="relative aspect-[1.91/1] w-full overflow-hidden border-b border-[color:var(--pline)] bg-[color:var(--panel2)]">
          {preview?.image && imgOk ? (
            <img
              src={preview.image}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setImgOk(false)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="grid h-full w-full place-items-center">
              {loading ? (
                <span
                  role="status"
                  aria-label="Loading"
                  className="h-5 w-5 animate-spin rounded-full border-2 border-[color:var(--pline)] border-t-[color:var(--acc)]"
                />
              ) : (
                <Favicon preview={preview} url={url} size={48} />
              )}
            </div>
          )}
        </div>
        <div className="px-4 pb-3.5 pt-3">
          <span className="line-clamp-2 block h-[42px] break-words text-[15.5px] font-semibold leading-[21px] text-ink">
            {heading}
          </span>
          <span
            className={cx(
              'mt-1 line-clamp-2 block h-[38px] break-words text-[13px] leading-[19px] text-[color:var(--mute)]',
              !preview?.description && 'opacity-0',
            )}
          >
            {preview?.description || 'No description'}
          </span>
          <div className="mt-2.5 flex h-5 items-center gap-2">
            {preview?.icon && (
              <img
                src={preview.icon}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="h-4 w-4 rounded-[3px] object-contain"
              />
            )}
            <button
              type="button"
              data-nodrag
              onClick={open}
              className="min-w-0 truncate text-[12.5px] text-[color:var(--mute)] underline underline-offset-2 hover:text-ink"
            >
              {preview?.site || hostOf(url)}
            </button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div ref={ref} data-jk="link-card" className={cx('w-full', className)} {...rest}>
      {card}
      {!hasPreview && !editing && onShowPreview && (
        <button
          type="button"
          data-nodrag
          onClick={onShowPreview}
          className="mt-1 text-[12.5px] text-[color:var(--mute)] hover:text-ink"
          title="Chrome asks once, so Jody can read each page's picture and title"
        >
          Show preview
        </button>
      )}
      {footer}
    </div>
  );
});
