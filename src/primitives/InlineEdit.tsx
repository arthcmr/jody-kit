import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cx } from '../internal/cx';

export interface InlineEditProps {
  /** Current text. */
  value: string;
  /** Called with the trimmed text when the user commits a changed, non-empty value. */
  onCommit: (value: string) => void;
  /** Called when editing is cancelled with Escape. */
  onCancel?: () => void;
  /** Accessible name, for example "Page name". Required: the visible text alone does not name the edit field. */
  label: string;
  /** Shown when `value` is empty. */
  placeholder?: string;
  /** Maximum length of the text. */
  maxLength?: number;
  /** Allows committing an empty value. By default an empty value cancels, as the Pages rename does. */
  allowEmpty?: boolean;
  /** Turns editing off. */
  disabled?: boolean;
  /** Controlled editing state. Omit to let the component manage it. */
  editing?: boolean;
  /** Called when editing starts or stops. */
  onEditingChange?: (editing: boolean) => void;
  /** Class for the text button, so it can match the surrounding type. */
  className?: string;
  /** Class for the input. */
  inputClassName?: string;
}

/**
 * Single-line rename. Click, Enter or F2 starts editing; Enter commits, Escape cancels, blur commits.
 * Look from jody-app Pages rename: 28px input, 6px radius, accent border.
 */
export function InlineEdit({
  value,
  onCommit,
  onCancel,
  label,
  placeholder,
  maxLength,
  allowEmpty,
  disabled,
  editing: editingProp,
  onEditingChange,
  className,
  inputClassName,
}: InlineEditProps) {
  const [inner, setInner] = useState(false);
  const editing = editingProp ?? inner;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  const setEditing = (next: boolean) => {
    if (editingProp === undefined) setInner(next);
    onEditingChange?.(next);
  };

  // Hand focus back to the text button after an edit ends, not on first mount.
  useEffect(() => {
    if (!editing && wasEditing.current) buttonRef.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  if (editing) {
    return (
      <EditField
        initial={value}
        current={value}
        label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        allowEmpty={allowEmpty}
        className={inputClassName}
        onCommit={(v) => {
          onCommit(v);
          setEditing(false);
        }}
        onCancel={() => {
          onCancel?.();
          setEditing(false);
        }}
        onDiscard={() => setEditing(false)}
      />
    );
  }
  return (
    <button
      ref={buttonRef}
      type="button"
      data-jk="inline-edit"
      disabled={disabled}
      aria-keyshortcuts="F2"
      title={label}
      onClick={() => !disabled && setEditing(true)}
      onKeyDown={(e) => {
        if (e.key === 'F2' && !disabled) {
          e.preventDefault();
          setEditing(true);
        }
      }}
      className={cx(
        'focus-ring min-w-0 truncate rounded-[6px] bg-transparent p-0 text-left text-[13.5px] font-medium text-ink',
        !value && 'text-[color:var(--mute)]',
        className,
      )}
    >
      {value || placeholder}
    </button>
  );
}

interface EditFieldProps {
  initial: string;
  current: string;
  label: string;
  placeholder?: string;
  maxLength?: number;
  allowEmpty?: boolean;
  className?: string;
  onCommit: (value: string) => void;
  onCancel: () => void;
  onDiscard: () => void;
}

/** The input half: mounted only while editing, so the draft always starts from the current value. */
function EditField({
  initial,
  current,
  label,
  placeholder,
  maxLength,
  allowEmpty,
  className,
  onCommit,
  onCancel,
  onDiscard,
}: EditFieldProps) {
  const [draft, setDraft] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const settled = useRef(false);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const commit = () => {
    if (settled.current) return;
    settled.current = true;
    const next = draft.trim();
    if ((next || allowEmpty) && next !== current) onCommit(next);
    else onDiscard();
  };
  const cancel = () => {
    if (settled.current) return;
    settled.current = true;
    onCancel();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    }
  };

  return (
    <input
      ref={ref}
      data-jk="inline-edit"
      data-editing=""
      type="text"
      value={draft}
      maxLength={maxLength}
      aria-label={label}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
      className={cx(
        'h-7 min-w-0 rounded-[6px] border border-[color:var(--acc)] bg-[color:var(--panel)] px-2 text-[13.5px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--acc)]/30',
        className,
      )}
    />
  );
}
