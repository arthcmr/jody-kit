// Board declarations for the table card (type `table`) and the visual card (type `viz`): jody-app's own type names.
// Both keep their data on the item (`item.data`, the app's field names): a table holds `title`, `cols`, `rows`, `sized`;
// a visual holds `src` (the id of a table item), or its own `table`, plus `spec`, `chart`, `key`, `picking`.
import { useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { ChartColumn, Table2 } from 'lucide-react';
import { card, parityCapsFor } from '../../board/core/model/registry';
import type { Capabilities, Item, ItemApi } from '../../board/core/types';
import { defineWidget, type BoardWidgetDef, type WidgetRenderProps } from '../../board/react/defs';
import { BoardContext } from '../../board/react/context';
import type { ChartSpec } from '../../charts';
import { blankTable, tableSize, type DataGridClipboard, type TableChange, type TableData } from '../../table';
import type { TableColumn, TableRow } from '../../table';
import { sampleTableCard, sampleVizCard } from './tableVizSamples';
import { TableCard } from './TableCard';
import { VizCard, type VizChartType } from './VizCard';

/** `item.data` of a `table` item (jody-app's fields). */
export interface TableCardData extends Record<string, unknown> {
  /** The name in the card header. */
  title?: string;
  /** Columns. */
  cols?: TableColumn[];
  /** Rows. */
  rows?: TableRow[];
  /** The user sized the card by hand (the app's `sized`): the grid scrolls inside it. */
  sized?: boolean;
}
/** A table card on the board. */
export type TableCardItem = Item<TableCardData>;

/** `item.data` of a `viz` item. */
export interface VizCardData extends Record<string, unknown> {
  /** Card title. Default the spec's title, then the table's. */
  title?: string;
  /** Id of the table item these charts follow. */
  src?: string;
  /** Inline data: used when set, instead of `src`. */
  table?: TableData;
  /** A choice of key numbers and charts by candidate id (the app's `spec`). */
  spec?: ChartSpec | null;
  /** The chart type switch. Default `auto`. */
  chart?: VizChartType;
  /** `dataKey` of the table when the spec was written. */
  key?: string;
  /** A model is picking now. */
  picking?: boolean;
  /** The linked table was removed. */
  dying?: boolean;
}
/** A visual card on the board. */
export type VizCardItem = Item<VizCardData>;

/** What a table or visual card asks of its host. */
export type TableVizAction =
  | { name: 'visualize'; id: string }
  | { name: 'select-source'; id: string; src: string }
  | { name: 'ask-again'; id: string };

/** Options of the table and visual cards (also part of `DataWidgetOptions`). */
export interface TableVizOptions {
  /** Host handler for Visualize (table card), Select the table and Ask again (visual card). The buttons show only with it. */
  onCardAction?: (action: TableVizAction, api: ItemApi<Item>) => void;
  /** Looks a linked table up for a visual card, when the table is not an item of the board the card sits on. */
  tableOf?: (id: string) => TableData | null | undefined;
  /** Clipboard callbacks for the grid (native copy and paste events without them). */
  clipboard?: DataGridClipboard;
  /** ISO currency for currency columns. */
  currency?: string;
  /** Locale for numbers and dates. */
  locale?: string;
  /** New row and column ids. Default random. */
  newId?: () => string;
}

const CHANGE_LABEL: Record<TableChange['type'], string> = {
  edit: 'Edit cell',
  toggle: 'Check',
  clear: 'Clear cells',
  cut: 'Cut cells',
  paste: 'Paste',
  insertRow: 'Add row',
  duplicateRow: 'Duplicate row',
  deleteRows: 'Delete rows',
  insertColumn: 'Add column',
  deleteColumn: 'Delete column',
  renameColumn: 'Rename column',
  setKind: 'Change column type',
  sort: 'Sort',
  resizeColumn: 'Resize column',
  moveColumn: 'Move column',
};

/** Minimum card sizes from jody-app (cursors/engine.js KIND; Board.jsx BoxHandles for the table). */
export const TABLE_CARD_MIN = { w: 320, h: 200 } as const;
export const VIZ_CARD_MIN = { w: 360, h: 260 } as const;

const noop = () => () => {};

function makeTableCard(o: TableVizOptions) {
  const makeId = o.newId ? (p: 'col' | 'row') => `${p}_${o.newId!()}` : undefined;
  return function TableCardView({ item, api }: WidgetRenderProps<TableCardItem>) {
    const d = item.data;
    const table = useMemo<TableData>(
      () => ({ title: d.title, cols: d.cols ?? [], rows: d.rows ?? [] }),
      [d.title, d.cols, d.rows],
    );
    const sized = !!d.sized || !!item.sized?.h;
    // the card follows its content until you size it yourself (jody-app D-65)
    const fit = tableSize(table);
    useEffect(() => {
      if (sized || api.folded || api.docked) return;
      if (fit.w !== item.w || fit.h !== item.h) api.patch(fit, { label: 'Fit table', undo: 'none' });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fit.w, fit.h, item.w, item.h, sized, api.folded, api.docked]);
    return (
      <TableCard
        table={table}
        sized={sized}
        folded={api.folded}
        makeId={makeId}
        clipboard={o.clipboard}
        locale={o.locale}
        currency={o.currency}
        onChange={(next, change) =>
          api.update(
            { cols: next.cols, rows: next.rows },
            { label: CHANGE_LABEL[change.type], undo: change.live ? 'merge' : 'step' },
          )
        }
        onTitleChange={(title) => api.update({ title }, { label: 'Rename' })}
        onFit={() =>
          api.apply(
            [{ op: 'patch', id: item.id, set: { ...fit, sized: {} }, data: { sized: false } }],
            'Fit to content',
          )
        }
        onVisualize={
          o.onCardAction ? () => o.onCardAction!({ name: 'visualize', id: item.id }, api as ItemApi<Item>) : undefined
        }
      />
    );
  };
}

/** The table a visual follows: its own `table`, else the host's `tableOf`, else the `table` item on the board. */
function useSourceTable(d: VizCardData, tableOf?: TableVizOptions['tableOf']): TableData | null | undefined {
  const ctl = useContext(BoardContext);
  const store = ctl?.rt.store;
  const src = d.src;
  const linked = useSyncExternalStore(
    store ? store.subscribe : noop,
    () => (store && src ? store.getItem(src) : undefined),
    () => undefined,
  );
  const fromItem = useMemo<TableData | null | undefined>(() => {
    if (!src) return undefined;
    if (!linked || linked.type !== 'table' || (linked.data as { dying?: boolean }).dying) return undefined;
    const t = linked.data as TableCardData;
    return { title: t.title, cols: t.cols ?? [], rows: t.rows ?? [] };
  }, [src, linked]);
  const hosted = src ? tableOf?.(src) : undefined;
  if (d.table) return d.table;
  if (!src) return undefined;
  return hosted ?? fromItem ?? null;
}

function makeVizCard(o: TableVizOptions) {
  return function VizCardView({ item, api }: WidgetRenderProps<VizCardItem>) {
    const d = item.data;
    const table = useSourceTable(d, o.tableOf);
    const act = o.onCardAction;
    return (
      <VizCard
        table={d.dying ? null : table}
        title={d.title}
        spec={d.spec}
        chart={d.chart ?? 'auto'}
        onChartChange={(chart) => api.update({ chart }, { label: 'Change chart type' })}
        dataKey={d.key}
        picking={d.picking}
        folded={api.folded}
        locale={o.locale}
        onSelectSource={
          act && d.src
            ? () => act({ name: 'select-source', id: item.id, src: d.src! }, api as ItemApi<Item>)
            : undefined
        }
        onAskAgain={act ? () => act({ name: 'ask-again', id: item.id }, api as ItemApi<Item>) : undefined}
      />
    );
  };
}

/** A table card declaration plus its seeded sample. */
export type TableCardDef = BoardWidgetDef<TableCardItem> & {
  /** Size and data of a filled sample item, from a seed. */
  sample(seed?: number | string, now?: number): Pick<TableCardItem, 'w' | 'h' | 'data'>;
};
/** A visual card declaration plus its seeded sample. */
export type VizCardDef = BoardWidgetDef<VizCardItem> & {
  /** Size and data of a filled sample item (inline data), from a seed. */
  sample(seed?: number | string, now?: number): Pick<VizCardItem, 'w' | 'h' | 'data'>;
};

/** Capabilities of the table card: free resize from 320 by 200 (height follows the rows until sized), fold to the header. */
export const tableCardCaps = (): Capabilities =>
  card({
    min: { ...TABLE_CARD_MIN },
    resize: { autoHeight: true },
    fold: { height: 52, look: 'header' },
    dock: false,
    tabs: false,
    corner: { radius: 16 },
  });
/** Capabilities of the visual card: free resize from 360 by 260, fold to the header. */
export const vizCardCaps = (): Capabilities =>
  card({
    min: { ...VIZ_CARD_MIN },
    fold: { height: 52, look: 'header' },
    dock: false,
    tabs: false,
    corner: { radius: 20 },
  });

/** The `table` and `viz` declarations. */
export function createTableVizWidgets(o: TableVizOptions = {}): [TableCardDef, VizCardDef] {
  const table: TableCardDef = {
    ...defineWidget<TableCardItem>({
      type: 'table',
      title: 'Table',
      icon: Table2,
      category: 'data',
      render: makeTableCard(o),
      caps: tableCardCaps(),
      parityCaps: parityCapsFor('table'),
      create: () => {
        const t = blankTable(o.newId ? (p) => `${p}_${o.newId!()}` : undefined);
        return { ...tableSize(t), data: { title: t.title, cols: t.cols, rows: t.rows } };
      },
    }),
    sample: (seed) => sampleTableCard(seed),
  };
  const viz: VizCardDef = {
    ...defineWidget<VizCardItem>({
      type: 'viz',
      title: 'Chart',
      icon: ChartColumn,
      category: 'data',
      render: makeVizCard(o),
      caps: vizCardCaps(),
      parityCaps: parityCapsFor('viz'),
      create: () => ({ w: 600, h: 420, data: { title: 'Chart', chart: 'auto' } }),
    }),
    sample: (seed) => sampleVizCard(seed),
  };
  return [table, viz];
}
