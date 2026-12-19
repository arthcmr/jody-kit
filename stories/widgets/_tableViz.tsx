// Story helpers for the table and visual cards: a board-free host that renders a declaration with mockApi and keeps
// the item in state, so edits, auto-fit and the chart switch work like on a board.
import { useMemo, useState, type CSSProperties } from 'react';
import { mockApi } from '../../src/board/react/mockApi';
import type { Item } from '../../src/board/core/types';
import type { TableData } from 'jody-kit/table';
import { createDataWidgets, type DataWidgetItem, type TableVizAction } from 'jody-kit/widgets';

export interface CardHostProps {
  /** `table` or `viz`. */
  type: 'table' | 'viz';
  /** `item.data`. */
  data: Record<string, unknown>;
  /** Size of the item in px, or `fill` to follow the story's width. */
  w?: number | 'fill';
  h?: number;
  folded?: boolean;
  /** Tables a visual can link to, by id. */
  tables?: Record<string, TableData>;
  /** Host actions (select source, ask again, visualize). */
  onAction?: (a: TableVizAction) => void;
  /** The user sized the card by hand (`item.sized.h`). */
  sized?: boolean;
}

/** Renders the `table` or `viz` declaration and keeps its item in state. */
export function CardHost({ type, data, w = 640, h = 360, folded, tables, onAction, sized }: CardHostProps) {
  const defs = useMemo(
    () =>
      createDataWidgets({
        tableOf: tables ? (id) => tables[id] : undefined,
        onCardAction: onAction ? (a) => onAction(a) : undefined,
      }),
    [tables, onAction],
  );
  const def = defs.find((d) => d.type === type)!;
  const [item, setItem] = useState<DataWidgetItem>({
    id: `story-${type}`,
    type,
    x: 0,
    y: 0,
    w: w === 'fill' ? 360 : w,
    h,
    fold: folded,
    sized: sized ? { h: true } : undefined,
    data,
  } as DataWidgetItem);
  const Render = def.render;
  const box: CSSProperties = { width: w === 'fill' ? '100%' : item.w, height: item.fold ? undefined : item.h };
  return (
    <div style={box}>
      <Render
        item={item}
        api={mockApi(item as Item as DataWidgetItem, {
          onChange: setItem,
          folded: !!item.fold,
          // a board applies patch ops to the item; so does this host
          onOps: (ops) =>
            setItem((cur) =>
              ops.reduce(
                (it, op) =>
                  op.op === 'patch' && op.id === it.id
                    ? ({ ...it, ...op.set, data: { ...it.data, ...(op.data ?? {}) } } as DataWidgetItem)
                    : it,
                cur,
              ),
            ),
        })}
      />
    </div>
  );
}
