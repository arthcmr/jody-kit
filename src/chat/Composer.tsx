import { forwardRef, useEffect, useImperativeHandle, useRef, type HTMLAttributes, type ReactNode } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import { cx } from '../internal/cx';
import { useControllable } from '../internal/controllable';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';
import { mergeLabels, type ChatLabels } from './labels';

export interface ComposerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
  /** Controlled text. */
  value?: string;
  /** Initial text when uncontrolled. */
  defaultValue?: string;
  /** Called with every edit, and with an empty string after a send. */
  onValueChange?: (value: string) => void;
  /** Called with the trimmed text on Enter or the send button. Never called with an empty text or while streaming. */
  onSend?: (text: string) => void;
  /** True while Jody is replying: the box is disabled and the send button becomes a stop button. */
  streaming?: boolean;
  /** Called when the stop button is pressed. */
  onStop?: () => void;
  /** Disables the whole composer. */
  disabled?: boolean;
  /** The large first-message look: two rows and a different placeholder. */
  big?: boolean;
  /** Slot in the footer after the model name, for example a context chip ("Reading this page"). */
  contextChip?: ReactNode;
  /** Slot before the send button, for a microphone button. */
  mic?: ReactNode;
  /** Slot above the text, for attachment previews. */
  attachments?: ReactNode;
  /** Change this value to move the cursor into the box (for example a timestamp when the chat opens). */
  focusToken?: number | string;
  /** Maximum height of the box in px. Defaults to 220. */
  maxHeight?: number;
  /** Text overrides. */
  labels?: Partial<ChatLabels>;
}

/** Imperative handle. */
export interface ComposerHandle {
  /** Moves the cursor into the box. */
  focus(): void;
}

/** The message box: auto-growing textarea, Enter sends, Shift+Enter adds a line, a send or stop button. */
export const Composer = forwardRef<ComposerHandle, ComposerProps>(function Composer(
  {
    value,
    defaultValue = '',
    onValueChange,
    onSend,
    streaming = false,
    onStop,
    disabled,
    big,
    contextChip,
    mic,
    attachments,
    focusToken,
    maxHeight = 220,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const L = mergeLabels(labels);
  const [v, setV] = useControllable({ value, defaultValue, onChange: onValueChange });
  const ta = useRef<HTMLTextAreaElement>(null);
  const hadFocus = useRef(false);
  useImperativeHandle(ref, () => ({ focus: () => ta.current?.focus() }), []);

  useEffect(() => {
    if (focusToken !== undefined) ta.current?.focus();
  }, [focusToken]);

  // Disabling the box drops focus; give it back when the reply is done.
  useEffect(() => {
    if (!streaming && hadFocus.current) {
      hadFocus.current = false;
      ta.current?.focus();
    }
  }, [streaming]);

  useIsomorphicLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(maxHeight, el.scrollHeight)}px`;
  }, [v, maxHeight]);

  const blocked = disabled || streaming;
  const go = () => {
    const text = v.trim();
    if (!text || blocked) return;
    hadFocus.current = document.activeElement === ta.current;
    onSend?.(text);
    setV('');
  };

  return (
    <div
      data-jk="composer"
      data-streaming={streaming ? '' : undefined}
      className={cx(
        'rounded-[20px] border border-[color:var(--pline)] bg-[color:var(--panel)] p-2.5 shadow-[0_2px_10px_rgb(0_0_0/0.05)] focus-within:border-[color:color-mix(in_srgb,var(--acc)_50%,var(--pline))]',
        className,
      )}
      {...rest}
    >
      {attachments && (
        <div data-jk-part="attachments" className="mb-1.5 flex flex-wrap gap-1.5 px-1">
          {attachments}
        </div>
      )}
      <textarea
        ref={ta}
        value={v}
        rows={big ? 2 : 1}
        disabled={blocked}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            go();
          }
        }}
        placeholder={big ? L.placeholderBig : L.placeholder}
        aria-label={L.composer}
        className="block max-h-[220px] w-full resize-none bg-transparent px-1.5 py-1 text-[15px] leading-relaxed outline-none placeholder:text-[color:var(--mute)] disabled:opacity-60"
        style={{ maxHeight }}
      />
      <div className="mt-1.5 flex items-center gap-1.5">
        <span className="px-1.5 text-[12px] text-[color:var(--mute)]">{L.modelName}</span>
        {contextChip}
        <span className="ml-auto" />
        {mic}
        {streaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label={L.stop}
            title={L.stop}
            className="tap focus-ring grid h-8 w-8 place-items-center rounded-[9px] bg-[color:var(--acc)] text-white"
          >
            <Square size={13} fill="currentColor" />
          </button>
        ) : (
          <button
            type="button"
            onClick={go}
            disabled={!v.trim() || disabled}
            aria-label={L.send}
            title={L.send}
            className="tap focus-ring grid h-8 w-8 place-items-center rounded-[9px] bg-[color:var(--acc)] text-white disabled:opacity-35"
          >
            <ArrowUp size={17} />
          </button>
        )}
      </div>
    </div>
  );
});
