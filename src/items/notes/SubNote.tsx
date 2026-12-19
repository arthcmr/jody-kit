import { forwardRef, type HTMLAttributes } from 'react';
import type { ItemApi } from '../../board/core/types';
import { stickyColor } from '../../tokens/colors';
import { cx } from '../../internal/cx';
import { CheckGlyph, LinkOut } from './parts';
import { nextSubNoteOps, previousSubNote, removeSubNoteOps } from './noteOps';
import { SMALL_TEXT, paperVars, safeHref, textStyle } from './stickyText';
import { TextEditor } from './TextEditor';
import type { NoteApiExtras, StickyItem } from './types';
import { useClock } from '../../internal/clock';

/** Words of a sub-note, English defaults. */
export interface SubNoteLabels {
  /** Editor placeholder of a sub-note. */
  stepPlaceholder: string;
  /** Editor placeholder of a small sticky. */
  placeholder: string;
  markDone: string;
  markNotDone: string;
  /** Prefix of the link button's name ("Open https://..."). */
  openLink: string;
}
export const SUB_NOTE_LABELS: SubNoteLabels = {
  stepPlaceholder: 'A step',
  placeholder: 'Type something…',
  markDone: 'Mark done',
  markNotDone: 'Mark not done',
  openLink: 'Open',
};

export interface SubNoteProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The sticky item: a step (it has a `parent`) or a sticky set to Small. */
  item: StickyItem;
  /** Its ItemApi (the optional NoteApiExtras members are used when the board passes them). */
  api: ItemApi<StickyItem> & NoteApiExtras;
  /** jody-app flag `cards.stickyDefaults` (default true). */
  stickyDefaults?: boolean;
  labels?: Partial<SubNoteLabels>;
}

/**
 * A sub-note (step), or any sticky set to Small: one or two lines, and a box to tick when it is a step (port of
 * Sticky.jsx SmallSticky). Enter adds the next step, Backspace in an empty one removes it, the box toggles `done`.
 */
export const SubNote = forwardRef<HTMLDivElement, SubNoteProps>(function SubNote(
  { item, api, stickyDefaults, labels, className, style, ...rest },
  ref,
) {
  const L = { ...SUB_NOTE_LABELS, ...labels };
  const d = item.data;
  const c = stickyColor({ color: d.color, colorSet: d.colorSet, by: item.by }, { stickyDefaults });
  const clock = useClock();
  const fresh = !!item.born && clock() - item.born < 1500;
  const ts = textStyle(d, SMALL_TEXT, { align: 'left' });
  const href = safeHref(d.href);
  const step = !!item.parent;
  const done = !!d.done;

  const commit = (text: string) => {
    api.setEditing(false);
    if (!text && !d.text) return api.remove();
    if (text !== (d.text || '')) api.update({ text: text || d.text }, { label: 'Edit text' });
  };
  const next = () => {
    const ops = nextSubNoteOps(item, api);
    api.apply(ops, 'Add a step');
    const add = ops[0];
    if (add?.op === 'add') api.editItem?.(add.item.id);
  };
  const removeSelf = () => {
    const prev = previousSubNote(item, api.siblings);
    api.setEditing(false);
    if (api.parentItem && api.siblings) api.apply(removeSubNoteOps(item, api), 'Remove step');
    else api.remove();
    if (prev) api.editItem?.(prev.id);
  };

  return (
    <div
      ref={ref}
      data-jk={step ? 'sub-note' : 'sticky-small'}
      data-done={done || d.faded ? '' : undefined}
      className={cx('jk-sticky-small', fresh && 'anim-pop', className)}
      style={{ ...paperVars(c), ...style }}
      {...rest}
    >
      {step && (
        <button
          type="button"
          data-nodrag
          data-jk-part="check"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            api.update({ done: !done }, { label: done ? L.markNotDone : L.markDone });
          }}
          className="jk-subnote-check focus-ring grid h-[17px] w-[17px] shrink-0 place-items-center rounded-[5px]"
          role="checkbox"
          aria-checked={done}
          aria-label={done ? L.markNotDone : L.markDone}
        >
          {done && <CheckGlyph />}
        </button>
      )}
      {api.editing ? (
        <TextEditor
          value={d.text || ''}
          placeholder={step ? L.stepPlaceholder : L.placeholder}
          className="h-[22px] min-w-0 flex-1 leading-[22px]"
          style={{ color: c.ink, ...ts, textDecoration: 'none' }}
          onCommit={commit}
          onEnter={step ? next : undefined}
          onBackspaceEmpty={step ? removeSelf : undefined}
          aria-label={step ? L.stepPlaceholder : L.placeholder}
        />
      ) : (
        <span
          data-jk-part="text"
          className="line-clamp-2 min-w-0 flex-1 whitespace-pre-line leading-tight"
          style={{ ...ts, opacity: done ? 0.55 : 1 }}
        >
          {d.text}
        </span>
      )}
      {href && !api.editing && <LinkOut href={href} small label={L.openLink} />}
    </div>
  );
});
