import { useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { AppWindow, Check, Pencil } from 'lucide-react';
import type { LinkView } from '../../board/core/layout/flow';
import { cx } from '../../internal/cx';
import { LinkFavicon } from './LinkFavicon';
import { useLinkSetServices, type LinkSetServices } from './LinkSetServices';
import type { LinkData, LinkItem } from './types';
import { hostOf } from './urls';

export interface LinkTileLabels {
  title: string;
  addDescription: string;
  addNote: string;
  editNote: string;
  showPreview: string;
  showPreviewHint: string;
  openOnBoard: string;
  openOnBoardHint: string;
  edit: string;
  editLabel: string;
  done: string;
  doneLabel: string;
  /** Title when there is nothing else. */
  fallback: string;
}

export const LINK_TILE_LABELS: LinkTileLabels = {
  title: 'Title',
  addDescription: 'Add a description',
  addNote: '+ Add a note',
  editNote: 'Edit the note',
  showPreview: 'Show preview',
  showPreviewHint: "Chrome asks once, so Jody can read each page's picture and title",
  openOnBoard: 'Open on the board',
  openOnBoardHint: 'Open it on the board, like a browser window',
  edit: 'Edit',
  editLabel: 'Edit the title and description',
  done: 'Done',
  doneLabel: 'Done editing',
  fallback: 'Link',
};

/** Title shown for a link: the user's own, else the page's, else the host (LinkViews.jsx:28). */
export const linkTitle = (d: LinkData, fallback = 'Link'): string =>
  (d.titleSet ? d.title : d.og?.title || d.title || hostOf(d.url)) || fallback;
/** Description shown for a link (LinkViews.jsx:29). */
export const linkDesc = (d: LinkData): string => (d.descSet ? d.desc || '' : d.og?.desc || '');

export interface LinkTileProps {
  /** The `link` item. */
  item: LinkItem;
  /** Gallery 300x330, Summary 300x124 or Compact 260x46 (the item's own size). */
  view: LinkView;
  /** Writes the link's data (title, desc, note). */
  onChange?: (data: Partial<LinkData>) => void;
  /** Gallery only: "Show preview" on hover, when the host may not read pages yet. */
  onShowPreview?: () => void;
  /** Overrides the provided services. */
  services?: LinkSetServices;
  labels?: Partial<LinkTileLabels>;
  className?: string;
}

interface Edit {
  on: boolean;
  descFocus: boolean;
  start: () => void;
  toDesc: () => void;
  stop: () => void;
  blur: (e: FocusEvent<HTMLElement>) => void;
}

function useEdit(): Edit {
  const [on, setOn] = useState(false);
  const [descFocus, setDesc] = useState(false);
  return {
    on,
    descFocus,
    start: () => (setDesc(false), setOn(true)),
    toDesc: () => setDesc(true),
    stop: () => {
      setOn(false);
      setDesc(false);
      (document.activeElement as HTMLElement | null)?.blur?.();
    },
    blur: (e) => {
      if (on && !e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setOn(false);
        setDesc(false);
      }
    },
  };
}

interface EditableProps {
  value: string;
  placeholder: string;
  onSave: (v: string) => void;
  editing: boolean;
  focus: boolean;
  onNext?: () => void;
  onDone: () => void;
  multiline?: boolean;
  className?: string;
  clamp?: boolean;
  label: string;
}

// Text changed from the pencil: Enter (or leaving) keeps it, Escape drops it (LinkViews.jsx:70-115).
function Editable({
  value,
  placeholder,
  onSave,
  editing,
  focus,
  onNext,
  onDone,
  multiline = false,
  className,
  clamp = true,
  label,
}: EditableProps) {
  const [draft, setDraft] = useState<string | null>(null);
  if (editing) {
    const common = {
      'data-nodrag': true,
      autoFocus: focus,
      'aria-label': label,
      value: draft ?? value ?? '',
      placeholder,
      onFocus: (e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => e.currentTarget.select(),
      onPointerDown: (e: { stopPropagation: () => void }) => e.stopPropagation(),
      onClick: (e: MouseEvent) => e.stopPropagation(),
      onBlur: () => {
        if (draft !== null) onSave(draft.trim());
        setDraft(null);
      },
      onKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          setDraft(null);
          onDone();
        }
        if (e.key === 'Enter' && (!multiline || !e.shiftKey)) {
          e.preventDefault();
          if (onNext) onNext();
          else onDone();
        }
      },
      className: cx(
        'block w-full resize-none rounded-[8px] border border-[color:var(--acc)] bg-[color:var(--panel)] px-1.5 py-0.5 outline-none',
        className,
      ),
    };
    return multiline ? (
      <textarea rows={3} {...common} onChange={(e) => setDraft(e.target.value)} />
    ) : (
      <input {...common} onChange={(e) => setDraft(e.target.value)} />
    );
  }
  return (
    <span
      className={cx(
        clamp ? 'line-clamp-2 break-words' : 'block truncate',
        !value && 'text-[color:var(--mute)] opacity-0',
        className,
      )}
    >
      {value || placeholder}
    </span>
  );
}

