import {
  forwardRef,
  useEffect,
  useState,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Download } from 'lucide-react';
import { cx } from '../../internal/cx';
import type { ItemApi } from '../../board/core/types';
import { useSoleSelected } from '../containers/context';
import { MEDIA_LABELS, MediaBody, type MediaCardLabels } from './MediaBody';
import { MediaLightbox } from './MediaLightbox';
import { KIND_ICON } from './kindIcons';
import { mediaMeta } from './kinds';
import type { MediaItem, ModelRenderProps } from './types';

export interface MediaCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The board item. `item.data` holds the file's URL and metadata. */
  item: MediaItem;
  /** The item's board API (selection state; `item.data` updates). */
  api: Pick<ItemApi<MediaItem>, 'selected'> & Partial<ItemApi<MediaItem>>;
  /** Double-click on anything but a model: open the file (the app can show its own viewer). */
  onOpen?: (item: MediaItem) => void;
  /** Also open the kit Lightbox on double-click (default false). */
  lightbox?: boolean;
  /** Draws a 3D model, for example `(p) => <ModelView {...p} />` from `jody-kit/media/model`. Keeps three.js out of this bundle. */
  renderModel?: (p: ModelRenderProps) => ReactNode;
  /** Press on the connector port; start the arrow drag here. Without it the port is not drawn. */
  onConnectStart?: (e: ReactPointerEvent<HTMLSpanElement>, item: MediaItem) => void;
  /** Recording cards: copy the contact sheet and notes. Without it the button is hidden. */
  onCopyForAI?: (item: MediaItem) => void;
  /** Recording cards: download the bundle. Without it the button is hidden. */
  onDownloadBundle?: (item: MediaItem) => void;
  /** Visible strings. */
  labels?: MediaCardLabels;
}

/** A file on the board in a card: image, video, audio, PDF, 3D model, recording or any file, with a footer of name and meta. */
export const MediaCard = forwardRef<HTMLDivElement, MediaCardProps>(function MediaCard(
  {
    item,
    api,
    onOpen,
    lightbox = false,
    renderModel,
    onConnectStart,
    onCopyForAI,
    onDownloadBundle,
    labels,
    className,
    onDoubleClick,
    ...rest
  },
  ref,
) {
  const L = { ...MEDIA_LABELS, ...labels };
  const d = item.data;
  const [active, setActive] = useState(false);
  const [open, setOpen] = useState(false);
  // dragging the model or scrolling the PDF stays off until you double-click in, and ends when you click away
  useEffect(() => {
    if (!api.selected) setActive(false);
  }, [api.selected]);
  // D-115: a selected PDF scrolls and works inside; not selected, the board pans and drags over it
  const sole = useSoleSelected(item.id, !!api.selected);
  const pdfLive = d.kind === 'pdf' && sole;
  const Icon = KIND_ICON[d.kind] ?? KIND_ICON.file;
  return (
    <div
      ref={ref}
      data-jk="media-card"
      data-kind={d.kind}
      data-selected={api.selected ? '' : undefined}
      className={cx(
        'relative flex h-full w-full flex-col rounded-[20px] border border-[color:var(--pline)] bg-[color:var(--panel)] p-2 text-ink shadow-[var(--sh)]',
        className,
      )}
      {...rest}
      onDoubleClick={(e) => {
        onDoubleClick?.(e);
        if (d.kind === 'model') {
          e.stopPropagation();
          setActive(true);
          return;
        }
        if (d.kind === 'pdf') setActive(true);
        onOpen?.(item);
        if (lightbox) setOpen(true);
        // the card opened its viewer: claim the double-click so the board does not also centre it (D-109)
        if (d.kind === 'pdf' || onOpen || lightbox) e.preventDefault();
      }}
    >
      <div data-jk-part="body" className={d.voice ? 'h-[76px] shrink-0' : 'min-h-0 flex-1'}>
        <MediaBody data={d} active={active || pdfLive} renderModel={renderModel} labels={labels} />
      </div>
      {/* a voice note shows what you said, which is what the assistant works from */}
      {d.voice && (
        <p
          data-jk-part="transcript"
          className="m-0 min-h-0 flex-1 overflow-hidden px-1.5 pt-2.5 text-[14px] leading-snug"
          title={d.text}
        >
          {d.text ? `“${d.text}”` : <span className="text-[color:var(--mute)]">{L.noWords}</span>}
        </p>
      )}
      <div data-jk-part="footer" className="flex h-[44px] shrink-0 items-center gap-2 px-1.5 pt-1">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-[color:var(--panel2)] text-ink-2">
          <Icon size={15} />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[13px] font-semibold leading-tight">{d.title || d.name}</b>
          <span className="block truncate text-[11.5px] leading-tight text-[color:var(--mute)]">{mediaMeta(d)}</span>
        </span>
        {d.kind === 'recording' && d.notes && (
          <>
            {onCopyForAI && (
              <button type="button" data-nodrag className="jk-media-mini focus-ring" onClick={() => onCopyForAI(item)}>
                {L.copyForAI}
              </button>
            )}
            {onDownloadBundle && (
              <button
                type="button"
                data-nodrag
                className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-[9px] text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink"
                onClick={() => onDownloadBundle(item)}
                aria-label={L.download}
                title={L.download}
              >
                <Download size={16} />
              </button>
            )}
          </>
        )}
      </div>
      {/* the connector: drag to a sticky, or to the board for a new one; on the right edge a fifth of the way down */}
      {onConnectStart && (
        <span
          data-nodrag
          data-port
          role="button"
          tabIndex={-1}
          aria-label={L.connect}
          title={L.connectHint}
          onPointerDown={(e) => onConnectStart(e, item)}
          className="jk-media-port"
        >
          <i />
        </span>
      )}
      {lightbox && <MediaLightbox data={d} open={open} onClose={() => setOpen(false)} renderModel={renderModel} />}
    </div>
  );
});
