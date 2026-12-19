import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ChevronDown, MoreHorizontal, Mic, Plus, Sparkles, Square, Type } from 'lucide-react';
import { cx } from '../../internal/cx';
import { Menu } from '../../overlays/Menu';
import type { ItemApi } from '../../board/core/types';
import { StreamingCaret } from '../../primitives/StreamingCaret';
import { chipNode, paint, relabel, serialize } from './promptEditor';
import { fill, tokenOf, type PromptVar } from './vars';
import type { PromptItem, VarDisplay } from './types';

/** What a run returns: chunks of the answer, or nothing when the app writes `data.answer` itself. */
export type PromptRunResult = AsyncIterable<string> | Promise<void> | void;

/** A model the box can run on. */
export interface PromptModel {
  id: string;
  label: string;
}

/** Visible strings of a Text box, with English defaults. */
export interface PromptNodeLabels {
  /** Card title when `data.title` is empty (default `Text`). */
  title?: string;
  /** Editor placeholder (default `Write here. Draw lines into this card to use other cards as variables.`). */
  placeholder?: string;
  /** Run button and menu row (default `Ask Jody`). */
  ask?: string;
  /** Stop button while running (default `Stop`). */
  stop?: string;
  /** More button (default `More`). */
  more?: string;
  /** Menu row that empties the text (default `Clear`). */
  clear?: string;
  /** Menu row that removes the card (default `Delete`). */
  remove?: string;
  /** Add variable button (default `Add variable`). */
  addVariable?: string;
  /** Text in the add variable menu when there are none. */
  noVariables?: string;
  /** Tag on a variable already in the text (default `in text`). */
  inText?: string;
  /** Label before the display select (default `Display`). */
  display?: string;
  /** Display options. */
  displayOptions?: Record<VarDisplay, string>;
  /** Dictate button (default `Dictate`). */
  dictate?: string;
  /** Stop dictating button (default `Stop dictating`). */
  stopDictating?: string;
  /** Model button name (default `Model`). */
  model?: string;
  /** Output port name (default `Connect the text`). */
  connect?: string;
  /** Output port hint. */
  connectHint?: string;
  /** Answer area name (default `Answer`). */
  answer?: string;
  /** Shown in the answer area before the first chunk (default `Thinking…`). */
  thinking?: string;
  /** Retry link in the error state (default `Try again`). */
  retry?: string;
  /** Error text when the run fails without a message (default `Something went wrong.`). */
  failed?: string;
}

const LABELS: Required<PromptNodeLabels> = {
  title: 'Text',
  placeholder: 'Write here. Draw lines into this card to use other cards as variables.',
  ask: 'Ask Jody',
  stop: 'Stop',
  more: 'More',
  clear: 'Clear',
  remove: 'Delete',
  addVariable: 'Add variable',
  noVariables: 'Draw a line into this card from another card (its round port on the right). Each line is a variable.',
  inText: 'in text',
  display: 'Display',
  displayOptions: { both: 'Source + Value', source: 'Source', value: 'Value' },
  dictate: 'Dictate',
  stopDictating: 'Stop dictating',
  model: 'Model',
  connect: 'Connect the text',
  connectHint: 'Drag to another card to use this text there, or to the board for the answer',
  answer: 'Answer',
  thinking: 'Thinking…',
  retry: 'Try again',
  failed: 'Something went wrong.',
};

export interface PromptNodeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onChange'> {
  /** The board item. `item.data.text` holds the stored text with `{{var:<edge id>}}` chips. */
  item: PromptItem;
  /** The item's board API: `update` commits the text; `selected` draws the accent border; `remove` backs the Delete row. */
  api: Pick<ItemApi<PromptItem>, 'selected' | 'update'> & Partial<ItemApi<PromptItem>>;
  /** The variables (one per line into the box) with their current values. The app computes them (`varsOf`, `valueOf`). */
  vars?: readonly PromptVar[];
  /** Models to pick from; shows the model button in the header. */
  models?: readonly PromptModel[];
  /** Picked a model; the app stores it in `data.model`. */
  onModelChange?: (id: string) => void;
  /**
   * Runs the box: `prompt` is the text with every chip filled in, `vars` the values used. Return an async iterable of
   * chunks to stream the answer here, or write `data.answer`, `data.running` and `data.error` yourself. Without it the
   * ask button is disabled. Nothing is fetched by the kit.
   */
  onRun?: (prompt: string, vars: PromptVar[], signal: AbortSignal) => PromptRunResult;
  /** Called with each streamed chunk and the answer so far. */
  onChunk?: (chunk: string, answer: string) => void;
  /** Called when a run ends with the full answer, or the error. */
  onDone?: (result: { answer: string; error?: string; aborted?: boolean }) => void;
  /** Press on the output port; start the arrow drag here. Without it the port is drawn but does nothing. */
  onConnectStart?: (e: ReactPointerEvent<HTMLSpanElement>, item: PromptItem) => void;
  /** Dictate button handler. Without it the microphone is hidden. */
  onDictate?: () => void;
  /** True while dictation listens. */
  dictating?: boolean;
  /** Visible strings. */
  labels?: PromptNodeLabels;
}

