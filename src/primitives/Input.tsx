import { forwardRef, type FocusEvent, type InputHTMLAttributes } from 'react';
import { cx } from '../internal/cx';

const hasW = (c?: string) => /(^|\s)w-/.test(c || '');
const hasH = (c?: string) => /(^|\s)h-/.test(c || '');

/** Look classes shared by Input and Select. 16px text on touch so iOS does not zoom into focused fields (`ui-input`). */
export const inputClass = 'jk-input ui-input';

/** Default width and height classes, unless the caller supplied `w-*` or `h-*`. */
export const inputSizeClass = (c?: string) => cx(!hasW(c) && 'w-full', !hasH(c) && 'h-9 touch:h-10');

/** On touch layouts, scroll a focused field into view once the keyboard is up. */
export function revealOnFocus(e: FocusEvent<HTMLElement>): void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
  if (!window.matchMedia('screen and (max-width: 767px), screen and (pointer: coarse)').matches) return;
  const el = e.currentTarget;
  window.setTimeout(() => el.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 300);
}

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

/** Text input. Default `w-full h-9` are dropped when `className` carries a `w-*` or `h-*` class. */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, onFocus, ...rest }, ref) {
  return (
    <input
      ref={ref}
      data-jk="input"
      className={cx(inputClass, inputSizeClass(className), className)}
      onFocus={(e) => {
        revealOnFocus(e);
        onFocus?.(e);
      }}
      {...rest}
    />
  );
});
