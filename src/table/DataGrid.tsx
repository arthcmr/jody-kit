// DataGrid: a spreadsheet-like table editor, ported from jody-app tables/Grid.jsx (same classes and metrics) and
// extended: sticky header, row virtualization, column reorder, a filter row, full keyboard navigation, ARIA grid roles
// with a roving tabindex, readOnly, a pinned first column. Controlled: `table` in, `onChange(next, change)` out.
import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  ArrowDownAZ,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpAZ,
  Calendar,
  CheckSquare,
  ChevronDown,
  Copy,
  DollarSign,
  Ellipsis,
  Hash,
  Percent,
  Plus,
  Trash2,
  Type,
} from 'lucide-react';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';
import { colName, isFormula, isFormulaError } from './core/formula';
import {
  COLUMN_KINDS,
  NUMERIC_KINDS,
  TBL,
  clearRange,
  computeTable,
  copyRange,
  deleteColumn,
  deleteRowIndexes,
  duplicateRow,
  insertColumn,
  insertRow,
  moveColumn,
  normalizeTable,
  pasteAt,
  randomId,
  renameColumn,
  setCell,
  setColumnKind,
  setColumnWidth,
  sortRows,
  type CellRange,
  type ColumnKind,
  type MakeId,
  type SortDir,
  type TableData,
} from './core/model';
import {
  EMPTY_SELECTION,
  clampSelection,
  extendTo,
  inRange,
  jump,
  moveBy,
  moveTo,
  selectAll,
  selectCell,
  selectColumn,
  selectColumns,
  selectRange,
  selectRow,
  selectRows,
  selectionRange,
  type CellPos,
  type GridSelection,
} from './core/selection';
import { columnOffsets, columnWidth, dropSlot, resizeWidth, scrollIntoRange, slotToIndex } from './core/sizing';
import { computeWindow, fullWindow, pageRows } from './core/windowing';
import { formatCell } from './core/format';
import { filterRows, hasFilters, type ColumnFilters } from './core/filter';
import { GridMenu, type GridMenuItem } from './GridMenu';
import { DATA_GRID_LABELS, type DataGridLabels } from './labels';

/** What an onChange call did. `live` marks intermediate steps of a gesture (column resize); the last step is not live. */
export interface TableChange {
  type:
    | 'edit'
    | 'toggle'
    | 'clear'
    | 'cut'
    | 'paste'
    | 'insertRow'
    | 'duplicateRow'
    | 'deleteRows'
    | 'insertColumn'
    | 'deleteColumn'
    | 'renameColumn'
    | 'setKind'
    | 'sort'
    | 'resizeColumn'
    | 'moveColumn';
  /** True while a gesture is still running (only resizeColumn). Hosts skip undo checkpoints for live steps. */
  live?: boolean;
  /** Affected cells (view rows) for edit, toggle, clear, cut and paste. */
  range?: CellRange;
  /** Affected column index. */
  column?: number;
  /** Affected data row index. */
  row?: number;
}

/** Optional clipboard access. Without it the grid uses the native copy, cut and paste events. */
export interface DataGridClipboard {
  /** Reads plain text for Cmd/Ctrl+V. */
  read?: () => Promise<string>;
  /** Writes plain text (TSV) for Cmd/Ctrl+C and Cmd/Ctrl+X. */
  write?: (text: string) => void | Promise<void>;
}

/** Props for DataGrid. */
export interface DataGridProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** The table: columns and rows. jody-app's legacy `check` kind is accepted. */
  table: TableData;
  /** Called with the next table and what changed. Without it the grid is read only. */
  onChange?: (next: TableData, change: TableChange) => void;
  /** No editing, menus, resizing or reordering; selection and copy still work. */
  readOnly?: boolean;
  /** Header stays at the top while rows scroll. Default true (no change at rest). */
  stickyHeader?: boolean;
  /** Draw only visible rows. "auto" (default) turns on above `virtualizeAbove` rows. Needs a height on the grid. */
  virtualize?: boolean | 'auto';
  /** Row count above which "auto" virtualizes. Default 200. */
  virtualizeAbove?: number;
  /** Drag a column header to move the column. Default true. */
  reorderColumns?: boolean;
  /** Show a filter input under each header. Default false (jody-app has none). */
  filterRow?: boolean;
  /** Filter text by column id (controlled). */
  filters?: ColumnFilters;
  /** Called when a filter changes. */
  onFiltersChange?: (next: ColumnFilters) => void;
  /** Row numbers and the first column stay put while scrolling sideways. Default true (no change at rest). */
  pinFirstColumn?: boolean;
  /** Shows the active cell's formula above the grid's top right corner. Default true. */
  formulaLine?: boolean;
  /** Clipboard callbacks; native copy and paste events are used when missing. */
  clipboard?: DataGridClipboard;
  /** Makes ids for new rows and columns. Default random. */
  makeId?: MakeId;
  /** Locale for numbers and dates. Default: the browser's. */
  locale?: string;
  /** ISO currency for currency columns. Default "USD". */
  currency?: string;
  /** Draws placeholder rows instead of data. */
  loading?: boolean;
  /** Shows an error message instead of rows. */
  error?: ReactNode;
  /** Strings, English by default. */
  labels?: Partial<DataGridLabels>;
}

