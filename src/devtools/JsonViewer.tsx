import { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { cx } from '../internal/cx';
import { Button } from '../primitives/Button';
import { buildJsonTree, pathsToDepth, summarize, toJsonText, type BuildOptions, type JsonNode } from './jsonTree';

export interface JsonViewerProps {
  /** Any value: board state, settings, an event. Cycles, functions, Maps and Sets are handled. */
  value: unknown;
  /** Accessible name of the viewer. */
  label?: string;
  /** Levels open at first (the root counts as level 0). Default 1. */
  defaultDepth?: number;
  /** Limits for large values (children per node, string length, depth). */
  limits?: BuildOptions;
  /** Shows Expand all, Collapse all and Copy buttons. Default true. */
  toolbar?: boolean;
  /** Called with the JSON text when Copy is pressed. The app decides how to copy it. */
  onCopy?: (json: string) => void;
  /** Text shown for `undefined` at the root. */
  emptyText?: string;
  /** Visible strings. */
  labels?: { expandAll?: string; collapseAll?: string; copy?: string; more?: (n: number) => string };
  /** Extra classes on the root. */
  className?: string;
}

const KIND_CLASS: Partial<Record<JsonNode['kind'], string>> = {
  string: 'text-gain',
  number: 'text-jody-ink',
  boolean: 'text-warn',
  bigint: 'text-jody-ink',
  null: 'text-ink-3',
  undefined: 'text-ink-3',
  function: 'text-ink-3 italic',
  symbol: 'text-ink-3',
  circular: 'text-loss',
};

function Row({
  n,
  open,
  toggle,
  depth,
  labels,
}: {
  n: JsonNode;
  open: Set<string>;
  toggle: (path: string) => void;
  depth: number;
  labels: NonNullable<JsonViewerProps['labels']>;
}) {
  const container = n.kind === 'object' || n.kind === 'array';
  const isOpen = container && open.has(n.path);
  const name = n.key === '' ? 'root' : n.key;
  return (
    <li role="treeitem" aria-expanded={container ? isOpen : undefined} aria-level={depth + 1} className="list-none">
      <div
        className="flex min-h-[22px] items-baseline gap-1 whitespace-pre-wrap break-all"
        style={{ paddingLeft: depth * 14 }}
      >
        {container ? (
          <button
            type="button"
            aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${name}`}
            onClick={() => toggle(n.path)}
            className="tap focus-ring grid h-4 w-4 shrink-0 translate-y-[3px] place-items-center rounded text-ink-3 hover:text-ink"
          >
            <ChevronRight size={12} aria-hidden="true" className={cx('transition-transform', isOpen && 'rotate-90')} />
          </button>
        ) : (
          <span className="inline-block w-4 shrink-0" aria-hidden="true" />
        )}
        {n.key !== '' ? <span className="text-ink">{n.key}</span> : null}
        {n.key !== '' ? <span className="text-ink-3">:</span> : null}
        {container ? (
          <span className="text-ink-3">{summarize(n)}</span>
        ) : (
          <span className={KIND_CLASS[n.kind]}>{n.text}</span>
        )}
      </div>
      {isOpen ? (
        <ul role="group" className="m-0 p-0">
          {n.children.map((c) => (
            <Row key={c.path} n={c} open={open} toggle={toggle} depth={depth + 1} labels={labels} />
          ))}
          {n.hidden > 0 ? (
            <li role="none" className="list-none text-ink-3" style={{ paddingLeft: (depth + 1) * 14 + 20 }}>
              {labels.more?.(n.hidden) ?? `${n.hidden} more`}
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}

/** Collapsible JSON tree for inspecting state. Pure display: pass any value, get a tree with expand, collapse and copy. */
export function JsonViewer({
  value,
  label = 'State',
  defaultDepth = 1,
  limits,
  toolbar = true,
  onCopy,
  emptyText = 'No state',
  labels,
  className,
}: JsonViewerProps) {
  const root = useMemo(() => buildJsonTree(value, limits), [value, limits]);
  // null until the person opens or closes something, so the default depth follows the value (state that arrives later opens too).
  const [picked, setOpen] = useState<Set<string> | null>(null);
  const open = useMemo(() => picked ?? new Set(pathsToDepth(root, defaultDepth)), [picked, root, defaultDepth]);
  const L = labels ?? {};
  const toggle = (path: string) =>
    setOpen(() => {
      const next = new Set(open);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  const allPaths = () => pathsToDepth(root, 99);
  return (
    <div data-jk="json-viewer" className={cx('text-ink', className)}>
      {toolbar ? (
        <div className="mb-2 flex flex-wrap gap-1.5">
          <Button size="sm" onClick={() => setOpen(new Set(allPaths()))}>
            {L.expandAll ?? 'Expand all'}
          </Button>
          <Button size="sm" onClick={() => setOpen(new Set())}>
            {L.collapseAll ?? 'Collapse all'}
          </Button>
          {onCopy ? (
            <Button size="sm" onClick={() => onCopy(toJsonText(value))}>
              {L.copy ?? 'Copy JSON'}
            </Button>
          ) : null}
        </div>
      ) : null}
      {value === undefined ? (
        <p className="m-0 text-[12px] text-ink-3">{emptyText}</p>
      ) : (
        <ul role="tree" aria-label={label} className="m-0 overflow-auto p-0 font-mono text-[12px] leading-[1.6]">
          <Row n={root} open={open} toggle={toggle} depth={0} labels={L} />
        </ul>
      )}
    </div>
  );
}
