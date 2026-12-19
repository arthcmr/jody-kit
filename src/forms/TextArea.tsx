import { forwardRef, useCallback, useRef, type FormEvent, type TextareaHTMLAttributes } from 'react';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';
import { useControlProps } from './fieldContext';

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Grow with the text. A number is the tallest it gets in px (default 220 when `true`). */
  autoGrow?: boolean | number;
}

/** Multi-line text field in the kit input look. With `autoGrow` it grows to fit the text, like the chat composer. */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { autoGrow, className, rows = 3, onInput, value, style, ...rest },
  ref,
) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  const merged = useMergedRefs<HTMLTextAreaElement>(ref, own);
  const max = typeof autoGrow === 'number' ? autoGrow : 220;
  const fit = useCallback(() => {
    const el = own.current;
    if (!el || !autoGrow) return;
    el.style.height = 'auto';
    const next = Math.min(el.scrollHeight + (el.offsetHeight - el.clientHeight), max);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden';
  }, [autoGrow, max]);
  useIsomorphicLayoutEffect(fit, [fit, value]);
  const c = useControlProps({
    id: rest.id,
    'aria-describedby': rest['aria-describedby'],
    'aria-invalid': rest['aria-invalid'],
    required: rest.required,
    disabled: rest.disabled,
  });
  return (
    <textarea
      ref={merged}
      data-jk="textarea"
      rows={rows}
      value={value}
      {...rest}
      id={c.id}
      aria-describedby={c['aria-describedby']}
      aria-invalid={c['aria-invalid']}
      required={c.required}
      disabled={c.disabled}
      onInput={(e: FormEvent<HTMLTextAreaElement>) => {
        fit();
        onInput?.(e);
      }}
      style={style}
      className={cx('jk-input ui-input block w-full py-2', autoGrow ? 'resize-none' : 'resize-y', 'h-auto', className)}
    />
  );
});