function Actions({
  ed,
  onBoard,
  L,
  className,
}: {
  ed: Edit;
  onBoard?: () => void;
  L: LinkTileLabels;
  className?: string;
}) {
  const b = cx(
    'focus-ring grid h-7 w-7 flex-none place-items-center rounded-[8px] text-[color:var(--mute)] transition hover:bg-[color:var(--panel2)] hover:text-ink',
    !ed.on && 'opacity-0 focus-visible:opacity-100 group-hover/item:opacity-100 group-hover/link:opacity-100',
  );
  return (
    <div data-jk-part="actions" className={cx('flex flex-none items-center', className)}>
      {!ed.on && onBoard && (
        <button
          type="button"
          data-nodrag
          onClick={(e) => (e.stopPropagation(), onBoard())}
          className={b}
          aria-label={L.openOnBoard}
          title={L.openOnBoardHint}
        >
          <AppWindow size={15} />
        </button>
      )}
      <button
        type="button"
        data-nodrag
        onMouseDown={(e) => ed.on && e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          if (ed.on) ed.stop();
          else ed.start();
        }}
        className={cx(b, ed.on && '!text-[color:var(--acc)]')}
        aria-label={ed.on ? L.doneLabel : L.editLabel}
        title={ed.on ? L.done : L.edit}
      >
        {ed.on ? <Check size={15} /> : <Pencil size={14} />}
      </button>
    </div>
  );
}

/**
 * A link card in a Links card (links/LinkViews.jsx): Gallery (picture, title, description, site, note), Summary (icon,
 * title, description) or Compact (icon and title). A click opens the link; the pencil edits the title and description.
 * It fills its board item box. This is what a `link` item draws when its parent is a `linkset`.
 */
