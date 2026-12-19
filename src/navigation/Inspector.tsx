import { forwardRef, useEffect, useId, useState, type HTMLAttributes, type ReactNode } from 'react';
import type { Item } from '../board/core/types';
import { IconX } from '../icons';
import { cx } from '../internal/cx';
import { itemRows, type InspectorRow, type ItemRowLabels } from './inspectorRows';

/** An action row at the bottom of the inspector. */
export interface InspectorAction {
  /** Stable id. */
  id: string;
  /** Row text. */
  label: string;
  /** Icon at the left (15 px). */
  icon?: ReactNode;
  /** Destructive: loss colour. */
  danger?: boolean;
  /** Called on click. */
  onSelect: () => void;
}

/** A nearby card Jody reads along with the selected one. */
export interface InspectorContextItem {
  /** Stable id passed to `onContextPick`. */
  id: string;
  /** Text of the row. */
  label: string;
}

/** Visible strings of the inspector. */
export interface InspectorLabels {
  close: string;
  clearSelection: string;
  selected: (count: number) => string;
  details: string;
  context: string;
  text: string;
  untitled: string;
}

const DEFAULT_LABELS: InspectorLabels = {
  close: 'Close',
  clearSelection: 'Clear selection',
  selected: (n) => `${n} selected`,
  details: 'Details',
  context: 'Context Jody reads with it',
  text: 'Text',
  untitled: 'Item',
};

export interface InspectorProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** The selected board item. Gives the default title and rows. */
  item?: Item | null;
  /** How many things are selected. From 2 the inspector shows a short summary and the actions. */
  selectionCount?: number;
  /** What the item is, in words ("Sticky note"). Small line above the title. */
  kind?: string;
  /** Heading. Default: `item.data.text`, `title` or `label` when they are strings. */
  title?: ReactNode;
  /** For a multiple selection: the kinds in it ("Sticky note, Text"). */
  summary?: string;
  /** The property rows. Default: `itemRows(item)`. Empty values are skipped. */
  rows?: InspectorRow[];
  /** Overrides for the default rows (`itemRows`). */
  rowLabels?: Partial<ItemRowLabels>;
  /** Clock for the default rows, in ms. */
  now?: number;
  /** Editable text of a sticky or text card. With `onTextCommit` a text area is shown. */
  text?: string;
  /** Called with the trimmed text on blur or Enter (Shift+Enter adds a line). */
  onTextCommit?: (text: string) => void;
  /** Extra controls under the text (the colour grid), above the details. */
  children?: ReactNode;
  /** Nearby cards Jody would read with it. */
  context?: InspectorContextItem[];
  /** Called with the id of a context row that was clicked (selects it). */
  onContextPick?: (id: string) => void;
  /** Actions at the bottom. */
  actions?: InspectorAction[];
  /** Called by the close button (or "clear selection" for several). */
  onClose: () => void;
  /** Visible strings. */
  labels?: Partial<InspectorLabels>;
}

const textOf = (item: Item | null | undefined): string => {
  const d = (item?.data ?? {}) as Record<string, unknown>;
  for (const k of ['text', 'title', 'label', 'url']) if (typeof d[k] === 'string' && d[k]) return d[k] as string;
  return '';
};

function TextEdit({ value, label, onCommit }: { value: string; label: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <textarea
      value={v}
      rows={3}
      aria-label={label}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v.trim() && v !== value && onCommit(v.trim())}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className="w-full resize-none rounded-[10px] border border-pline bg-panel2 px-3 py-2 text-[14px] leading-snug text-ink outline-none focus:border-acc focus-visible:border-acc"
    />
  );
}

/**
 * The details window for what is selected: its kind and name, an optional text box, property rows, the cards Jody would
 * read with it, and actions. Several selected show a count, the kinds and the actions that work on all of them.
 */
