// The Files widget (renderers/Files.jsx, files.js): Drive files for today plus what you added, in three views. A drop
// surface for files from the computer; drag-in from the board and drag-out to it are the board's (`drop` caps and
// `onEntryPointerDown`). Opening, storing and removing are callbacks.
import { useState, type DragEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import {
  Box,
  File as FileIcon,
  FileText,
  Film,
  Folder,
  Image as ImageIcon,
  LayoutGrid,
  LayoutList,
  Link2,
  List,
  Music,
  Presentation,
  Sheet,
  type LucideIcon,
} from 'lucide-react';
import { cx } from '../../internal/cx';
import { ViewToggle } from '../../primitives/ViewToggle';
import { domainOf, fmtRel, type TimeFormatOptions } from './format';
import { WidgetEmpty } from './parts';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** How the files are drawn. */
export type FilesView = 'summary' | 'gallery' | 'compact';

/** One file row: from Drive, a link you added, or a file you dropped. */
export interface FilesEntry {
  id: string;
  src: 'drive' | 'link' | 'media';
  title: string;
  /** doc, sheet, deck, slides, pdf, folder, image, video, audio, model, link. */
  kind?: string;
  url?: string;
  /** Drive: the file is for a meeting today. */
  meeting?: boolean;
  /** Drive: last edit, epoch ms. */
  modified_at?: number;
  /** Dropped file: size in bytes and a thumbnail URL. */
  media?: { size?: number; thumb?: string } & Record<string, unknown>;
  /** Link preview, for its image. */
  og?: { image?: string } | null;
}

/** A Drive file as the recipe's view returns it. */
export interface DriveFile {
  id: string;
  name: string;
  kind?: string;
  url?: string;
  meeting?: boolean;
  modified_at?: number;
}

/** What the widget lists: your entries first, then Drive files not taken out (files.js:14-18). */
export function filesEntriesOf(opts: {
  added?: ReadonlyArray<FilesEntry>;
  files?: ReadonlyArray<DriveFile>;
  hidden?: ReadonlyArray<string>;
}): FilesEntry[] {
  const hidden = new Set(opts.hidden || []);
  const drive = (opts.files || [])
    .filter((f) => !hidden.has(f.id))
    .map((f): FilesEntry => ({
      id: f.id,
      src: 'drive',
      title: f.name,
      kind: f.kind,
      url: f.url,
      meeting: f.meeting,
      modified_at: f.modified_at,
    }));
  return [...(opts.added || []), ...drive];
}

export interface FilesWidgetLabels {
  /** Default "Open or edit a doc and it shows up here. Or drop files and links on it." */
  empty?: string;
  /** Counter. Default "{n} file" / "{n} files". */
  count?: (n: number) => string;
  /** Counter while something is over it. Default "Drop to add it". */
  dropHere?: string;
  /** Entry tooltip. Default "{title}. Drag it onto the board (Option keeps it here)". */
  entryHint?: (title: string) => string;
  /** Default "Untitled". */
  untitled?: string;
  /** Drive meta prefix. Default "For a meeting today · ". */
  forMeeting?: string;
  /** Drive meta. Default "edited {when}". */
  edited?: (when: string) => string;
  /** Dropped file meta. Default "Your file". */
  yourFile?: string;
  /** Link meta when the URL has no host. Default "Link". */
  link?: string;
  /** View switch options and name. */
  views?: { gallery?: string; summary?: string; compact?: string; label?: string };
}

export interface FilesWidgetProps extends WidgetStateProps, TimeFormatOptions {
  /** The files (see `filesEntriesOf`). */
  entries: FilesEntry[];
  /** View. Default `summary`. */
  view?: FilesView;
  /** Called with the picked view. The switch shows when this is set. */
  onViewChange?: (view: FilesView) => void;
  /** Called when an entry is opened (click, Enter). Cmd or Ctrl on the event means "beside Jody". */
  onOpen?: (entry: FilesEntry, event: MouseEvent<HTMLElement>) => void;
  /** Pointer down on an entry: the board starts a drag-out from here. */
  onEntryPointerDown?: (entry: FilesEntry, event: PointerEvent<HTMLElement>) => void;
  /** Files dropped from the computer. The widget takes OS file drops only when this is set. */
  onDropFiles?: (files: File[]) => void;
  /** Lights the drop look (the board sets it while a card is dragged over). */
  highlighted?: boolean;
  /** Current time in ms, for "edited 3h ago". Default `Date.now()`. */
  now?: number;
  /** Item id, written as `data-fileswidget` so the board can hit-test drags out. */
  widgetId?: string;
  /** Copy. */
  labels?: FilesWidgetLabels;
}

const ICON: Record<string, LucideIcon> = {
  doc: FileText,
  sheet: Sheet,
  deck: Presentation,
  slides: Presentation,
  folder: Folder,
  image: ImageIcon,
  video: Film,
  audio: Music,
  model: Box,
  link: Link2,
  pdf: FileText,
};

/** A file kind's icon in its tint (Files.jsx:13-18). */
export function FileKindIcon({
  kind,
  size = 16,
}: {
  /** File kind. */ kind?: string;
  /** Size in px. */ size?: number;
}) {
  const I = (kind && ICON[kind]) || FileIcon;
  return (
    <span aria-hidden className="jk-file-kind inline-grid place-items-center" data-kind={kind}>
      <I size={size} />
    </span>
  );
}

const preview = (e: FilesEntry): string | null => (e.src === 'media' && e.media?.thumb) || e.og?.image || null;

/** The muted line under a file (Files.jsx:19-30). */
export function filesMetaOf(
  e: FilesEntry,
  now: number,
  labels: FilesWidgetLabels = {},
  tf: TimeFormatOptions = {},
): string {
  if (e.src === 'drive')
    return `${e.meeting ? (labels.forMeeting ?? 'For a meeting today · ') : ''}${e.modified_at ? (labels.edited ?? ((w: string) => `edited ${w}`))(fmtRel(e.modified_at, now, tf)) : ''}`;
  if (e.src === 'media')
    return `${labels.yourFile ?? 'Your file'}${e.media?.size ? ` · ${Math.max(1, Math.round(e.media.size / 1024))} KB` : ''}`;
  return domainOf(e.url) || (labels.link ?? 'Link');
}

const hasFiles = (e: DragEvent) => [...(e.dataTransfer?.types || [])].includes('Files');

/** Relevant files in gallery, summary or compact view, with a drop surface for files. */
export function FilesWidget({
  entries,
  view = 'summary',
  onViewChange,
  onOpen,
  onEntryPointerDown,
  onDropFiles,
  highlighted,
  now: nowProp,
  widgetId,
  labels = {},
  locale,
  timeZone,
  ...st
}: FilesWidgetProps) {
  const [over, setOver] = useState(false);
  // loading, error and connect replace the body; empty keeps the toolbar (the list is where you drop)
  if (st.state && st.state !== 'ready' && st.state !== 'empty') return widgetStateBody(st, false, null, 'files');
  const now = nowProp ?? Date.now();
  const lit = !!highlighted || over;
  const n = entries.length;
  const tf = { locale, timeZone };
  const vl = labels.views || {};

  const entry = (e: FilesEntry) => {
    const title = e.title || (labels.untitled ?? 'Untitled');
    const hint = (labels.entryHint ?? ((t: string) => `${t}. Drag it onto the board (Option keeps it here)`))(title);
    const common = {
      type: 'button' as const,
      'data-jk-interactive': '',
      title: hint,
      onClick: (ev: MouseEvent<HTMLElement>) => onOpen?.(e, ev),
      onPointerDown: onEntryPointerDown ? (ev: PointerEvent<HTMLElement>) => onEntryPointerDown(e, ev) : undefined,
    };
    let body: ReactNode;
    if (view === 'compact')
      body = (
        <button
          {...common}
          className="focus-ring flex h-10 w-full cursor-pointer items-center gap-2.5 px-4 text-left hover:bg-[color:var(--panel2)]"
        >
          <FileKindIcon kind={e.kind} />
          <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">{title}</span>
        </button>
      );
    else if (view === 'gallery') {
      const img = preview(e);
      body = (
        <button {...common} className="focus-ring block w-full cursor-pointer text-left">
          <span className="grid aspect-[1.6/1] place-items-center overflow-hidden border-b border-[color:var(--pline)] bg-[color:var(--panel2)]">
            {img ? (
              <img
                src={img}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <FileKindIcon kind={e.kind} size={30} />
            )}
          </span>
          <span className="block px-3 pb-2.5 pt-2">
            <span className="line-clamp-2 block h-[38px] text-[13.5px] font-semibold leading-[19px] text-ink">
              {title}
            </span>
            <span className="mt-0.5 block truncate text-[12px] text-[color:var(--mute)]">
              {filesMetaOf(e, now, labels, tf)}
            </span>
          </span>
        </button>
      );
    } else
      body = (
        <button
          {...common}
          className="focus-ring flex w-full cursor-pointer items-start gap-2.5 px-4 py-2.5 text-left hover:bg-[color:var(--panel2)]"
        >
          <span className="mt-0.5">
            <FileKindIcon kind={e.kind} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold text-ink">{title}</span>
            <span className="block truncate text-[12.5px] text-[color:var(--mute)]">
              {filesMetaOf(e, now, labels, tf)}
            </span>
          </span>
        </button>
      );
    return (
      <li
        key={e.id}
        data-jk-part="entry"
        data-src={e.src}
        data-card={view === 'gallery' ? 'small' : undefined}
        className={
          view === 'gallery'
            ? 'overflow-hidden rounded-[14px] border border-[color:var(--pline)] bg-[color:var(--panel)] hover:shadow-[var(--sh)]'
            : undefined
        }
      >
        {body}
      </li>
    );
  };

  return (
    <div
      data-jk="widget-files"
      data-state="ready"
      data-view={view}
      data-lit={lit ? '' : undefined}
      data-fileswidget={widgetId}
      className={cx('relative min-h-full', lit && 'bg-[color:var(--acc-soft)]', st.className)}
      onDragOver={
        onDropFiles
          ? (e) => {
              if (!hasFiles(e)) return;
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = 'copy';
              if (!over) setOver(true);
            }
          : undefined
      }
      onDragLeave={
        onDropFiles ? (e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false) : undefined
      }
      onDrop={
        onDropFiles
          ? (e) => {
              const files = e.dataTransfer?.files;
              setOver(false);
              if (!files?.length) return;
              e.preventDefault();
              e.stopPropagation();
              onDropFiles([...files]);
            }
          : undefined
      }
    >
      <div data-jk-interactive="" data-jk-part="toolbar" className="flex items-center gap-2 px-4 pb-1.5 pt-2.5">
        {onViewChange && (
          <ViewToggle<FilesView>
            size="sm"
            value={view}
            onChange={onViewChange}
            aria-label={vl.label ?? 'View'}
            options={[
              {
                value: 'gallery',
                label: vl.gallery ?? 'Gallery: big pictures',
                icon: <LayoutGrid size={15} aria-hidden />,
              },
              {
                value: 'summary',
                label: vl.summary ?? 'Summary: title and description',
                icon: <LayoutList size={15} aria-hidden />,
              },
              {
                value: 'compact',
                label: vl.compact ?? 'Compact: just the titles',
                icon: <List size={15} aria-hidden />,
              },
            ]}
          />
        )}
        <span data-jk-part="count" aria-live="polite" className="ml-auto truncate text-[12px] text-[color:var(--mute)]">
          {lit
            ? (labels.dropHere ?? 'Drop to add it')
            : (labels.count ?? ((k: number) => `${k} file${k === 1 ? '' : 's'}`))(n)}
        </span>
      </div>
      {st.state === 'empty' || !n ? (
        <WidgetEmpty text={labels.empty ?? 'Open or edit a doc and it shows up here. Or drop files and links on it.'} />
      ) : view === 'gallery' ? (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5 p-3 pt-1.5">
          {entries.map(entry)}
        </ul>
      ) : (
        <ul className={cx('m-0 list-none p-0', view === 'summary' && 'divide-y divide-[color:var(--pline)]')}>
          {entries.map(entry)}
        </ul>
      )}
      {lit && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-1.5 rounded-[16px] border-2 border-dashed border-[color:var(--acc)]"
        />
      )}
    </div>
  );
}