const KIND_ICON: Record<ColumnKind, GridMenuItem['Icon']> = {
  text: Type,
  number: Hash,
  currency: DollarSign,
  percent: Percent,
  checkbox: CheckSquare,
  date: Calendar,
};

interface EditState {
  r: number;
  c: number;
  v: string;
}
type MenuState = { kind: 'col' | 'row'; i: number; left: number; top: number };
interface DragCol {
  from: number;
  slot: number;
  lineX: number;
}

const HEAD_H = TBL.colHead;
const FILTER_H = 36;
const ROW_H = TBL.row;
const isTypingTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && !!el.closest('input:not([type="checkbox"]),select,textarea,[contenteditable="true"]');

/**
 * Spreadsheet-like table: range selection (mouse and Shift), TSV copy and paste that grows the table, an inline editor
 * (Enter, Tab, Escape), formulas with a leading =, per-column type and sort menus, column resize, row and column add
 * and delete, plus keyboard navigation, filters, virtualization and a pinned first column.
 */
export const DataGrid = forwardRef<HTMLDivElement, DataGridProps>(function DataGrid(
  {
    table,
    onChange,
    readOnly: readOnlyProp = false,
    stickyHeader = true,
    virtualize = 'auto',
    virtualizeAbove = 200,
    reorderColumns = true,
    filterRow = false,
    filters: filtersProp,
    onFiltersChange,
    pinFirstColumn = true,
    formulaLine = true,
    clipboard,
    makeId = randomId,
    locale,
    currency,
    loading = false,
    error,
    labels: labelsProp,
    className,
    style,
    ...rest
  },
  ref,
) {
  const L = useMemo(() => ({ ...DATA_GRID_LABELS, ...labelsProp }), [labelsProp]);
  const readOnly = readOnlyProp || !onChange;
  const t = useMemo(() => normalizeTable(table), [table]);
  const { cols } = t;
  const shown = useMemo(() => computeTable(t), [t]);

  const [innerFilters, setInnerFilters] = useState<ColumnFilters>({});
  const filters = filtersProp ?? innerFilters;
  const setFilters = (next: ColumnFilters) => {
    if (filtersProp === undefined) setInnerFilters(next);
    onFiltersChange?.(next);
  };
  const filtered = filterRow && hasFilters(filters);
  const viewRows = useMemo(
    () => (filtered ? filterRows(cols, t.rows.length, shown, filters) : null),
    [filtered, cols, t.rows.length, shown, filters],
  );
  const R = viewRows ? viewRows.length : t.rows.length;
  const C = cols.length;
  const bounds = useMemo(() => ({ rows: R, cols: C }), [R, C]);
  const dataRow = useCallback((r: number) => (viewRows ? (viewRows[r] ?? -1) : r), [viewRows]);

  const outer = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(ref, outer);

  const [rawSel, setSel] = useState<GridSelection>(EMPTY_SELECTION);
  const sel = clampSelection(rawSel, bounds);
  const cur = sel.focus;
  const range = selectionRange(sel);
  const [stop, setStop] = useState<CellPos>({ r: 0, c: 0 }); // the roving tab stop
  const tabStop = cur ?? { r: Math.min(stop.r, Math.max(0, R - 1)), c: Math.min(stop.c, Math.max(0, C - 1)) };
  const [edit, setEdit] = useState<EditState | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [renaming, setRenaming] = useState<number | null>(null);
  const [sortMark, setSortMark] = useState<{ id: string; dir: SortDir; rows: unknown } | null>(null);
  const [drag, setDrag] = useState<DragCol | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewH, setViewH] = useState(0);
  const pendingFocus = useRef(false);
  const renameAfterMenu = useRef(false);

  const virtual = virtualize === true || (virtualize === 'auto' && R > virtualizeAbove);
  const headH = HEAD_H + (filterRow ? FILTER_H : 0);
  const win = virtual
    ? computeWindow({ count: R, rowHeight: ROW_H, scrollTop: scrollTop - headH, viewportHeight: viewH })
    : fullWindow(R, ROW_H);
  const { lefts } = useMemo(() => columnOffsets(cols), [cols]);

  // viewport size for windowing
  useIsomorphicLayoutEffect(() => {
    const vp = viewport.current;
    if (!vp) return;
    setViewH(vp.clientHeight);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setViewH(vp.clientHeight));
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  // move DOM focus to the active cell after keyboard moves (the roving tabindex)
  useIsomorphicLayoutEffect(() => {
    if (!pendingFocus.current || edit || menu || renaming !== null) return;
    const p = cur ?? tabStop;
    const el = grid.current?.querySelector<HTMLElement>(`[data-cell="${p.r},${p.c}"]`);
    if (el) {
      pendingFocus.current = false;
      el.focus({ preventScroll: true });
    } else if (!cur) {
      pendingFocus.current = false;
      grid.current?.focus({ preventScroll: true });
    }
  });

  const select = (next: GridSelection, focus = true) => {
    setSel(next);
    if (next.focus) {
      setStop(next.focus);
      if (focus) {
        pendingFocus.current = true;
        reveal(next.focus);
      }
    }
  };

  /** Scrolls so a view cell is visible (rows may be virtualized, so this works from metrics, not the DOM). */
  const reveal = (p: CellPos) => {
    const vp = viewport.current;
    if (!vp) return;
    const top = headH + p.r * ROW_H;
    const nextTop = scrollIntoRange(vp.scrollTop, vp.clientHeight, top, ROW_H, stickyHeader ? headH : 0);
    const col = cols[p.c];
    const pinW = pinFirstColumn ? TBL.num + (p.c > 0 && cols[0] ? columnWidth(cols[0]) : 0) : 0;
    const nextLeft = col
      ? scrollIntoRange(vp.scrollLeft, vp.clientWidth, lefts[p.c]!, columnWidth(col), pinW)
      : vp.scrollLeft;
    if (nextTop !== vp.scrollTop) {
      vp.scrollTop = nextTop;
      setScrollTop(vp.scrollTop);
    }
    if (nextLeft !== vp.scrollLeft && !(pinFirstColumn && p.c === 0)) vp.scrollLeft = nextLeft;
  };

  const put = (next: TableData, change: TableChange) => {
    if (readOnly) return;
    onChange?.(next, change);
  };
  const rawAt = (r: number, c: number): string => {
    const row = t.rows[dataRow(r)];
    const col = cols[c];
    if (!row || !col) return '';
    const v = row.cells[col.id];
    return typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v ?? '');
  };
  const toggle = (r: number, c: number) => {
    const row = t.rows[dataRow(r)];
    const col = cols[c];
    if (!row || !col) return;
    put(setCell(t, dataRow(r), c, !row.cells[col.id]), { type: 'toggle', range: { r0: r, r1: r, c0: c, c1: c } });
  };
  const startEdit = (r: number, c: number, v?: string) => {
    if (readOnly || !cols[c] || cols[c]!.kind === 'checkbox') return;
    const row = t.rows[dataRow(r)];
    setEdit({ r, c, v: v ?? String(row?.cells[cols[c]!.id] ?? '') });
  };
  const commit = (move: [number, number] | null = null) => {
    if (!edit) return;
    const { r, c, v } = edit;
    setEdit(null);
    const row = t.rows[dataRow(r)];
    if (row && String(row.cells[cols[c]!.id] ?? '') !== v)
      put(setCell(t, dataRow(r), c, v), {
        type: 'edit',
        range: { r0: r, r1: r, c0: c, c1: c },
        row: dataRow(r),
        column: c,
      });
    if (move) select(moveBy({ focus: { r, c }, anchor: null }, move[0], move[1], bounds));
    else pendingFocus.current = true;
  };
  const cancelEdit = () => {
    setEdit(null);
    pendingFocus.current = true;
  };

  const copyText = () => (range ? copyRange(t, range, viewRows ?? undefined) : '');
  const clear = (type: 'clear' | 'cut' = 'clear') => {
    if (!range) return;
    put(clearRange(t, range, viewRows ?? undefined), { type, range });
  };
  const paste = (text: string) => {
    if (readOnly || !cur) return;
    const res = pasteAt(t, cur.r, cur.c, text, { rows: viewRows ?? undefined, makeId });
    if (!res) return;
    put(res.table, { type: 'paste', range: res.range });
    const b = { rows: Math.max(R, res.range.r1 + 1), cols: res.table.cols.length };
    setSel(selectRange(res.range, b));
  };

  // rows and columns
  const addRow = (at: number = t.rows.length) => put(insertRow(t, at, makeId), { type: 'insertRow', row: at });
  const dupRow = (i: number) => put(duplicateRow(t, i, makeId), { type: 'duplicateRow', row: i });
  const delRows = (viewIdx: number[]) => {
    put(deleteRowIndexes(t, viewIdx.map(dataRow), makeId), { type: 'deleteRows', row: dataRow(viewIdx[0]!) });
    setSel(EMPTY_SELECTION);
  };
  const addCol = (at: number = C) => put(insertColumn(t, at, makeId), { type: 'insertColumn', column: at });
  const delCol = (i: number) => {
    if (C <= 1) return;
    put(deleteColumn(t, i), { type: 'deleteColumn', column: i });
    setSel(EMPTY_SELECTION);
  };
  const sortBy = (i: number, dir: SortDir) => {
    const next = sortRows(t, i, dir, shown);
    put(next, { type: 'sort', column: i });
    setSortMark({ id: cols[i]!.id, dir, rows: next.rows });
  };
  const sorted = sortMark && sortMark.rows === table.rows ? sortMark : null;

  const resizeCol = (e: ReactPointerEvent, i: number) => {
    if (readOnly) return;
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX;
    const w0 = columnWidth(cols[i]!);
    const g = grid.current;
    const z = g ? g.getBoundingClientRect().width / g.offsetWidth || 1 : 1;
    let last: TableData | null = null;
    const mv = (ev: PointerEvent) => {
      last = setColumnWidth(t, i, resizeWidth(w0, ev.clientX - sx, z));
      put(last, { type: 'resizeColumn', live: true, column: i });
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      if (last) put(last, { type: 'resizeColumn', live: false, column: i });
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  const startColumnDrag = (e: ReactPointerEvent<HTMLDivElement>, i: number) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button,input,[data-jk-part="resize"]')) return;
    const g = grid.current;
    if (!g) return;
    const sx = e.clientX;
    const z = g.getBoundingClientRect().width / g.offsetWidth || 1;
    let moved = false;
    const at = (ev: PointerEvent) => (ev.clientX - g.getBoundingClientRect().left) / z;
    const mv = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - sx) < 4) return;
      moved = true;
      const { slot, lineX } = dropSlot(cols, at(ev));
      setDrag({ from: i, slot, lineX });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      setDrag(null);
      if (!moved) {
        if (R) select(selectColumn(i, bounds));
        return;
      }
      const to = slotToIndex(i, dropSlot(cols, at(ev)).slot);
      if (to !== i && !readOnly && reorderColumns) {
        put(moveColumn(t, i, to), { type: 'moveColumn', column: to });
        setSel(EMPTY_SELECTION);
      }
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  const openColMenu = (i: number, anchorEl?: HTMLElement | null) => {
    if (readOnly) return;
    const o = outer.current?.getBoundingClientRect();
    const btn = (
      anchorEl ?? grid.current?.querySelector<HTMLElement>(`[data-col-menu="${i}"]`)
    )?.getBoundingClientRect();
    const head = grid.current?.querySelector('[data-jk-part="header"]')?.getBoundingClientRect();
    if (!o) return;
    setMenu({
      kind: 'col',
      i,
      left: Math.max(0, (btn ? btn.left - o.left : 0) - 170),
      top: (head ? head.bottom - o.top : HEAD_H) + 2,
    });
  };
  const openRowMenu = (r: number) => {
    if (readOnly) return;
    const o = outer.current?.getBoundingClientRect();
    const rowEl = grid.current
      ?.querySelector(`[aria-rowindex="${r + 2 + (filterRow ? 1 : 0)}"]`)
      ?.getBoundingClientRect();
    if (!o) return;
    setMenu({ kind: 'row', i: r, left: 4, top: (rowEl ? rowEl.bottom - o.top : headH + (r + 1) * ROW_H) + 2 });
  };
  const closeMenu = (restore: boolean) => {
    setMenu(null);
    if (restore && !renameAfterMenu.current) pendingFocus.current = true;
    renameAfterMenu.current = false;
  };

  // ---------- keyboard ----------
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (edit || e.defaultPrevented) return;
    const target = e.target as HTMLElement;
    if (target !== grid.current && !target.hasAttribute('data-cell')) return;
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key;
    const stopIt = () => (e.preventDefault(), e.stopPropagation());
    if (!R || !C) return;
    if (!cur) {
      const navKeys = ['Tab', 'Enter', 'Home', 'End', 'PageUp', 'PageDown', 'F2'];
      if (k.startsWith('Arrow') || navKeys.includes(k)) {
        stopIt();
        const at = target.dataset.cell?.split(',').map(Number);
        select(selectCell(at ? { r: at[0]!, c: at[1]! } : tabStop, bounds));
      }
      return;
    }
    const shift = e.shiftKey;
    const page = pageRows((viewport.current?.clientHeight || ROW_H * 10) - headH, ROW_H);
    const arrows: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const kind = cols[cur.c]!.kind;
    if (arrows[k]) {
      if (e.altKey && k === 'ArrowDown') return (stopIt(), openColMenu(cur.c));
      const [dr, dc] = arrows[k]!;
      stopIt();
      return select(mod ? jump(sel, dr, dc, bounds, shift) : moveBy(sel, dr, dc, bounds, shift));
    }
    if (k === 'Home') return (stopIt(), select(moveTo(sel, mod ? { r: 0, c: 0 } : { r: cur.r, c: 0 }, bounds, shift)));
    if (k === 'End')
      return (stopIt(), select(moveTo(sel, mod ? { r: R - 1, c: C - 1 } : { r: cur.r, c: C - 1 }, bounds, shift)));
    if (k === 'PageDown') return (stopIt(), select(moveBy(sel, page, 0, bounds, shift)));
    if (k === 'PageUp') return (stopIt(), select(moveBy(sel, -page, 0, bounds, shift)));
    if (k === 'Tab') {
      // inside the grid Tab moves sideways; at the edge it leaves the grid
      if ((shift && cur.c === 0) || (!shift && cur.c === C - 1)) return;
      return (stopIt(), select(moveBy(sel, 0, shift ? -1 : 1, bounds)));
    }
    if (k === 'Enter' || k === 'F2') {
      stopIt();
      if (readOnly) return;
      if (kind === 'checkbox') return toggle(cur.r, cur.c);
      return startEdit(cur.r, cur.c);
    }
    if (k === 'Escape') {
      if (sel.anchor) return (stopIt(), setSel({ focus: cur, anchor: null }));
      return (stopIt(), setSel(EMPTY_SELECTION));
    }
    if (k === 'Backspace' || k === 'Delete') return (stopIt(), clear());
    if (k === ' ' && shift && !mod) return (stopIt(), setSel(selectRows(sel, bounds)));
    if (k === ' ' && mod) return (stopIt(), setSel(selectColumns(sel, bounds)));
    if (k === ' ' && kind === 'checkbox') return (stopIt(), toggle(cur.r, cur.c));
    if ((k === 'F10' && shift) || k === 'ContextMenu') return (stopIt(), openRowMenu(cur.r));
    if (mod && k.toLowerCase() === 'a') return (stopIt(), setSel(selectAll(bounds)));
    if (mod && (k.toLowerCase() === 'c' || k.toLowerCase() === 'x') && clipboard?.write) {
      stopIt();
      void clipboard.write(copyText());
      if (k.toLowerCase() === 'x') clear('cut');
      return;
    }
    if (mod && k.toLowerCase() === 'v' && clipboard?.read) {
      stopIt();
      void clipboard.read().then(paste, () => undefined);
      return;
    }
    if (mod && k.toLowerCase() === 'z') return; // the host's undo
    if (!mod && !e.altKey && k.length === 1 && kind !== 'checkbox' && !readOnly) {
      stopIt();
      setSel({ focus: cur, anchor: null });
      return startEdit(cur.r, cur.c, k);
    }
    if (!mod && !k.startsWith('F')) e.stopPropagation();
  };

  const onCopy = (e: ReactClipboardEvent) => {
    if (!cur || edit || isTypingTarget(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    e.clipboardData.setData('text/plain', copyText());
  };
  const onCut = (e: ReactClipboardEvent) => {
    if (!cur || edit || isTypingTarget(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    e.clipboardData.setData('text/plain', copyText());
    clear('cut');
  };
  const onPaste = (e: ReactClipboardEvent) => {
    if (!cur || edit || readOnly || isTypingTarget(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    paste(e.clipboardData.getData('text/plain'));
  };

  // clicks outside the frame drop the selection, as in jody-app (focus leaving the grid)
  const onBlur = (e: ReactFocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && outer.current?.contains(next)) return;
    if (menu || edit) return;
    setSel(EMPTY_SELECTION);
  };

  // ---------- pointer selection ----------
  const onCellDown = (e: ReactPointerEvent<HTMLDivElement>, r: number, c: number) => {
    if (e.button !== 0) return;
    if (edit && edit.r === r && edit.c === c) return;
    if (edit) commit();
    if (e.shiftKey && cur) return setSel(extendTo(sel, { r, c }, bounds));
    setSel(selectCell({ r, c }, bounds));
    setStop({ r, c });
    const g = grid.current;
    const mv = (ev: PointerEvent) => {
      const el = document.elementFromPoint?.(ev.clientX, ev.clientY)?.closest?.('[data-cell]') as HTMLElement | null;
      if (el && g?.contains(el)) {
        const [rr, cc] = el.dataset.cell!.split(',').map(Number) as [number, number];
        setSel((s) => (s.focus ? extendTo(s, { r: rr, c: cc }, bounds) : s));
      }
    };
    const up = () => (window.removeEventListener('pointermove', mv), window.removeEventListener('pointerup', up));
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  // keep the scroll state in step
  const onScroll = () => {
    const vp = viewport.current;
    if (vp && virtual) setScrollTop(vp.scrollTop);
  };
  useEffect(() => {
    if (!virtual) setScrollTop(0);
  }, [virtual]);

  // ---------- render ----------
  const cellFmt = { locale, currency };
  const pin = (c: number) => pinFirstColumn && c === 0;
  const pinStyle = (c: number): CSSProperties | undefined => (pin(c) ? { left: TBL.num } : undefined);
  const rowNumClass = cx(
    'flex flex-none items-center justify-center border-r border-[color:var(--pline)]',
    pinFirstColumn && 'jk-grid-pin sticky left-0 z-[2]',
  );
  const curRaw = cur ? rawAt(cur.r, cur.c) : '';
  const stopDrawn = !!R && !!C && !loading && !error && tabStop.r >= win.start && tabStop.r < win.end;
  const rowsDrawn: number[] = [];
  for (let r = win.start; r < win.end; r++) rowsDrawn.push(r);

  const renderCell = (r: number, c: number) => {
    const col = cols[c]!;
    const dr = dataRow(r);
    const row = t.rows[dr]!;
    const v = shown(dr, c);
    const isCur = !!cur && cur.r === r && cur.c === c;
    const selected = inRange(range, r, c);
    const err = isFormulaError(v);
    const editing = !!edit && edit.r === r && edit.c === c;
    const raw = row.cells[col.id];
    const numeric = NUMERIC_KINDS.has(col.kind);
    const isStop = tabStop.r === r && tabStop.c === c;
    return (
      <div
        key={col.id}
        role="gridcell"
        aria-colindex={c + 2}
        aria-selected={selected}
        aria-readonly={readOnly || undefined}
        tabIndex={isStop ? 0 : -1}
        data-cell={`${r},${c}`}
        data-sel={selected && !isCur ? '' : undefined}
        data-active={isCur ? '' : undefined}
        onPointerDown={(e) => onCellDown(e, r, c)}
        onDoubleClick={() => startEdit(r, c)}
        onFocus={() => setStop({ r, c })}
        className={cx(
          'flex flex-none items-center overflow-hidden border-r border-[color:var(--pline)] px-2.5 [outline:none]',
          pin(c) ? 'jk-grid-pin sticky z-[1]' : 'relative',
          numeric && 'justify-end tabular-nums',
          selected && !isCur && !pin(c) && 'bg-[color:color-mix(in_srgb,var(--acc)_10%,transparent)]',
        )}
        style={{ width: columnWidth(col), ...pinStyle(c) }}
      >
        {editing ? (
          <input
            autoFocus
            type={col.kind === 'date' && !edit!.v.startsWith('=') ? 'date' : 'text'}
            value={edit!.v}
            onChange={(e) => setEdit({ ...edit!, v: e.target.value })}
            onBlur={() => commit()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') (e.preventDefault(), commit([e.shiftKey ? -1 : 1, 0]));
              else if (e.key === 'Tab') (e.preventDefault(), commit([0, e.shiftKey ? -1 : 1]));
              else if (e.key === 'Escape') (e.preventDefault(), cancelEdit());
            }}
            className={cx(
              'absolute inset-0 z-10 w-full bg-[color:var(--panel)] px-2.5 outline outline-2 -outline-offset-2 outline-[color:var(--acc)]',
              numeric && 'text-right',
            )}
            aria-label={L.cell(col.name, dr + 1)}
          />
        ) : col.kind === 'checkbox' ? (
          <input
            type="checkbox"
            tabIndex={-1}
            checked={!!raw}
            onChange={() => !readOnly && toggle(r, c)}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.preventDefault()}
            className="h-[15px] w-[15px] accent-[color:var(--acc)]"
            aria-label={L.cell(col.name, dr + 1)}
            aria-readonly={readOnly || undefined}
          />
        ) : (
          <span
            className={cx('truncate', err ? 'font-medium text-loss' : 'text-ink')}
            title={isFormula(raw) ? raw : undefined}
          >
            {formatCell(v, col.kind, cellFmt)}
          </span>
        )}
        {isCur && !editing && (
          <span className="pointer-events-none absolute inset-0 outline outline-2 -outline-offset-2 outline-[color:var(--acc)]" />
        )}
      </div>
    );
  };

  const filterRowEl = filterRow && (
    <div
      role="row"
      aria-rowindex={2}
      data-jk-part="filter-row"
      className={cx('flex border-b border-[color:var(--pline)]', stickyHeader && 'jk-grid-head sticky z-[3]')}
      style={{ height: FILTER_H, top: stickyHeader ? HEAD_H : undefined }}
    >
      <div role="gridcell" className={rowNumClass} style={{ width: TBL.num }} />
      {cols.map((c, i) => (
        <div
          key={c.id}
          role="gridcell"
          className={cx(
            'flex flex-none items-center border-r border-[color:var(--pline)] px-1.5',
            pin(i) && 'jk-grid-pin sticky z-[1]',
          )}
          style={{ width: columnWidth(c), ...pinStyle(i) }}
        >
          {c.kind === 'checkbox' ? (
            <select
              value={filters[c.id] ?? ''}
              onChange={(e) => setFilters({ ...filters, [c.id]: e.target.value })}
              aria-label={L.filter(c.name)}
              className="h-[26px] w-full min-w-0 rounded-[6px] bg-[color:var(--panel2)] px-1.5 text-[12px] text-ink outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--acc)]"
            >
              <option value="">{L.filterAny}</option>
              <option value="checked">{L.filterChecked}</option>
              <option value="unchecked">{L.filterUnchecked}</option>
            </select>
          ) : (
            <input
              value={filters[c.id] ?? ''}
              onChange={(e) => setFilters({ ...filters, [c.id]: e.target.value })}
              placeholder={L.filterPlaceholder[c.kind]}
              aria-label={L.filter(c.name)}
              className="h-[26px] w-full min-w-0 rounded-[6px] bg-[color:var(--panel2)] px-2 text-[12px] font-normal text-ink outline-none placeholder:text-[color:var(--mute)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--acc)]"
            />
          )}
        </div>
      ))}
      {!readOnly && <div role="gridcell" className="flex-none" style={{ width: TBL.add }} />}
    </div>
  );

  const firstBodyIndex = 2 + (filterRow ? 1 : 0);
  const menuItems: (GridMenuItem | '-')[] =
    menu?.kind === 'col'
      ? [
          {
            label: L.rename,
            Icon: Type,
            run: () => {
              renameAfterMenu.current = true;
              setRenaming(menu.i);
            },
          },
          '-',
          ...(Object.keys(COLUMN_KINDS) as ColumnKind[]).map((k) => ({
            label: L.kinds[k],
            Icon: KIND_ICON[k],
            on: cols[menu.i]?.kind === k,
            run: () => put(setColumnKind(t, menu.i, k), { type: 'setKind', column: menu.i }),
          })),
          '-',
          { label: L.sortAsc, Icon: ArrowDownAZ, run: () => sortBy(menu.i, 1) },
          { label: L.sortDesc, Icon: ArrowUpAZ, run: () => sortBy(menu.i, -1) },
          '-',
          { label: L.insertLeft, Icon: ArrowLeftToLine, run: () => addCol(menu.i) },
          { label: L.insertRight, Icon: ArrowRightToLine, run: () => addCol(menu.i + 1) },
          { label: L.deleteColumn, Icon: Trash2, danger: true, disabled: C <= 1, run: () => delCol(menu.i) },
        ]
      : menu?.kind === 'row'
        ? (() => {
            const span = range && range.r1 > range.r0 && menu.i >= range.r0 && menu.i <= range.r1 ? range : null;
            const idx = span ? Array.from({ length: span.r1 - span.r0 + 1 }, (_, k) => span.r0 + k) : [menu.i];
            return [
              { label: L.insertAbove, Icon: Plus, run: () => addRow(dataRow(menu.i)) },
              { label: L.insertBelow, Icon: Plus, run: () => addRow(dataRow(menu.i) + 1) },
              { label: L.duplicate, Icon: Copy, run: () => dupRow(dataRow(menu.i)) },
              {
                label: span ? L.deleteRows(idx.length) : L.deleteRow,
                Icon: Trash2,
                danger: true,
                run: () => delRows(idx),
              },
            ];
          })()
        : [];

  return (
    <div
      ref={mergedRef}
      data-jk="data-grid"
      className={cx('relative flex min-h-0 flex-col', className)}
      style={style}
      {...rest}
    >
      <div
        ref={viewport}
        data-jk-part="viewport"
        data-scroll=""
        onScroll={onScroll}
        className="min-h-0 flex-1 overflow-auto overscroll-contain rounded-[inherit]"
      >
        <div
          ref={grid}
          role="grid"
          aria-label={L.grid}
          aria-rowcount={R + 1 + (filterRow ? 1 : 0)}
          aria-colcount={C + 1}
          aria-readonly={readOnly || undefined}
          aria-multiselectable
          aria-busy={loading || undefined}
          tabIndex={stopDrawn ? -1 : 0}
          data-nodrag=""
          data-typing=""
          onKeyDown={onKey}
          onCopy={onCopy}
          onCut={readOnly ? undefined : onCut}
          onPaste={onPaste}
          onBlur={onBlur}
          className="relative w-max min-w-full select-none text-[13px] [outline:none]"
        >
          {/* header */}
          <div
            role="row"
            aria-rowindex={1}
            data-jk-part="header"
            className={cx(
              'flex border-b border-[color:var(--pline)]',
              stickyHeader && 'jk-grid-head sticky top-0 z-[4]',
            )}
            style={{ height: HEAD_H }}
          >
            <div role="columnheader" className={rowNumClass} style={{ width: TBL.num }}>
              <span className="sr-only">{L.rowNumber}</span>
            </div>
            {cols.map((c, i) => {
              const Icon = KIND_ICON[c.kind] ?? Type;
              const mark = sorted && sorted.id === c.id ? sorted.dir : 0;
              return (
                <div
                  key={c.id}
                  role="columnheader"
                  aria-colindex={i + 2}
                  aria-sort={mark === 1 ? 'ascending' : mark === -1 ? 'descending' : undefined}
                  data-col={i}
                  data-dragging={drag?.from === i ? '' : undefined}
                  onPointerDown={(e) => startColumnDrag(e, i)}
                  className={cx(
                    'group/h flex flex-none items-center gap-1.5 border-r border-[color:var(--pline)] pl-2.5 pr-1 font-medium text-ink-2',
                    pin(i) ? 'jk-grid-pin sticky z-[1]' : 'relative',
                    drag?.from === i && 'opacity-60',
                  )}
                  style={{ width: columnWidth(c), ...pinStyle(i) }}
                >
                  <Icon size={13} className="flex-none text-[color:var(--mute)]" aria-hidden />
                  {renaming === i ? (
                    <input
                      autoFocus
                      defaultValue={c.name}
                      onFocus={(e) => e.currentTarget.select()}
                      onBlur={(e) => {
                        const name = e.currentTarget.value;
                        if (name.trim() && name.trim().slice(0, 60) !== c.name)
                          put(renameColumn(t, i, name), { type: 'renameColumn', column: i });
                        setRenaming(null);
                        pendingFocus.current = true;
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Escape') e.currentTarget.value = c.name;
                        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
                      }}
                      aria-label={L.renameInput(c.name)}
                      className="min-w-0 flex-1 rounded-[6px] bg-[color:var(--panel2)] px-1 outline outline-2 outline-[color:var(--acc)]"
                    />
                  ) : (
                    <span
                      className="min-w-0 flex-1 truncate"
                      onDoubleClick={() => !readOnly && setRenaming(i)}
                      title={c.name}
                    >
                      {c.name}
                    </span>
                  )}
                  {mark !== 0 &&
                    (mark === 1 ? (
                      <ArrowDownAZ
                        size={13}
                        className="flex-none text-[color:var(--acc)]"
                        aria-hidden
                        data-jk-part="sort"
                      />
                    ) : (
                      <ArrowUpAZ
                        size={13}
                        className="flex-none text-[color:var(--acc)]"
                        aria-hidden
                        data-jk-part="sort"
                      />
                    ))}
                  {!readOnly && (
                    <button
                      type="button"
                      data-col-menu={i}
                      onClick={(e) => openColMenu(i, e.currentTarget)}
                      className="grid h-6 w-6 flex-none place-items-center rounded-[6px] text-[color:var(--mute)] opacity-0 outline-none hover:bg-[color:var(--panel2)] hover:text-ink focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--acc)] group-hover/h:opacity-100"
                      aria-label={L.columnOptions(c.name)}
                      aria-haspopup="menu"
                      aria-expanded={menu?.kind === 'col' && menu.i === i}
                    >
                      <ChevronDown size={14} aria-hidden />
                    </button>
                  )}
                  {!readOnly && (
                    <span
                      data-jk-part="resize"
                      onPointerDown={(e) => resizeCol(e, i)}
                      className="absolute -right-[4px] top-0 z-10 h-full w-[8px] cursor-col-resize hover:bg-[color:color-mix(in_srgb,var(--acc)_35%,transparent)]"
                      title={L.resize}
                      aria-hidden
                    />
                  )}
                </div>
              );
            })}
            {!readOnly && (
              <div role="columnheader" className="flex flex-none" style={{ width: TBL.add }}>
                <button
                  type="button"
                  onClick={() => addCol()}
                  className="grid w-full flex-none place-items-center text-[color:var(--mute)] outline-none hover:bg-[color:var(--panel2)] hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[color:var(--acc)]"
                  aria-label={L.addColumn}
                  title={L.addColumn}
                >
                  <Plus size={15} aria-hidden />
                </button>
              </div>
            )}
          </div>
          {filterRowEl}
          {loading ? (
            [0, 1, 2].map((r) => (
              <div key={r} role="row" className="flex border-b border-[color:var(--pline)]" style={{ height: ROW_H }}>
                <div role="gridcell" className={rowNumClass} style={{ width: TBL.num }} />
                {cols.map((c) => (
                  <div
                    key={c.id}
                    role="gridcell"
                    className="flex flex-none items-center border-r border-[color:var(--pline)] px-2.5"
                    style={{ width: columnWidth(c) }}
                  >
                    <span className="skeleton h-3 w-3/4 rounded-[4px]" aria-hidden />
                  </div>
                ))}
              </div>
            ))
          ) : error ? null : (
            <>
              {win.padTop > 0 && <div role="presentation" aria-hidden style={{ height: win.padTop }} />}
              {rowsDrawn.map((r) => {
                const dr = dataRow(r);
                const row = t.rows[dr];
                if (!row) return null;
                return (
                  <div
                    key={row.id}
                    role="row"
                    aria-rowindex={r + firstBodyIndex}
                    className="group/r flex border-b border-[color:var(--pline)]"
                    style={{ height: ROW_H }}
                  >
                    <div role="rowheader" className={rowNumClass} style={{ width: TBL.num }}>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => {
                          select(selectRow(r, bounds), false);
                          openRowMenu(r);
                        }}
                        className="flex h-full w-full items-center justify-center text-[11.5px] text-[color:var(--mute)] hover:bg-[color:var(--panel2)]"
                        aria-label={L.rowOptions(dr + 1)}
                      >
                        <span className={readOnly ? undefined : 'group-hover/r:hidden'}>{dr + 1}</span>
                        {!readOnly && <Ellipsis size={14} className="hidden group-hover/r:block" aria-hidden />}
                      </button>
                    </div>
                    {cols.map((_, c) => renderCell(r, c))}
                  </div>
                );
              })}
              {win.padBottom > 0 && <div role="presentation" aria-hidden style={{ height: win.padBottom }} />}
            </>
          )}
          {drag && (
            <span
              data-jk-part="drop-line"
              className="pointer-events-none absolute bottom-0 top-0 z-[5] w-[2px] bg-[color:var(--acc)]"
              style={{ left: drag.lineX - 1 }}
              aria-hidden
            />
          )}
        </div>
        {error && (
          <div role="alert" className="px-3 py-3 text-[13px] text-loss">
            {error}
          </div>
        )}
        {!loading && !error && filtered && R === 0 && (
          <div role="status" className="px-3 py-3 text-[13px] text-[color:var(--mute)]">
            {L.noMatches}
          </div>
        )}
        {loading && (
          <span className="sr-only" role="status">
            {L.loading}
          </span>
        )}
        {!readOnly && !loading && !error && (
          <button
            type="button"
            onClick={() => addRow()}
            className="flex w-full items-center gap-1.5 px-3 text-[12.5px] text-[color:var(--mute)] outline-none hover:bg-[color:var(--panel2)] hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[color:var(--acc)]"
            style={{ height: TBL.foot - 4 }}
          >
            <Plus size={14} aria-hidden /> {L.newRow}
          </button>
        )}
      </div>
      {/* the formula line: what the active cell holds */}
      {formulaLine && cur && !edit && curRaw.startsWith('=') && (
        <div
          data-jk-part="formula-line"
          className="pointer-events-none absolute -top-[30px] right-0 max-w-[70%] truncate rounded-[8px] bg-[color:var(--panel2)] px-2 py-1 font-mono text-[12px] text-ink-2"
        >
          {colName(cur.c)}
          {dataRow(cur.r) + 1}: {curRaw}
        </div>
      )}
      {menu && (
        <GridMenu
          items={menuItems}
          onClose={closeMenu}
          style={{ left: menu.left, top: menu.top }}
          label={menu.kind === 'col' ? L.columnMenu(cols[menu.i]?.name ?? '') : L.rowMenu(dataRow(menu.i) + 1)}
        />
      )}
    </div>
  );
});

/** Re-exported for hosts that key undo steps: a change that ends a gesture or stands alone. */
export const isCommitted = (change: TableChange): boolean => !change.live;
