import {
  forwardRef,
  useRef,
  useState,
  type FormEvent,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { ArrowUp, Square } from 'lucide-react';
import { IconDots, IconMic, IconPlus, IconRecord, IconRecordStop, IconX } from '../icons';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { Menu, Tooltip, type MenuEntry } from '../overlays';
import { useBreakpoint, type Breakpoint } from './breakpoint';

/** One button of the tool dock. */
export interface DockTool {
  /** Stable id passed to `onToolSelect`. */
  id: string;
  /** Accessible name and tooltip. */
  label: string;
  /** The icon element (or a colour swatch for the sticky note). */
  icon: ReactNode;
  /** Shortcut shown in the tooltip, for example `V` or `⇧S`. */
  keys?: string;
  /** `tool` keeps a pressed state while it is the active tool; `action` just runs. Default `tool`. */
  kind?: 'tool' | 'action';
}

/** Whether the microphone is idle, listening, or Jody is working on what was said. */
export type DockStatus = 'idle' | 'listening' | 'thinking';

/** What the add button gives the gallery to anchor and open itself. */
export interface DockGalleryApi {
  /** True while the gallery is open. */
  open: boolean;
  /** Opens or closes it. */
  setOpen: (open: boolean) => void;
  /** The add button, to anchor the gallery to. */
  anchorRef: RefObject<HTMLElement | null>;
}

/** Visible strings of the dock. */
export interface DockLabels {
  dock: string;
  tools: string;
  add: string;
  more: string;
  prompt: string;
  placeholder: string;
  placeholderContext: string;
  listening: string;
  thinking: string;
  send: string;
  clearContext: string;
  talk: string;
  stopTalking: string;
  record: string;
  stopRecording: string;
}

const DEFAULT_LABELS: DockLabels = {
  dock: 'Jody bar',
  tools: 'Board tools',
  add: 'Add to board',
  more: 'More tools',
  prompt: 'Tell Jody what you need',
  placeholder: 'Tell Jody what you need…',
  placeholderContext: 'What about it?',
  listening: 'Listening…',
  thinking: 'Jody is on it…',
  send: 'Send to Jody',
  clearContext: 'Clear the item you are asking about',
  talk: 'Talk to Jody',
  stopTalking: 'Stop',
  record: 'Record your screen',
  stopRecording: 'Stop recording',
};

export interface DockProps extends Omit<HTMLAttributes<HTMLElement>, 'onSubmit' | 'children'> {
  /** The tools, left to right (select, pan, draw, sticky, section). */
  tools: DockTool[];
  /** Id of the active tool. */
  activeTool?: string;
  /** Called with the id of a tool or action that was pressed. */
  onToolSelect: (id: string) => void;
  /** Draws the add button and the gallery it opens. Without it there is no add button. */
  renderGallery?: (api: DockGalleryApi) => ReactNode;
  /** Controlled open state of the gallery. */
  addOpen?: boolean;
  /** Called with every requested change of the gallery. */
  onAddOpenChange?: (open: boolean) => void;
  /** Hide the tools and keep only the prompt (the old Planning page has none). */
  hideTools?: boolean;
  /** Controlled prompt text. */
  value?: string;
  /** Initial text when uncontrolled. */
  defaultValue?: string;
  /** Called with the text on every change. */
  onValueChange?: (value: string) => void;
  /** Called with the trimmed text when it is sent. Empty text is not sent. */
  onSubmit: (text: string) => void;
  /** The item the next question is about: a chip before the input. */
  context?: { label: string } | null;
  /** Called by the context chip (clear it). */
  onClearContext?: () => void;
  /** Idle, listening, or thinking. Changes the placeholder and the mic button. */
  status?: DockStatus;
  /** Called by the microphone button. Without it there is no microphone. */
  onMic?: () => void;
  /** Called by the record button. Without it there is no record button. */
  onRecord?: () => void;
  /** True while recording: the red stop square. */
  recording?: boolean;
  /** Ref to the text field (for a focus shortcut). */
  inputRef?: Ref<HTMLInputElement>;
  /** Show a slash hint while the field is empty and unfocused. Default `/`. Pass an empty string to hide it. */
  hint?: string;
  /** Force a layout class instead of the shell's. */
  breakpoint?: Breakpoint;
  /** Visible strings. */
  labels?: Partial<DockLabels>;
}

const TOOL_BASE = 'tap focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-[11px] touch:h-11 touch:w-11';
const toolClass = (on: boolean) =>
  cx(TOOL_BASE, on ? 'bg-panel2 text-ink shadow-[inset_0_0_0_1px_var(--pline)]' : 'text-mute hover:text-ink');

/**
 * The bottom bar: board tools, the add button with its gallery, the prompt, send, microphone and record. Tools beyond the
 * first two fold into a More menu on a phone, where the bar spans the width above the safe area. It owns no board state:
 * every press is a callback.
 */
export const Dock = forwardRef<HTMLElement, DockProps>(function Dock(
  {
    tools,
    activeTool,
    onToolSelect,
    renderGallery,
    addOpen,
    onAddOpenChange,
    hideTools,
    value,
    defaultValue = '',
    onValueChange,
    onSubmit,
    context,
    onClearContext,
    status = 'idle',
    onMic,
    onRecord,
    recording,
    inputRef,
    hint = '/',
    breakpoint,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const bp = useBreakpoint(breakpoint);
  const phone = bp === 'phone';
  const [text, setText] = useControllable<string>({ value, defaultValue, onChange: onValueChange });
  const [open, setOpen] = useControllable<boolean>({ value: addOpen, defaultValue: false, onChange: onAddOpenChange });
  const [focused, setFocused] = useState(false);
  const addRef = useRef<HTMLButtonElement | null>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const fieldRef = useMergedRefs<HTMLInputElement>(field, inputRef);

  const listening = status === 'listening';
  const visible = phone ? tools.slice(0, 2) : tools;
  const folded = phone ? tools.slice(2) : [];
  const placeholder = listening
    ? L.listening
    : status === 'thinking'
      ? L.thinking
      : context
        ? L.placeholderContext
        : L.placeholder;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = text.trim();
    if (!v) return;
    onSubmit(v);
    setText('');
  };

  const tip = (t: DockTool) => (t.keys ? `${t.label} (${t.keys})` : t.label);
  const toolButton = (t: DockTool) => {
    const pressed = (t.kind ?? 'tool') === 'tool' ? activeTool === t.id : undefined;
    return (
      <Tooltip key={t.id} content={tip(t)} placement="top">
        <button
          type="button"
          onClick={() => onToolSelect(t.id)}
          aria-label={t.label}
          aria-pressed={pressed}
          aria-keyshortcuts={t.keys}
          data-tool={t.id}
          className={toolClass(!!pressed)}
        >
          {t.icon}
        </button>
      </Tooltip>
    );
  };
  const moreEntries: MenuEntry[] = folded.map((t) => ({
    id: t.id,
    label: t.label,
    icon: t.icon,
    kbd: t.keys,
    onSelect: () => onToolSelect(t.id),
  }));

  return (
    <section
      ref={ref}
      aria-label={L.dock}
      data-jk="dock"
      data-breakpoint={bp}
      data-dock=""
      className={cx(
        'jk-panel pointer-events-auto flex w-full items-center gap-2.5 p-2',
        // phone: tools and mic on the first row, the prompt on its own full-width row (next to the tools its
        // placeholder was cut to a few letters)
        phone
          ? 'm-safe-b-sm flex-wrap rounded-b-none rounded-t-[24px] border-x-0 border-b-0'
          : 'min-w-[440px] max-w-[980px] rounded-[24px]',
        className,
      )}
      {...rest}
    >
      {!hideTools && (visible.length > 0 || renderGallery || folded.length > 0) && (
        <div
          role="toolbar"
          aria-label={L.tools}
          className={cx('relative flex shrink-0 items-center gap-0.5', !phone && 'border-r border-pline pr-2')}
        >
          {visible.map(toolButton)}
          {folded.length > 0 && (
            <Menu
              items={moreEntries}
              placement="top-start"
              title={L.more}
              aria-label={L.more}
              trigger={({ open: _o, ...p }) => (
                <button {...p} type="button" aria-label={L.more} className={toolClass(false)}>
                  <IconDots size={20} />
                </button>
              )}
            />
          )}
          {renderGallery && (
            <>
              <Tooltip content={L.add} placement="top">
                <button
                  ref={addRef}
                  type="button"
                  onClick={() => setOpen(!open)}
                  aria-label={L.add}
                  aria-expanded={open}
                  aria-haspopup="dialog"
                  data-tool="add"
                  className={toolClass(open)}
                >
                  <IconPlus size={20} />
                </button>
              </Tooltip>
              {renderGallery({ open, setOpen, anchorRef: addRef })}
            </>
          )}
        </div>
      )}
      <form
        onSubmit={submit}
        className={cx(
          'flex min-w-0 flex-1 items-center gap-1.5 rounded-[16px] border border-pline bg-panel2 py-1 pl-3.5 pr-1',
          phone && 'order-last basis-full',
        )}
      >
        {context && (
          <button
            type="button"
            onClick={onClearContext}
            title="Asking about this item. Click to clear."
            aria-label={`${L.clearContext}: ${context.label}`}
            className="focus-ring flex max-w-[140px] shrink-0 items-center gap-1 rounded-md bg-jody-soft px-1.5 py-0.5 text-[12px] font-medium text-jody-ink"
          >
            <span className="truncate">{context.label}</span>
            <IconX size={11} className="shrink-0" />
          </button>
        )}
        {listening && (
          <span aria-hidden="true" className="flex h-4 items-center gap-[2.5px]">
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className="anim-wave block h-4 w-[3px] rounded-full bg-loss"
                style={{ animationDuration: `${0.7 + i * 0.13}s`, animationDelay: `${i * 0.08}s` }}
              />
            ))}
          </span>
        )}
        <input
          ref={fieldRef}
          data-prompt=""
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.blur();
          }}
          placeholder={placeholder}
          aria-label={L.prompt}
          autoComplete="off"
          spellCheck={false}
          className="ui-input min-h-[40px] min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-mute focus-visible:outline-none"
        />
        {!focused && !text && !listening && hint && !phone && (
          <span aria-hidden="true" className="kbd mr-1">
            {hint}
          </span>
        )}
        <button
          type="submit"
          aria-label={L.send}
          className="tap focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-inkp text-panel"
        >
          <ArrowUp size={17} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </form>
      {onMic && (
        <button
          type="button"
          onClick={onMic}
          aria-label={listening ? L.stopTalking : L.talk}
          aria-pressed={listening}
          title={`${L.talk} (M)`}
          className={cx(
            'tap focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full transition',
            phone && 'ml-auto',
            listening ? 'anim-mic-live bg-loss text-white' : 'text-ink hover:bg-panel2',
          )}
        >
          {listening ? (
            <Square size={16} fill="currentColor" aria-hidden="true" />
          ) : (
            <IconMic size={21} strokeWidth={1.9} />
          )}
        </button>
      )}
      {onRecord && !phone && (
        <button
          type="button"
          onClick={onRecord}
          aria-label={recording ? L.stopRecording : L.record}
          aria-pressed={!!recording}
          title={recording ? `${L.stopRecording} (⇧R)` : `${L.record} (⇧R)`}
          className={cx(
            'tap focus-ring -ml-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-full transition',
            recording ? 'bg-loss/10' : 'hover:bg-panel2',
          )}
        >
          {recording ? <IconRecordStop size={23} /> : <IconRecord size={23} />}
        </button>
      )}
    </section>
  );
});
