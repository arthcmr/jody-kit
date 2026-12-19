import { forwardRef, useEffect, useRef, useState, type CSSProperties, type TextareaHTMLAttributes } from 'react';
import { cx } from '../../internal/cx';
import { useMergedRefs } from '../../internal/mergeRefs';

export interface TextEditorProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  'value' | 'defaultValue' | 'onChange' | 'style'
> {
  /** Text when editing starts. */
  value: string;
  /** Called once with the trimmed text, on blur, Enter (no Shift), Escape, or unmount. */
  onCommit(text: string): void;
  /** Enter (no Shift) with text: called after the commit (a sub-note adds the next one). */
  onEnter?(): void;
  /** Backspace in an empty editor: called instead of the commit (a sub-note removes itself). */
  onBackspaceEmpty?(): void;
  /** Placeholder text. */
  placeholder?: string;
  /** Inline style of the textarea. */
  style?: CSSProperties;
}

/**
 * Inline plain-text editor for stickies and text (port of Sticky.jsx TextEditor): a textarea that focuses and selects
 * all on mount, keeps board shortcuts out (pointer and key events stop here), and commits on blur, Enter, Escape
 * or unmount (D-34: clicking the board can end the edit before the textarea blurs).
 */
export const TextEditor = forwardRef<HTMLTextAreaElement, TextEditorProps>(function TextEditor(
  { value, onCommit, onEnter, onBackspaceEmpty, placeholder = 'Type something…', className, style, onKeyDown, ...rest },
  fwd,
) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const merged = useMergedRefs(ref, fwd);
  const [val, setVal] = useState(value);
  const latest = useRef(val);
  latest.current = val;
  const done = useRef(false);
  const alive = useRef(true);
  const cb = useRef({ onCommit, onEnter, onBackspaceEmpty });
  cb.current = { onCommit, onEnter, onBackspaceEmpty };

  const commit = () => {
    if (done.current) return;
    done.current = true;
    cb.current.onCommit(latest.current.trim());
  };

  useEffect(() => {
    alive.current = true;
    const el = ref.current;
    el?.focus();
    el?.select();
    return () => {
      alive.current = false;
      // StrictMode remounts at once: only a real unmount commits
      queueMicrotask(() => {
        if (!alive.current) commit();
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <textarea
      ref={merged}
      data-jk="text-editor"
      value={val}
      placeholder={placeholder}
      onChange={(e) => setVal(e.target.value)}
      onBlur={commit}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        if (e.key === 'Backspace' && latest.current === '' && cb.current.onBackspaceEmpty) {
          e.preventDefault();
          done.current = true;
          cb.current.onBackspaceEmpty();
          return;
        }
        if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
          e.preventDefault();
          const next = e.key === 'Enter' && !!cb.current.onEnter && !!latest.current.trim();
          commit();
          e.currentTarget.blur();
          // D-70: Enter in a step starts the next one, like a checklist
          if (next) cb.current.onEnter?.();
        }
      }}
      className={cx('resize-none bg-transparent outline-none', className)}
      style={style}
      {...rest}
    />
  );
});