export function LinkTile({ item, view, onChange, onShowPreview, services, labels: lp, className }: LinkTileProps) {
  const L = { ...LINK_TILE_LABELS, ...lp };
  const svc = useLinkSetServices(services);
  const d = item.data;
  const ed = useEdit();
  const [imgOk, setImgOk] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const og = d.og || {};
  const title = linkTitle(d, L.fallback);
  const desc = linkDesc(d);
  const save = (p: Partial<LinkData>) => onChange?.(p);
  const saveTitle = (v: string) => save(v ? { title: v, titleSet: true } : { titleSet: false });
  const saveDesc = (v: string) => save({ desc: v, descSet: true });
  const open = (e: MouseEvent) => svc.openUrl(d.url, e);
  const onBoard = svc.openOnBoard ? () => svc.openOnBoard!(d.url, item.id) : undefined;
  const click = (e: MouseEvent<HTMLElement>) => {
    if (
      ed.on ||
      e.defaultPrevented ||
      e.shiftKey ||
      e.altKey ||
      (e.target as HTMLElement).closest('[data-nodrag],input,textarea,button')
    )
      return;
    open(e);
  };
  const root = (look: string, children: ReactNode) => (
    <div
      data-jk="link-tile"
      data-view={view}
      className={cx(
        'group/link w-full cursor-pointer border border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[var(--sh)]',
        look,
        className,
      )}
      onClick={click}
      onBlur={ed.blur}
      title={ed.on ? undefined : d.url}
    >
      {children}
    </div>
  );
  const titleEdit = (cls: string, extra: Partial<EditableProps> = {}) => (
    <Editable
      value={title}
      placeholder={L.title}
      label={L.title}
      onSave={saveTitle}
      editing={ed.on}
      focus={!ed.descFocus}
      onNext={ed.toDesc}
      onDone={ed.stop}
      className={cls}
      {...extra}
    />
  );
  const descEdit = (cls: string) => (
    <Editable
      key={ed.descFocus ? 'd1' : 'd0'}
      value={desc}
      placeholder={L.addDescription}
      label={L.addDescription}
      multiline
      onSave={saveDesc}
      editing={ed.on}
      focus={ed.descFocus}
      onDone={ed.stop}
      className={cls}
    />
  );

  if (view === 'compact')
    return root(
      'flex h-[46px] items-center gap-2.5 rounded-[14px] pl-3 pr-1.5',
      <>
        <LinkFavicon url={d.url} icon={og.icon} size={22} />
        <Editable
          value={title}
          placeholder={L.title}
          label={L.title}
          onSave={saveTitle}
          editing={ed.on}
          focus
          onDone={ed.stop}
          clamp={false}
          className="min-w-0 flex-1 text-[14px] font-medium text-ink"
        />
        <Actions ed={ed} onBoard={onBoard} L={L} />
      </>,
    );

  if (view === 'summary')
    return root(
      'rounded-[20px] px-4 pb-4 pt-3.5',
      <>
        <div className="flex items-start gap-2.5">
          <LinkFavicon url={d.url} icon={og.icon} size={26} />
          {titleEdit('mt-[2px] h-[42px] min-w-0 flex-1 text-[15.5px] font-medium leading-[21px] text-ink')}
          <Actions ed={ed} onBoard={onBoard} L={L} className="-mr-1.5" />
        </div>
        {descEdit('mt-2 h-[40px] text-[13.5px] leading-[20px] text-[color:var(--mute)]')}
      </>,
    );

  return root(
    'overflow-hidden rounded-[18px]',
    <>
      <div
        data-jk-part="image"
        className="relative aspect-[1.91/1] w-full overflow-hidden border-b border-[color:var(--pline)] bg-[color:var(--panel2)]"
      >
        {og.image && imgOk ? (
          <img
            src={og.image}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => setImgOk(false)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full w-full place-items-center">
            {d.ogLoading ? (
              <span
                data-jk-part="spinner"
                className="h-5 w-5 animate-spin rounded-full border-2 border-[color:var(--pline)] border-t-[color:var(--acc)] motion-reduce:animate-none"
              />
            ) : (
              <LinkFavicon url={d.url} icon={og.icon} size={48} />
            )}
          </div>
        )}
      </div>
      <div className="px-4 pb-3.5 pt-3">
        <div className="flex items-start gap-1">
          {titleEdit('h-[42px] min-w-0 flex-1 text-[15.5px] font-semibold leading-[21px] text-ink')}
          <Actions ed={ed} onBoard={onBoard} L={L} className="-mr-1 -mt-0.5" />
        </div>
        {descEdit('mt-1 h-[38px] text-[13px] leading-[19px] text-[color:var(--mute)]')}
        <div className="mt-2.5 flex h-5 items-center gap-2">
          {og.icon ? (
            <img
              src={og.icon}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-4 w-4 rounded-[3px] object-contain"
              onError={(e) => (e.currentTarget.style.display = 'none')}
            />
          ) : null}
          <button
            type="button"
            data-nodrag
            onClick={open}
            className="focus-ring min-w-0 truncate text-[12.5px] text-[color:var(--mute)] underline underline-offset-2 hover:text-ink"
          >
            {og.site || hostOf(d.url)}
          </button>
        </div>
        {note !== null ? (
          <input
            data-nodrag
            autoFocus
            aria-label={L.addNote}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => {
              save({ note: note.trim() });
              setNote(null);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
            }}
            placeholder={L.addNote.replace(/^\+\s*/, '')}
            className="mt-1.5 h-[26px] w-full rounded-[8px] border border-[color:var(--pline)] bg-[color:var(--panel2)] px-2 text-[13px] outline-none"
          />
        ) : d.note ? (
          <button
            type="button"
            data-nodrag
            onClick={() => setNote(d.note || '')}
            className="mt-1.5 block h-[26px] w-full truncate text-left text-[13px] text-ink-2"
            title={L.editNote}
          >
            {d.note}
          </button>
        ) : (
          <div className="mt-1.5 flex h-[26px] items-center gap-3 opacity-0 transition focus-within:opacity-100 group-hover/item:opacity-100 group-hover/link:opacity-100">
            <button
              type="button"
              data-nodrag
              onClick={() => setNote('')}
              className="text-[12.5px] text-[color:var(--mute)] hover:text-ink"
            >
              {L.addNote}
            </button>
            {onShowPreview && (
              <button
                type="button"
                data-nodrag
                onClick={onShowPreview}
                className="text-[12.5px] text-[color:var(--mute)] hover:text-ink"
                title={L.showPreviewHint}
              >
                {L.showPreview}
              </button>
            )}
          </div>
        )}
      </div>
    </>,
  );
}
