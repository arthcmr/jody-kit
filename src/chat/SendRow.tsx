import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { AUTONOMY_HINT, AUTONOMY_LABEL, UNDO_MS, systemClock, type ChatAutonomy, type SendClock } from './autonomy';
import { mergeLabels, type ChatLabels } from './labels';

export interface SendRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onCopy'> {
  /** `ask` waits for a click, `auto` sends after an undoable countdown, `suggest` only prepares. */
  mode: ChatAutonomy;
  /** Text of the main button in `ask` and `auto`. Defaults to "Approve". */
  label?: ReactNode;
  /** Disables the main button. */
  disabled?: boolean;
  /** Runs the action: on click in `ask`, when the countdown ends in `auto`. */
  onSend?: () => void;
  /** Called when Undo is pressed during the countdown. */
  onUndo?: () => void;
  /** Adds an Edit button before the main one (`ask` and `auto`). */
  onEdit?: () => void;
  /** Adds a Skip button before the main one (`ask` and `auto`). */
  onSkip?: () => void;
  /** `suggest`: Save as note. */
  onSaveAsNote?: () => void;
  /** `suggest`: Copy the draft. */
  onCopy?: () => void;
  /** Slot before the buttons, for example a "send as" picker. */
  extra?: ReactNode;
  /** Length of the undo countdown in ms. Defaults to 5000. */
  undoMs?: number;
  /** Time source. Defaults to the real clock; inject a manual one in tests. */
  clock?: SendClock;
  /** `auto` only: start the countdown on mount, as when Jody has just queued the action. */
  autoStart?: boolean;
  /** Controlled end time (epoch ms, same clock) of a running countdown. `null` means none is running. */
  until?: number | null;
  /** Called when a countdown starts or is cancelled (with the end time or `null`). */
  onUntilChange?: (until: number | null) => void;
  /** Text overrides. */
  labels?: Partial<ChatLabels>;
}

/** The approval row under a drafted action, shaped by autonomy: Ask first, Just do it with a 5 second undo, Suggest only. */
export function SendRow({
  mode,
  label,
  disabled,
  onSend,
  onUndo,
  onEdit,
  onSkip,
  onSaveAsNote,
  onCopy,
  extra,
  undoMs = UNDO_MS,
  clock = systemClock,
  autoStart,
  until: untilProp,
  onUntilChange,
  labels,
  className,
  ...rest
}: SendRowProps) {
  const L = mergeLabels(labels);
  const controlled = untilProp !== undefined;
  const [inner, setInner] = useState<number | null>(() => (autoStart && mode === 'auto' ? clock.now() + undoMs : null));
  const until = controlled ? untilProp : inner;
  const [, tick] = useState(0);
  const fired = useRef<number | null>(null);
  const latest = useRef({ onSend, onUntilChange, controlled });
  latest.current = { onSend, onUntilChange, controlled };

  const setUntil = (u: number | null) => {
    if (!controlled) setInner(u);
    onUntilChange?.(u);
  };

  // A mode change cancels a running countdown.
  const prevMode = useRef(mode);
  useEffect(() => {
    if (prevMode.current !== mode) {
      prevMode.current = mode;
      if (until != null) setUntil(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const counting = mode === 'auto' && until != null;

  useEffect(() => {
    if (!counting) return;
    const check = () => {
      tick((n) => n + 1);
      if (until != null && clock.now() >= until && fired.current !== until) {
        fired.current = until;
        const l = latest.current;
        if (!l.controlled) setInner(null);
        l.onUntilChange?.(null);
        l.onSend?.();
      }
    };
    check();
    const h = clock.setInterval(check, 200);
    return () => clock.clearInterval(h);
  }, [counting, until, clock]);

  if (counting) {
    const left = Math.max(0, Math.ceil((until! - clock.now()) / 1000));
    const total = undoMs / 1000;
    return (
      <div
        data-jk="send-row"
        data-mode="auto"
        data-state="countdown"
        role="group"
        aria-label={L.sending(left)}
        className={cx(
          'relative flex items-center gap-2.5 overflow-hidden rounded-[10px] bg-[color:var(--acc-soft)] px-2.5 py-2',
          className,
        )}
        {...rest}
      >
        <span role="timer" className="mr-auto text-[13.5px] font-medium">
          {L.sending(left)}
        </span>
        <button
          type="button"
          data-nodrag
          className="jk-chat-mini tap focus-ring"
          onClick={() => {
            setUntil(null);
            onUndo?.();
          }}
        >
          {L.undo}
        </button>
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[3px] bg-[color:var(--acc)]"
          style={{ width: `${(left / total) * 100}%`, transition: 'width .2s linear' }}
        />
      </div>
    );
  }

  const status = mode === 'suggest' ? L.statusSuggest : mode === 'auto' ? L.statusAuto : L.statusAsk;
  return (
    <div
      data-jk="send-row"
      data-mode={mode}
      data-state="idle"
      className={cx('flex flex-wrap items-center justify-end gap-2', className)}
      {...rest}
    >
      <span className="mr-auto text-[12.5px] text-[color:var(--mute)]" title={AUTONOMY_HINT[mode]}>
        {AUTONOMY_LABEL[mode]}: {status}
      </span>
      {extra}
      {mode === 'suggest' ? (
        <>
          <button type="button" data-nodrag className="jk-chat-btn tap focus-ring" onClick={onSaveAsNote}>
            {L.saveAsNote}
          </button>
          <button type="button" data-nodrag className="jk-chat-btn tap focus-ring" data-pri="" onClick={onCopy}>
            {L.copyDraft}
          </button>
        </>
      ) : (
        <>
          {onSkip && (
            <button type="button" data-nodrag className="jk-chat-btn tap focus-ring" onClick={onSkip}>
              {L.skip}
            </button>
          )}
          {onEdit && (
            <button type="button" data-nodrag className="jk-chat-btn tap focus-ring" onClick={onEdit}>
              {L.edit}
            </button>
          )}
          <button
            type="button"
            data-nodrag
            className="jk-chat-btn tap focus-ring"
            data-pri=""
            disabled={disabled}
            onClick={() => {
              if (mode === 'auto') setUntil(clock.now() + undoMs);
              else onSend?.();
            }}
          >
            {label ?? L.approve}
          </button>
        </>
      )}
    </div>
  );
}