export const Inspector = forwardRef<HTMLElement, InspectorProps>(function Inspector(
  {
    item,
    selectionCount = 1,
    kind,
    title,
    summary,
    rows,
    rowLabels,
    now,
    text,
    onTextCommit,
    children,
    context,
    onContextPick,
    actions,
    onClose,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const id = useId();
  const multi = selectionCount > 1;
  const heading = title ?? (textOf(item) || kind || L.untitled);
  const list = (rows ?? (item ? itemRows(item, { now, labels: rowLabels }) : [])).filter(
    (r) => r.value !== undefined && r.value !== null && r.value !== '',
  );
  const footer =
    actions && actions.length > 0 ? (
      <div data-jk-part="actions" className="border-t border-pline p-2">
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={a.onSelect}
            className={cx(
              'focus-ring flex min-h-[34px] w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[13.5px] hover:bg-panel2',
              a.danger && 'text-danger',
            )}
          >
            {a.icon && (
              <span
                aria-hidden="true"
                className={cx('grid h-[15px] w-[15px] place-items-center', !a.danger && 'text-mute')}
              >
                {a.icon}
              </span>
            )}
            {a.label}
          </button>
        ))}
      </div>
    ) : null;
  const shell = 'jk-panel flex w-[320px] max-w-full flex-col overflow-hidden rounded-[20px] text-ink';
  if (multi) {
    return (
      <section
        ref={ref}
        aria-labelledby={`${id}-title`}
        data-jk="inspector"
        data-multi="true"
        className={cx(shell, className)}
        {...rest}
      >
        <header className="flex min-h-[56px] items-center gap-2 border-b border-pline px-4 py-3">
          <b id={`${id}-title`} className="text-[15px]">
            {L.selected(selectionCount)}
          </b>
          <button
            type="button"
            onClick={onClose}
            aria-label={L.clearSelection}
            className="tap focus-ring ml-auto grid h-8 w-8 place-items-center rounded-[8px] hover:bg-panel2"
          >
            <IconX size={16} />
          </button>
        </header>
        {summary && <div className="px-4 py-2 text-[13px] text-mute">{summary}</div>}
        {footer}
      </section>
    );
  }
  return (
    <section ref={ref} aria-labelledby={`${id}-title`} data-jk="inspector" className={cx(shell, className)} {...rest}>
      <header className="flex min-h-[56px] items-start gap-2 border-b border-pline px-4 py-3">
        <div className="min-w-0 flex-1">
          {kind && <div className="text-[12px] font-medium text-mute">{kind}</div>}
          <h2 id={`${id}-title`} className="m-0 mt-0.5 line-clamp-2 text-[15.5px] font-semibold leading-snug">
            {heading}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={L.close}
          className="tap focus-ring -mr-1 grid h-8 w-8 flex-none place-items-center rounded-[8px] hover:bg-panel2"
        >
          <IconX size={16} />
        </button>
      </header>
      <div data-scroll="" className="min-h-0 flex-1 overflow-auto px-4 py-3">
        {onTextCommit && <TextEdit value={text ?? textOf(item)} label={L.text} onCommit={onTextCommit} />}
        {children && <div className={onTextCommit ? 'mt-3' : undefined}>{children}</div>}
        {list.length > 0 && (
          <>
            <h3 className="mb-0.5 mt-4 text-[12px] font-semibold text-mute">{L.details}</h3>
            <dl className="m-0 divide-y divide-pline">
              {list.map((r) => (
                <div key={r.label} className="grid grid-cols-[92px_1fr] items-baseline gap-2 py-1.5 text-[13px]">
                  <dt className="text-mute">{r.label}</dt>
                  <dd className="m-0 min-w-0 break-words">{r.value}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {context && context.length > 0 && (
          <>
            <h3 className="mb-1 mt-4 text-[12px] font-semibold text-mute">{L.context}</h3>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {context.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onContextPick?.(c.id)}
                    className="focus-ring w-full truncate rounded-[8px] bg-panel2 px-2.5 py-1.5 text-left text-[13px] hover:underline"
                  >
                    {c.label}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {footer}
    </section>
  );
});
