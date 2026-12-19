import { forwardRef, type HTMLAttributes } from 'react';
import type { ItemApi } from '../../board/core/types';
import { cx } from '../../internal/cx';
import { TextEditor } from './TextEditor';
import type { TextItemModel } from './types';
import { useClock } from '../../internal/clock';

export interface TextItemProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The text item. */
  item: TextItemModel;
  /** Its ItemApi; edits while `api.editing`. */
  api: ItemApi<TextItemModel>;
  /** Editor placeholder. */
  placeholder?: string;
}

/** Free text on the board (port of items/Text.jsx): 18 px semibold ink; an empty new one is removed. */
export const TextItem = forwardRef<HTMLDivElement, TextItemProps>(function TextItem(
  { item, api, placeholder = 'Add text', className, ...rest },
  ref,
) {
  const text = item.data.text || '';
  const clock = useClock();
  const fresh = !!item.born && clock() - item.born < 1500;
  if (api.editing) {
    return (
      <div ref={ref} data-jk="text-item" className={cx('h-full w-full', className)} {...rest}>
        <TextEditor
          value={text}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-full w-full cursor-text text-[18px] font-semibold leading-snug text-ink"
          onCommit={(t) => {
            api.setEditing(false);
            if (!t && !text) return api.remove();
            if (t !== text) api.update({ text: t || text }, { label: 'Edit text' });
          }}
        />
      </div>
    );
  }
  return (
    <div
      ref={ref}
      data-jk="text-item"
      className={cx(
        'whitespace-pre-wrap text-[18px] font-semibold leading-snug tracking-[-0.01em] text-ink',
        fresh && 'anim-pop',
        className,
      )}
      {...rest}
    >
      {text}
    </div>
  );
});
