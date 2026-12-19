import { forwardRef, memo, type HTMLAttributes } from 'react';
import { FileText, Sparkles } from 'lucide-react';
import { cx } from '../../internal/cx';
import { useSoleSelected } from '../containers/context';
import { Markdown } from '../../primitives/Markdown';
import type { DocItem } from './types';

/** Visible strings of a doc card, with English defaults. */
export interface DocCardLabels {
  /** Title when there is none (default `Untitled`). */
  untitled?: string;
  /** Badge on a Markdown file (default `Markdown`). */
  markdown?: string;
  /** Badge on a skill (default `Skill`). */
  skill?: string;
  /** Body when the text is empty (default `This file is empty.`). */
  empty?: string;
  /** Hint on a card that is not selected on its own (default `Select it to scroll inside; double-click to open it big`). */
  scrollHint?: string;
}

export interface DocCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The board item. */
  item: DocItem;
  /** Whether the card is selected (the item's `api.selected`). The text scrolls only while the card is the only selected item (D-115). */
  selected?: boolean;
  /** Called with a safe link URL when a link in the text is clicked. Without it links open normally. */
  onOpenLink?: (url: string) => void;
  /** Visible strings. */
  labels?: DocCardLabels;
}

/** A Markdown file or a skill on the board: name, kind badge, description and the text drawn as Markdown (never HTML). */
export const DocCard = memo(
  forwardRef<HTMLDivElement, DocCardProps>(function DocCard(
    { item, selected = false, onOpenLink, labels, className, ...rest },
    ref,
  ) {
    const L = {
      untitled: 'Untitled',
      markdown: 'Markdown',
      skill: 'Skill',
      empty: 'This file is empty.',
      scrollHint: 'Select it to scroll inside; double-click to open it big',
      ...labels,
    };
    // D-115: the text scrolls once the card is selected on its own; before that the board pans and drags over it
    const sole = useSoleSelected(item.id, selected);
    const d = item.data;
    const skill = d.kind === 'skill';
    const files = d.files || [];
    return (
      <div
        ref={ref}
        data-jk="doc-card"
        data-kind={skill ? 'skill' : 'markdown'}
        className={cx('jk-doc', className)}
        {...rest}
      >
        <div
          data-pad="x y"
          data-jk-part="head"
          className="flex flex-none items-start gap-3 border-b border-[color:var(--pline)] px-4 pb-3 pt-3.5"
        >
          <span className="jk-doc-icon" data-skill={skill ? '' : undefined}>
            {skill ? <Sparkles size={18} /> : <FileText size={18} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <b className="min-w-0 truncate text-[15.5px] font-semibold text-ink">{d.title || L.untitled}</b>
              <span className="flex-none rounded-full bg-[color:var(--panel2)] px-2 py-0.5 text-[11.5px] font-medium text-[color:var(--mute)]">
                {skill ? L.skill : L.markdown}
              </span>
            </div>
            {d.desc ? (
              <p className="mt-0.5 line-clamp-2 text-[13px] leading-[18px] text-[color:var(--mute)]">{d.desc}</p>
            ) : (
              <p className="mt-0.5 truncate text-[12.5px] text-[color:var(--mute)]">{d.name}</p>
            )}
          </div>
        </div>
        <div
          data-scroll={sole ? '' : undefined}
          data-pad="x"
          data-jk-part="text"
          data-scrolls={sole ? '' : undefined}
          tabIndex={sole ? 0 : undefined}
          role="region"
          aria-label={d.title || L.untitled}
          title={sole ? undefined : L.scrollHint}
          className={cx(
            'min-h-0 flex-1 px-4 py-2 text-[13.5px] leading-[1.55] text-ink-2',
            sole ? 'overflow-y-auto' : 'overflow-hidden',
          )}
        >
          {d.text ? (
            <Markdown
              text={d.text}
              onOpenLink={onOpenLink ? (url, e) => (e.preventDefault(), onOpenLink(url)) : undefined}
            />
          ) : (
            <p className="my-3 text-[color:var(--mute)]">{L.empty}</p>
          )}
        </div>
        {skill && files.length > 0 && (
          <div
            data-pad="x"
            data-jk-part="files"
            className="flex-none truncate border-t border-[color:var(--pline)] px-4 py-2 text-[12px] text-[color:var(--mute)]"
            title={files.join('\n')}
          >
            {files.length} more file{files.length > 1 ? 's' : ''}: {files.slice(0, 4).join(', ')}
            {files.length > 4 ? '…' : ''}
          </div>
        )}
      </div>
    );
  }),
);
