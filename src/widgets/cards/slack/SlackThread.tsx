import { useState, type ReactNode } from 'react';
import { initialsOf } from '../../../primitives/Avatar';
import type { ConnectorRow } from '../connectorPresets';
import { SkIcon, type SlackIconName } from './icons';
import type { SlackLabels } from './labels';
import { Rich } from './Rich';
import type { useSlackReply } from './useSlackReply';

type Reply = ReturnType<typeof useSlackReply>;

const FMT: Array<SlackIconName | '|'> = [
  'bold',
  'italic',
  'strike',
  '|',
  'link',
  '|',
  'olist',
  'ulist',
  '|',
  'quote',
  '|',
  'code',
  'block',
];
const TOOLS: Array<SlackIconName | '|'> = ['aa', 'emoji', 'at', '|', 'video', 'mic', '|', 'slash'];

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Slack's look for one message: rounded-square photo, name, time, text. */
function SkMessage({ who, photo, at, text }: { who: string; photo?: string; at?: number; text?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="jk-sk-msg" data-jk-part="message">
      {photo && !failed ? (
        <img
          className="jk-sk-av"
          src={photo}
          alt=""
          width={36}
          height={36}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="jk-sk-av jk-sk-av-init" aria-hidden="true">
          {initialsOf(who)}
        </span>
      )}
      <div className="min-w-0">
        <div className="jk-sk-head">
          <b>{who}</b>
          <time>{at ? clock(at) : ''}</time>
        </div>
        <div className="jk-sk-text">
          <Rich text={text} />
        </div>
      </div>
    </div>
  );
}

/** Decoration row: aria-hidden, no handlers, nothing focusable (owner decision A1). */
function Deco({ keys, className }: { keys: Array<SlackIconName | '|'>; className: string }) {
  return (
    <div className={className} aria-hidden="true">
      {keys.map((k, i) =>
        k === '|' ? (
          <i key={i} />
        ) : (
          <span key={i}>
            <SkIcon k={k} />
          </span>
        ),
      )}
    </div>
  );
}

export interface SlackThreadProps {
  row: ConnectorRow;
  reply: Reply;
  labels: Required<SlackLabels>;
  /** Put on board and Open in Slack; they stay in the thread. */
  actions: ReactNode;
}

/** The open reply of a Slack row, in Slack's thread look: bar, the message, the message box, and the typing line. */
export function SlackThread({ row, reply: r, labels: L, actions }: SlackThreadProps) {
  const [focused, setFocused] = useState(false);
  const dm = !!row.isDm || row.where === 'DM';
  const who = row.who ?? '';
  const where = dm ? who : (row.where ?? '').startsWith('#') ? (row.where ?? '') : `#${row.where ?? ''}`;
  const canSend = !!r.text.trim() && !r.typing && !r.state;
  const polish = !!r.text.trim();
  return (
    <div className="jk-sk border-t border-[color:var(--pline)]" data-jk-part="thread" data-nodrag>
      <div className="jk-sk-bar">
        <b>{L.thread}</b>
        <span>{where}</span>
        <button
          type="button"
          className="jk-sk-x focus-ring"
          onClick={r.close}
          aria-label={L.closeThread}
          title={L.closeThread}
        >
          <SkIcon k="close" size={16} />
        </button>
      </div>
      <div className="jk-sk-acts" role="group" aria-label={L.actions}>
        {actions}
      </div>
      <SkMessage who={who} photo={row.photo} at={row.at} text={row.text} />
      {r.sent && (
        <>
          <div className="jk-sk-rule">
            <span>{L.oneReply}</span>
          </div>
          <SkMessage who={L.you} at={r.sent.at} text={r.sent.text} />
        </>
      )}
      {!r.sent && (
        <div className="jk-sk-pad">
          <div
            className="jk-sk-box"
            data-on={focused || r.typing ? 'true' : undefined}
            onClick={() => !r.typing && r.box.current?.focus()}
          >
            <Deco keys={FMT} className="jk-sk-fmt" />
            {r.typing ? (
              <div
                className="jk-sk-input jk-sk-typing"
                role="textbox"
                aria-readonly="true"
                aria-multiline="true"
                aria-busy="true"
                aria-label={L.typingBox}
              >
                <Rich text={r.shown} />
                <span className="jk-sk-caret" aria-hidden="true" />
              </div>
            ) : (
              <textarea
                ref={r.box}
                data-typing
                rows={1}
                value={r.text}
                onChange={(e) => r.setText(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Escape') r.close();
                  // As in Slack: Enter sends, Shift+Enter starts a new line.
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void r.send();
                  }
                }}
                placeholder={dm ? L.dmPlaceholder.replace('{name}', who) : L.placeholder}
                aria-label={L.boxLabel.replace('{name}', who)}
                className="jk-sk-input"
              />
            )}
            <div className="jk-sk-tools">
              <span className="jk-sk-plus" aria-hidden="true">
                <SkIcon k="plus" size={16} />
              </span>
              {TOOLS.map((k, i) =>
                k === '|' ? (
                  <i key={i} aria-hidden="true" />
                ) : (
                  <span key={i} aria-hidden="true">
                    <SkIcon k={k} />
                  </span>
                ),
              )}
              <button
                type="button"
                className="jk-sk-jody focus-ring"
                data-busy={r.state === 'drafting' ? 'true' : undefined}
                onClick={() => void r.draft()}
                disabled={!!r.state}
                title={polish ? L.polishTitle : L.draftTitle}
                aria-label={r.state === 'drafting' ? L.drafting : polish ? L.polishAria : L.draftAria}
              >
                <SkIcon k="spark" size={16} />
                {r.state === 'drafting' ? L.drafting : polish ? L.polish : L.draft}
              </button>
              <div className="jk-sk-send" data-go={canSend ? 'true' : undefined}>
                <button
                  type="button"
                  className="focus-ring"
                  onClick={() => void r.send()}
                  disabled={!canSend}
                  aria-label={L.send}
                  title={L.sendTitle}
                >
                  <SkIcon k="send" size={16} />
                </button>
                <i aria-hidden="true" />
                <span aria-hidden="true">
                  <SkIcon k="chev" size={14} />
                </span>
              </div>
            </div>
          </div>
          <div className="jk-sk-hint">
            {r.typing ? (
              <>
                <b>{L.jody}</b> {L.isTyping}
              </>
            ) : r.state === 'sending' ? (
              L.sending
            ) : (
              <span>
                <b>{L.hintEnter}</b> {L.hintSend} · <b>{L.hintShift}</b> {L.hintNewLine}
              </span>
            )}
          </div>
          {r.err && (
            <p className="jk-sk-err" role="alert">
              {r.err}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
