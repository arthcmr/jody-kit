import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cx } from '../internal/cx';
import { GlyphChevronDown } from './_glyphs';
import { inputClass } from './Input';

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement>;

/** Native select with a chevron overlay. `w-*` classes (also `sm:w-44`) go to the wrapper, the rest to the select. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, children, ...rest },
  ref,
) {
  const toks = (className || '').split(/\s+/).filter(Boolean);
  const isW = (c: string) => /^(\w+:)?w-/.test(c);
  const widthCls = toks.filter(isW).join(' ');
  const selectCls = toks.filter((c) => !isW(c)).join(' ');
  return (
    <div data-jk="select" className={cx('jk-select', widthCls && 'inline-block', widthCls)}>
      <select
        ref={ref}
        className={cx(inputClass, 'w-full', !/(^|\s)h-/.test(selectCls) && 'h-9 touch:h-10', selectCls)}
        {...rest}
      >
        {children}
      </select>
      <GlyphChevronDown size={14} className="jk-select-icon" />
    </div>
  );
});
