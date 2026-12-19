import { cx } from '../../internal/cx';
import { SafeText } from './parts';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

export interface NoteWidgetLabels {
  /** Default "Tell me your focus for the week and I'll keep it here." */
  empty?: string;
}

export interface NoteWidgetProps extends WidgetStateProps {
  /** The note (model text: bold, italic, links, `- ` bullets). */
  text?: string;
  /** Called with a link's URL. */
  onOpen?: (url: string) => void;
  /** Copy. */
  labels?: NoteWidgetLabels;
}

/** A short note in block text (renderers/index.jsx:139-143). */
export function NoteWidget({ text, onOpen, labels, ...st }: NoteWidgetProps) {
  const empty = widgetStateBody(
    st,
    !text,
    labels?.empty ?? "Tell me your focus for the week and I'll keep it here.",
    'note',
  );
  if (empty) return empty;
  return (
    <div
      data-jk="widget-note"
      data-state="ready"
      className={cx('px-4 pb-4 pt-1 text-[13px] leading-relaxed text-ink', st.className)}
    >
      <SafeText text={text} block onOpenLink={onOpen} />
    </div>
  );
}
