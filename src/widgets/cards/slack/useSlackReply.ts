import { useCallback, useEffect, useRef, useState } from 'react';
import type { ConnectorRow } from '../connectorPresets';
import type { SlackLabels } from './labels';
import { useTypedText } from './useTypedText';

/** What `onDraft` may hand back: the whole text, or chunks to append as they arrive. */
export type SlackDraftResult = string | void | AsyncIterable<string>;

/** Third argument of `onDraft`. */
export interface SlackDraftContext {
  /** Aborted when the thread closes or the card goes away. Pass it to the request. */
  signal: AbortSignal;
  /** Stream alternative to returning: call with the whole text so far each time it grows. */
  onText: (textSoFar: string) => void;
}

/** Reply handlers of the Slack card, passed to its rows. */
export interface SlackReplyHandlers {
  /**
   * Draft or polish a reply (`current` is what the box holds). Resolve with the text, or return an async iterable of
   * chunks, or call `ctx.onText` with the text so far; the draft then types itself into the box and the box becomes
   * editable. A two-argument function that resolves with a string keeps working. Nothing is fetched by the kit.
   */
  onDraft?: (
    row: ConnectorRow,
    current: string,
    ctx: SlackDraftContext,
  ) => Promise<SlackDraftResult> | SlackDraftResult;
  /** Send the reply as the user. Resolve when Slack took it. */
  onSend?: (row: ConnectorRow, text: string) => Promise<void> | void;
}

type ReplyState = null | 'drafting' | 'sending' | 'sent';

/** How long the sent message stays in the thread before it closes, ms. */
export const SENT_HOLD_MS = 2200;

/** State and actions of one Slack thread reply: open, text, Jody's streamed draft, send. */
export function useSlackReply(row: ConnectorRow, h: SlackReplyHandlers, labels: Required<SlackLabels>) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [stream, setStream] = useState('');
  const [typing, setTyping] = useState(false);
  const [state, setState] = useState<ReplyState>(null);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState<{ text: string; at: number } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const typed = useTypedText(stream, typing);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      abort.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (open) box.current?.focus();
  }, [open]);
  // Once the typing has caught up with Jody's finished draft, the box is yours, cursor at the end.
  useEffect(() => {
    if (state === null && typing && typed.done) {
      if (stream) setText(stream);
      setStream('');
      setTyping(false);
    }
  }, [state, stream, typed.done, typing]);
  const wasTyping = useRef(false);
  useEffect(() => {
    if (wasTyping.current && !typing) {
      const el = box.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }
    wasTyping.current = typing;
  }, [typing]);
  // The box grows with what is in it, as Slack's does.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.min(220, Math.max(22, el.scrollHeight))}px`;
  }, [text, open, typing]);

  const close = useCallback(() => {
    abort.current?.abort();
    clearTimeout(timer.current);
    setOpen(false);
    setTyping(false);
    setStream('');
    setSent(null);
    setState(null);
  }, []);

  const draft = async () => {
    if (state) return;
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setState('drafting');
    setErr('');
    setStream('');
    setTyping(true);
    let last = '';
    const push = (t: string) => {
      last = t;
      if (!ac.signal.aborted) setStream(t.replace(/^"/, ''));
    };
    try {
      const out = await h.onDraft?.(row, text, { signal: ac.signal, onText: push });
      let final = last;
      if (typeof out === 'string') final = out;
      else if (out && typeof out === 'object' && Symbol.asyncIterator in out) {
        let acc = '';
        for await (const chunk of out) {
          acc += chunk;
          push(acc);
        }
        final = acc;
      }
      if (ac.signal.aborted) return;
      final = final.trim().replace(/^"|"$/g, '');
      setStream(final);
      if (!final) setTyping(false);
    } catch (e) {
      if (ac.signal.aborted) return;
      setStream('');
      setTyping(false);
      setErr(e instanceof Error && e.message ? e.message : labels.draftFailed);
    } finally {
      if (!ac.signal.aborted) setState(null);
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!body || state || typing) return;
    setState('sending');
    setErr('');
    try {
      await h.onSend?.(row, body);
      setState('sent');
      setSent({ text: body, at: Date.now() });
      setText('');
      timer.current = setTimeout(close, SENT_HOLD_MS);
    } catch (e) {
      setState(null);
      setErr(e instanceof Error && e.message ? e.message : labels.sendFailed);
    }
  };

  return {
    open,
    openThread: () => setOpen(true),
    close,
    text,
    setText,
    shown: typed.shown,
    typing,
    state,
    err,
    sent,
    box,
    draft,
    send,
  };
}