type RunView = { answer: string; running: boolean; error?: string };

/** The Text box: write a prompt with variable chips, ask a model, see the streamed answer. */
export const PromptNode = forwardRef<HTMLDivElement, PromptNodeProps>(function PromptNode(
  {
    item,
    api,
    vars = [],
    models,
    onModelChange,
    onRun,
    onChunk,
    onDone,
    onConnectStart,
    onDictate,
    dictating = false,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const L = { ...LABELS, ...labels, displayOptions: { ...LABELS.displayOptions, ...labels?.displayOptions } };
  const d = item.data;
  const mode: VarDisplay = d.varDisplay || 'both';
  const ed = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const abort = useRef<AbortController | null>(null);
  const [focused, setFocused] = useState(false);
  // a run started here shows its own stream; otherwise the item's data decides
  const [local, setLocal] = useState<RunView | null>(null);
  const view: RunView = local ?? { answer: d.answer ?? '', running: !!d.running, error: d.error };
  useEffect(() => setLocal(null), [d.answer, d.running, d.error]);
  useEffect(() => () => abort.current?.abort(), []);

  const byEdge = useMemo(() => Object.fromEntries(vars.map((v) => [v.edge, v])) as Record<string, PromptVar>, [vars]);
  const varKey = vars.map((v) => `${v.edge}\u0001${v.n}\u0001${v.value}`).join('\u0002');
  const text = d.text || '';

  // draw the text with its chips; while you type only the chip labels change under you
  useLayoutEffect(() => {
    const el = ed.current;
    if (!el) return;
    if (!focused) paint(el, text, byEdge, mode);
    else relabel(el, byEdge, mode);
  }, [text, varKey, mode, focused]); // eslint-disable-line react-hooks/exhaustive-deps

  const read = () => (ed.current ? serialize(ed.current) : text);
  const commit = () => {
    const t = read();
    if (t !== text) api.update({ text: t });
  };
  const keepRange = () => {
    const sel = window.getSelection();
    if (sel?.rangeCount && ed.current?.contains(sel.anchorNode)) range.current = sel.getRangeAt(0).cloneRange();
  };
  /** Puts a variable's chip where the caret was (or at the end). */
  const insertVar = (edge: string) => {
    const el = ed.current;
    if (!el) return;
    const node = chipNode(document, edge, byEdge[edge], mode);
    const space = document.createTextNode(' ');
    const r = range.current && el.contains(range.current.startContainer) ? range.current : null;
    if (r) {
      r.deleteContents();
      r.insertNode(space);
      r.insertNode(node);
    } else el.append(node, space);
    api.update({ text: serialize(el) });
  };

  const run = async () => {
    const prompt = read();
    if (prompt !== text) api.update({ text: prompt });
    if (!onRun || view.running || !prompt.trim()) return;
    const ctrl = new AbortController();
    abort.current = ctrl;
    let acc = '';
    setLocal({ answer: '', running: true });
    api.update({ running: true, error: undefined });
    let error: string | undefined;
    try {
      const used = vars.filter((v) => prompt.includes(tokenOf(v.edge)));
      const res = onRun(fill(prompt, vars), used, ctrl.signal);
      if (res && typeof res === 'object' && Symbol.asyncIterator in res) {
        for await (const chunk of res as AsyncIterable<string>) {
          if (ctrl.signal.aborted) break;
          acc += chunk;
          setLocal({ answer: acc, running: true });
          onChunk?.(chunk, acc);
        }
      } else await res;
    } catch (e) {
      if (!ctrl.signal.aborted) error = (e instanceof Error && e.message) || L.failed;
    }
    const aborted = ctrl.signal.aborted;
    if (abort.current === ctrl) abort.current = null;
    // a run that streamed nothing and wrote nothing itself keeps what the app put in data
    setLocal({ answer: acc || (aborted ? '' : view.answer), running: false, error });
    api.update({ ...(acc ? { answer: acc } : {}), running: false, error });
    onDone?.({ answer: acc, ...(error ? { error } : {}), ...(aborted ? { aborted } : {}) });
  };

  const ask = (
    <button
      type="button"
      data-nodrag
      onClick={() => (view.running ? abort.current?.abort() : void run())}
      disabled={view.running ? !abort.current : !onRun || !text.trim()}
      className={`focus-ring grid h-9 w-9 place-items-center rounded-full text-[color:var(--acc-ink)] hover:bg-[color:var(--acc-soft)] disabled:opacity-35 ${vars.length ? '' : 'ml-auto'}`}
      aria-label={view.running ? L.stop : L.ask}
      title={view.running ? L.stop : `${L.ask} (⌘ Enter)`}
    >
      {view.running ? <Square size={14} fill="currentColor" /> : <Sparkles size={18} />}
    </button>
  );
  const unused = new Set(vars.filter((v) => !text.includes(tokenOf(v.edge))).map((v) => v.edge));
  const model = models?.find((m) => m.id === d.model) ?? models?.[0];
  const showAnswer = view.running || !!view.answer || !!view.error;

  return (
    <div
      ref={ref}
      data-jk="prompt-node"
      data-selected={api.selected ? '' : undefined}
      data-running={view.running ? '' : undefined}
      className={cx('jk-prompt', className)}
      {...rest}
    >
      <div data-jk-part="header" className="flex h-[54px] shrink-0 cursor-grab items-center gap-2.5 px-4">
        <Type size={19} strokeWidth={1.6} className="text-ink-2" />
        <b className="text-[15px] font-semibold">{d.title && d.title !== 'Prompt' ? d.title : L.title}</b>
        {models && model && (
          <Menu
            aria-label={L.model}
            placement="bottom-start"
            items={models.map((m) => ({
              type: 'radio' as const,
              id: m.id,
              label: m.label,
              checked: m.id === model.id,
              onSelect: () => onModelChange?.(m.id),
            }))}
            trigger={({ open: _o, ...p }) => (
              <button
                type="button"
                data-nodrag
                {...p}
                data-jk-part="model"
                className="focus-ring flex h-7 min-w-0 items-center gap-1 rounded-full bg-[color:var(--panel2)] px-2.5 text-[12.5px] font-medium text-[color:var(--mute)] hover:text-ink"
              >
                <span className="truncate">{model.label}</span>
                <ChevronDown size={13} />
              </button>
            )}
          />
        )}
        <div className="relative ml-auto">
          <Menu
            aria-label={L.more}
            items={[
              {
                label: L.ask,
                kbd: '⌘ Enter',
                disabled: !onRun || view.running || !text.trim(),
                onSelect: () => void run(),
              },
              { label: L.clear, onSelect: () => api.update({ text: '' }) },
              api.remove && { label: L.remove, danger: true, onSelect: () => api.remove?.() },
            ]}
            trigger={({ open: _o, ...p }) => (
              <button
                type="button"
                data-nodrag
                {...p}
                aria-label={L.more}
                className="focus-ring grid h-8 w-8 place-items-center rounded-[9px] text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink"
              >
                <MoreHorizontal size={17} />
              </button>
            )}
          />
        </div>
      </div>
      <div
        data-jk-part="editor"
        className="relative mx-3 min-h-0 flex-1 overflow-y-auto rounded-[14px] bg-[color:var(--panel2)]"
      >
        <div
          ref={ed}
          data-nodrag
          contentEditable="plaintext-only"
          suppressContentEditableWarning
          role="textbox"
          tabIndex={0}
          aria-multiline="true"
          aria-label={d.title && d.title !== 'Prompt' ? d.title : L.title}
          data-placeholder={L.placeholder}
          className="jk-textbox min-h-full cursor-text whitespace-pre-wrap break-words px-4 py-3.5 text-[15px] leading-[1.7] outline-none"
          onFocus={() => setFocused(true)}
          onBlur={() => {
            keepRange();
            commit();
            setFocused(false);
          }}
          onKeyUp={keepRange}
          onMouseUp={keepRange}
          onInput={() => {
            const el = ed.current;
            if (el && !el.textContent && !el.querySelector('[data-var]')) el.replaceChildren();
          }}
          onKeyDown={(e) => {
            e.stopPropagation(); // the board's shortcuts stay out of the text
            if (e.key === 'Escape') e.currentTarget.blur();
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void run();
            }
          }}
          onPaste={(e) => e.stopPropagation()}
        />
      </div>
      {showAnswer && (
        <div
          data-jk-part="answer"
          className="jk-prompt-answer"
          data-error={view.error ? '' : undefined}
          role={view.error ? 'alert' : 'region'}
          aria-label={L.answer}
          aria-live={view.error ? undefined : 'polite'}
          aria-busy={view.running}
        >
          {view.error ? (
            <>
              {view.error}{' '}
              {onRun && (
                <button
                  type="button"
                  data-nodrag
                  className="focus-ring underline underline-offset-2"
                  onClick={() => void run()}
                >
                  {L.retry}
                </button>
              )}
            </>
          ) : (
            <>
              {view.answer || (view.running ? <span className="text-[color:var(--mute)]">{L.thinking}</span> : null)}
              {view.running && <StreamingCaret className="ml-0.5" />}
            </>
          )}
        </div>
      )}
      <div data-jk-part="footer" className="flex h-[56px] shrink-0 items-center gap-1.5 px-3">
        <Menu
          aria-label={L.addVariable}
          placement="top-start"
          menuClassName="w-[280px]"
          items={
            vars.length
              ? vars.map((v) => ({
                  id: v.edge,
                  label: (
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="jk-var shrink-0">Variable {v.n}</span>
                      <span className="min-w-0 truncate text-[13px] text-[color:var(--mute)]">
                        {v.value || 'empty'}
                      </span>
                      {!unused.has(v.edge) && (
                        <span className="ml-auto text-[11.5px] text-[color:var(--mute)]">{L.inText}</span>
                      )}
                    </span>
                  ),
                  text: `Variable ${v.n}`,
                  onSelect: () => insertVar(v.edge),
                }))
              : [
                  {
                    id: 'none',
                    label: (
                      <span className="whitespace-normal text-[13px] text-[color:var(--mute)]">{L.noVariables}</span>
                    ),
                    disabled: true,
                  },
                ]
          }
          trigger={({ open: _o, ...p }) => (
            <button
              type="button"
              data-nodrag
              {...p}
              onMouseDown={keepRange}
              className="focus-ring flex h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[14px] font-medium hover:bg-[color:var(--panel2)]"
            >
              <Plus size={17} /> {L.addVariable}
            </button>
          )}
        />
        {vars.length > 0 && (
          <div className="ml-auto flex items-center gap-2">
            <span className="text-[13px] text-[color:var(--mute)]">{L.display}</span>
            <Menu
              aria-label={L.display}
              placement="top-end"
              items={(['both', 'source', 'value'] as const).map((k) => ({
                type: 'radio' as const,
                id: k,
                label: L.displayOptions[k],
                checked: k === mode,
                onSelect: () => api.update({ varDisplay: k }),
              }))}
              trigger={({ open: _o, ...p }) => (
                <button
                  type="button"
                  data-nodrag
                  {...p}
                  className="focus-ring flex h-9 items-center gap-2 rounded-[10px] border border-[color:var(--pline)] px-2.5 text-[13.5px]"
                >
                  {L.displayOptions[mode]} <ChevronDown size={14} />
                </button>
              )}
            />
          </div>
        )}
        {ask}
        {onDictate && (
          <button
            type="button"
            data-nodrag
            onClick={onDictate}
            className={`focus-ring grid h-9 w-9 place-items-center rounded-full ${dictating ? 'bg-[color:var(--acc)] text-white' : 'text-ink-2 hover:bg-[color:var(--panel2)]'}`}
            aria-label={dictating ? L.stopDictating : L.dictate}
            aria-pressed={dictating}
            title={dictating ? L.stop : L.dictate}
          >
            {dictating ? <Square size={13} fill="currentColor" /> : <Mic size={18} />}
          </button>
        )}
      </div>
      {/* ports: lines come in on the left, go out on the right */}
      <span data-jk-part="port-in" data-side="in" className="jk-prompt-port" aria-hidden>
        <i data-filled={vars.length ? '' : undefined} />
      </span>
      <span
        data-jk-part="port-out"
        data-side="out"
        data-nodrag
        data-port
        role="button"
        tabIndex={-1}
        aria-label={L.connect}
        title={L.connectHint}
        onPointerDown={(e) => onConnectStart?.(e, item)}
        className="jk-prompt-port"
      >
        <i />
      </span>
    </div>
  );
});
