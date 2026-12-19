import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx';

export interface NoteCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Small heading above the text. Defaults to "Note". */
  title?: ReactNode;
  /** The note text. Six lines show at rest, all of it on hover. */
  text: string;
  /** Slot under the text, for a send or approval row. */
  footer?: ReactNode;
}

/** A plain note card (tasks/Cards.jsx NoteCard): a small title and the text, clamped to six lines until hovered. */
export const NoteCard = forwardRef<HTMLDivElement, NoteCardProps>(function NoteCard(
  { title = 'Note', text, footer, className, ...rest },
  ref,
) {
  return (
    <div ref={ref} data-jk="note-card" className={cx('jk-task', className)} {...rest}>
      <div
        className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-[color:var(--mute)]"
        data-jk-part="title"
      >
        {title}
      </div>
      <p className="jk-note-text" data-jk-part="text">
        {text}
      </p>
      {footer}
    </div>
  );
});
