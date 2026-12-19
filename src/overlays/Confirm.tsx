import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '../primitives/Button';
import { OverlaySpinner } from './_spinner';
import { Modal } from './Modal';

/** Visible strings with English defaults. `confirmLabel` and `cancelLabel` props win over these. */
export interface ConfirmLabels {
  /** Confirm button (default `Confirm`). */
  confirm?: string;
  /** Cancel button (default `Cancel`). */
  cancel?: string;
  /** Label of the type-to-confirm field; receives the required text (default `Type DELETE to confirm`). */
  typeToConfirm?: (text: string) => string;
  /** Close button name (default `Close`). */
  close?: string;
}

export interface ConfirmProps {
  /** Shown while true. */
  open: boolean;
  /** Called on Cancel, Escape, a backdrop click and after a successful confirm. Ignored while busy. */
  onClose: () => void;
  /** Runs on confirm; may return a promise. Closes when it resolves, stays open (button re-enabled) if it throws. */
  onConfirm: () => void | Promise<unknown>;
  /** Heading. */
  title: ReactNode;
  /** Explanation under the heading, linked by `aria-describedby`. */
  body?: ReactNode;
  /** Confirm button text (default `Confirm`). */
  confirmLabel?: string;
  /** Cancel button text (default `Cancel`). */
  cancelLabel?: string;
  /** Destructive action: danger styling on the confirm button. */
  danger?: boolean;
  /** The exact text to type (case sensitive, for example `DELETE`) before confirm works. Enter submits. */
  requireText?: string;
  /** Visible strings. */
  labels?: ConfirmLabels;
}

/**
 * Confirmation dialog with an async contract: `onConfirm` may return a promise; while it runs the confirm button shows
 * a spinner and `aria-busy`, and Cancel, Escape and the backdrop are ignored. Success closes; a throw keeps it open.
 */
export function Confirm({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger,
  requireText,
  labels,
}: ConfirmProps) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const btn = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const bodyId = useId();
  const fieldId = useId();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!open) setTyped('');
  }, [open]);
  const blocked = !!requireText && typed !== requireText;
  const setBusyBoth = (v: boolean) => {
    busyRef.current = v;
    if (mounted.current) setBusy(v);
  };

  const run = async () => {
    if (blocked || busyRef.current) return;
    try {
      const r = onConfirm();
      if (r && typeof (r as Promise<unknown>).then === 'function') {
        setBusyBoth(true);
        await r;
      }
    } catch {
      setBusyBoth(false);
      return;
    }
    setBusyBoth(false);
    onClose();
  };
  const dismiss = () => {
    if (!busyRef.current) onClose();
  };
  const typeLabel = labels?.typeToConfirm ?? ((t: string) => `Type ${t} to confirm`);

  return (
    <Modal
      open={open}
      onClose={dismiss}
      title={title}
      width="max-w-md"
      initialFocus={requireText ? field : btn}
      aria-describedby={body ? bodyId : undefined}
      labels={{ close: labels?.close }}
      data-jk-confirm=""
      footer={
        <>
          <Button onClick={dismiss} disabled={busy} data-jk-part="cancel">
            {cancelLabel ?? labels?.cancel ?? 'Cancel'}
          </Button>
          <Button
            ref={btn}
            variant={danger ? 'danger' : 'primary'}
            onClick={() => void run()}
            disabled={blocked}
            aria-busy={busy || undefined}
            data-jk-part="confirm"
          >
            {busy && <OverlaySpinner />}
            {confirmLabel ?? labels?.confirm ?? 'Confirm'}
          </Button>
        </>
      }
    >
      {body && (
        <div id={bodyId} className="text-sm leading-relaxed text-ink-2">
          {body}
        </div>
      )}
      {requireText && (
        <div className={body ? 'mt-4' : undefined} data-jk-part="require-text">
          <label htmlFor={fieldId} className="mb-1.5 block text-xs font-medium text-ink-2">
            {typeLabel(requireText)}
          </label>
          <input
            id={fieldId}
            ref={field}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !blocked) {
                e.preventDefault();
                void run();
              }
            }}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            data-testid="confirm-text"
            className="ui-input focus-ring h-9 w-full rounded-control border border-line bg-paper px-3 text-sm text-ink placeholder:text-ink-4 focus:border-ink-3"
          />
        </div>
      )}
    </Modal>
  );
}
